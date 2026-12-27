import type { QuestionSource } from '@pracstack/content-model';
import { plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * SAA-C03 domain 3, tasks 3.1 (storage), 3.2 (compute), 3.3 (databases) and
 * 3.5 (data ingestion and transformation). Design scenarios: requirements and
 * constraints in, one decision out. Names, limits and defaults were checked
 * against docs.aws.amazon.com in December 2026; all figures in artifacts are
 * invented for illustration.
 */

const storagePerformance: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-storage-performance-storage-types',
    1,
    'Ask how the data is addressed: as raw disk blocks, as files in a shared directory tree, or as whole objects behind an API.',
    [
      {
        key: 'block',
        question:
          'A database engine needs a disk that one EC2 instance formats with its own file system and then updates in place, a few kilobytes at a time, with low latency. Which type of storage is this?',
        correct: 'Block storage, such as an Amazon EBS volume',
        wrong: [
          'Object storage, such as an Amazon S3 bucket',
          'File storage, such as an Amazon EFS file system',
          'Archive storage, such as an S3 Glacier storage class',
        ],
        why: 'Block storage presents raw blocks to one instance, which lays its own file system on top and can rewrite small pieces in place: what a database engine expects. Object storage replaces whole objects through an API and cannot be updated in place. File storage is a shared directory tree reached over a network protocol, and archive classes are for data that is rarely read.',
      },
      {
        key: 'file',
        question:
          'Forty Linux application servers in three Availability Zones must all mount the same directory tree at the same time and see each other’s changes. Which type of storage is this?',
        correct: 'File storage, such as an Amazon EFS file system',
        wrong: [
          'Block storage, such as an Amazon EBS volume',
          'Object storage, such as an Amazon S3 bucket',
          'Instance store volumes on each of the servers',
        ],
        why: 'A shared directory tree that many servers mount at once over a network protocol is file storage; Amazon EFS provides it over NFS across Availability Zones. An EBS volume is a disk for an instance in one Availability Zone, an S3 bucket is reached through an API and is not a mounted directory, and instance store volumes are private to each server.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-performance-service-choice',
    2,
    'Start from the protocol and the client: SMB with Active Directory, NFS for Linux, or an HTTP API for objects.',
    [
      {
        key: 'windows-shares',
        question:
          'A company moves a Windows application to EC2. It reads departmental shares over SMB and authorizes users with Microsoft Active Directory groups and Windows ACLs. Which storage service fits with the least operational overhead?',
        correct: 'Amazon FSx for Windows File Server',
        wrong: [
          'Amazon EFS with the General Purpose performance mode',
          'Amazon S3 with a bucket policy for each department',
          'An Amazon EBS volume shared from one Windows instance',
        ],
        why: 'FSx for Windows File Server is a managed Windows file system that speaks SMB, joins Active Directory and honors Windows ACLs. Amazon EFS is NFS for Linux clients and is not supported on Windows instances. S3 is object storage without SMB shares, and sharing an EBS volume from a self-managed file server works but leaves patching, backups and failover to the team.',
      },
      {
        key: 'media-objects',
        question:
          'A mobile application stores user photos. The total size is unknown and may grow from gigabytes to petabytes; each photo is written once and read whole over HTTPS. Which service scales with no capacity to provision?',
        correct: 'Amazon S3',
        wrong: ['Amazon EBS with `gp3` volumes', 'Amazon FSx for Lustre', 'EC2 instance store'],
        why: 'Photos written once and read whole are objects, and Amazon S3 stores any number of them without a size to provision. EBS volumes have a fixed size that someone must grow and belong to one instance. FSx for Lustre is a high-performance file system for compute clusters with capacity that you choose, and instance store disappears with the instance.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-performance-ebs-volume-type',
    3,
    'Compare the required IOPS, throughput and latency with what each volume type can reach, then take the cheapest type that still reaches them.',
    [
      {
        key: 'gp3-provisioned',
        question:
          'An architect must choose a volume for the requirements below. Which choice meets them at the lowest cost?',
        code: plain(`Workload: order database on one EC2 instance (Nitro)
  Volume size needed      400 GiB
  Peak IOPS               11,000 (small random I/O)
  Peak throughput         350 MiB/s
  Latency                 single-digit milliseconds is acceptable
  Volume must be the boot volume as well`),
        correct: 'A `gp3` volume with additional IOPS and throughput provisioned',
        wrong: [
          'An `io2` volume with 11,000 Provisioned IOPS',
          'A `gp2` volume enlarged until its baseline reaches 11,000 IOPS',
          'An `st1` volume, which is optimized for high throughput',
        ],
        why: 'On `gp3`, IOPS and throughput are provisioned independently of size, and both targets are well inside its range, so a 400 GiB volume can be given exactly what the workload needs. `io2` also reaches the numbers but is the premium type for sub-millisecond, very high IOPS needs that are not required here. `gp2` ties IOPS to size at 3 IOPS per GiB, so it would need several terabytes of unused space. `st1` is an HDD type for large sequential I/O and cannot be a boot volume.',
      },
      {
        key: 'io2-extreme',
        difficulty: 4,
        question:
          'A trading database on a Nitro-based instance has the storage requirements below, and the data must survive an instance stop. Which storage meets all of them?',
        code: plain(`Sustained IOPS            120,000
Latency                   consistently below one millisecond
Volume durability         99.999 percent
Volume size               6 TiB`),
        correct: 'A Provisioned IOPS SSD `io2` volume (Block Express)',
        wrong: [
          'A General Purpose SSD `gp3` volume at its maximum IOPS',
          'A Provisioned IOPS SSD `io1` volume at its maximum IOPS',
          'NVMe instance store volumes in a RAID 0 array',
        ],
        why: 'Only `io2`, which is built on the Block Express architecture, reaches this many IOPS on a single volume with sub-millisecond latency and 99.999 percent durability. `gp3` tops out below the requirement and has lower durability, and `io1` stops at roughly half of it. Instance store is fast but its data does not persist when the instance stops, which the stem rules out.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-performance-hdd-volumes',
    3,
    'HDD volume types are measured in throughput for large sequential reads and writes, and they have limits on what they can be used for.',
    [
      {
        key: 'log-processing',
        question:
          'A log-processing fleet reads and writes multi-gigabyte files sequentially at about 400 MiB/s per volume. The data volumes are separate from the boot volumes, and small random I/O is rare. Which volume type meets the throughput at the lowest storage cost?',
        correct: 'Throughput Optimized HDD (`st1`)',
        wrong: ['Cold HDD (`sc1`)', 'General Purpose SSD (`gp3`)', 'Provisioned IOPS SSD (`io2`)'],
        why: '`st1` is the low-cost HDD type built for large sequential workloads such as log processing, and its throughput ceiling is above the requirement. `sc1` is cheaper still but its maximum throughput is below 400 MiB/s. Both SSD types can deliver the throughput, but they are priced for random IOPS that this workload does not use.',
      },
      {
        key: 'boot-volume',
        question:
          'To save money, a team plans to put the operating system and a large sequential data set of an analytics node on a single `st1` volume. What must change in the plan?',
        correct:
          'Boot from an SSD volume such as `gp3` and keep `st1` for the data, because HDD types cannot be boot volumes',
        wrong: [
          'Use `sc1` for the single volume, because it is the only HDD type that can hold an operating system',
          'Enable Multi-Attach on the `st1` volume so that the operating system and the data use separate attachments',
          'Nothing: `st1` is supported as a boot volume when the instance is built on the Nitro System',
        ],
        why: 'Neither HDD type (`st1`, `sc1`) is supported as a boot volume, so the operating system goes on an SSD volume and the sequential data stays on `st1`. `sc1` has the same restriction, Multi-Attach exists only for Provisioned IOPS SSD volumes and does not split one volume into two, and the instance generation does not lift the restriction.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-performance-instance-store',
    3,
    'Instance store is physically attached to the host: very fast, and gone when the instance stops, hibernates or terminates.',
    [
      {
        key: 'scratch',
        question:
          'A rendering job writes hundreds of gigabytes of intermediate frames that it can regenerate at any time, and it needs the highest IOPS and lowest latency available to one instance. Final output goes to Amazon S3. Which storage is best for the intermediate frames, measured by performance?',
        correct: 'NVMe instance store volumes on a storage-capable instance type',
        wrong: [
          'An Amazon EFS file system that uses Elastic throughput',
          'A Cold HDD (`sc1`) volume attached to the instance',
          'An S3 bucket mounted through an S3 File Gateway',
        ],
        why: 'Instance store disks sit in the host itself, which gives the lowest latency and very high IOPS, and losing them is acceptable because the frames can be regenerated. EFS adds a network hop and is built for sharing, `sc1` is the slowest volume type, and a file gateway is a hybrid bridge for on-premises clients, not fast scratch space.',
      },
      {
        key: 'stopped-nightly',
        difficulty: 4,
        question:
          'A reporting database keeps its data files on instance store volumes. To save money, operations now stop the instance every evening and start it in the morning, and each morning the data files are missing. Which change keeps the cost saving and the data?',
        correct:
          'Move the data files to an Amazon EBS volume, which persists while the instance is stopped',
        wrong: [
          'Hibernate the instance in the evening instead of stopping it, so the disks are preserved',
          'Enable termination protection on the instance, so the instance store is retained',
          'Choose a larger instance type whose instance store volumes are replicated across hosts',
        ],
        why: 'Instance store data survives a reboot but not a stop, hibernation or termination, because the instance may come back on a different host. An EBS volume is independent of the host and keeps its data while the instance is stopped. Hibernation loses instance store data too, termination protection only blocks the terminate call, and no instance type replicates its instance store.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-performance-efs-modes',
    3,
    'Separate the two settings: the performance mode is about latency per operation, the throughput mode is about how much data per second the file system may move and how you pay for it.',
    [
      {
        key: 'elastic',
        question:
          'A small EFS file system serves a content pipeline that is idle most of the day and then moves a lot of data for about an hour, at times nobody can predict. The summary below shows what happens during the busy hour. Which change fixes it with the least capacity planning?',
        code: plain(`File system: General Purpose performance mode, Bursting throughput
Size in Standard storage     60 GiB
BurstCreditBalance           falls to 0 twenty minutes into the busy hour
Throughput after that        drops to the small baseline for 60 GiB
Client errors                none, operations are just slow`),
        correct: 'Switch the file system to Elastic throughput',
        wrong: [
          'Switch the file system to the Max I/O performance mode',
          'Switch the file system to a One Zone file system type',
          'Store padding files so the baseline of Bursting throughput rises',
        ],
        why: 'With Bursting throughput the baseline grows with the amount stored, so a small file system runs out of burst credits. Elastic throughput scales up and down with the workload and needs no forecast, which suits short, unpredictable peaks. Max I/O is a performance mode with higher latency per operation and does not add throughput for this case, One Zone changes availability, and padding files is paying for storage to buy throughput.',
      },
      {
        key: 'provisioned',
        difficulty: 4,
        question:
          'A file system holds only 200 GiB, but an ingest service drives a well-measured, nearly constant throughput through it around the clock, far above what that amount of storage earns under Bursting throughput. According to the guidance for EFS throughput modes, which mode fits a known and steady requirement like this?',
        correct: 'Provisioned throughput, set to the measured requirement',
        wrong: [
          'Bursting throughput, because credits refill during quiet periods',
          'Elastic throughput, because it is meant for workloads that run near their peak',
          'Max I/O, because it removes the throughput limit of the file system',
        ],
        why: 'Provisioned throughput lets you fix a throughput level that does not depend on how much is stored, and it is the suggested mode when the requirement is known and the workload runs close to its peak most of the time. Bursting cannot help because there are no quiet periods to earn credits. Elastic is aimed at spiky workloads whose average is a small fraction of the peak, and Max I/O is a performance mode, not a throughput mode.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-performance-fsx-family',
    3,
    'Each FSx file system is a managed version of a product customers already run. Match the protocol and the features the workload relies on.',
    [
      {
        key: 'lustre',
        question:
          'A research group runs a Linux compute cluster for simulations. The input data set lives in an S3 bucket, and the jobs need a POSIX file system with sub-millisecond latency and very high parallel throughput while they run. Which storage is best, measured by performance?',
        correct: 'Amazon FSx for Lustre linked to the S3 bucket',
        wrong: [
          'Amazon EFS with Bursting throughput',
          'Amazon FSx for Windows File Server on SSD storage',
          'An S3 File Gateway in front of the bucket',
        ],
        why: 'FSx for Lustre is the parallel file system for high performance computing and machine learning: it is POSIX-compliant, delivers sub-millisecond latency with very high throughput, and can present the objects of a linked S3 bucket as files. EFS is a general shared file system with lower peak throughput, FSx for Windows speaks SMB, and a file gateway is for on-premises clients.',
      },
      {
        key: 'ontap',
        difficulty: 4,
        question:
          'A company runs NetApp storage on premises. The same volumes are read by Linux hosts over NFS and Windows hosts over SMB, some servers use iSCSI LUNs, and SnapMirror replicates everything to a second site. The company wants to move to AWS without changing these workflows. Which service fits?',
        correct: 'Amazon FSx for NetApp ONTAP',
        wrong: [
          'Amazon FSx for OpenZFS',
          'Amazon FSx for Windows File Server',
          'Amazon EFS with a Volume Gateway',
        ],
        why: 'FSx for NetApp ONTAP is managed ONTAP: one file system serves NFS, SMB and iSCSI, and it supports ONTAP features such as snapshots, clones and SnapMirror replication, so existing workflows continue. FSx for OpenZFS serves NFS only, FSx for Windows serves SMB only, and combining EFS with a gateway gives neither multiprotocol access to one volume nor SnapMirror.',
      },
      {
        key: 'openzfs',
        question:
          'A build farm uses on-premises ZFS file servers. Linux clients mount them over NFS, and the team depends on instant snapshots, clones of those snapshots for test runs, and built-in compression. Which managed service lets the team keep working this way with latencies well under a millisecond?',
        correct: 'Amazon FSx for OpenZFS',
        wrong: [
          'Amazon FSx for Lustre',
          'Amazon S3 Express One Zone',
          'Amazon FSx for Windows File Server',
        ],
        why: 'FSx for OpenZFS is the managed target for ZFS and other Linux file servers: NFS access with snapshots, clones and compression at very low latency. FSx for Lustre is a parallel file system for compute clusters without that ZFS feature set, S3 Express One Zone is object storage, and FSx for Windows File Server is for SMB clients.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-performance-s3-request-scaling',
    4,
    'Amazon S3 scales request rates per prefix, and scaling a prefix that suddenly becomes hot takes a little time.',
    [
      {
        key: 'single-prefix',
        question:
          'An ingestion service writes small objects to one bucket and receives the errors summarized below at peak. Which design change raises the write rate the bucket can sustain?',
        code: plain(`Bucket: telemetry-raw-123456789012
Key pattern      incoming/<timestamp>-<device>.json   (every key shares "incoming/")
Peak rate        about 9,000 PUT requests per second
Errors at peak   HTTP 503 Slow Down on a share of the PUT requests
Object size      2-4 KB`),
        correct:
          'Distribute the keys across several prefixes, for example by starting each key with a character taken from a hash of the device ID',
        wrong: [
          'Enable S3 Transfer Acceleration on the bucket and send the PUT requests to the accelerate endpoint',
          'Upload each object with multipart upload so that the parts are written in parallel',
          'Turn on S3 Versioning so that concurrent writes to the bucket no longer contend with each other',
        ],
        why: 'S3 supports a certain request rate per prefix and scales by partitioning prefixes, so writing everything under one prefix concentrates the load in one place. Spreading keys across several stable prefixes multiplies the rate the bucket can take. Transfer Acceleration shortens long network paths and does not change request-rate scaling, multipart upload is for large objects, and versioning has nothing to do with throughput.',
      },
      {
        key: 'hot-reads',
        difficulty: 5,
        question:
          'A bucket in one Region holds a few thousand product images. Users on four continents request the same images tens of thousands of times per second. The goals are the lowest latency for those users and fewer requests reaching Amazon S3. Which design is best by those two measures?',
        correct:
          'Serve the images through an Amazon CloudFront distribution that caches them at edge locations',
        wrong: [
          'Spread the image keys across many prefixes so that S3 scales the GET rate for each prefix',
          'Enable S3 Transfer Acceleration and have clients download from the accelerate endpoint',
          'Move the images to S3 Express One Zone so that each GET request is answered faster',
        ],
        why: 'The same objects are requested again and again, so a cache answers most requests near the user and they never reach S3: both goals at once. More prefixes would let S3 take the request rate, but every request would still travel to the Region. Transfer Acceleration speeds the path to the bucket without caching anything, and S3 Express One Zone is fast for compute in the same Availability Zone, not for users on other continents.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-performance-s3-transfer',
    3,
    'Name the bottleneck first: one huge object on one connection, a long network path to the bucket, or reading more of an object than is needed.',
    [
      {
        key: 'multipart',
        difficulty: 2,
        question:
          'Field teams upload 40 GB survey files to Amazon S3 over unreliable connections. Whenever the connection drops, the whole upload starts again from the beginning. Which S3 feature addresses this?',
        correct: 'Multipart upload, which sends the file in parts and retries only a failed part',
        wrong: [
          'Byte-range fetches, which request one range of an object at a time',
          'S3 Versioning, which keeps the partial upload as a previous version',
          'S3 Lifecycle rules, which resume uploads that have been idle',
        ],
        why: 'Multipart upload splits a large object into parts that upload independently and in parallel; after a network problem only the missing part is sent again. Byte-range fetches are the matching technique for downloads. Versioning stores complete objects only, and a lifecycle rule can abort incomplete multipart uploads but does not resume anything.',
      },
      {
        key: 'acceleration',
        question:
          'Customers on several continents upload large files into one central bucket in a single Region, and the company wants to keep exactly one bucket. Uploads from distant countries are slow even though the customers’ local connections are fast. Which change improves upload speed for them?',
        correct: 'Enable S3 Transfer Acceleration and upload through the accelerate endpoint',
        wrong: [
          'Put a CloudFront distribution with a long cache lifetime in front of the bucket',
          'Change the bucket’s storage class to S3 Express One Zone',
          'Add a gateway VPC endpoint for Amazon S3 in the bucket’s Region',
        ],
        why: 'Transfer Acceleration takes the upload in at a nearby edge location and carries it to the bucket over an optimized network path, which is exactly the long-distance, central-bucket case. Caching helps repeated downloads, not uploads of new files. S3 Express One Zone uses a different bucket type in one Availability Zone and does not shorten the path, and a VPC endpoint only serves clients inside that VPC.',
      },
      {
        key: 'byte-range',
        question:
          'An analysis tool on EC2 downloads 80 GB objects from a bucket in the same Region over a single connection, which takes too long. The instance has spare network bandwidth and CPU. Which technique shortens the download?',
        correct:
          'Parallel byte-range fetches that request different ranges of the object over several connections',
        wrong: [
          'S3 Transfer Acceleration, with the download sent through the accelerate endpoint',
          'A lifecycle rule that moves the objects to a storage class with faster retrieval',
          'S3 Versioning, with each connection downloading a different version of the object',
        ],
        why: 'A GET request can ask for a byte range, and several ranges fetched at once over separate connections add up to a higher aggregate throughput; a failed range is retried alone. Transfer Acceleration helps over long distances, not inside one Region. Storage classes for frequently read data do not differ in download throughput, and versions are whole objects, not pieces of one.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-performance-storage-gateway',
    4,
    'Ask what the on-premises system speaks (files, iSCSI volumes or tapes) and where the primary copy of the data must live.',
    [
      {
        key: 's3-file-gateway',
        difficulty: 3,
        question:
          'Design software in a factory writes files to an SMB share. The company wants the files stored as objects in Amazon S3 for later processing, while recently used files stay fast to open on site. Which hybrid storage solution fits?',
        correct: 'Amazon S3 File Gateway',
        wrong: [
          'Tape Gateway',
          'Volume Gateway with stored volumes',
          'Amazon EFS mounted over a VPN',
        ],
        why: 'S3 File Gateway presents NFS or SMB shares on premises, stores the files as S3 objects and keeps a local cache for low-latency access to recent data. Tape Gateway emulates a tape library for backup software, Volume Gateway presents iSCSI block volumes, and EFS over a VPN gives no local cache, does not produce S3 objects and is not for SMB clients.',
      },
      {
        key: 'tape',
        question:
          'A company backs up to a physical tape library with commercial backup software and ships tapes offsite. It wants to stop handling tapes but keep the backup software and its jobs unchanged, and archive at the lowest storage cost. Which solution fits?',
        correct: 'Tape Gateway, with virtual tapes archived to an S3 Glacier storage class',
        wrong: [
          'S3 File Gateway, with backups written to an SMB share',
          'Volume Gateway with cached volumes and EBS snapshots',
          'AWS DataSync tasks scheduled after each backup job',
        ],
        why: 'Tape Gateway appears to existing backup software as a virtual tape library over iSCSI, so jobs stay as they are, and ejected virtual tapes are archived in S3 Glacier Flexible Retrieval or S3 Glacier Deep Archive. A file share or block volumes would mean reconfiguring the backup software to a different target, and DataSync copies files; it is not a backup target.',
      },
      {
        key: 'stored-volumes',
        difficulty: 5,
        question:
          'On-premises application servers use iSCSI block volumes. Every read must be served from local disks at local speed, even when the internet link is down, and the company wants point-in-time copies in AWS that can be restored as EBS volumes after a disaster. Which solution meets both requirements?',
        correct: 'Volume Gateway with stored volumes',
        wrong: [
          'Volume Gateway with cached volumes',
          'S3 File Gateway with a large local cache',
          'Amazon FSx for NetApp ONTAP reached over AWS Direct Connect',
        ],
        why: 'With stored volumes the complete data set stays on premises and is backed up asynchronously to AWS as EBS snapshots, so all reads are local and the snapshots can become EBS volumes. Cached volumes keep the primary copy in Amazon S3 and only recent data locally, so some reads need the link. A file gateway offers file shares, not iSCSI volumes, and a file system in AWS makes every read depend on the connection.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-performance-datasync',
    3,
    'Moving existing data is a different job from giving on-premises applications ongoing access to cloud storage.',
    [
      {
        key: 'nfs-to-efs',
        question:
          'A team must move 60 TB from an on-premises NFS server to Amazon EFS over an existing AWS Direct Connect link. It wants to repeat the copy every night until cutover, sending only what changed, with the integrity of the data checked by the service. Which service is built for this?',
        correct: 'AWS DataSync',
        wrong: [
          'Amazon S3 File Gateway',
          'AWS Transfer Family',
          'Volume Gateway with cached volumes',
        ],
        why: 'DataSync is the online transfer service for file and object data: it copies between NFS or SMB storage and AWS storage services such as EFS, transfers only data that changed since the last run, and verifies integrity. A file gateway gives applications a share backed by S3, Transfer Family is a managed SFTP, FTPS and FTP endpoint for partners, and Volume Gateway serves iSCSI volumes.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-storage-performance-scaling-future',
    4,
    'Look for capacity that someone has to choose in advance. A design scales with future needs when that choice disappears or can be changed without an outage.',
    [
      {
        key: 'no-provisioning',
        question:
          'A startup cannot predict how much data it will hold in three years and wants storage that grows without anyone provisioning capacity. Which storage choices have that property?',
        right: [
          'Amazon S3 for user uploads, because a bucket has no size to set',
          'Amazon EFS for shared files, because it grows and shrinks as files are added and removed',
        ],
        wrong: [
          'Instance store volumes, because their size follows the amount of data written',
          'A Volume Gateway with stored volumes, because capacity is taken from Amazon S3',
          'An `st1` volume, because HDD volume types extend themselves when they fill up',
          'A `gp2` volume, because its size increases together with its IOPS',
        ],
        why: 'S3 buckets and EFS file systems are elastic: there is no capacity setting, and you pay for what is stored. Instance store size is fixed by the instance type. Stored volumes keep the full data set on on-premises disks, which someone must buy. EBS volumes of every type have a provisioned size that changes only when you modify the volume.',
      },
      {
        key: 'shared-content',
        difficulty: 5,
        question:
          'An architect is designing storage for the requirements below. Which design decisions meet them?',
        code: plain(`- 30 Linux web servers in three Availability Zones read and write the same content
- The design must keep working if one Availability Zone fails
- Data volume in two years: unknown
- Traffic: quiet for hours, then short bursts of heavy reads and writes
- Lowest latency per file operation is preferred`),
        right: [
          'A Regional Amazon EFS file system in the General Purpose performance mode',
          'Elastic throughput for the file system',
        ],
        wrong: [
          'An `io2` volume with Multi-Attach, attached to all 30 servers',
          'A One Zone EFS file system in the Max I/O performance mode',
          'Bursting throughput, so that throughput follows the amount stored',
          'One `gp3` volume per server, synchronized by a scheduled copy job',
        ],
        why: 'A Regional EFS file system stores data across Availability Zones, can be mounted by all servers and grows by itself; General Purpose has the lowest latency per operation, and Elastic throughput follows unpredictable bursts without planning. Multi-Attach works only inside one Availability Zone and for at most 16 instances. One Zone fails with its zone, and Max I/O has higher latencies. Bursting throughput would tie performance to an unknown data size, and copy jobs between volumes are not shared storage.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-storage-performance-ebs-characteristics',
    2,
    'Keep the relationships apart: what is tied to volume size, what is provisioned separately, and what only Provisioned IOPS volumes can do.',
    [
      {
        key: 'gp3-facts',
        question:
          'A team is moving its volumes from `gp2` to `gp3`. Which statements about `gp3` volumes are correct?',
        right: [
          'A baseline of IOPS and throughput is included whatever the size of the volume',
          'More IOPS and throughput can be provisioned without making the volume larger',
        ],
        wrong: [
          'Baseline IOPS rise by a fixed amount for every gibibyte added to the volume',
          'A volume can be attached to several instances at once with Multi-Attach',
          'The data on the volume is lost when the instance it is attached to stops',
          'A volume cannot be used as the boot volume of an instance',
        ],
        why: '`gp3` separates performance from size: every volume includes the same baseline, and extra IOPS or throughput is provisioned on its own. IOPS that grow with size describe `gp2`. Multi-Attach is limited to Provisioned IOPS SSD volumes, EBS data persists independently of the instance state, and General Purpose SSD volumes are the usual boot volumes.',
      },
      {
        key: 'multi-attach',
        difficulty: 4,
        question:
          'A clustered application needs one block volume attached to four EC2 instances at the same time. Which conditions must the design satisfy to use EBS Multi-Attach?',
        right: [
          'The volume is a Provisioned IOPS SSD volume (`io1` or `io2`)',
          'All four instances run in the same Availability Zone as the volume',
        ],
        wrong: [
          'The volume is a General Purpose SSD volume with extra IOPS provisioned',
          'The instances are spread over at least two Availability Zones',
          'Each instance formats the volume with its own standard file system',
          'The volume is restored from a snapshot before every additional attachment',
        ],
        why: 'Multi-Attach is available for Provisioned IOPS SSD volumes and only for Nitro-based instances in the volume’s own Availability Zone. It is not offered on General Purpose volumes and cannot span zones. Standard file systems such as XFS or ext4 are not designed for several writers, so the application or a clustered file system must coordinate access; separate formatting would destroy the data.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-storage-performance-hybrid-select',
    3,
    'One requirement is a copy job with a start and an end; the other is day-to-day access from on-premises applications.',
    [
      {
        key: 'copy-and-access',
        question:
          'A media company has two hybrid storage needs: (1) copy an existing 25 TB on-premises NFS archive into Amazon S3 on a schedule until it is complete, and (2) afterwards let on-premises editing workstations open and save the files in S3 through an SMB share with local caching. Which services cover these two needs?',
        right: ['AWS DataSync for the scheduled copy', 'Amazon S3 File Gateway for the SMB share'],
        wrong: [
          'Tape Gateway for the scheduled copy',
          'S3 Transfer Acceleration for the SMB share',
          'Amazon FSx for Lustre for the SMB share',
          'EBS Multi-Attach for the scheduled copy',
        ],
        why: 'DataSync moves existing file data to S3 with scheduling and incremental transfers. S3 File Gateway then gives on-premises clients an SMB share whose files are S3 objects, with a local cache. Tape Gateway is for backup software, Transfer Acceleration speeds S3 API transfers and offers no share, FSx for Lustre is a Linux file system for compute clusters, and Multi-Attach concerns EBS volumes inside AWS.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-storage-performance-s3-throughput',
    3,
    'Amazon S3 is a large distributed system: performance comes from many parallel requests, spread out, and from clients that retry.',
    [
      {
        key: 'large-objects',
        question:
          'A pipeline on EC2 writes 150 GB result files to a bucket in its own Region and later reads them back. Both directions use one connection per file and are too slow. Which techniques raise the throughput for these large objects?',
        right: [
          'Multipart upload with several parts sent in parallel',
          'Byte-range fetches that download several ranges in parallel',
        ],
        wrong: [
          'S3 Transfer Acceleration between the instances and the bucket',
          'A separate bucket for every result file',
          'S3 Versioning with each connection writing its own version',
          'A lifecycle rule that aborts incomplete multipart uploads',
        ],
        why: 'Large objects move faster when they are split: multipart upload sends parts concurrently, and byte-range fetches read ranges concurrently, so the instance’s bandwidth is used across many connections. Transfer Acceleration helps across long distances, not within a Region. Extra buckets and versioning do not parallelize one object, and the abort rule is housekeeping for failed uploads.',
      },
      {
        key: 'scaling-statements',
        difficulty: 4,
        question:
          'A team is preparing a bucket for a launch that will multiply its request rate within minutes. Which statements about how Amazon S3 scales request rates are correct?',
        right: [
          'Request capacity scales per prefix, so spreading keys over more prefixes raises the total rate',
          'While S3 scales for a prefix that just became busy, some requests may get 503 Slow Down and should be retried',
        ],
        wrong: [
          'A bucket has one fixed request rate that applies to all of its prefixes together',
          'The expected request rate must be provisioned on the bucket before the launch',
          'Only prefixes that end with a `/` character are scaled separately by S3',
          'Enabling Transfer Acceleration raises the request rate that each prefix supports',
        ],
        why: 'S3 scales automatically and per prefix, so more prefixes in use means more total capacity, but the scaling is gradual: a prefix that suddenly gets busy can return 503 Slow Down until it catches up, and clients should retry with backoff. There is nothing to provision, the slash has no special meaning for scaling, and Transfer Acceleration concerns the network path.',
      },
    ],
  ),
];

const computePerformance: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-compute-performance-instance-family',
    2,
    'Find the resource the workload runs out of first (CPU, memory, local disk I/O or a GPU) and pick the family built around it.',
    [
      {
        key: 'memory',
        difficulty: 1,
        question:
          'An in-memory analytics engine keeps its whole data set in RAM and needs far more memory per vCPU than a typical web server. Which EC2 instance category is designed for this?',
        correct: 'Memory optimized (for example the R family)',
        wrong: [
          'Compute optimized (for example the C family)',
          'Storage optimized (for example the I family)',
          'Burstable general purpose (the T family)',
        ],
        why: 'Memory optimized families such as R and X offer a high ratio of memory to vCPU for workloads that process large data sets in RAM. Compute optimized instances favor CPU per dollar, storage optimized instances favor fast local disks, and burstable instances suit workloads that are mostly idle and only occasionally need their full CPU.',
      },
      {
        key: 'cpu',
        question:
          'A media company runs video encoding workers that keep every vCPU busy for hours and use little memory or disk. Which instance category gives the best performance for the money for these workers?',
        correct: 'Compute optimized (for example the C family)',
        wrong: [
          'Memory optimized (for example the R family)',
          'Storage optimized (for example the D family)',
          'Burstable general purpose (the T family)',
        ],
        why: 'Compute optimized instances are built for compute-bound work such as encoding, batch processing and scientific modeling. Memory and storage optimized families charge for RAM or local disks that these workers would leave unused, and burstable instances are throttled to a baseline once their CPU credits are spent under sustained load.',
      },
      {
        key: 'metrics',
        difficulty: 3,
        question:
          'A caching tier runs on compute optimized instances. Based on the two-week summary below, which change is the best fit for the workload at similar cost?',
        code: plain(`Fleet: 6 x compute optimized, 8 vCPU / 16 GiB each
  CPU utilization (average / peak)      18% / 31%
  Memory in use (average / peak)        91% / 98%
  Swap activity                         frequent at peak
  Disk IOPS and network                 well below instance limits
  Evictions from the cache              rising every day`),
        correct: 'Move to memory optimized instances with fewer vCPUs and more memory per instance',
        wrong: [
          'Move to larger compute optimized instances with twice the vCPUs per instance',
          'Move to storage optimized instances so that swap is served from NVMe disks',
          'Add a cluster placement group so that the cache nodes exchange data faster',
        ],
        why: 'Memory is exhausted while CPU sits mostly idle, so the workload is on the wrong family: memory optimized instances give more RAM for each vCPU paid for. Bigger compute optimized instances add memory only by adding CPU that is not needed. Faster swap treats the symptom, and a placement group improves network latency, which is not the constraint.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-burstable',
    3,
    'A burstable instance earns CPU credits while it runs below its baseline and spends them above it.',
    [
      {
        key: 'credits-exhausted',
        question:
          'An API server on a burstable T instance is fast in the morning and slow from midday on. Based on the metrics below, which change gives consistent performance?',
        code: plain(`Instance: burstable general purpose (T family), standard credit mode
  CPU demand from the application     60-70% all day, every day
  CPUCreditBalance                    declines all morning, reaches 0 around 12:00
  CPU utilization after 12:00         flat at the instance baseline
  Memory, disk, network               no pressure`),
        correct:
          'Move the server to a fixed-performance general purpose instance such as the M family',
        wrong: [
          'Move the server to a memory optimized instance of the same size',
          'Attach a `gp3` volume with more provisioned IOPS to the instance',
          'Place the instance in a spread placement group',
        ],
        why: 'A burstable instance delivers a baseline of CPU and can exceed it only while it has credits. This server needs well above the baseline all day, so the balance runs out and it is held to the baseline. A fixed-performance instance provides its full CPU all the time. More memory, faster disks or a placement group do not address a CPU limit.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-service-recognition',
    1,
    'One service schedules queued jobs onto compute it provisions for you; the other runs the open-source big data frameworks as managed clusters.',
    [
      {
        key: 'batch',
        question:
          'Which AWS service takes jobs that you submit to a queue, provisions the right amount of compute for them, and runs each job as a container until it finishes?',
        correct: 'AWS Batch',
        wrong: ['Amazon EMR', 'AWS Auto Scaling', 'Amazon EC2 Auto Scaling'],
        why: 'AWS Batch is built from job definitions, job queues and compute environments: it places queued jobs onto EC2, Spot or Fargate capacity that it manages. Amazon EMR runs big data frameworks, and the two Auto Scaling services adjust capacity for applications but do not queue or run jobs.',
      },
      {
        key: 'emr',
        difficulty: 2,
        question:
          'A data team wants to run Apache Spark and Hive on a managed cluster platform instead of installing and patching the frameworks on its own servers. Which service provides this?',
        correct: 'Amazon EMR',
        wrong: ['AWS Batch', 'AWS Fargate', 'AWS Lambda'],
        why: 'Amazon EMR is the managed platform for big data frameworks such as Spark, Hive and Hadoop, on clusters that it provisions and configures. AWS Batch runs arbitrary containerized jobs but does not provide those frameworks, Fargate is serverless compute for containers, and Lambda runs short functions.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-compute-choice',
    4,
    'Use the constraints to eliminate: how long one unit of work runs, who should manage servers, and which tools the team already uses.',
    [
      {
        key: 'long-job',
        difficulty: 3,
        question:
          'Every night a company runs about 200 independent container jobs; each takes three to five hours. The team wants the jobs queued and prioritized, and it does not want to manage servers. Which design fits with the least operational overhead?',
        correct: 'AWS Batch with a Fargate compute environment',
        wrong: [
          'One AWS Lambda function invocation for each job',
          'An Amazon EMR cluster with one step for each job',
          'An EC2 Auto Scaling group with a cron entry on each instance',
        ],
        why: 'AWS Batch queues and prioritizes jobs and, with Fargate, runs each one without any instances to manage; Batch itself sets no upper limit on how long a job runs. A Lambda invocation has a maximum duration far shorter than these jobs. EMR is for big data frameworks, not arbitrary containers, and a self-built fleet with cron leaves queueing, retries and scaling to the team.',
      },
      {
        key: 'spark',
        question:
          'A team has existing Apache Spark jobs that process several hundred terabytes in Amazon S3 each day. The jobs can tolerate losing some worker nodes mid-run. The goal is a managed platform for Spark at the lowest compute cost. Which design fits?',
        correct:
          'Amazon EMR with On-Demand primary and core nodes and Spot Instances for task nodes',
        wrong: [
          'Amazon EMR with Spot Instances for the primary, core and task nodes',
          'AWS Lambda functions that each process one S3 object',
          'AWS Batch on Fargate with one container for each Spark stage',
        ],
        why: 'EMR runs Spark as a managed service, and task nodes only run tasks and store no HDFS data, so they are the safe place for cheap Spot capacity. Losing a Spot primary node ends the cluster, and losing core nodes can lose HDFS data. Rewriting Spark jobs as functions or as hand-built containers discards the existing code and the framework.',
      },
      {
        key: 'ecs-fargate',
        question:
          'A four-person team will run a dozen containerized services that listen for requests around the clock. Nobody on the team has Kubernetes experience, and the team does not want to patch or scale container hosts. Which option meets the requirements with the least operational overhead?',
        correct: 'Amazon ECS with the Fargate launch type',
        wrong: [
          'Amazon EKS with self-managed nodes',
          'Amazon ECS on EC2 instances in an Auto Scaling group',
          'Amazon EMR with one cluster for each service',
        ],
        why: 'ECS is the AWS-native orchestrator with little to learn, and Fargate runs each task without hosts to patch or scale: the team sizes CPU and memory per task. EKS adds Kubernetes, which the team neither knows nor needs, plus nodes to manage. ECS on EC2 works but leaves the instances to the team, and EMR is a big data platform.',
      },
      {
        key: 'eks',
        question:
          'A company runs its services on Kubernetes in its own data center, with Helm charts, custom controllers and community tooling. It wants to move to AWS without rewriting deployment tooling and without operating the Kubernetes control plane itself. Which service fits?',
        correct: 'Amazon EKS',
        wrong: [
          'Amazon ECS on AWS Fargate',
          'AWS Batch on Amazon EC2',
          'AWS Lambda with container images',
        ],
        why: 'Amazon EKS provides a managed Kubernetes control plane, so Kubernetes-compatible applications and community tooling keep working without refactoring. Amazon ECS is a different orchestrator with its own task definitions, so the charts and controllers would have to be replaced. Batch and Lambda are not platforms for long-running Kubernetes workloads.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-scaling-policy',
    3,
    'Decide whether the load is known in advance by the clock, repeats in a pattern that can be forecast, or can only be followed as it happens.',
    [
      {
        key: 'target-tracking',
        difficulty: 2,
        question:
          'A web fleet in an Auto Scaling group should hold average CPU utilization near 50 percent as traffic rises and falls unpredictably. The team wants the policy that needs the least configuration. Which policy type fits?',
        correct: 'A target tracking scaling policy on average CPU utilization',
        wrong: [
          'A scheduled action for each hour of the day',
          'A simple scaling policy with a long cooldown',
          'A predictive scaling policy in forecast-only mode',
        ],
        why: 'Target tracking keeps a metric at a target value and works out the adjustments itself, creating and managing the CloudWatch alarms it needs; it is the recommended starting point. Scheduled actions follow the clock, not the load. Simple scaling waits out a cooldown after every step, and forecast-only mode produces forecasts without changing capacity.',
      },
      {
        key: 'scheduled',
        question:
          'A ticketing application is quiet except when sales open: every Friday at 10:00 traffic jumps tenfold within seconds, and instances take four minutes to become ready. The time of the jump is always known. Which approach has capacity ready when the jump arrives?',
        correct:
          'A scheduled action that raises the desired capacity shortly before 10:00 on Fridays',
        wrong: [
          'A target tracking policy on CPU with a lower target value',
          'A step scaling policy with a larger adjustment for higher CPU',
          'A lifecycle hook that holds new instances in a wait state',
        ],
        why: 'When the time of a load change is known, a scheduled action sets capacity ahead of it, so the instances are in service before the first request. Target tracking and step scaling react only after the metric has risen, which is four minutes too late here. A lifecycle hook pauses an instance during launch or termination and adds delay.',
      },
      {
        key: 'step',
        difficulty: 4,
        question:
          'An operations team wants explicit control over how its Auto Scaling group reacts: add one instance when average CPU is between 60 and 80 percent, but add four at once when it is above 80 percent, without waiting for a cooldown between adjustments. Which policy type matches?',
        correct: 'A step scaling policy with two step adjustments',
        wrong: [
          'A simple scaling policy with two CloudWatch alarms',
          'A target tracking policy with a target of 60 percent',
          'A scheduled action with two recurrence rules',
        ],
        why: 'Step scaling varies the size of the adjustment with the size of the alarm breach and can keep responding while an earlier activity is in progress. Simple scaling makes one adjustment and then waits for the cooldown. Target tracking decides the adjustment itself, so the team cannot dictate one versus four, and scheduled actions ignore the metric.',
      },
      {
        key: 'predictive',
        difficulty: 5,
        question:
          'A fleet’s load follows a daily cycle that has repeated for months, although the peak drifts earlier or later from week to week. Instances need ten minutes to initialize, so reactive scaling always lags the morning ramp. The team wants capacity ahead of the ramp with no schedules to maintain, and capacity must still come down when load falls. Which design meets all of this?',
        correct:
          'A predictive scaling policy together with a target tracking policy on the same group',
        wrong: [
          'A predictive scaling policy alone, set to forecast and scale',
          'Scheduled actions for the ramp, adjusted each week, with target tracking',
          'A target tracking policy alone, with a lower target value',
        ],
        why: 'Predictive scaling forecasts cyclical load from history and launches capacity ahead of it, which suits long initialization, and nobody maintains a schedule. It only adds capacity, so a dynamic policy is needed alongside it to scale in and to handle surprises. Scheduled actions would need editing as the peak drifts, and target tracking alone still reacts ten minutes late, at the cost of extra idle capacity if the target is lowered.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-scaling-metric',
    4,
    'A good scaling metric rises when the tier is short of capacity and falls in proportion as instances are added.',
    [
      {
        key: 'request-count',
        difficulty: 3,
        question:
          'Web servers behind an Application Load Balancer spend most of each request waiting on downstream calls. Based on the peak-hour summary below, which metric should the target tracking policy of the Auto Scaling group use?',
        code: plain(`Peak hour, group of 8 instances
  Average CPU utilization          22%   (scale-out threshold was never reached)
  Requests per instance            about 1,900 per minute and rising
  Response time at the ALB         climbing from 180 ms to 2.4 s
  Worker threads busy              100% on every instance`),
        correct: 'The request count per target of the load balancer’s target group',
        wrong: [
          'The average CPU utilization of the group, with a higher target value',
          'The total request count of the load balancer across all targets',
          'The number of healthy hosts in the load balancer’s target group',
        ],
        why: 'The servers are limited by concurrent requests, not CPU, so CPU never signals the shortage. Requests per target rises with load and falls as instances are added, which is what target tracking needs. A higher CPU target scales even less. The load balancer’s total request count does not change when capacity is added, and the healthy host count measures capacity, not demand.',
      },
      {
        key: 'queue-backlog',
        question:
          'Worker instances in an Auto Scaling group poll an Amazon SQS queue. Their CPU is steady, yet during campaigns the queue grows for hours. The team wants target tracking to hold the delay per message roughly constant. Which metric should it track?',
        correct:
          'A custom backlog-per-instance metric: messages in the queue divided by instances in service',
        wrong: [
          'The queue’s `ApproximateNumberOfMessagesVisible` metric with a fixed target',
          'The average CPU utilization of the worker instances',
          'The `NumberOfMessagesSent` metric of the queue',
        ],
        why: 'Backlog per instance relates the work waiting to the capacity available, so it moves in proportion as instances are added, and its target can be derived from the acceptable delay. The raw queue length ignores how many workers exist, so it does not suit target tracking. CPU is flat for these workers, and the send rate says nothing about what is still waiting.',
      },
      {
        key: 'backlog-target',
        difficulty: 5,
        question:
          'A worker fleet scales on backlog per instance. One instance takes 0.4 seconds on average to process a message, and the business accepts that a message waits up to 120 seconds in the queue. Which target value for backlog per instance matches this requirement?',
        correct: '300 messages per instance',
        wrong: [
          '48 messages per instance',
          '120 messages per instance',
          '750 messages per instance',
        ],
        why: 'The target is the acceptable delay divided by the average processing time per message: 120 / 0.4 = 300. An instance with 300 messages waiting needs about 120 seconds to work through them. 48 is the product of the two numbers, 120 confuses seconds with messages, and 750 would let messages wait about five minutes.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-decoupling',
    3,
    'Put something between the components that can absorb a difference in speed, then let each side scale on its own signal.',
    [
      {
        key: 'queue-buffer',
        question:
          'A web tier calls an image-processing tier synchronously. During upload spikes the processing tier saturates, the calls time out and uploads are lost, even though the web tier itself has spare capacity. Which change lets the two tiers scale independently without losing work?',
        correct:
          'Have the web tier put a message on an Amazon SQS queue and let workers consume it at their own pace',
        wrong: [
          'Put both tiers in one Auto Scaling group so that they always scale together',
          'Raise the timeout of the synchronous call so that the web tier waits longer',
          'Move the processing tier to larger instances in a cluster placement group',
        ],
        why: 'A queue between the tiers buffers the spike: the web tier finishes its request as soon as the message is stored, and the workers scale on the backlog. One shared group forces both tiers to the size of the slower one. Longer timeouts keep connections open and still fail at higher load, and bigger instances raise the ceiling without removing the coupling.',
      },
      {
        key: 'fan-out',
        difficulty: 4,
        question:
          'When an order is placed, three services must react: billing, shipping and analytics. Each processes at a different speed and must scale on its own load, and a slow or failed consumer must not delay the others or lose the event. Which design meets these requirements?',
        correct:
          'Publish the order event to an Amazon SNS topic with one subscribed Amazon SQS queue for each service',
        wrong: [
          'Send the order event to a single Amazon SQS queue that all three services poll',
          'Have the order service call the three services one after another over HTTP',
          'Publish the order event to an Amazon SNS topic that calls each service’s HTTP endpoint directly',
        ],
        why: 'A topic that fans out to one queue per consumer gives every service its own copy of the event and its own buffer, so each scales on its own queue and a slow one affects nobody else. With one shared queue each message is processed by only one of the pollers. Chained HTTP calls couple the services, and direct HTTP subscriptions have no queue to hold events while a consumer is slow or down.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-lambda-sizing',
    3,
    'The memory setting of a function is also its CPU setting: more memory brings proportionally more CPU, and cost depends on memory multiplied by duration.',
    [
      {
        key: 'what-memory-controls',
        difficulty: 2,
        question:
          'A team raises the memory setting of an AWS Lambda function although the function was not close to its memory limit. Which other resource does the function receive more of as a result?',
        correct: 'CPU, which is allocated in proportion to the configured memory',
        wrong: [
          'Concurrency, which is allocated in proportion to the configured memory',
          'Timeout, which is extended in proportion to the configured memory',
          'Ephemeral storage, which grows in proportion to the configured memory',
        ],
        why: 'Lambda has no separate CPU setting: the amount of CPU available to a function grows in proportion to its memory setting. Concurrency, the timeout and ephemeral storage are separate settings that do not change when memory is raised.',
      },
      {
        key: 'cpu-bound',
        question:
          'A Lambda function resizes images. It is configured with 512 MB, uses at most 190 MB, and takes about nine seconds per image, almost all of it in CPU-bound code. The team wants it faster without changing code. Which change is the most direct?',
        correct: 'Increase the memory setting, because the function then also gets more CPU',
        wrong: [
          'Configure provisioned concurrency, because it adds CPU to each execution environment',
          'Increase the timeout, because the function then runs at a higher priority',
          'Decrease the memory setting toward 190 MB, because unused memory slows the function',
        ],
        why: 'CPU scales with the memory setting, so a CPU-bound function gets faster when memory is raised even though it does not need the memory itself. Provisioned concurrency removes cold starts and does not change the CPU of an environment. The timeout only limits how long an invocation may run, and less memory would mean less CPU and a slower function.',
      },
      {
        key: 'power-table',
        difficulty: 4,
        question:
          'A team measured a function at four memory settings. Compute cost is proportional to memory multiplied by duration (shown as illustrative units). The requirement is a duration of at most 600 ms at the lowest cost. Which setting should the architect choose?',
        code: plain(`Memory     Average duration    Cost per invocation (illustrative units)
 512 MB    2,300 ms            1.15
1024 MB    1,150 ms            1.15
2048 MB      540 ms            1.08
4096 MB      510 ms            2.04`),
        correct: '2048 MB',
        wrong: ['512 MB', '1024 MB', '4096 MB'],
        why: 'Only the two largest settings meet the 600 ms requirement, and of those 2048 MB is the cheaper: the function got so much faster with more CPU that the higher memory rate is paid back. At 4096 MB the duration barely improves, so the cost nearly doubles. The two smaller settings cost about the same as 2048 MB but miss the duration requirement.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-placement-groups',
    3,
    'Placement groups control how instances are positioned on the underlying hardware: packed together for network speed, or kept apart to limit correlated failures.',
    [
      {
        key: 'cluster',
        question:
          'A tightly coupled simulation exchanges messages between 40 nodes continuously, and its run time depends on the lowest network latency and highest throughput between nodes. Which placement strategy is best, measured by network performance?',
        correct: 'A cluster placement group in one Availability Zone',
        wrong: [
          'A spread placement group across three Availability Zones',
          'A partition placement group with seven partitions',
          'No placement group, with instances in three Availability Zones',
        ],
        why: 'A cluster placement group packs instances close together inside a single Availability Zone, which gives the low latency and high throughput that tightly coupled node-to-node communication needs. Spread and partition groups deliberately separate instances onto distinct hardware to reduce correlated failures, at no benefit to network latency.',
      },
      {
        key: 'partition',
        difficulty: 4,
        question:
          'A team will run a 60-node distributed data store that keeps three replicas of each piece of data and is rack-aware. A hardware fault must never take out more than one replica group, and the nodes are spread over two Availability Zones. Which placement strategy fits?',
        correct: 'A partition placement group, with replicas mapped to different partitions',
        wrong: [
          'A spread placement group that contains all 60 nodes',
          'A cluster placement group in each Availability Zone',
          'A spread placement group for each replica group of three nodes',
        ],
        why: 'A partition placement group divides instances into partitions that share no racks with each other, and a rack-aware data store can place replicas in different partitions; it scales to large fleets. A spread group allows only seven running instances per Availability Zone, far fewer than 60. A cluster group packs nodes together, which raises correlated failure risk, and twenty separate spread groups do not keep different groups apart from each other.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-edge-compute',
    3,
    'Two kinds of code can run with a CloudFront distribution: a very light one for simple request and response manipulation at huge scale, and a full function runtime.',
    [
      {
        key: 'cloudfront-functions',
        difficulty: 2,
        question:
          'A site must normalize a header and rewrite the URL on every viewer request, for millions of requests per second, in well under a millisecond and with no network calls. Which edge compute option is designed for this?',
        correct: 'CloudFront Functions',
        wrong: [
          'Lambda@Edge',
          'AWS Lambda behind Amazon API Gateway',
          'AWS Fargate tasks in each Region',
        ],
        why: 'CloudFront Functions are lightweight JavaScript functions for viewer request and viewer response events, built for sub-millisecond work at very high request rates. Lambda@Edge is more capable but heavier and scales to fewer requests per second. Regional Lambda functions or Fargate tasks are not at the edge, so every request would travel to a Region first.',
      },
      {
        key: 'lambda-at-edge',
        question:
          'Before CloudFront forwards a request to the origin, custom code must read the request body and call an external authorization service over the network, which can take a few hundred milliseconds. Which edge compute option supports this?',
        correct: 'Lambda@Edge on the origin request event',
        wrong: [
          'CloudFront Functions on the viewer request event',
          'CloudFront Functions on the origin request event',
          'A cache policy with a longer minimum TTL',
        ],
        why: 'Lambda@Edge runs Node.js or Python functions that can access the request body, call other services over the network and run for much longer than a millisecond, and it supports origin-facing events. CloudFront Functions handle only viewer events, cannot read the body and are limited to sub-millisecond work. A cache policy runs no code.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-warm-pools-hooks',
    3,
    'One feature keeps prepared instances waiting so that scale-out is quick; the other pauses an instance so that your own action can finish.',
    [
      {
        key: 'warm-pool',
        question:
          'Instances of an application need eight minutes of installation and cache loading before they can serve traffic, so scale-out is too slow for sudden peaks. The team wants much faster scale-out without paying for running instances that sit idle. Which Auto Scaling feature fits?',
        correct: 'A warm pool of pre-initialized instances kept in the stopped state',
        wrong: [
          'A higher minimum capacity for the Auto Scaling group',
          'A launch lifecycle hook with a longer heartbeat timeout',
          'A longer default instance warmup for the group',
        ],
        why: 'A warm pool holds instances that have already been initialized; kept stopped, they cost far less than running ones and enter service quickly when the group scales out. A higher minimum also works but pays for running idle instances, which the stem rules out. A lifecycle hook and a longer warmup only tell Auto Scaling to wait; neither makes an instance ready sooner.',
      },
      {
        key: 'termination-hook',
        question:
          'During scale-in, instances are terminated before they have uploaded their last log files and finished in-flight jobs. Which Auto Scaling feature gives each instance time to complete these actions before it is terminated?',
        correct: 'A lifecycle hook on instance termination',
        wrong: [
          'A warm pool with instances in the hibernated state',
          'A scheduled action that sets the minimum capacity',
          'A step scaling policy with a smaller scale-in step',
        ],
        why: 'A termination lifecycle hook puts the instance into a wait state so that custom actions, such as uploading logs or draining work, can finish before termination continues. A warm pool concerns instances waiting to enter service. Scheduled actions and smaller scale-in steps change how many instances are removed, not what happens to each one on the way out.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-performance-global-infrastructure',
    2,
    'AWS infrastructure also extends beyond Regions: into metropolitan areas, into telecom networks and into your own building.',
    [
      {
        key: 'local-zone',
        question:
          'A game studio needs to run EC2 instances close to players in a large city that is far from the nearest AWS Region, to cut network latency for a real-time workload that cannot be cached. Which part of the AWS infrastructure is intended for this?',
        correct: 'An AWS Local Zone near the city',
        wrong: [
          'An Amazon CloudFront edge location near the city',
          'An additional Availability Zone in the parent Region',
          'A cluster placement group in the parent Region',
        ],
        why: 'Local Zones place compute, storage and other selected services close to large population and industry centers, as an extension of a Region. A CloudFront edge location caches content and runs small edge functions but not EC2 instances. Another Availability Zone or a placement group inside the distant Region does not shorten the distance to the players.',
      },
      {
        key: 'outposts',
        difficulty: 3,
        question:
          'A factory must process sensor data on site because the machines need responses within a few milliseconds and the data may not leave the building before it is filtered. The company wants to use the same AWS APIs and tools as in its Region. Which option fits?',
        correct: 'AWS Outposts installed at the factory',
        wrong: [
          'An AWS Local Zone in the nearest large city',
          'AWS Wavelength in a telecommunications provider’s network',
          'Lambda@Edge functions on a CloudFront distribution',
        ],
        why: 'AWS Outposts extends AWS infrastructure, services, APIs and tools to the customer’s own premises, so processing happens in the building. A Local Zone is AWS-operated infrastructure in a metropolitan area, and Wavelength places compute at the edge of carrier networks for mobile devices; in both cases the data leaves the site. Lambda@Edge handles CloudFront requests.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-performance-autoscaling-facts',
    3,
    'Recall what each policy type does by itself and what it leaves to you or to another policy.',
    [
      {
        key: 'target-tracking',
        question:
          'An architect documents how the target tracking policies of an Auto Scaling group behave. Which statements are correct?',
        right: [
          'The policy creates and manages the CloudWatch alarms that it needs',
          'The tracked metric should change in proportion to the number of instances',
        ],
        wrong: [
          'After each adjustment the policy waits for the default cooldown before adding capacity',
          'Capacity is removed as quickly as it is added so that cost stays minimal',
          'Only the average CPU utilization of the group can be used as the metric',
          'The team must define the size of each scaling adjustment in advance',
        ],
        why: 'Target tracking owns its alarms and calculates adjustments itself, and it only works with a metric that rises and falls in proportion to capacity. The cooldown belongs to simple scaling; target tracking can scale out again immediately. It scales in more gradually than it scales out to protect availability, and it supports several predefined metrics as well as custom ones.',
      },
      {
        key: 'predictive',
        difficulty: 4,
        question:
          'A team evaluates predictive scaling for a fleet with a strong daily traffic cycle. Which statements about predictive scaling are correct?',
        right: [
          'It can first run in forecast-only mode, so the forecast is reviewed before it changes capacity',
          'It increases capacity ahead of forecast load but does not scale in to remove capacity',
        ],
        wrong: [
          'It replaces dynamic scaling policies, which must be deleted from the group first',
          'It produces a useful forecast for a group that was created a few minutes ago',
          'It reacts to unexpected spikes faster than a target tracking policy does',
          'It requires a scheduled action for every forecast hour of the day',
        ],
        why: 'Predictive scaling learns from the history of the group, can be evaluated in forecast-only mode, and launches capacity before the forecast load arrives; it does not remove capacity, which is why it is combined with a dynamic policy. It needs at least a day of history, it cannot anticipate a spike that is not in the pattern, and it creates no scheduled actions.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-performance-decouple-select',
    4,
    'Look for the pair: a buffer that separates the components, and a scaling signal or size that belongs to the component behind the buffer.',
    [
      {
        key: 'order-pipeline',
        question:
          'Front-end servers and report-generating workers currently share one Auto Scaling group that scales on CPU, so a surge of report requests slows page loads. Which changes let each component scale on its own load?',
        right: [
          'Send report requests through an Amazon SQS queue to a separate group of workers',
          'Scale the worker group on the queue backlog per instance',
        ],
        wrong: [
          'Enable sticky sessions on the load balancer for the shared group',
          'Double the instance size of the shared group and keep the CPU policy',
          'Have the front end call the workers synchronously through an internal load balancer',
          'Add a scheduled action that restarts the workers during the surge',
        ],
        why: 'Separating the workers behind a queue removes the shared fate, and the backlog per instance is the signal that reflects how much report work is waiting, so the front end can keep scaling on its own metric. Sticky sessions and bigger instances keep both workloads on the same servers. A synchronous call still makes page loads wait on reports, and restarting workers loses work.',
      },
      {
        key: 'serverless-uploads',
        difficulty: 5,
        question:
          'An architect designs the processing of uploaded documents for the requirements below. Which decisions meet them?',
        code: plain(`- Uploads arrive in bursts of thousands within a minute, then nothing for hours
- Each document takes 20-40 seconds of CPU-bound conversion
- No request may be lost when a burst exceeds processing capacity
- Nothing should run, or be paid for, while there are no uploads
- No servers or clusters to manage`),
        right: [
          'Queue an event for each upload in Amazon SQS and process the queue with an AWS Lambda function',
          'Choose the function’s memory setting from measurements, because CPU grows with memory',
        ],
        wrong: [
          'Run the conversion on an EC2 Auto Scaling group with a minimum of two instances',
          'Run the conversion in CloudFront Functions on the viewer request event',
          'Keep an Amazon EMR cluster running to convert documents as they arrive',
          'Use a cluster placement group so that conversions start without delay',
        ],
        why: 'A queue holds the burst so nothing is lost, and Lambda consumes it with no servers and no cost when idle; each conversion fits comfortably inside one invocation. Because the work is CPU-bound, the memory setting decides its speed and should be measured. An always-on group or EMR cluster costs money while idle and needs managing, CloudFront Functions are limited to sub-millisecond request manipulation, and placement groups concern network proximity.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-performance-service-select',
    2,
    'Sort the options by who manages the servers, then by what the unit of work looks like.',
    [
      {
        key: 'serverless',
        question:
          'A team wants compute for which it never chooses, patches or scales EC2 instances. Which options have that property?',
        right: ['AWS Lambda functions', 'Amazon ECS tasks on AWS Fargate'],
        wrong: [
          'Amazon ECS tasks on EC2 instances',
          'An EC2 Auto Scaling group with a launch template',
          'Amazon EMR running on Amazon EC2',
          'Amazon EKS with self-managed nodes',
        ],
        why: 'Lambda and Fargate are serverless: you supply a function or a container with a CPU and memory size, and AWS runs it without instances for you to manage. ECS on EC2, an Auto Scaling group, EMR on EC2 and self-managed EKS nodes all run on instances that the team selects and maintains.',
      },
      {
        key: 'batch-spot',
        difficulty: 4,
        question:
          'A genomics team must run 10,000 independent container jobs. Each takes about two hours, can be restarted if interrupted, and has no deadline tighter than a week. The goals are the lowest compute cost and no job scheduler to build. Which choices fit?',
        right: [
          'Submit the jobs to AWS Batch, for example as an array job',
          'Use Spot capacity in the Batch compute environment',
        ],
        wrong: [
          'Invoke one AWS Lambda function for each job',
          'Run the jobs on On-Demand Instances in a cluster placement group',
          'Start an Amazon EMR cluster and submit each job as a Hive query',
          'Run each job on its own Dedicated Host for consistent performance',
        ],
        why: 'AWS Batch queues and schedules the jobs, and an array job submits many related jobs at once. Because the jobs are restartable and have a loose deadline, Spot capacity gives the lowest cost. A two-hour job exceeds what one Lambda invocation may run, On-Demand capacity and Dedicated Hosts cost more without a need for them, and Hive on EMR is for SQL over big data, not arbitrary containers.',
      },
    ],
  ),
];

const databasePerformance: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-database-performance-type-recognition',
    1,
    'Listen for the access pattern: joins and transactions across tables, lookups by key, or data that lives in memory for speed.',
    [
      {
        key: 'relational',
        question:
          'An application stores customers, orders and invoices in related tables, joins them in SQL queries, and updates several tables in one transaction. Which type of database does this describe?',
        correct: 'A relational database, such as Amazon Aurora or Amazon RDS',
        wrong: [
          'A key-value database, such as Amazon DynamoDB',
          'An in-memory cache, such as Amazon ElastiCache',
          'A graph database, such as Amazon Neptune',
        ],
        why: 'Related tables, SQL joins and multi-table transactions are the defining features of a relational database, which Amazon RDS and Amazon Aurora provide. A key-value database retrieves items by key and avoids joins, an in-memory cache holds copies of data for fast reads, and a graph database is built to traverse relationships between entities.',
      },
      {
        key: 'in-memory',
        question:
          'A web application wants to keep the results of expensive queries in RAM so that repeated requests are answered in well under a millisecond without touching the database. Which type of data store is this?',
        correct: 'An in-memory cache, such as Amazon ElastiCache',
        wrong: [
          'A data warehouse, such as Amazon Redshift',
          'A document database, such as Amazon DocumentDB',
          'A relational read replica, such as an Aurora Replica',
        ],
        why: 'An in-memory cache keeps data in RAM in front of a slower store; Amazon ElastiCache provides one as a managed service. A data warehouse answers analytical queries over large history, a document database stores JSON-like documents on disk, and a read replica still executes every query against the database engine.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-type-choice',
    3,
    'Write down the access patterns first. Joins, ad hoc SQL and transactions across entities point one way; known key lookups at very high scale point the other.',
    [
      {
        key: 'key-value',
        difficulty: 2,
        question:
          'A game stores one profile per player and always reads or writes it by player ID. Traffic can grow from hundreds to millions of requests per second, responses must stay in single-digit milliseconds, and the team wants no servers or capacity to manage. Which database fits?',
        correct: 'Amazon DynamoDB',
        wrong: ['Amazon RDS for MySQL', 'Amazon Redshift', 'Amazon Neptune'],
        why: 'Access by a single key at any scale with consistent single-digit millisecond latency and nothing to operate is the profile of DynamoDB. RDS for MySQL is a relational instance that the team sizes and that has a scaling ceiling for writes, Redshift is an analytical warehouse, and Neptune is for relationship-heavy graph queries.',
      },
      {
        key: 'relational-growth',
        question:
          'An architect chooses a database for the requirements below. Which option is best, measured by read scalability with the least application change?',
        code: plain(`- Existing application written against PostgreSQL, with joins and multi-row transactions
- Reads are expected to grow fivefold within a year; writes grow slowly
- Automatic failover within the Region is required
- The team wants read capacity added and removed without downtime`),
        correct: 'Amazon Aurora PostgreSQL-Compatible Edition with Aurora Replicas',
        wrong: [
          'Amazon DynamoDB with on-demand capacity',
          'Amazon RDS for PostgreSQL on one larger instance',
          'Amazon Redshift with the application pointed at the cluster',
        ],
        why: 'Aurora PostgreSQL keeps the application’s SQL and adds up to 15 replicas that share the cluster’s storage, serve reads and act as failover targets. DynamoDB would require redesigning joins and transactions around key access. A single larger instance scales reads only vertically and has no failover as described, and Redshift is a warehouse for analytics, not a transactional database.',
      },
      {
        key: 'iot-writes',
        difficulty: 4,
        question:
          'A fleet of devices writes small status items continuously; each item is read back only by device ID and time range. The write rate is high, varies a lot during the day and is expected to grow tenfold. No joins are needed, and the team wants the least operational overhead. Which choice fits this write-intensive pattern best?',
        correct:
          'Amazon DynamoDB with the device ID as partition key and the timestamp as sort key',
        wrong: [
          'Amazon Aurora MySQL with additional Aurora Replicas for the writes',
          'Amazon RDS for PostgreSQL with a Multi-AZ standby for the writes',
          'Amazon ElastiCache for Memcached as the system of record',
        ],
        why: 'DynamoDB spreads writes across partitions by key and scales them horizontally with nothing to manage, and a partition key plus sort key serves the device-and-time-range read. Aurora Replicas and a Multi-AZ standby add read capacity or availability but all writes still go to one writer instance. Memcached is a cache without durability and cannot be the system of record.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-purpose-built',
    2,
    'Each purpose-built database is named for the data model or the open-source API it is compatible with.',
    [
      {
        key: 'documentdb',
        question:
          'An application uses MongoDB drivers and stores JSON-like documents. The company wants a managed AWS database on which the same application code, drivers and tools keep working. Which service fits?',
        correct: 'Amazon DocumentDB (with MongoDB compatibility)',
        wrong: ['Amazon Keyspaces (for Apache Cassandra)', 'Amazon Neptune', 'Amazon Aurora MySQL'],
        why: 'Amazon DocumentDB is a managed document database with MongoDB compatibility, so existing code, drivers and tools continue to work. Keyspaces is compatible with Apache Cassandra, Neptune is a graph database, and Aurora MySQL is relational and would need a new data model.',
      },
      {
        key: 'neptune',
        question:
          'A fraud team needs queries such as "which accounts are connected to this card through shared devices and addresses, up to five hops away". Which database type and service is built for these queries?',
        correct: 'A graph database: Amazon Neptune',
        wrong: [
          'A wide-column database: Amazon Keyspaces',
          'A data warehouse: Amazon Redshift',
          'A search service: Amazon OpenSearch Service',
        ],
        why: 'Following relationships across many hops is what a graph database does efficiently, and Amazon Neptune is the managed graph database, used for fraud detection, recommendations and knowledge graphs. Keyspaces serves Cassandra-style key access, Redshift aggregates large tables, and OpenSearch searches and analyzes text and logs.',
      },
      {
        key: 'keyspaces',
        difficulty: 3,
        question:
          'A company runs Apache Cassandra clusters on premises and wants to stop patching and scaling nodes, while keeping its Cassandra application code and tools. Which AWS service is the closest fit with the least operational overhead?',
        correct: 'Amazon Keyspaces (for Apache Cassandra)',
        wrong: [
          'Amazon DynamoDB with the application rewritten for its API',
          'Amazon DocumentDB (with MongoDB compatibility)',
          'Apache Cassandra installed on EC2 instances in an Auto Scaling group',
        ],
        why: 'Amazon Keyspaces is a serverless, Cassandra-compatible service, so existing Cassandra workloads move without nodes to manage. DynamoDB is also serverless but requires rewriting the application. DocumentDB is compatible with MongoDB, not Cassandra, and Cassandra on EC2 keeps all the patching and scaling work.',
      },
      {
        key: 'warehouse',
        difficulty: 3,
        question:
          'Analysts run complex SQL aggregations over several years of sales history, many terabytes in size, and these queries slow down the transactional Aurora database they run on today. Which service should take over the analytical workload?',
        correct: 'Amazon Redshift, loaded with the sales history',
        wrong: [
          'Amazon ElastiCache, with the query results cached',
          'Amazon DynamoDB, with one item for each sale',
          'Amazon Neptune, with sales modeled as a graph',
        ],
        why: 'Amazon Redshift is a petabyte-scale data warehouse with columnar storage and parallel query execution, made for aggregations over large history, and moving them there relieves the transactional database. A cache helps only repeated identical queries, DynamoDB is not designed for ad hoc aggregations, and a graph model does not suit this workload.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-replica-vs-multi-az',
    3,
    'A read replica is for scaling reads; a Multi-AZ standby is for availability. Check which of the two a design already has and which one the requirement asks for.',
    [
      {
        key: 'reporting',
        question:
          'An RDS for MySQL instance runs as a Multi-AZ DB instance deployment. Heavy reporting queries in business hours slow down order processing. The team asks whether the reports can simply run on the standby. What should the architect do?',
        correct:
          'Create a read replica and point the reporting tool at the replica’s endpoint, because the standby cannot serve reads',
        wrong: [
          'Point the reporting tool at the standby’s endpoint, because it is an identical synchronous copy',
          'Convert the standby into the primary during business hours and run the reports on the old primary',
          'Enable storage autoscaling on the instance so that the reporting queries get more IOPS',
        ],
        why: 'In a Multi-AZ DB instance deployment the standby exists for failover and cannot be used for read traffic. A read replica is a separate, asynchronously updated copy with its own endpoint, made for offloading reads such as reporting. Swapping roles daily means repeated failovers, and storage autoscaling adds space when the disk fills, not query capacity.',
      },
      {
        key: 'multi-az-cluster',
        difficulty: 5,
        question:
          'A workload must stay on Amazon RDS for PostgreSQL because of a vendor certification. It needs automatic failover to another Availability Zone and also wants to send read-only queries to the standby capacity through one endpoint, with the fewest database instances. Which deployment meets this?',
        correct:
          'A Multi-AZ DB cluster deployment, using its reader endpoint for read-only queries',
        wrong: [
          'A Multi-AZ DB instance deployment, using the standby’s endpoint for read-only queries',
          'A Single-AZ DB instance with two read replicas in other Availability Zones',
          'A Multi-AZ DB instance deployment with two additional read replicas',
        ],
        why: 'A Multi-AZ DB cluster has a writer and two readable standby instances in other Availability Zones, with a reader endpoint, so failover and read capacity come from the same three instances. The standby of a Multi-AZ DB instance deployment is not readable. A Single-AZ instance with replicas has no automatic failover, and adding replicas to a Multi-AZ instance deployment works but needs four instances.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-replica-design',
    4,
    'Replication to a read replica is asynchronous: think about where the reader is, how fresh the data must be, and which endpoint the application uses.',
    [
      {
        key: 'read-after-write',
        question:
          'An application sends all reads to an RDS read replica. Users who save a change and are immediately shown their profile sometimes see the old values for a moment. Which design change removes the problem while keeping most reads on the replica?',
        correct:
          'Read from the primary instance for the request that directly follows a user’s own write',
        wrong: [
          'Add a second read replica so that the replication work is shared',
          'Enable Multi-AZ on the read replica so that it is updated synchronously',
          'Increase the allocated storage of the read replica',
        ],
        why: 'Read replicas are updated asynchronously, so a read that follows a write by a few milliseconds can arrive before the change. Reads that must reflect the caller’s own write belong on the primary; everything else can stay on the replica. More replicas each lag in the same way, Multi-AZ on a replica protects the replica’s availability, and storage size does not affect replication delay.',
      },
      {
        key: 'cross-region',
        question:
          'An RDS for MySQL database in a European Region serves a read-heavy catalog. A new group of users in Asia reports slow page loads caused by the distance to the database; they only read the catalog. Which change improves their read latency with the least change to the application?',
        correct:
          'Create a cross-Region read replica in an Asian Region and send those users’ reads to it',
        wrong: [
          'Enable Multi-AZ on the instance so that a standby exists closer to Asia',
          'Move the instance to Provisioned IOPS storage with a higher IOPS value',
          'Place RDS Proxy in front of the instance in the European Region',
        ],
        why: 'A read replica can live in another Region, which puts a readable copy near the distant users; the application only needs a second connection string for reads. A Multi-AZ standby stays in the same Region and is not readable. Faster storage and a proxy in Europe do not shorten the network path from Asia.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-aurora-readers',
    3,
    'Aurora gives a cluster several endpoints. Ask which one spreads read connections and what should decide how many readers exist.',
    [
      {
        key: 'reader-endpoint',
        question:
          'An Aurora cluster has one writer and four Aurora Replicas. The application’s read connections are configured with the instance endpoint of the first replica, which is overloaded while the other three are nearly idle. Which change spreads the read load with the least effort?',
        correct: 'Connect read traffic to the cluster’s reader endpoint',
        wrong: [
          'Connect read traffic to the cluster endpoint',
          'Promote the first replica to a larger instance class',
          'Add a fifth Aurora Replica to the cluster',
        ],
        why: 'The reader endpoint balances connections across all Aurora Replicas of the cluster, so the application needs one address and uses every replica. The cluster endpoint points at the writer, which would add the reads to the write load. A bigger first replica or one more replica leaves the application still connected to a single instance.',
      },
      {
        key: 'auto-scaling',
        difficulty: 4,
        question:
          'Read traffic on an Aurora cluster triples during daytime campaigns and is low at night. The application already uses the reader endpoint. The goal is enough read capacity during campaigns without paying for idle replicas at night, with no manual steps. Which design fits?',
        correct:
          'Aurora Auto Scaling with a target tracking policy on the average CPU utilization of the replicas',
        wrong: [
          'RDS storage autoscaling with a higher maximum storage threshold',
          'A larger instance class for the writer, sized for the campaign peak',
          'Fifteen Aurora Replicas kept running permanently',
        ],
        why: 'Aurora Auto Scaling adds and removes Aurora Replicas to hold a target such as average reader CPU, and new replicas receive connections through the reader endpoint. Storage autoscaling grows disk space only. A larger writer does not add read capacity on the replicas, and running the maximum number of replicas permanently pays for the peak all night.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-aurora-options',
    4,
    'Aurora has configurations for capacity that varies over time and for readers that are far away. Match the option to the dimension that varies.',
    [
      {
        key: 'serverless',
        difficulty: 3,
        question:
          'A relational database for an internal tool is busy for a few unpredictable hours on weekdays and unused at night and on weekends. The team wants capacity that follows the load automatically and no charge for compute capacity while the database is idle. Which option fits?',
        correct: 'Aurora Serverless v2 with a minimum capacity of zero, so the instance can pause',
        wrong: [
          'A provisioned Aurora cluster sized for the busiest hour',
          'An Aurora Global Database with one secondary Region',
          'An RDS Multi-AZ DB instance deployment on a burstable class',
        ],
        why: 'Aurora Serverless v2 scales capacity up and down with the workload, and with a minimum of zero an idle instance pauses so that no instance capacity is charged. A provisioned cluster sized for the peak is paid for around the clock. A global database addresses distance and disaster recovery, and a Multi-AZ instance on a burstable class still runs, and is billed, all the time.',
      },
      {
        key: 'global-database',
        question:
          'A relational application writes in one Region. Users on two other continents need fast local reads of the same data, and the business wants a copy in another Region that typically lags the primary by less than a second for disaster recovery. Which design is best, measured by read latency and replication lag?',
        correct: 'An Aurora Global Database with secondary clusters in the other Regions',
        wrong: [
          'An Aurora cluster with Aurora Replicas in three Availability Zones',
          'Nightly snapshots copied to the other Regions and restored there',
          'An Amazon ElastiCache cluster in the primary Region',
        ],
        why: 'An Aurora Global Database replicates from the primary Region to read-only secondary clusters in other Regions at the storage layer, typically with under a second of lag, which gives local reads and a recovery copy. Replicas across Availability Zones stay in one Region. Restored nightly snapshots are a day old, and a cache in the primary Region is as far from the remote users as the database.',
      },
      {
        key: 'multi-region-writes',
        difficulty: 5,
        question:
          'A shopping cart service must accept writes in three Regions at once, so that each user writes to the nearest Region with low latency even if another Region is down. Carts are read and written by cart ID only, and resolving rare conflicting writes by keeping the latest one is acceptable. Which design meets the requirements?',
        correct: 'An Amazon DynamoDB global table with a replica in each of the three Regions',
        wrong: [
          'An Aurora Global Database with write forwarding enabled on the secondary clusters',
          'An Aurora cluster with cross-Region read replicas in the other two Regions',
          'An RDS Multi-AZ DB cluster with one instance in each of the three Regions',
        ],
        why: 'A DynamoDB global table is multi-active: every replica accepts reads and writes locally, and conflicts are resolved by last writer wins. An Aurora Global Database has one primary Region; write forwarding lets secondaries accept statements but still sends them to that primary, so writes are neither local nor independent of it. Cross-Region replicas are read-only, and a Multi-AZ DB cluster lives in one Region.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-dynamodb-capacity',
    3,
    'On-demand needs no forecast; provisioned capacity is counted in read and write units per second, and the unit depends on item size and consistency.',
    [
      {
        key: 'on-demand',
        question:
          'A new product launches next month on DynamoDB. Nobody can estimate the traffic, and it may jump within minutes after a marketing push. The team wants no capacity planning at all. Which capacity mode fits?',
        correct: 'On-demand capacity mode',
        wrong: [
          'Provisioned capacity mode with fixed read and write capacity',
          'Provisioned capacity mode with auto scaling and a low maximum',
          'Provisioned capacity mode with a DAX cluster for the writes',
        ],
        why: 'On-demand mode serves whatever traffic arrives without capacity settings and is the default and recommended choice when a workload is new or unpredictable. Fixed provisioned capacity throttles above the configured rate, auto scaling with a low maximum does the same at the cap, and DAX accelerates reads; it does not add write capacity.',
      },
      {
        key: 'provisioned',
        question:
          'A table has carried the same steady traffic for a year, growing a few percent per month, and the finance team asks for the capacity mode that suits a forecastable workload at the lowest cost. Which configuration fits?',
        correct: 'Provisioned capacity mode with auto scaling around the forecast',
        wrong: [
          'On-demand capacity mode, because it never throttles',
          'Provisioned capacity mode set to ten times the forecast',
          'On-demand capacity mode with a DAX cluster in front',
        ],
        why: 'Provisioned mode is intended for steady workloads with predictable growth: capacity is set to what is needed, and auto scaling adjusts it within limits as traffic drifts. On-demand is priced for flexibility that this table does not need. Provisioning ten times the forecast wastes money, and DAX is a read cache, not a capacity mode.',
      },
      {
        key: 'rcu-math',
        difficulty: 5,
        question:
          'A provisioned DynamoDB table stores items of about 7 KB. The application performs 80 reads per second, and eventually consistent reads are acceptable. How many read capacity units does this read load require?',
        correct: '80 read capacity units',
        wrong: ['40 read capacity units', '160 read capacity units', '560 read capacity units'],
        why: 'One read capacity unit covers one strongly consistent read per second of an item up to 4 KB, or two eventually consistent reads. A 7 KB item needs two units per strongly consistent read, so one unit per eventually consistent read: 80 reads need 80 units. 160 would be the figure for strongly consistent reads, 40 ignores the item size, and 560 multiplies by kilobytes.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-caching-choice',
    3,
    'Ask what is being cached (DynamoDB items or the result of any computation) and how much the application may change.',
    [
      {
        key: 'dax',
        question:
          'A read-heavy application fetches the same DynamoDB items again and again with eventually consistent reads. The business wants response times in microseconds instead of milliseconds, with the least change to the application code. Which solution fits?',
        correct: 'A DynamoDB Accelerator (DAX) cluster in front of the table',
        wrong: [
          'An Amazon ElastiCache cluster with cache logic added to every read path',
          'A DynamoDB global table with replicas in two more Regions',
          'Provisioned capacity mode with more read capacity units',
        ],
        why: 'DAX is an in-memory cache that is API-compatible with DynamoDB, so the application swaps its client and repeated eventually consistent reads are answered in microseconds. ElastiCache could cache the items too, but the team would write and maintain the caching logic. Global tables address geography, and more read capacity prevents throttling without making each read faster.',
      },
      {
        key: 'elasticache',
        difficulty: 4,
        question:
          'A dashboard page is assembled from six SQL queries against Aurora plus a calculation in the application. The assembled result is identical for all users for about a minute, and the database is saturated by these repeated queries. Which solution removes the most database load?',
        correct:
          'Store the assembled result in Amazon ElastiCache with a time to live of about a minute',
        wrong: [
          'Put a DynamoDB Accelerator (DAX) cluster in front of the Aurora cluster',
          'Route the six queries through Amazon RDS Proxy to the Aurora cluster',
          'Add a Multi-AZ standby instance and send the six queries to it',
        ],
        why: 'ElastiCache can hold any value the application computes, so one cached copy of the assembled result replaces six queries and a calculation for every request during that minute. DAX works only with DynamoDB. RDS Proxy pools connections but every query still runs, and a standby that exists for failover does not take over query load.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-caching-strategy',
    3,
    'Lazy loading fills the cache when data is read; write-through fills it when data is written. Each has a typical weakness.',
    [
      {
        key: 'lazy-loading',
        question:
          'A product catalog is read thousands of times for every update, only a small part of it is popular, and showing a price that is a few minutes old is acceptable. The team wants the cache to hold only what is actually requested. Which caching strategy fits?',
        correct: 'Lazy loading, with a time to live on each cached entry',
        wrong: [
          'Write-through, with every catalog update also written to the cache',
          'No expiry, with the whole catalog loaded into the cache at startup',
          'Write-through, with the time to live removed from every entry',
        ],
        why: 'Lazy loading puts an entry into the cache only when a read misses, so the cache contains just the requested data, and a time to live bounds how stale an entry can get. Write-through caches every written item, including the unpopular majority. Loading everything without expiry holds data nobody reads and never refreshes it.',
      },
      {
        key: 'write-through',
        difficulty: 4,
        question:
          'A leaderboard is cached in ElastiCache with lazy loading and a ten-minute time to live. Players complain that their new score is missing from the leaderboard for minutes after a game. The cached leaderboard must reflect each new score immediately. Which change achieves this?',
        correct: 'Update the cache as part of every score write (write-through)',
        wrong: [
          'Lengthen the time to live so that entries are evicted less often',
          'Add read replicas to the database behind the cache',
          'Switch the cache to a node type with more memory',
        ],
        why: 'With write-through the application updates the cache whenever it writes to the database, so cached data is never stale. A longer time to live makes entries staler, not fresher. Read replicas and more cache memory change capacity; neither changes when a cached entry is refreshed.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-elasticache-engine',
    3,
    'One engine is a simple, multithreaded key-value cache; the others add data structures, replication and failover.',
    [
      {
        key: 'valkey',
        question:
          'A gaming backend needs a cache that keeps ranked scores in sorted sets, publishes updates to subscribers, and fails over automatically to a replica in another Availability Zone. Which ElastiCache engine choice meets these needs?',
        correct: 'Valkey (or Redis OSS) with replication and automatic failover',
        wrong: [
          'Memcached with several nodes in one cluster',
          'Memcached with one large multithreaded node',
          'Either engine, because both support sorted sets and failover',
        ],
        why: 'Valkey and Redis OSS offer complex data types such as sorted sets, publish/subscribe, and replication with automatic failover across Availability Zones. Memcached is a simple key-value cache: it has no sorted sets, no publish/subscribe and no replication for high availability, however many nodes it has.',
      },
      {
        key: 'memcached',
        question:
          'A team needs the simplest possible cache for rendered page fragments: plain keys and values, spread over several nodes, using all the cores of large nodes. Losing a node only means some cache misses. Which ElastiCache engine is designed for exactly this?',
        correct: 'Memcached',
        wrong: [
          'Valkey with cluster mode disabled and no replicas',
          'Redis OSS with one primary and five replicas',
          'Valkey with durability enabled for every write',
        ],
        why: 'Memcached is the simple engine: plain key-value data, multithreaded so that large nodes use all their cores, and partitioned across nodes. The Valkey and Redis OSS configurations are not multithreaded in this way and bring replication or durability features that this workload has no use for.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-rds-proxy',
    3,
    'Opening a database connection is expensive, and a database supports a limited number of them. Something between many clients and the database can share a smaller set.',
    [
      {
        key: 'connection-pool',
        question:
          'A PHP application on an Auto Scaling group opens a new connection to RDS for PostgreSQL for every request and closes it afterwards. When the group scales out, the database reports that it has too many connections, although its CPU is moderate. Which change fixes this with the least application change?',
        correct:
          'Place Amazon RDS Proxy between the application and the database and connect to the proxy endpoint',
        wrong: [
          'Create a read replica and send half of the connections to the replica’s endpoint',
          'Move the database to a storage type with more Provisioned IOPS',
          'Add an ElastiCache cluster and cache the connection objects in it',
        ],
        why: 'RDS Proxy keeps a pool of database connections and reuses them for many client connections, so a scaled-out fleet no longer exhausts the database’s connection limit; the application only changes its endpoint. A replica cannot take the connections that write, and it does not stop the churn. Storage speed is unrelated, and connection objects cannot be shared through a cache.',
      },
      {
        key: 'failover',
        difficulty: 4,
        question:
          'During a Multi-AZ failover of an RDS for MySQL database, an application’s long-lived connections break, and it takes minutes before every application server has reconnected. The application cannot be changed beyond its connection string. Which addition makes it more resilient to failovers?',
        correct:
          'Amazon RDS Proxy, which keeps application connections open and connects them to the new primary',
        wrong: [
          'A read replica in a third Availability Zone, promoted by hand after a failover',
          'A second Multi-AZ standby created from a snapshot of the primary',
          'A DAX cluster that holds the connections while the failover completes',
        ],
        why: 'RDS Proxy sits between the application and the database: during a failover it preserves the application’s connections and connects to the standby that takes over, so servers do not each have to rediscover the database. Promoting a replica by hand is slower than Multi-AZ failover. A Multi-AZ DB instance deployment has one standby, and DAX is a DynamoDB cache.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-capacity-planning',
    4,
    'Read the metrics for the resource that is saturated. Compute, storage I/O and read load are fixed in different ways.',
    [
      {
        key: 'iops',
        question:
          'An RDS for PostgreSQL instance supports a payment system. Based on the summary below, which change addresses the bottleneck?',
        code: plain(`Peak hour
  CPU utilization              35%
  Freeable memory              ample
  Storage: General Purpose SSD, IOPS at the volume's configured limit all hour
  Disk queue depth             high and growing
  Requirement                  40,000 IOPS sustained, latency below one millisecond`),
        correct:
          'Change the storage to Provisioned IOPS SSD (`io2` Block Express) with the required IOPS',
        wrong: [
          'Change the instance to a class with twice the vCPUs and the same storage',
          'Create two read replicas and keep the same storage on the primary',
          'Enable storage autoscaling with a higher maximum allocated storage',
        ],
        why: 'CPU and memory have headroom while the volume is pinned at its IOPS limit, so storage is the bottleneck, and a sustained, sub-millisecond requirement at this level is what Provisioned IOPS storage is for. More vCPUs do not lift a storage limit, replicas do not speed up the primary’s writes, and autoscaling adds space, not the latency characteristics required.',
      },
      {
        key: 'write-cpu',
        question:
          'An RDS for MySQL primary shows 95 percent CPU during the day. Nearly all of the load is `INSERT` and `UPDATE` statements, storage IOPS are far below the configured limit, and two read replicas are nearly idle. Which change relieves the bottleneck most directly?',
        correct: 'Move the primary to a larger DB instance class',
        wrong: [
          'Add a third read replica behind the application',
          'Raise the Provisioned IOPS of the primary’s storage',
          'Put an ElastiCache cluster in front of the read queries',
        ],
        why: 'The primary’s CPU is saturated by writes, and writes can run only on the primary, so it needs more compute: a larger instance class. Another replica and a cache both relieve reads, which are not the problem, and storage is not the limiting resource because IOPS are well below the configured limit.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-performance-engine-migration',
    3,
    'A migration is homogeneous when source and target use the same engine, and heterogeneous when the schema and code must be converted to a different one.',
    [
      {
        key: 'homogeneous',
        difficulty: 2,
        question:
          'A company moves an on-premises MySQL database to AWS. It wants the application’s SQL to keep working unchanged and wants more read scalability than a single server offers. Which target keeps this a homogeneous migration?',
        correct: 'Amazon Aurora MySQL-Compatible Edition',
        wrong: [
          'Amazon Aurora PostgreSQL-Compatible Edition',
          'Amazon DynamoDB with on-demand capacity',
          'Amazon Redshift with a provisioned cluster',
        ],
        why: 'Staying on the same engine, MySQL to Aurora MySQL, is a homogeneous migration: schema and SQL carry over, and Aurora adds replicas for read scaling. Aurora PostgreSQL, DynamoDB and Redshift are different engines, which turns the move into a heterogeneous migration with schema and code conversion.',
      },
      {
        key: 'heterogeneous',
        question:
          'A company migrates an on-premises Oracle database to Aurora PostgreSQL. The source must stay in use until cutover, and downtime at cutover must be short. Which approach fits this heterogeneous migration?',
        correct:
          'Convert the schema with AWS SCT or DMS Schema Conversion, then use AWS DMS for a full load plus ongoing replication',
        wrong: [
          'Use AWS DMS data replication alone, because it converts stored procedures while it copies the data',
          'Take an Oracle backup and restore it directly into the Aurora PostgreSQL cluster',
          'Use AWS DataSync to copy the Oracle data files to the Aurora cluster volume',
        ],
        why: 'Different engines need two steps: schema and code objects are converted with the AWS Schema Conversion Tool or DMS Schema Conversion, and AWS DMS then loads the data and keeps replicating changes so that the source stays in use until a short cutover. Data replication does not convert procedures, an Oracle backup cannot be restored into PostgreSQL, and DataSync moves files, not database contents.',
      },
      {
        key: 'engine-choice',
        question:
          'A logistics application needs geospatial queries and is written to use the PostGIS extension. The team will run it on Amazon RDS or Aurora and asks which engine to choose so that the application works without redesign. Which engine fits?',
        correct: 'PostgreSQL, because PostGIS is a PostgreSQL extension',
        wrong: [
          'MySQL, because Aurora Replicas are available only with MySQL',
          'MariaDB, because it is compatible with PostgreSQL extensions',
          'Either engine, because extensions can be moved between engines',
        ],
        why: 'PostGIS is an extension to PostgreSQL, supported on RDS for PostgreSQL, so the engine has to be PostgreSQL. Extensions are specific to an engine and do not carry over to MySQL or MariaDB, and Aurora Replicas exist for both Aurora engines. Engine choice follows the features and the SQL dialect that the application already depends on.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-performance-replica-facts',
    3,
    'Separate what a replica is for (reads, and a possible promotion) from what it is not (write capacity, a synchronous copy).',
    [
      {
        key: 'rds-replicas',
        question:
          'A team plans to add read replicas to an RDS for MySQL instance. Which statements about RDS read replicas are correct?',
        right: [
          'Changes are copied asynchronously, so a replica can lag behind the source',
          'A replica can be promoted to become a standalone, writable DB instance',
        ],
        wrong: [
          'Each replica added increases the write capacity of the source instance',
          'The standby of a Multi-AZ DB instance deployment counts as a readable replica',
          'A replica must be in the same Availability Zone as its source instance',
          'Changes are copied synchronously, so a replica never returns stale data',
        ],
        why: 'RDS read replicas receive changes asynchronously, which means they may lag, and one can be promoted to a standalone instance. They scale reads only; writes still go to the source. A Multi-AZ standby is not readable, and replicas can be placed in other Availability Zones and even other Regions.',
      },
      {
        key: 'aurora-replicas',
        difficulty: 4,
        question:
          'An architect compares Aurora Replicas with RDS read replicas for a read-heavy workload. Which statements about Aurora Replicas are correct?',
        right: [
          'They read from the same cluster storage volume as the writer, so lag is usually very small',
          'They are failover targets: Aurora can promote one when the writer fails',
        ],
        wrong: [
          'Each one keeps its own full copy of the data on its own storage volume',
          'A cluster is limited to five of them, one for each Availability Zone',
          'The reader endpoint forwards write statements to them in turn',
          'They must use a different database engine from the writer instance',
        ],
        why: 'Aurora Replicas share the cluster volume with the writer, so they do not replay a separate copy of the data and typically lag by far less than a second, and any of them can be promoted on failover. A cluster can have up to 15. The reader endpoint balances read connections only, and all instances of a cluster run the same engine.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-performance-read-design',
    5,
    'Find what the workload repeats: the same queries, the same connections, the same reads. Then find the options that do not apply to this engine at all.',
    [
      {
        key: 'flash-sale',
        question:
          'An architect reviews a store’s database tier against the summary below. Which additions improve read performance for this workload?',
        code: plain(`Database: Aurora MySQL, one writer, no replicas
  Statement mix               96% SELECT, 4% writes
  Writer CPU at peak          92%, almost entirely SELECT statements
  Most frequent statements    the same 50 catalog queries, results change hourly
  Storage I/O                 no pressure
  Flash sales                 read traffic rises eightfold for 30 minutes`),
        right: [
          'Aurora Replicas behind the reader endpoint, with Aurora Auto Scaling',
          'Amazon ElastiCache for the results of the frequent catalog queries',
        ],
        wrong: [
          'A DynamoDB Accelerator (DAX) cluster in front of the Aurora cluster',
          'A second Aurora cluster that the application writes to in parallel',
          'A longer backup retention period for the Aurora cluster',
          'A custom endpoint that sends the catalog queries to the writer',
        ],
        why: 'The load is reads, and many of them repeat. Replicas behind the reader endpoint take SELECT statements off the writer and scale out for a flash sale, and caching the 50 frequent results avoids running them at all. DAX serves DynamoDB only. Writing to a second cluster in parallel creates two diverging databases, backup retention does not affect query performance, and sending the queries to the writer is the current problem.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-performance-dynamodb-facts',
    2,
    'Recall what each capacity mode asks you to decide and what the accelerator in front of a table does and does not speed up.',
    [
      {
        key: 'capacity-modes',
        question:
          'A team new to DynamoDB compares its two capacity modes. Which statements are correct?',
        right: [
          'On-demand mode needs no capacity planning and suits unpredictable traffic',
          'Provisioned mode sets read and write capacity per second and can use auto scaling',
        ],
        wrong: [
          'On-demand mode requires a number of shards to be chosen for each table',
          'Provisioned mode is the only mode in which a table can have a sort key',
          'On-demand mode stores items in memory and loses them on restart',
          'Provisioned mode scales the size of the instances that host the table',
        ],
        why: 'On-demand serves requests without capacity settings; provisioned mode has you specify read and write capacity units, optionally adjusted by auto scaling, and suits steady, predictable traffic. Tables have no shards or instances for you to choose, key design does not depend on the capacity mode, and DynamoDB stores data durably in both modes.',
      },
      {
        key: 'dax-fit',
        difficulty: 4,
        question:
          'A team considers DynamoDB Accelerator (DAX) for four of its tables. For which workloads is DAX a good fit?',
        right: [
          'A product page that repeats eventually consistent reads of the same popular items',
          'A read-heavy game lobby that needs microsecond response times for item lookups',
        ],
        wrong: [
          'A ledger that reads every item with strongly consistent reads',
          'An ingestion table that is written constantly and almost never read',
          'A reporting job that scans a different part of the table each night',
          'A table whose bottleneck is the write capacity it has provisioned',
        ],
        why: 'DAX caches eventually consistent reads and answers repeated ones in microseconds, so read-heavy workloads with repeated keys benefit. Strongly consistent reads pass through to DynamoDB uncached, write-intensive tables gain nothing, a job that reads different data each time has a poor cache hit rate, and DAX does not add write capacity.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-performance-type-select',
    2,
    'Relational services speak SQL over tables with joins; the others are named after the data model they use instead.',
    [
      {
        key: 'non-relational',
        question:
          'A design review lists the data stores below. Which of them are non-relational databases?',
        right: ['Amazon DynamoDB', 'Amazon Neptune'],
        wrong: [
          'Amazon Aurora PostgreSQL',
          'Amazon RDS for MariaDB',
          'Amazon RDS for SQL Server',
          'Amazon Aurora MySQL',
        ],
        why: 'DynamoDB is a key-value and document database and Neptune is a graph database: neither uses the relational model of tables and joins. Aurora in both editions and every Amazon RDS engine, including MariaDB and SQL Server, are relational databases queried with SQL.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-performance-caching-effects',
    3,
    'Follow one read that misses the cache and one write to the database, and note what the cache holds afterwards.',
    [
      {
        key: 'lazy-loading',
        question:
          'A team adopts lazy loading as its only caching strategy in front of a relational database. Which consequences should the design account for?',
        right: [
          'A cache miss costs extra round trips: to the cache, to the database, and back to the cache',
          'Cached data can be stale until the entry expires or is replaced',
        ],
        wrong: [
          'Every database write also updates the cache, which slows down writes',
          'The cache fills with data that is written often but never read',
          'A new cache node starts with all existing data already loaded',
          'Reads stop working whenever a cache node fails and is replaced',
        ],
        why: 'Lazy loading loads data only on a miss, so a miss is slower than a direct read, and an entry is refreshed only when it is missing or expired, so it can be stale. Updating the cache on every write and caching unread data describe write-through. A new node starts empty and fills as requests miss, and a failed node only causes misses, not read failures.',
      },
    ],
  ),
];

const dataAnalytics: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-data-analytics-service-recognition',
    1,
    'One service runs SQL directly on files in Amazon S3; the other discovers, catalogs and transforms data.',
    [
      {
        key: 'athena',
        question:
          'Which AWS service lets analysts run standard SQL queries directly against data files stored in Amazon S3, with no servers or clusters to set up?',
        correct: 'Amazon Athena',
        wrong: ['AWS Glue', 'Amazon Kinesis Data Streams', 'AWS DataSync'],
        why: 'Amazon Athena is an interactive, serverless query service that analyzes data in Amazon S3 with standard SQL. AWS Glue catalogs and transforms data, Kinesis Data Streams ingests streaming records, and DataSync transfers files and objects between storage systems.',
      },
      {
        key: 'glue',
        question:
          'Which AWS service is a serverless data integration service that discovers data, records table definitions in a central catalog, and runs extract, transform and load (ETL) jobs?',
        correct: 'AWS Glue',
        wrong: ['Amazon Athena', 'AWS Lake Formation', 'Amazon Data Firehose'],
        why: 'AWS Glue is the serverless data integration service: crawlers discover data, the Data Catalog holds table definitions, and ETL jobs transform data. Athena queries data, Lake Formation governs access to a data lake and builds on the Glue Data Catalog, and Firehose delivers streaming data to destinations.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-streaming-choice',
    3,
    'Decide what the stream is for: delivering records into a store, feeding several applications that read at their own pace, or keeping an existing Kafka ecosystem.',
    [
      {
        key: 'firehose',
        difficulty: 2,
        question:
          'A website emits clickstream events continuously. The only requirement is to land them in Amazon S3 for later analysis, within a minute or two, with the least operational overhead and no consumer code. Which service fits?',
        correct: 'Amazon Data Firehose',
        wrong: [
          'Amazon Kinesis Data Streams with a custom consumer on EC2',
          'Amazon MSK with a self-written S3 sink application',
          'AWS DataSync with a task scheduled every hour',
        ],
        why: 'Amazon Data Firehose is a managed delivery service: it buffers incoming records and writes them to destinations such as Amazon S3 without any consumer application or capacity to manage. Kinesis Data Streams and MSK would both work but need a consumer to be written and operated. DataSync copies existing files on a schedule; it does not receive events.',
      },
      {
        key: 'data-streams',
        question:
          'Sensor events must be consumed by three independent applications: an alerting service that reacts within a second, a billing aggregator, and an audit tool that sometimes re-reads the last few days. Events of one sensor must stay in order. Which service fits these requirements?',
        correct: 'Amazon Kinesis Data Streams',
        wrong: ['Amazon Data Firehose', 'Amazon SQS standard queue', 'AWS Glue streaming crawler'],
        why: 'Kinesis Data Streams stores records in shards for a retention period, keeps the order of records that share a partition key, and lets several consumers read the same records independently, including reading older ones again. Firehose delivers to destinations and is not read by custom applications. A standard queue hands each message to one consumer without ordering, and crawlers catalog data.',
      },
      {
        key: 'msk',
        difficulty: 4,
        question:
          'A company runs Apache Kafka on premises with dozens of producer and consumer applications, Kafka Connect connectors and Kafka-specific tooling. It wants to move streaming to AWS without changing application code and without operating brokers itself. Which service fits?',
        correct: 'Amazon Managed Streaming for Apache Kafka (Amazon MSK)',
        wrong: [
          'Amazon Kinesis Data Streams in on-demand mode',
          'Amazon Data Firehose with a Kinesis source',
          'Amazon SNS with one topic for each Kafka topic',
        ],
        why: 'Amazon MSK is managed Apache Kafka, so existing Kafka applications and tooling work without code changes while AWS operates the brokers. Kinesis Data Streams is also a managed streaming store but has its own API, so every producer and consumer would be rewritten. Firehose is a delivery service, and SNS is publish/subscribe messaging without Kafka’s API or log semantics.',
      },
      {
        key: 'stream-plus-delivery',
        difficulty: 4,
        question:
          'Payment events need two things: a fraud model must evaluate each event within about a second, and every event must also be archived in Amazon S3 with no extra consumer code to maintain for the archive. Which design meets both?',
        correct:
          'A Kinesis data stream read by the fraud application, with Amazon Data Firehose reading the same stream and delivering to S3',
        wrong: [
          'A Firehose stream that delivers to S3, with the fraud application polling the bucket for new objects',
          'A Kinesis data stream with the fraud application, plus a nightly AWS DataSync task from the stream to S3',
          'An AWS Glue ETL job that runs every hour and passes the new events to the fraud application',
        ],
        why: 'A data stream serves the low-latency consumer, and Firehose can take the same stream as its source and deliver to S3 without any code for the archive. Polling S3 behind Firehose adds the buffering delay and object listing to a one-second requirement. DataSync does not read streams, and an hourly ETL job is batch processing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-stream-capacity',
    4,
    'In a Kinesis data stream the shard is the unit of capacity and of ordering. Check both the record rate and the data rate against one shard.',
    [
      {
        key: 'on-demand',
        difficulty: 3,
        question:
          'A new Kinesis data stream will carry traffic that nobody can forecast and that may multiply during product launches. The team does not want to calculate or adjust shard counts. Which capacity mode fits?',
        correct: 'On-demand mode',
        wrong: [
          'Provisioned mode with one shard',
          'Provisioned mode with enhanced fan-out',
          'Provisioned mode with a longer retention period',
        ],
        why: 'On-demand mode needs no capacity planning and suits highly variable, unpredictable traffic. Provisioned mode has you choose the number of shards, which fits predictable traffic that is easy to forecast. Enhanced fan-out gives consumers dedicated read throughput, and retention controls how long records are kept; neither changes write capacity.',
      },
      {
        key: 'partition-key',
        question:
          'An order service writes several events for each order to a Kinesis data stream with many shards. A consumer must process the events of any one order in the sequence they were written, while different orders may be processed in parallel. Which design achieves this?',
        correct: 'Use the order ID as the partition key of every record',
        wrong: [
          'Use a random value as the partition key of every record',
          'Use the current timestamp as the partition key of every record',
          'Reduce the retention period so that old events are removed sooner',
        ],
        why: 'Records with the same partition key go to the same shard, and a shard preserves the order of its records, so keying by order ID keeps each order’s events in sequence while other orders use other shards. Random or timestamp keys scatter one order’s events over shards, which loses their relative order. Retention has nothing to do with ordering.',
      },
      {
        key: 'shard-math',
        difficulty: 5,
        question:
          'A provisioned Kinesis data stream must accept 4,000 records per second, each about 0.5 KB. One shard accepts up to 1,000 records per second and up to 1 MB per second of writes. What is the minimum number of shards for this write load?',
        correct: '4 shards',
        wrong: ['2 shards', '1 shard', '8 shards'],
        why: 'Both limits apply. The data rate is 4,000 x 0.5 KB = 2 MB per second, which alone would need 2 shards, but the record rate needs 4,000 / 1,000 = 4 shards. The larger of the two decides, so the stream needs at least 4. One shard fails both limits, and 8 is twice what the load requires.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-firehose-config',
    3,
    'Firehose collects records in a buffer and delivers when the buffer reaches a size or an age, whichever comes first; it can also change the format on the way.',
    [
      {
        key: 'buffering',
        question:
          'A low-volume Firehose stream delivers to Amazon S3 with the settings below. Analysts complain that events appear in S3 as late as 15 minutes after they happen; they need them within about a minute. Which change meets the requirement?',
        code: yaml(`DeliveryStream: store-events-to-s3
Source: Direct PUT            # about 20 KB of records per second
S3Destination:
  BufferingHints:
    SizeInMBs: 128
    IntervalInSeconds: 900
  CompressionFormat: GZIP`),
        correct: 'Lower `IntervalInSeconds` to 60',
        wrong: [
          'Raise `SizeInMBs` so that each delivered object is larger',
          'Remove `CompressionFormat` so that delivery skips compression',
          'Change the source to a Kinesis data stream with more shards',
        ],
        why: 'Firehose delivers when either the buffer size or the buffer interval is reached, whichever happens first. At this volume the size is never reached, so every delivery waits the full 900 seconds; a 60-second interval delivers every minute. A larger size changes nothing, compression is not what delays delivery, and a different source does not alter the buffering of the destination.',
      },
      {
        key: 'format-conversion',
        difficulty: 4,
        question:
          'JSON events flow through Amazon Data Firehose into S3 and are queried with Athena. The team wants the data stored as Apache Parquet as it arrives, with the least additional code and no separate batch job. Which design fits?',
        correct:
          'Enable record format conversion in Firehose, with the schema taken from a table in the AWS Glue Data Catalog',
        wrong: [
          'Add an AWS Lambda transformation function to Firehose that builds Parquet files in code',
          'Run an Athena `CREATE TABLE AS` query every night to rewrite the day’s JSON objects',
          'Run an AWS Glue crawler on the bucket every hour so that the JSON is stored as Parquet',
        ],
        why: 'Firehose can convert JSON records to Parquet or ORC before delivery, using a schema defined in the Glue Data Catalog, with no code. A transformation function could do it, but the team would write and maintain Parquet-building code. A nightly rewrite is the separate batch job the stem rules out, and a crawler only reads data to catalog it; it never rewrites files.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-glue',
    3,
    'AWS Glue has three parts with different jobs: something that discovers schemas, a catalog that stores table definitions, and jobs that transform data.',
    [
      {
        key: 'crawler',
        difficulty: 2,
        question:
          'New data sets land in an S3 bucket every week, each in its own folder and with its own columns. Analysts want table definitions to appear automatically so that they can query the new data. Which AWS Glue feature does this?',
        correct: 'A Glue crawler that runs on a schedule',
        wrong: [
          'A Glue ETL job with job bookmarks enabled',
          'A Glue DataBrew recipe for each data set',
          'A Glue workflow without any crawlers or jobs',
        ],
        why: 'A crawler scans a data store, infers the schema and creates or updates tables and partitions in the Data Catalog. An ETL job transforms data and does not discover schemas by itself, DataBrew is a visual tool for cleaning data, and a workflow only orchestrates crawlers and jobs.',
      },
      {
        key: 'catalog',
        question:
          'A data lake in S3 is queried with Amazon Athena, processed with Amazon EMR and joined from Amazon Redshift Spectrum. The architect wants one shared definition of every table (location, columns, partitions) used by all three. Which component provides it?',
        correct: 'The AWS Glue Data Catalog',
        wrong: [
          'An Amazon S3 Inventory report for each bucket',
          'A separate metastore database on every EMR cluster',
          'An AWS Lake Formation data filter for each table',
        ],
        why: 'The Glue Data Catalog is the central metadata store for table definitions, and Athena, EMR and Redshift Spectrum can all use it, so each table is defined once. An inventory report lists objects without schemas, a metastore on every cluster is the duplication to avoid, and a data filter restricts rows and columns of a table that is already cataloged.',
      },
      {
        key: 'etl-bookmarks',
        question:
          'Every night new CSV files arrive in S3. A serverless job must convert only the files that arrived since the previous run to Parquet, without the team tracking which files were already processed. Which design fits?',
        correct: 'An AWS Glue ETL job with job bookmarks enabled',
        wrong: [
          'An AWS Glue crawler with a custom classifier',
          'An Amazon Athena view over the CSV files',
          'An Amazon Data Firehose stream with a CSV source',
        ],
        why: 'A Glue ETL job is serverless Spark that reads CSV and writes Parquet, and job bookmarks track what earlier runs processed so that each run takes only new data. A crawler catalogs files without converting them, a view leaves the data as CSV, and Firehose receives streaming records; it does not pick up files that already sit in S3.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-athena-performance',
    4,
    'An Athena query is faster and cheaper the less data it has to read. Think about what lets it skip whole files and whole columns.',
    [
      {
        key: 'columnar-partitioned',
        question:
          'Analysts query the table summarized below with Athena. Which redesign reduces the data scanned per query the most?',
        code: plain(`Table: web_requests   (2 TB, one year, uncompressed CSV, 60 columns)
Layout: s3://lake-logs-123456789012/web_requests/<random file names>

Typical query:
  SELECT status, COUNT(*), AVG(latency_ms)
  FROM web_requests
  WHERE request_date = DATE '2026-11-03'
  GROUP BY status`),
        correct: 'Store the data as Parquet, partitioned by `request_date`',
        wrong: [
          'Keep the CSV files and compress each one with gzip',
          'Keep the CSV files and split them into many smaller files',
          'Store the data as JSON, with one object for each request',
        ],
        why: 'Partitioning by date lets the query read only the files of one day instead of a year, and a columnar format such as Parquet lets it read 3 of the 60 columns, compressed column by column. Gzip shrinks the CSV, but every row and column of the whole year is still read. Smaller CSV files and JSON change nothing about how much must be scanned; JSON is usually larger.',
      },
      {
        key: 'partition-projection',
        difficulty: 5,
        question:
          'A Parquet table is partitioned by day and hour under a predictable path such as `dt=2026-12-01/hr=07/`. New partitions arrive every hour, and queries miss recent data until someone registers the new partitions in the catalog. The team wants new partitions to be queryable immediately, with no job or schedule to operate. Which approach fits?',
        correct:
          'Enable partition projection on the table, so that Athena calculates partitions from the table properties',
        wrong: [
          'Schedule an AWS Glue crawler to run every hour and add the new partitions',
          'Schedule an hourly query that runs `MSCK REPAIR TABLE` on the table',
          'Remove the partitions and store all Parquet files under a single prefix',
        ],
        why: 'With partition projection Athena computes partition values and locations from a pattern in the table properties instead of reading them from the catalog, so a new hour is queryable as soon as its files exist and nothing has to run. An hourly crawler or repair query also works but is a schedule to operate and leaves a gap until it runs. Removing partitions makes every query scan everything.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-query-engine',
    3,
    'Compare how often queries run, how complex they are, and whether the data should stay in Amazon S3 or be loaded into a warehouse.',
    [
      {
        key: 'athena-ad-hoc',
        question:
          'A security team needs to query archived logs in S3 a few times a month, with ad hoc SQL. It wants no infrastructure to keep running between investigations and wants to pay only for the queries it runs. Which service is the best fit?',
        correct: 'Amazon Athena',
        wrong: [
          'A provisioned Amazon Redshift cluster',
          'A long-running Amazon EMR cluster',
          'Amazon RDS for PostgreSQL with the logs imported',
        ],
        why: 'Athena queries data in place in S3, is serverless, and charges for the queries that are run, so nothing sits idle between investigations. A provisioned warehouse, a long-running cluster or a relational instance would all be paid for while unused, and the logs would first have to be loaded or the cluster managed.',
      },
      {
        key: 'redshift',
        difficulty: 4,
        question:
          'Several hundred analysts and dashboards run complex joins and aggregations all day over structured sales and inventory tables, and they need consistently fast results. Which service is the best fit for this workload?',
        correct: 'Amazon Redshift, with the tables loaded into the data warehouse',
        wrong: [
          'Amazon Athena, with the tables kept as CSV files in S3',
          'Amazon DynamoDB, with one table for each dashboard',
          'AWS Glue, with one ETL job for each dashboard query',
        ],
        why: 'A constant, heavy load of complex joins over structured data is the data warehouse workload: Amazon Redshift stores tables in columnar form and runs queries in parallel. Athena suits occasional queries on data in S3 and would rescan CSV files for every dashboard refresh. DynamoDB does not support joins and aggregations like these, and Glue jobs are batch transformations, not an interactive query engine.',
      },
      {
        key: 'spectrum',
        difficulty: 4,
        question:
          'A Redshift warehouse holds the last two years of orders. Ten more years of history sit as Parquet files in S3 and are needed only in occasional queries that join them with current tables. The team does not want to load the history into the warehouse. Which feature fits?',
        correct: 'Amazon Redshift Spectrum, with external tables over the files in S3',
        wrong: [
          'The Redshift `COPY` command, run before each of those queries',
          'An AWS Glue ETL job that loads the history into DynamoDB',
          'An AWS DataSync task from the bucket to the Redshift cluster',
        ],
        why: 'Redshift Spectrum queries structured data in S3 files without loading it into Redshift tables, so warehouse queries can join current tables with the history in place. `COPY` loads the data, which the team wants to avoid. DynamoDB cannot be joined from the warehouse like this, and DataSync transfers files between storage systems, not into database tables.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-lake-formation',
    3,
    'S3 permissions work on buckets and objects. Ask which service understands databases, tables, columns and rows.',
    [
      {
        key: 'column-row',
        question:
          'A data lake in S3 is queried by several teams through Athena. The marketing team may read the `customers` table but not its `national_id` column, and regional analysts may see only the rows of their own region. The rules must be managed centrally. Which service provides this?',
        correct: 'AWS Lake Formation permissions with data filters',
        wrong: [
          'S3 bucket policies with a condition for each column',
          'IAM policies that deny `s3:GetObject` on certain rows',
          'Separate copies of the table in a bucket for each team',
        ],
        why: 'Lake Formation manages data lake permissions centrally at the database, table, column, row and cell level, and data filters restrict the columns and rows a principal can read. Bucket and IAM policies for S3 act on whole objects and know nothing about columns or rows. Separate copies work but multiply storage and have to be kept in step by hand.',
      },
      {
        key: 'lf-tags',
        difficulty: 4,
        question:
          'A data lake has grown to 900 tables, and new ones appear weekly. Granting each team access table by table no longer scales. The governance team wants to classify data once (for example `sensitivity=public` or `sensitivity=restricted`) and have access follow the classification, including for new tables. Which approach fits?',
        correct:
          'Lake Formation tag-based access control with LF-Tags on databases, tables and columns',
        wrong: [
          'S3 object tags on every data file, with a lifecycle rule for each tag',
          'A Glue crawler for each team that catalogs only that team’s tables',
          'One IAM policy for each table, attached to every team’s role',
        ],
        why: 'LF-Tags are labels attached to databases, tables or columns; permissions are granted on tag values, so a new table gets the right access as soon as it is tagged. S3 object tags and lifecycle rules manage storage, not query permissions. Crawlers per team only decide what is cataloged, and one policy per table is the approach that stopped scaling.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-transfer',
    3,
    'Sort by who moves the data and how: a service that copies storage to storage, an endpoint that partners push files to, or a share that applications write through.',
    [
      {
        key: 'datasync',
        question:
          'A research institute must copy 30 TB from an on-premises NFS server to an S3 data lake over its existing AWS Direct Connect link, and then repeat the copy nightly so that only new and changed files are sent. Which service is designed for this?',
        correct: 'AWS DataSync',
        wrong: ['AWS Transfer Family', 'Amazon Data Firehose', 'Amazon Kinesis Data Streams'],
        why: 'DataSync is the managed service for transferring file and object data between on-premises storage and AWS storage: tasks can be scheduled, only changed data is transferred, and integrity is verified. Transfer Family gives partners an SFTP, FTPS or FTP endpoint, and Firehose and Kinesis Data Streams ingest streaming records, not existing files.',
      },
      {
        key: 'transfer-family',
        question:
          'Forty suppliers deliver daily files with their existing SFTP clients, and the files must land in an S3 bucket for analytics. The company wants to retire its own SFTP server without asking suppliers to change their software. Which service fits?',
        correct: 'AWS Transfer Family with an SFTP-enabled server backed by the S3 bucket',
        wrong: [
          'AWS DataSync with an agent installed at each supplier',
          'Amazon S3 File Gateway deployed in the company data center',
          'Amazon S3 Transfer Acceleration on the bucket',
        ],
        why: 'Transfer Family is a managed endpoint for SFTP, FTPS, FTP and AS2 that stores the transferred files in Amazon S3 or Amazon EFS, so suppliers keep their clients. DataSync would require software at every supplier, a file gateway serves NFS or SMB clients inside the company’s own network, and Transfer Acceleration speeds S3 API uploads but does not speak SFTP.',
      },
      {
        key: 'file-gateway',
        difficulty: 4,
        question:
          'Laboratory instruments write result files to an SMB share all day and cannot be changed. The files must be available in an S3 data lake soon after they are written, and technicians must keep opening recent files from the share at local speed. Which solution fits?',
        correct:
          'Amazon S3 File Gateway on premises, with the instruments writing to its SMB share',
        wrong: [
          'AWS DataSync with a task that runs once every night',
          'AWS Transfer Family with an FTPS-enabled server',
          'Amazon Kinesis Data Streams with one shard for each instrument',
        ],
        why: 'S3 File Gateway presents an SMB share on site, stores what is written as objects in S3 and keeps a local cache for fast access to recent files, so nothing changes for the instruments. A nightly DataSync task delivers a day late and offers no share. Transfer Family and Kinesis would both require the instruments to speak a protocol they do not support.',
      },
      {
        key: 'bandwidth-math',
        difficulty: 5,
        question:
          'A team must transfer 20 TB to Amazon S3 with AWS DataSync within 5 days. The network team allows the transfer to use at most 250 Mbps of the link, which is about 2.7 TB per day. Which statement is correct?',
        correct:
          'The transfer needs about 7.4 days at that limit, so the bandwidth limit must be raised to meet the deadline',
        wrong: [
          'The transfer needs about 1.9 days at that limit, so the deadline is met with time to spare',
          'The limit does not matter, because DataSync transfers only metadata until cutover',
          'The limit does not matter, because S3 Transfer Acceleration removes it for DataSync tasks',
        ],
        why: 'At about 2.7 TB per day, 20 TB takes 20 / 2.7, roughly 7.4 days, which misses a 5-day deadline; the task needs about 4 TB per day, so the limit has to be raised or the data reduced. 1.9 days would require four times the allowed bandwidth. DataSync moves the data itself, and no S3 feature lifts a limit that the network team has set.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-secure-ingestion',
    4,
    'An ingestion point is secured in layers: which network path reaches it, who may call it, and how the data is encrypted.',
    [
      {
        key: 'vpc-endpoint',
        question:
          'Producers on EC2 instances in private subnets must write to a Kinesis data stream. A security rule forbids any route from these subnets to the internet, including through a NAT gateway. Which design lets the producers reach the stream?',
        correct: 'An interface VPC endpoint for Kinesis Data Streams in the VPC',
        wrong: [
          'A gateway VPC endpoint for Kinesis Data Streams in the route table',
          'An internet gateway with a security group that allows only Kinesis',
          'A VPC peering connection to the Kinesis Data Streams service',
        ],
        why: 'Kinesis Data Streams supports interface VPC endpoints powered by AWS PrivateLink, which give the producers a private path to the service without any internet route. Gateway endpoints exist only for Amazon S3 and DynamoDB. An internet gateway is the route the rule forbids, and VPC peering connects two VPCs, not a VPC to an AWS service.',
      },
      {
        key: 'access-point',
        question:
          'Three ingestion applications in one VPC write to different prefixes of a shared data lake bucket. The architect wants each application to have its own access policy, and wants the entry point each one uses to accept requests only from that VPC. Which S3 feature fits?',
        correct: 'An S3 access point for each application, restricted to the VPC',
        wrong: [
          'S3 Transfer Acceleration with one accelerate endpoint for each application',
          'An S3 Lifecycle rule for each application’s prefix',
          'S3 Versioning with one version stack for each application',
        ],
        why: 'S3 access points are named network endpoints attached to a bucket, each with its own policy, and an access point can be configured to accept requests only from a specific VPC. Transfer Acceleration is a public, performance-oriented endpoint, and lifecycle rules and versioning manage object storage, not who may write or from where.',
      },
      {
        key: 'sftp-allow-list',
        difficulty: 5,
        question:
          'A bank receives files from two partners over SFTP into S3 through AWS Transfer Family. The partners connect over the internet from fixed IP addresses, need the bank’s endpoint to keep fixed addresses for their own firewalls, and no other source may reach the endpoint. Which endpoint design meets all three points?',
        correct:
          'A VPC-hosted, internet-facing endpoint with Elastic IP addresses and a security group that allows only the partners’ addresses',
        wrong: [
          'A VPC-hosted internal endpoint with private addresses and a security group that allows only the partners’ addresses',
          'A public endpoint outside a VPC, with the partners’ addresses listed in the S3 bucket policy',
          'A VPC-hosted, internet-facing endpoint with Elastic IP addresses and a bucket policy that names the partners',
        ],
        why: 'A VPC-hosted, internet-facing Transfer Family endpoint has Elastic IP addresses, which stay fixed for the partners’ firewalls, and its security groups can restrict which source addresses may connect. An internal endpoint has only private addresses and is not reachable over the internet. A bucket policy governs access to objects, not who can open a connection to the SFTP endpoint, so the last two designs leave the endpoint open to any source.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-processing-compute',
    3,
    'Choose the processing engine by what already exists: open-source framework code, SQL skills only, or nothing yet.',
    [
      {
        key: 'emr',
        question:
          'A data engineering team has years of Apache Spark and Hive jobs, uses HBase, and needs to install custom libraries and tune the cluster nodes for multi-petabyte processing. Which compute option for data processing fits?',
        correct: 'Amazon EMR',
        wrong: ['Amazon Athena', 'AWS Lambda', 'Amazon Data Firehose'],
        why: 'Amazon EMR runs the open-source big data frameworks, including Spark, Hive and HBase, on clusters whose nodes and software the team can configure. Athena runs SQL queries only, Lambda runs short functions and is not a distributed processing framework, and Firehose delivers streams.',
      },
      {
        key: 'ctas',
        difficulty: 4,
        question:
          'Analysts who know only SQL must convert one existing 300 GB CSV table in S3 into partitioned Parquet, once. There is no cluster, and nobody on the team writes Spark code. Which approach is the least effort?',
        correct: 'An Amazon Athena `CREATE TABLE AS SELECT` query that writes Parquet',
        wrong: [
          'An Amazon EMR cluster with a Spark job written for the conversion',
          'An AWS Glue crawler that is pointed at the CSV table',
          'An Amazon Kinesis data stream that replays the CSV rows',
        ],
        why: 'A `CREATE TABLE AS SELECT` (CTAS) query in Athena writes the result of a query as a new table in a chosen format such as Parquet, with partitions, using only SQL and no infrastructure. An EMR cluster with new Spark code is far more effort for a one-time job, a crawler catalogs but does not convert, and a stream is the wrong tool for files at rest.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-data-analytics-visualization',
    2,
    'The business intelligence service sits on top of the query engines; think about who views the result and what each viewer is allowed to see.',
    [
      {
        key: 'dashboards',
        question:
          'Business users want interactive dashboards over data that is queried through Amazon Athena and Amazon Redshift, without the company running any visualization servers. Which AWS service provides this?',
        correct: 'AWS Quick Sight (formerly Amazon QuickSight), part of AWS Quick',
        wrong: [
          'AWS Glue DataBrew, part of AWS Glue',
          'Amazon Athena workgroups, part of Amazon Athena',
          'AWS Lake Formation blueprints, part of Lake Formation',
        ],
        why: 'The managed business intelligence service is AWS Quick Sight, the visualization feature of AWS Quick; it was called Amazon QuickSight, and the exam guide lists it as Amazon Quick. It builds interactive dashboards on sources such as Athena and Redshift. DataBrew prepares data, workgroups organize Athena queries, and Lake Formation governs access.',
      },
      {
        key: 'spice',
        difficulty: 3,
        question:
          'A sales dashboard in AWS Quick Sight runs a direct query against Athena every time a viewer opens it. The data changes once a night, the dashboard is opened thousands of times a day, and viewers complain that it is slow. Which change improves load time and reduces the queries sent to Athena?',
        correct: 'Import the dataset into SPICE and refresh it after the nightly load',
        wrong: [
          'Add a second Athena workgroup for the dashboard’s direct queries',
          'Convert the dashboard into an Athena view with the same columns',
          'Run a Glue crawler before each viewer opens the dashboard',
        ],
        why: 'SPICE is the in-memory engine of Quick Sight: a dataset imported into it is served from memory, so viewers do not trigger a query against the source each time, and a nightly refresh matches how often the data changes. A second workgroup or a view still runs a query per view, and a crawler updates table metadata, not dashboard speed.',
      },
      {
        key: 'row-level',
        difficulty: 4,
        question:
          'One Quick Sight dashboard is shared with 60 regional managers. Each manager must see only the rows of their own region, and the BI team does not want to build and maintain 60 copies of the dashboard. Which visualization strategy fits?',
        correct:
          'Configure row-level security on the dataset, with rules that map each manager to a region',
        wrong: [
          'Create one dashboard and one dataset per region and share each with one manager',
          'Add a region filter control to the dashboard and ask managers to select their own region',
          'Import the dataset into SPICE so that each manager’s session is isolated',
        ],
        why: 'Row-level security restricts which rows of a dataset each user can see, so a single dashboard shows every manager only their region. Sixty copies meet the rule but are exactly the maintenance burden to avoid. A filter control is a convenience that any viewer can change, not a restriction, and SPICE is about performance, not about who sees which rows.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-data-analytics-data-lake-select',
    3,
    'A data lake needs a place for the data, a description of the data, and rules for who may see which part of it.',
    [
      {
        key: 'building-blocks',
        question:
          'A company starts a data lake for files of many formats from many source systems, to be queried with several analytics services. Which components form its foundation?',
        right: [
          'Amazon S3 as the storage layer for raw and processed data',
          'The AWS Glue Data Catalog, filled by crawlers, as the metadata layer',
        ],
        wrong: [
          'Amazon EBS volumes attached to a file server as the storage layer',
          'A Tape Gateway as the ingestion path for streaming data',
          'An Amazon ElastiCache cluster as the metadata layer',
          'EC2 instance store volumes as the storage layer for raw data',
        ],
        why: 'A data lake on AWS keeps data of any format in Amazon S3, which scales without provisioning, and describes it in the Glue Data Catalog so that Athena, EMR and Redshift Spectrum can find and query it. EBS and instance store are disks for single instances, a tape gateway serves backup software, and a cache is not a metadata catalog.',
      },
      {
        key: 'securing',
        difficulty: 5,
        question: 'A data lake must meet the rules below. Which measures implement them?',
        code: plain(`1. Analysts query the "patients" table through Athena but must never see the "diagnosis" column
2. Analysts must not be able to download the underlying files from the bucket directly
3. Permissions are managed in one place for all analytics services`),
        right: [
          'Register the S3 location with Lake Formation and grant analysts `SELECT` on the table without the `diagnosis` column',
          'Give the analysts’ IAM roles no direct `s3:GetObject` permission on the data lake bucket',
        ],
        wrong: [
          'Add a bucket policy statement that denies reading the `diagnosis` column of the files',
          'Create an S3 Lifecycle rule that expires the `diagnosis` column after one day',
          'Give analysts full S3 read access and hide the column in an Athena view',
          'Enable S3 Transfer Acceleration so that analysts cannot use the regular endpoint',
        ],
        why: 'Registering the location puts the data under Lake Formation, which can grant column-level access centrally for the integrated services; withholding direct S3 permissions closes the path around those grants. S3 policies and lifecycle rules act on whole objects and cannot see a column. A view over data that analysts can also read directly from S3 hides nothing, and Transfer Acceleration is a performance feature.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-data-analytics-streaming-facts',
    3,
    'Keep the two Kinesis-family services apart: one stores an ordered stream for applications to read, the other buffers and delivers.',
    [
      {
        key: 'data-streams',
        question:
          'A team designs consumers for a Kinesis data stream. Which statements about Kinesis Data Streams are correct?',
        right: [
          'Records that share a partition key go to the same shard, which preserves their order',
          'Several consumer applications can read the same records independently',
        ],
        wrong: [
          'Records are ordered across the whole stream, whatever their partition keys are',
          'A record is deleted from the stream as soon as one consumer has read it',
          'Producers and consumers must use the Apache Kafka client libraries',
          'Records are kept only in memory and are lost after a few seconds',
        ],
        why: 'Ordering in Kinesis Data Streams is per shard, and the partition key decides the shard. Records stay in the stream for its retention period (a day by default, extendable up to a year), so several consumers can read them, each at its own position. Reading does not delete records, and the Kafka API belongs to Amazon MSK.',
      },
      {
        key: 'firehose',
        difficulty: 4,
        question:
          'A team configures Amazon Data Firehose to deliver application events to Amazon S3. Which statements about Firehose are correct?',
        right: [
          'Delivery happens when the buffer size or the buffer interval is reached, whichever comes first',
          'JSON records can be converted to Parquet or ORC with a schema from the Glue Data Catalog',
        ],
        wrong: [
          'The team must choose and rebalance the number of shards of the Firehose stream',
          'CSV records are converted to Parquet directly, without any transformation step',
          'Amazon S3 is the only destination that a Firehose stream can deliver to',
          'A Firehose stream needs a cluster of brokers that the team sizes in advance',
        ],
        why: 'Firehose buffers records and delivers on the first of two conditions, size or interval, and its format conversion turns JSON into Parquet or ORC using a Glue table as the schema. It is fully managed, with no shards or brokers to size. Input that is not JSON must first be transformed to JSON, for example by a Lambda function, and destinations include Redshift, OpenSearch Service and HTTP endpoints as well as S3.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-data-analytics-ingestion-pattern',
    2,
    'Ingestion frequency follows the business need: act on each event as it happens, or collect and process in bulk.',
    [
      {
        key: 'frequency',
        question:
          'An architect sorts data sources by ingestion pattern. Which of these sources call for streaming ingestion and not for batch transfer?',
        right: [
          'Machine sensor readings that must raise an alert within seconds',
          'Clickstream events that drive recommendations during the same visit',
        ],
        wrong: [
          'A finance export that is produced once after each month closes',
          'A 15 TB file archive that is moved to the cloud one time',
          'Supplier price lists that arrive as one file each night',
          'Yearly compliance reports that are kept for auditors',
        ],
        why: 'Streaming ingestion is for data that is produced continuously and must be acted on within seconds, as with alerts and in-session recommendations; services such as Kinesis Data Streams fit. A monthly export, a one-time archive move, nightly files and yearly reports are batch patterns served by scheduled transfers and jobs.',
      },
      {
        key: 'iot-pipeline',
        difficulty: 4,
        question:
          'A pipeline for vehicle telemetry has two requirements: detect a fault within seconds of the event, and keep all raw events in S3 as Parquet for Athena. Which components belong in the design?',
        right: [
          'A Kinesis data stream consumed by a stream-processing application that raises the alerts',
          'Amazon Data Firehose with record format conversion, delivering the events to S3',
        ],
        wrong: [
          'A nightly AWS DataSync task that copies the vehicles’ log files to S3',
          'An Athena query scheduled every hour to search for fault events',
          'A Tape Gateway that archives the telemetry on virtual tapes',
          'An AWS Glue crawler that raises the alerts when it finds new files',
        ],
        why: 'Detecting faults in seconds needs a stream that an application processes continuously, and Firehose with format conversion writes the same events to S3 as Parquet without custom code. A nightly copy and an hourly query are batch and miss the latency requirement, a tape gateway is for backup software, and a crawler catalogs schemas; it does not evaluate events.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-data-analytics-format-select',
    2,
    'Compare how a row-oriented text file and a columnar file are read when a query needs a few columns of many rows.',
    [
      {
        key: 'parquet-benefits',
        question:
          'A team converts its analytics data from .csv to Apache Parquet. Which benefits should it expect for queries that read a few columns of a large table?',
        right: [
          'A query reads only the columns it needs instead of every column of every row',
          'Data is compressed column by column, so less data is stored and scanned',
        ],
        wrong: [
          'Files become readable in a text editor, which simplifies debugging',
          'Rows can be updated in place without rewriting the file',
          'Queries no longer need table definitions in a data catalog',
          'The data is automatically encrypted by the file format',
        ],
        why: 'Parquet is a columnar format: values of a column are stored together, so engines such as Athena read only the needed columns and benefit from per-column compression. It is a binary format, not human-readable, files are rewritten and not updated in place, tables still need catalog definitions, and encryption is configured separately.',
      },
      {
        key: 'conversion-options',
        difficulty: 3,
        question:
          'Existing .csv files in S3 must be transformed to .parquet for a data lake. Which approaches perform this transformation?',
        right: [
          'An AWS Glue ETL job that reads the .csv files and writes .parquet files',
          'An Athena `CREATE TABLE AS SELECT` query with Parquet as the output format',
        ],
        wrong: [
          'An AWS Glue crawler that classifies the .csv files',
          'An S3 Lifecycle rule that transitions the .csv files',
          'An AWS DataSync task between two prefixes of the bucket',
          'An S3 Replication rule to a second bucket',
        ],
        why: 'A Glue ETL job and an Athena CTAS query both read data in one format and write it in another. A crawler only infers schemas, a lifecycle rule changes storage class or expires objects, and DataSync and replication copy objects byte for byte without changing their format.',
      },
    ],
  ),
];

const computeSelects: readonly QuestionSource[] = [
  ...selectFamily(
    'awsa-compute-performance-instance-select',
    3,
    'For each pairing, name the resource the workload needs most and check that the family is the one built around it.',
    [
      {
        key: 'matches',
        question:
          'An architect reviews proposed instance families for five workloads. Which pairings of workload and instance category are appropriate?',
        right: [
          'A relational database with a very large buffer cache on memory optimized instances',
          'A NoSQL store with heavy random I/O on local NVMe disks on storage optimized instances',
        ],
        wrong: [
          'GPU-based model training on compute optimized instances without accelerators',
          'A batch job that keeps every vCPU busy all day on burstable instances',
          'A CPU-bound scientific model with a small memory footprint on memory optimized instances',
          'An in-memory cache that needs the most RAM per vCPU on storage optimized instances',
        ],
        why: 'Memory optimized families serve workloads that hold large data sets in RAM, and storage optimized families provide fast local storage for I/O-heavy data stores. GPU training needs accelerated computing instances, sustained full CPU exhausts the credits of burstable instances, a CPU-bound model belongs on compute optimized instances, and a cache needs memory, not local disks.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-performance-lambda-fit',
    4,
    'Check each workload against what a function is: short-lived, started by an event, with nothing running in between.',
    [
      {
        key: 'suited',
        question:
          'A team wants to use AWS Lambda wherever it fits and containers or instances elsewhere. Which of these workloads are a good fit for Lambda?',
        right: [
          'Processing each object as it is uploaded to an S3 bucket, a few seconds per object',
          'An API with spiky traffic whose requests each complete in a few hundred milliseconds',
        ],
        wrong: [
          'A video transcode that runs for six hours on each input file',
          'A service that holds one TCP connection per client open for days',
          'A Spark cluster that keeps intermediate data on its core nodes',
          'A legacy desktop application that needs a full Windows operating system',
        ],
        why: 'Lambda suits short, event-driven work and request traffic that varies, because it scales with the events and costs nothing between them. A six-hour job exceeds the maximum duration of an invocation and belongs on AWS Batch or containers, connections held for days need a long-running process, Spark belongs on Amazon EMR, and a full operating system means EC2.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-performance-placement-facts',
    3,
    'Recall where each placement strategy may place instances and how many instances it is meant for.',
    [
      {
        key: 'statements',
        question:
          'A team documents the EC2 placement group strategies before choosing one. Which statements are correct?',
        right: [
          'A cluster placement group keeps its instances within a single Availability Zone',
          'A spread placement group allows at most seven running instances per Availability Zone',
        ],
        wrong: [
          'A partition placement group cannot use more than one Availability Zone',
          'A cluster placement group puts every instance on a separate rack',
          'A spread placement group is the strategy intended for fleets of several hundred nodes',
          'A placement group increases the vCPU count of the instances inside it',
        ],
        why: 'Cluster groups pack instances together in one Availability Zone for network performance. Spread groups place each instance on distinct hardware and are limited to seven running instances per Availability Zone, which is why large distributed systems use partition groups; those can span Availability Zones in a Region. Placement never changes the size of an instance.',
      },
    ],
  ),
];

const databaseSelects: readonly QuestionSource[] = [
  ...selectFamily(
    'awsa-database-performance-proxy-facts',
    3,
    'Place the proxy in the picture: between the clients and the database, inside the network, handling connections and nothing else.',
    [
      {
        key: 'statements',
        question:
          'An architect explains Amazon RDS Proxy to a team that is about to adopt it. Which statements are correct?',
        right: [
          'It keeps a pool of database connections and reuses them across application connections',
          'It runs in the same VPC as the database and is not publicly accessible',
        ],
        wrong: [
          'It caches the results of frequent queries in memory',
          'It adds read replicas when the connection count rises',
          'It converts SQL from one database engine to another',
          'It pools connections for Amazon DynamoDB tables as well',
        ],
        why: 'RDS Proxy pools and reuses connections to relational databases on Amazon RDS and Aurora, and it must be in the database’s VPC; it cannot be made public. Caching results is the job of ElastiCache, replicas are added by you or by Aurora Auto Scaling, schema and SQL conversion belong to migration tools, and DynamoDB is reached over HTTPS without database connections.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-performance-global-facts',
    4,
    'For each multi-Region feature, ask where a write can be accepted and how the other Regions receive it.',
    [
      {
        key: 'aurora-global',
        question:
          'A team compares multi-Region database options and writes down facts about Aurora Global Database. Which statements are correct?',
        right: [
          'One primary Region accepts writes, and the secondary clusters are read-only',
          'Replication to secondary Regions uses the storage layer and typically lags by under a second',
        ],
        wrong: [
          'Every Region accepts writes independently, and conflicts are settled by last writer wins',
          'Secondary clusters must be in the same Region as the primary cluster',
          'Replication to secondary Regions is done by an AWS DMS task that the team operates',
          'Aurora Auto Scaling adds replicas to the secondary clusters as load grows',
        ],
        why: 'An Aurora Global Database has a single primary Region for writes and read-only secondary clusters in other Regions, kept current by storage-based replication with typically under a second of lag. Multi-active writes with last writer wins describe DynamoDB global tables. No DMS task is involved, and Aurora Auto Scaling is not supported on secondary clusters.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-performance-capacity-facts',
    3,
    'Each database service has its own unit of capacity. Match the unit to the service before judging the statement.',
    [
      {
        key: 'units',
        question:
          'A capacity plan lists how each data store in a design will be sized. Which statements describe capacity planning correctly?',
        right: [
          'A provisioned DynamoDB table is sized in read capacity units and write capacity units',
          'An RDS DB instance is sized by its instance class for compute and its storage type and IOPS for I/O',
        ],
        wrong: [
          'A DynamoDB table is sized by choosing a DB instance class for its partitions',
          'Adding Aurora Replicas raises the write capacity of an Aurora cluster',
          'A Multi-AZ standby doubles the read throughput of an RDS DB instance',
          'A read capacity unit covers any item size, so item size can be ignored',
        ],
        why: 'DynamoDB provisioned capacity is expressed in read and write capacity units, which depend on item size and consistency. Relational instances are sized by instance class (CPU and memory) and by storage type, where Provisioned IOPS storage sets the I/O rate. Replicas add read capacity only, a Multi-AZ DB instance standby serves no traffic, and DynamoDB has no instance classes.',
      },
    ],
  ),
];

const analyticsSelects: readonly QuestionSource[] = [
  ...selectFamily(
    'awsa-data-analytics-transfer-select',
    3,
    'Pair each need with the service whose direction of work matches: one pulls data from storage it can reach, the other waits for clients to push.',
    [
      {
        key: 'two-needs',
        question:
          'A retailer has two ingestion needs for its data lake: (1) copy sales files from an on-premises NFS share to S3 every few hours, and (2) accept inventory files that suppliers send with SFTP clients. Which services cover them?',
        right: [
          'AWS DataSync for the copies from the NFS share',
          'AWS Transfer Family for the files sent by suppliers',
        ],
        wrong: [
          'Amazon Data Firehose for the copies from the NFS share',
          'Amazon Kinesis Data Streams for the files sent by suppliers',
          'A Tape Gateway for the files sent by suppliers',
          'Amazon Athena for the copies from the NFS share',
        ],
        why: 'DataSync connects to file storage such as an NFS share and copies it to S3 on a schedule, and Transfer Family provides the managed SFTP endpoint that stores what suppliers send in S3. Firehose and Kinesis Data Streams take streaming records from producers that call their APIs, a tape gateway serves backup software, and Athena queries data that is already in S3.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-data-analytics-processing-select',
    4,
    'Compare the processing options by who manages the cluster and by which frameworks the team is able to bring along.',
    [
      {
        key: 'emr-or-glue',
        question:
          'A team decides between Amazon EMR and AWS Glue for transforming data in its lake. Which statements should guide the decision?',
        right: [
          'Amazon EMR suits teams that need control of the cluster and frameworks such as Spark, Hive and HBase',
          'AWS Glue ETL jobs are serverless, so there is no cluster for the team to size or patch',
        ],
        wrong: [
          'Amazon EMR requires the data to be loaded into Amazon Redshift before it is processed',
          'AWS Glue crawlers are the component that performs the transformations',
          'Amazon EMR task nodes are where HDFS data is stored durably',
          'AWS Glue ETL jobs can read .csv files but cannot write columnar formats',
        ],
        why: 'EMR is the managed platform for open-source big data frameworks with configurable clusters, the natural home for existing Spark, Hive or HBase work. Glue runs ETL jobs without any cluster to manage. EMR processes data directly in S3, crawlers only catalog, task nodes run tasks and hold no HDFS data, and Glue jobs write Parquet and ORC.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const performanceQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsa-storage-performance': storagePerformance,
  'awsa-compute-performance': [...computePerformance, ...computeSelects],
  'awsa-database-performance': [...databasePerformance, ...databaseSelects],
  'awsa-data-analytics': [...dataAnalytics, ...analyticsSelects],
};
