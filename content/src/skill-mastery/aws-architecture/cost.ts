import type { QuestionSource } from '@pracstack/content-model';
import { json, plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * SAA-C03 Domain 4, Design Cost-Optimized Architectures: storage (4.1),
 * compute (4.2) and databases (4.3). Questions state cost relationships as
 * AWS documents them. Every price, rate and usage figure in a calculation is
 * invented for the exercise and labeled as illustrative; none is a real price.
 */

const storageCost: readonly QuestionSource[] = [
  // Storage types and what each one bills for
  ...scenarioFamily(
    'awsa-storage-cost-billing-basis',
    1,
    'For each service, ask what the meter counts: the capacity you asked for, or the data that is actually there.',
    [
      {
        key: 'provisioned-or-used',
        question:
          'Which statement correctly describes what these storage services bill for when data is at rest?',
        correct:
          'An EBS `gp3` volume bills for its provisioned size, while Amazon S3 and Amazon EFS bill for the data stored',
        wrong: [
          'An EBS `gp3` volume bills for the blocks written, while Amazon EFS bills for a size fixed at creation',
          'An S3 bucket bills for capacity reserved at creation, while an EBS `gp3` volume bills for data stored',
          'All three bill for provisioned capacity, and the unused part is credited at the end of the month',
        ],
        why: 'A `gp3` volume is block storage with a size you choose, and the whole size is billed whether it is full or empty. Amazon S3 (object storage) and Amazon EFS (file storage) have no size to choose: they grow and shrink with the data and bill for what is stored. That difference is why an oversized volume is wasted money and an oversized bucket does not exist.',
      },
      {
        key: 'colder-class-trade',
        question:
          'An architect moves objects from S3 Standard to a colder storage class such as S3 Glacier Deep Archive. What is the general cost trade?',
        correct:
          'The price to store each gigabyte falls, while retrieval charges, retrieval time and the minimum storage duration rise',
        wrong: [
          'The price to store each gigabyte falls and retrieval becomes free, while durability drops to one Availability Zone',
          'The price to store each gigabyte rises, while request charges and data transfer charges no longer apply',
          'The price to store each gigabyte is unchanged, while only the charge for data transfer out to the internet falls',
        ],
        why: 'Colder classes are cheaper to keep data in and more expensive and slower to read from, and they bill each object for a minimum time. That is why they suit data that is kept long and read rarely. Durability does not drop in the archive classes, which still store data across at least three Availability Zones, and requests and transfer out are still billed.',
      },
    ],
  ),

  // Selecting the appropriate storage tier
  ...scenarioFamily(
    'awsa-storage-cost-s3-class',
    2,
    'Three facts decide the class: how often the data is read, how fast a read must be, and whether the data could be created again if it were lost.',
    [
      {
        key: 'recreatable-thumbnails',
        question:
          'A photo service keeps preview images that it can regenerate from the originals at any time. Previews are kept for years, are each several megabytes, are read a few times a month and must load in milliseconds. Which of these storage classes has the lowest cost that meets the requirements?',
        correct: 'S3 One Zone-IA',
        wrong: ['S3 Standard', 'S3 Standard-IA', 'S3 Glacier Flexible Retrieval'],
        why: 'The previews are read infrequently and need millisecond access, which points to an infrequent-access class. Because they can be recreated, they do not need to survive the loss of an Availability Zone, and S3 One Zone-IA is less expensive than S3 Standard-IA for exactly that reason. S3 Standard costs more to store in, and S3 Glacier Flexible Retrieval needs a restore that takes minutes to hours.',
      },
      {
        key: 'yearly-audit-archive',
        question:
          'A bank must keep transaction records for 10 years. Auditors request a sample at most once a year and accept waiting two days for it. Which storage class meets the requirement at the lowest storage cost?',
        correct: 'S3 Glacier Deep Archive',
        wrong: ['S3 Glacier Instant Retrieval', 'S3 Glacier Flexible Retrieval', 'S3 Standard-IA'],
        why: 'S3 Glacier Deep Archive is the lowest-cost class and is designed for data read less than once a year with retrieval times of hours, which the two-day tolerance allows. Its 180-day minimum storage duration is irrelevant for data kept 10 years. The other classes retrieve faster than anyone here needs, and each one charges more per gigabyte stored for that speed.',
      },
      {
        key: 'quarterly-instant',
        difficulty: 3,
        question:
          'A clinic stores medical scans of about 80 MB each for at least 8 years. A scan is opened about once a quarter, and when a clinician opens one it must appear within milliseconds. Which storage class meets the requirements at the lowest cost?',
        correct: 'S3 Glacier Instant Retrieval',
        wrong: ['S3 Standard-IA', 'S3 Glacier Flexible Retrieval', 'S3 Glacier Deep Archive'],
        why: 'S3 Glacier Instant Retrieval is designed for long-lived data read about once a quarter that still needs millisecond access, and it stores more cheaply than S3 Standard-IA in return for a higher retrieval charge and a 90-day minimum. S3 Glacier Flexible Retrieval and S3 Glacier Deep Archive are cheaper again, but objects there must be restored first, which takes minutes to hours and misses the access requirement.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-cost-intelligent-tiering',
    2,
    'Who decides when an object is cold: a rule you write in advance, or the service watching each object? And which objects does the service watch at all?',
    [
      {
        key: 'unknown-pattern',
        question:
          'A data lake holds objects of several megabytes each. Some are read daily for a while, go quiet for months and then become popular again, and nobody can predict which. The company wants lower storage cost without retrieval charges and without writing rules per data set. Which choice fits best?',
        correct: 'S3 Intelligent-Tiering',
        wrong: [
          'S3 Standard-IA with a 30-day lifecycle transition',
          'S3 One Zone-IA with a 30-day lifecycle transition',
          'S3 Glacier Instant Retrieval set at upload',
        ],
        why: 'S3 Intelligent-Tiering watches each object and moves it between access tiers as its use changes, for a small monitoring charge per object and with no retrieval charges. A lifecycle rule moves objects by age only: data that becomes popular again in an infrequent-access class or in S3 Glacier Instant Retrieval pays a retrieval charge on every read and never moves back by itself.',
      },
      {
        key: 'small-objects',
        difficulty: 4,
        question:
          'A team proposes moving the bucket described below to S3 Intelligent-Tiering to cut its storage bill. Which assessment of the proposal is accurate?',
        code: plain(`Bucket: device-telemetry-raw
Objects:            900 million
Average size:       24 KB
Largest object:     90 KB
Access pattern:     unknown, varies by device
Current class:      S3 Standard`),
        correct:
          'It saves nothing: objects smaller than 128 KB are not monitored and stay in the Frequent Access tier',
        wrong: [
          'It saves from day 30, when unread objects of any size move to the Infrequent Access tier',
          'It raises the bill sharply, because every read in this class carries a retrieval charge',
          'It saves only once the Archive Access tier is activated, which accepts objects of any size',
        ],
        why: 'S3 Intelligent-Tiering does not monitor objects under 128 KB: they are always stored in the Frequent Access tier, so a bucket whose largest object is 90 KB never tiers down. The class has no retrieval charges, and the optional archive tiers apply to monitored objects only. A real saving here needs a different design, such as combining small objects into larger ones.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-cost-minimum-duration',
    4,
    'Work out the months each class actually bills for, not the months the data exists. Then multiply.',
    [
      {
        key: 'short-lived-ia',
        question:
          'An export job writes 600 GB of files that are never read and are deleted after 10 days. With the illustrative prices below, which class costs less for one batch, and why?',
        code: plain(`Illustrative prices (not real AWS prices), 30-day month
  S3 Standard       $0.025 per GB-month   no minimum storage duration
  S3 Standard-IA    $0.015 per GB-month   minimum storage duration 30 days`),
        correct:
          'S3 Standard at $5.00, because S3 Standard-IA bills each object for at least 30 days, which is $9.00',
        wrong: [
          'S3 Standard-IA at $3.00, because its lower rate applies to the 10 days the objects exist',
          'S3 Standard-IA at $9.00, because S3 Standard bills each object for at least 30 days, which is $15.00',
          'Neither: both cost $5.00, because a minimum duration applies only to objects under 128 KB',
        ],
        why: 'S3 Standard bills the time used: 600 GB x $0.025 x 10/30 of a month = $5.00. S3 Standard-IA bills at least 30 days per object, so deleting on day 10 still costs a full month: 600 GB x $0.015 = $9.00. The lower rate loses to the minimum duration. The $3.00 figure forgets the minimum, and S3 Standard has no minimum duration at all.',
      },
      {
        key: 'archive-120-days',
        difficulty: 5,
        question:
          'A company keeps 10,000 GB of database exports for 120 days and then deletes them. Restores are rare and may take two days. With the illustrative prices below, which class costs less over the life of the data?',
        code: plain(`Illustrative prices (not real AWS prices), 30-day month
  S3 Glacier Flexible Retrieval   $0.004 per GB-month   minimum 90 days
  S3 Glacier Deep Archive         $0.001 per GB-month   minimum 180 days`),
        correct:
          'S3 Glacier Deep Archive at $60: even billed for its full 180-day minimum, it stays below $160',
        wrong: [
          'S3 Glacier Flexible Retrieval at $160, because Deep Archive refuses deletes before day 180',
          'S3 Glacier Deep Archive at $40, because storage is billed only for the 120 days the data exists',
          'S3 Glacier Flexible Retrieval at $120, because its 90-day minimum caps the billed time at 3 months',
        ],
        why: 'Flexible Retrieval: 120 days is past its 90-day minimum, so 4 months are billed: 10,000 GB x $0.004 x 4 = $160. Deep Archive: deleting on day 120 adds a prorated charge for the remaining 60 days, so 6 months are billed: 10,000 GB x $0.001 x 6 = $60. A minimum duration is a charge, not a lock: early deletion is allowed, and here the colder class still wins.',
      },
    ],
  ),

  // Managing S3 object lifecycles; selecting the correct data lifecycle
  ...scenarioFamily(
    'awsa-storage-cost-lifecycle-rule',
    3,
    'A lifecycle rule has two kinds of action: move to another class, and delete. Check which objects each action really touches.',
    [
      {
        key: 'log-ages',
        question:
          'Application logs of about 5 MB each are searched daily for 30 days. After that they are opened a few times a year, and must then open at once. Policy requires deleting them after one year. Which lifecycle configuration meets this at the lowest cost?',
        correct: 'Transition to S3 Standard-IA after 30 days, and expire after 365 days',
        wrong: [
          'Transition to S3 Glacier Deep Archive after 30 days, and expire after 365 days',
          'Transition to S3 One Zone-IA after 30 days, and keep the objects indefinitely',
          'Keep the objects in S3 Standard for their whole life, and expire after 365 days',
        ],
        why: 'After 30 days the logs are read rarely but must open immediately, which is what S3 Standard-IA is for, and the expiration action enforces the one-year policy. S3 Glacier Deep Archive would need a restore that takes hours. Keeping objects indefinitely breaks the deletion policy and pays for storage forever. Staying in S3 Standard works but pays the highest storage price for eleven quiet months.',
      },
      {
        key: 'noncurrent-versions',
        difficulty: 4,
        question:
          'A bucket has versioning enabled and the lifecycle configuration below. No report older than 90 days is visible in the console, yet the storage billed under `reports/` keeps growing. Which change stops the growth?',
        code: json(`{
  "Rules": [
    {
      "ID": "expire-reports",
      "Status": "Enabled",
      "Filter": { "Prefix": "reports/" },
      "Expiration": { "Days": 90 }
    }
  ]
}`),
        correct:
          'Add a `NoncurrentVersionExpiration` action, because expiring a current version only adds a delete marker',
        wrong: [
          'Lower `Days` to 30, because the expiration clock restarts every time an object is read',
          'Replace the prefix filter with a tag filter, because prefix rules skip versioned objects',
          'Add a transition to S3 Standard-IA, because expired objects are billed until they change class',
        ],
        why: 'In a versioned bucket, the `Expiration` action does not remove data: it places a delete marker on top and the old version becomes noncurrent, still stored and still billed. Only `NoncurrentVersionExpiration` permanently removes noncurrent versions. Expiration counts from creation, not from last access, prefix filters work on versioned buckets, and a transition would only make the hidden versions cheaper, not stop the growth.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-cost-small-object-archive',
    5,
    'Archive classes add a fixed amount of storage and one request to every object. Compare that fixed amount with the size of the object itself.',
    [
      {
        key: 'sensor-files',
        question:
          'A utility must keep the files below for 5 years. They are never read one by one; if ever needed, a whole day is restored and a wait of two days is fine. Which design has the lowest storage cost?',
        code: plain(`Files:             50 million, 10 KB each (500 GB in total), 140,000 new per day
Archive overhead:  each object archived to S3 Glacier Flexible Retrieval or
                   S3 Glacier Deep Archive adds 40 KB of metadata
                   (32 KB billed at the archive rate, 8 KB at the S3 Standard rate)
Requests:          every object transitioned by a lifecycle rule is one billed request`),
        correct:
          'Combine each day of files into one large archive object and store it in S3 Glacier Deep Archive',
        wrong: [
          'Upload each file to S3 Standard and transition it to S3 Glacier Deep Archive after one day',
          'Upload each file to S3 Intelligent-Tiering with the Deep Archive Access tier activated',
          'Upload each file to S3 One Zone-IA, which bills a 10 KB object for the space it occupies',
        ],
        why: 'Archived one by one, every 10 KB file carries 40 KB of overhead: 50 million x 8 KB = 400 GB billed at the S3 Standard rate plus 1,600 GB at the archive rate, for 500 GB of data, and 50 million transition requests. One archive per day removes almost all of that. Intelligent-Tiering never tiers objects under 128 KB, and One Zone-IA bills each small object as 128 KB.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-storage-cost-retrieval-tradeoff',
    3,
    'Add the two parts of the bill for each class: what it costs to keep the data for a month, and what it costs to read what is read.',
    [
      {
        key: 'light-reads',
        question:
          'A bucket holds 2,000 GB of documents larger than 1 MB that are kept for years. About 500 GB is read each month. With the illustrative prices below, which class costs less per month?',
        code: plain(`Illustrative prices (not real AWS prices)
  S3 Standard       $0.025 per GB-month stored   no retrieval charge
  S3 Standard-IA    $0.015 per GB-month stored   $0.010 per GB retrieved`),
        correct: 'S3 Standard-IA at $35, compared with $50 for S3 Standard',
        wrong: [
          'S3 Standard at $50, compared with $55 for S3 Standard-IA',
          'S3 Standard-IA at $30, compared with $50 for S3 Standard',
          'S3 Standard at $35, compared with $50 for S3 Standard-IA',
        ],
        why: 'S3 Standard: 2,000 GB x $0.025 = $50, with nothing extra for reads. S3 Standard-IA: storage 2,000 GB x $0.015 = $30, plus retrieval 500 GB x $0.010 = $5, in total $35. With a quarter of the data read each month, the retrieval charge is small next to the storage saving. The $30 figure leaves the retrieval charge out.',
      },
      {
        key: 'heavy-reads',
        difficulty: 4,
        question:
          'A bucket holds 2,000 GB of media files that a nightly job reads in part, 3,000 GB in total each month. A colleague wants to move it to S3 Standard-IA "because it is cheaper per gigabyte". With the illustrative prices below, what is the monthly result?',
        code: plain(`Illustrative prices (not real AWS prices)
  S3 Standard       $0.025 per GB-month stored   no retrieval charge
  S3 Standard-IA    $0.015 per GB-month stored   $0.010 per GB retrieved`),
        correct: 'The bill rises from $50 to $60, because retrieval charges exceed the saving',
        wrong: [
          'The bill falls from $50 to $30, because only the storage rate changes',
          'The bill falls from $50 to $45, because retrieval is charged once per object',
          'The bill stays at $50, because reads from the same Region are not retrievals',
        ],
        why: 'S3 Standard: 2,000 GB x $0.025 = $50. S3 Standard-IA: storage 2,000 GB x $0.015 = $30, plus retrieval 3,000 GB x $0.010 = $30, in total $60. The retrieval charge applies per gigabyte every time data is read, wherever the reader is, so data that is read more than once a month belongs in S3 Standard however attractive the storage rate looks.',
      },
    ],
  ),
  // Block storage options by cost
  ...scenarioFamily(
    'awsa-storage-cost-ebs-type',
    2,
    'Start from what the workload needs most (random IOPS, sequential throughput, or simply cheap space) and from whether the instance has to boot from the volume.',
    [
      {
        key: 'sequential-logs',
        question:
          'An EC2 analytics job runs all day reading and writing very large log files from start to end on a 4 TiB data volume. Throughput in MiB/s matters; random IOPS do not. Which EBS volume type meets this at the lowest cost?',
        correct: 'Throughput Optimized HDD (`st1`)',
        wrong: ['General Purpose SSD (`gp3`)', 'Provisioned IOPS SSD (`io2`)', 'Cold HDD (`sc1`)'],
        why: 'HDD-backed volumes are built for large sequential work where throughput is the measure, and they cost less per gigabyte than SSD. `st1` is the HDD type for frequently accessed, throughput-intensive data such as log processing. `sc1` is cheaper still but is meant for data that is accessed infrequently, and the SSD types charge for random IOPS performance this job does not use.',
      },
      {
        key: 'boot-volume',
        difficulty: 3,
        question:
          'To cut cost, an engineer plans to convert every volume of a fleet of archive servers to Cold HDD (`sc1`): the 30 GiB root volumes and the 2 TiB data volumes, which hold rarely read files. What should the architect change in the plan?',
        correct:
          'Keep the root volumes on `gp3`, because HDD volume types cannot be boot volumes, and use `sc1` for data',
        wrong: [
          'Use `st1` for the root volumes, because only `sc1` is refused as a boot volume, and `sc1` for data',
          'Keep every volume on `gp3`, because `sc1` volumes cannot be attached to running instances',
          'Use `io2` for the data volumes, because rarely read data needs provisioned IOPS to stay available',
        ],
        why: 'Neither HDD type (`st1`, `sc1`) is supported as a boot volume, so the root volumes must stay on an SSD type, and `gp3` is the general-purpose choice. For rarely read data where the lowest storage cost matters, `sc1` is the right type and attaches to a running instance like any other volume. Provisioned IOPS add cost that cold data cannot use.',
      },
      {
        key: 'iops-on-small-volume',
        difficulty: 4,
        question:
          'A database stores 300 GiB and needs 9,000 IOPS; single-digit millisecond latency is acceptable. Years ago the team got the IOPS by creating a 3,000 GiB `gp2` volume, because `gp2` performance grows with size. Which replacement meets the need at the lowest cost?',
        correct:
          'A 300 GiB `gp3` volume with IOPS raised to 9,000, since `gp3` sets performance apart from size',
        wrong: [
          'A 300 GiB `io2` volume with 9,000 IOPS, since only Provisioned IOPS SSD goes past the `gp3` baseline',
          'A 3,000 GiB `gp3` volume at its baseline, since `gp3` performance also grows with volume size',
          'A 300 GiB `st1` volume, since HDD has the lowest price per gigabyte and accepts provisioned IOPS',
        ],
        why: 'A `gp3` volume includes a baseline of 3,000 IOPS and 125 MiB/s whatever its size, and more can be provisioned separately for an extra charge, up to far more than 9,000. So the volume can be the size of the data instead of ten times larger. `io2` is for sub-millisecond latency, the highest durability or IOPS beyond what `gp3` offers, at a higher price. HDD volumes cannot deliver thousands of random IOPS.',
      },
    ],
  ),

  // Backup and archival: snapshot lifecycle and the archive tier
  ...selectFamily(
    'awsa-storage-cost-snapshot-tier',
    3,
    'A snapshot in the standard tier stores only what changed. Ask what happens to that property, and to the bill, when a snapshot moves to the archive tier.',
    [
      {
        key: 'yearly-compliance',
        question:
          'A company must keep one snapshot of each data volume per quarter for 7 years. These snapshots are almost never restored, and a restore may take up to three days. Which two measures give the lowest snapshot storage cost with the least manual work?',
        right: [
          'Move the quarterly snapshots to the EBS Snapshots Archive tier',
          'Use an Amazon Data Lifecycle Manager policy to create, archive and delete them on schedule',
        ],
        wrong: [
          'Copy the quarterly snapshots to a second Region and delete the originals',
          'Create a full-size `sc1` volume from each snapshot and detach it',
          'Register each quarterly snapshot as an AMI so that it is stored compressed',
        ],
        why: 'The archive tier stores snapshots at a lower price than the standard tier and is meant for snapshots kept 90 days or longer that are rarely restored; a restore can take up to 72 hours, which fits. Amazon Data Lifecycle Manager automates creation, archiving and deletion at no extra charge. A copy in another Region is billed at the standard tier there, a volume bills its full provisioned size, and an AMI is backed by the same snapshots.',
      },
      {
        key: 'daily-short',
        difficulty: 4,
        question:
          'A 500 GiB volume changes about 2% per day. Daily snapshots are kept for 14 days. A colleague proposes archiving every daily snapshot "because the archive tier is cheaper per gigabyte". Which two statements show why this would raise the cost?',
        right: [
          'Archiving turns each incremental snapshot into a full snapshot, so far more data is stored',
          'A snapshot deleted after 14 days is still billed for the 90-day minimum archive period',
        ],
        wrong: [
          'Archived snapshots stay incremental, but each one is billed at the standard rate for a year',
          'An archived snapshot cannot be deleted before it has been restored to the standard tier',
          'The archive tier accepts one snapshot per volume, so thirteen of the fourteen would fail',
        ],
        why: 'In the standard tier each daily snapshot holds only the changed blocks, about 10 GiB here. Archived, each becomes a full snapshot of all written blocks, up to 500 GiB, so the lower rate applies to many times more data. The archive tier also has a 90-day minimum, and deleting sooner bills the rest of the period. Archived snapshots can be deleted directly, and a volume can have several of them.',
      },
    ],
  ),

  // File storage tiering
  ...scenarioFamily(
    'awsa-storage-cost-efs-lifecycle',
    2,
    'EFS has storage classes too, and it can move a file by itself when nobody has opened it for a while. Then check what a read from a colder class costs.',
    [
      {
        key: 'stale-project-files',
        question:
          'Linux build servers in three Availability Zones share an Amazon EFS file system of project files. Most files are not opened again after their first month, but any file may be needed without warning. Which change lowers the storage cost with the least effort?',
        correct:
          'Set EFS lifecycle policies that move files not accessed for a period to EFS Infrequent Access and EFS Archive',
        wrong: [
          'Copy the older files each month to a Cold HDD (`sc1`) volume attached to one of the servers',
          'Switch the file system from Elastic throughput to Provisioned throughput at a low setting',
          'Replace the file system with one `gp3` volume per server and synchronize the volumes nightly',
        ],
        why: 'EFS lifecycle management moves files that have not been accessed for a set time to the lower-priced EFS Infrequent Access and EFS Archive storage classes, and the files stay in the same file system under the same paths. An `sc1` volume serves one instance in one Availability Zone and needs a copy job, throughput mode does not change the storage price, and per-server volumes bill for provisioned space several times over.',
      },
      {
        key: 'ia-read-heavy',
        difficulty: 4,
        question:
          'After the lifecycle configuration below was applied, the monthly EFS bill went up instead of down. Which explanation and correction fit the evidence?',
        code: plain(`Lifecycle configuration
  Transition into IA:        7 days since last access in Standard
  Transition into Archive:   none
  Transition into Standard:  none

Usage
  Stored: 4 TB, of which 3.6 TB is now in EFS Infrequent Access
  A reporting job reads about 3 TB of the older files every week`),
        correct:
          'Reads from Infrequent Access are charged per gigabyte and the job pays weekly; keep this data in Standard',
        wrong: [
          'Infrequent Access bills for provisioned capacity, and 3.6 TB was reserved; shrink the reservation',
          'Lifecycle transitions are charged per hour while files wait; shorten the period from 7 days to 1 day',
          'Files in Infrequent Access are stored twice for durability; switch to a One Zone file system',
        ],
        why: 'The colder EFS classes cost less to store in but add a data access charge for every gigabyte read. A job that reads 3 TB of Infrequent Access data every week pays that charge again each week, which can outweigh the storage saving, and with no transition back the files stay there. Data read this often belongs in EFS Standard: use a longer period or no IA policy. EFS never bills for provisioned storage.',
      },
    ],
  ),

  // Selecting the most cost-effective storage service
  ...scenarioFamily(
    'awsa-storage-cost-service-choice',
    2,
    'Name the access method first (API, shared file system, or a disk for one server). The cheapest service is the cheapest one that offers that method.',
    [
      {
        key: 'shared-linux',
        question:
          'Twenty Linux application servers across three Availability Zones must read and write the same directory tree with POSIX permissions. The amount of data swings between 200 GB and 3 TB during the year, and the company wants to pay only for what is stored. Which service fits at the lowest cost?',
        correct: 'Amazon EFS with Elastic throughput',
        wrong: [
          'An `io2` volume with Multi-Attach enabled',
          'Amazon FSx for Windows File Server',
          'A 3 TiB `gp3` volume on each server',
        ],
        why: 'Amazon EFS is a shared NFS file system that many instances in several Availability Zones mount at once, and it bills for the data stored, so the swing between 200 GB and 3 TB is paid as it happens. Multi-Attach works only inside one Availability Zone and does not give a shared file system by itself. FSx for Windows File Server offers SMB for Windows clients, and per-server volumes bill twenty times for the peak size.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-storage-cost-windows-file-share',
    3,
    'The service is given by the protocol. The cost levers are then inside the service: the kind of disk behind it, and how much of the data is duplicated.',
    [
      {
        key: 'department-shares',
        question:
          'A company moves department file shares to AWS. Clients are Windows desktops that use SMB with Active Directory permissions. The data is mostly office documents with many near-identical copies, read occasionally with modest throughput needs. Which two choices give the lowest storage cost that meets the requirements?',
        right: [
          'Amazon FSx for Windows File Server with HDD storage',
          'Data deduplication turned on for the file system',
        ],
        wrong: [
          'Amazon FSx for Lustre with a persistent SSD deployment',
          'Amazon EFS with lifecycle policies to EFS Archive',
          'An `io2` volume shared from one Windows instance',
        ],
        why: 'FSx for Windows File Server provides SMB shares integrated with Active Directory. It offers SSD and HDD storage, and HDD is the lower-cost type suited to occasional access with modest performance needs; data deduplication then stores repeated content once. FSx for Lustre is a high-performance file system for compute workloads, Amazon EFS serves NFS clients rather than SMB, and a self-managed file server on `io2` pays for the most expensive block storage and must be operated.',
      },
    ],
  ),

  // Access options: Requester Pays
  ...scenarioFamily(
    'awsa-storage-cost-requester-pays',
    2,
    'Split the bill for a shared bucket into its parts: keeping the data, each request, and each gigabyte downloaded. Who should pay which part?',
    [
      {
        key: 'shared-dataset',
        question:
          'A research institute stores 40 TB of sequencing data in Amazon S3. Partner universities download it heavily, each from its own AWS account. The institute agrees to pay for storing the data but not for the partners’ downloads. Which design achieves this?',
        correct: 'Enable Requester Pays on the bucket and grant the partner accounts access',
        wrong: [
          'Put Amazon CloudFront in front of the bucket and give the partners signed URLs',
          'Generate presigned URLs with the institute’s credentials for each partner',
          'Replicate the bucket to one Region per partner and share the replica buckets',
        ],
        why: 'With Requester Pays, the bucket owner keeps paying for storage while the authenticated requester pays for the request and the data it downloads. CloudFront distributions and presigned URLs created with the institute’s credentials are both billed to the institute. Replication adds storage and transfer charges for the institute and still leaves the download charges with the bucket owner.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-storage-cost-requester-pays-rules',
    3,
    'A charge can only be sent to someone AWS can identify. What follows for the kind of request a Requester Pays bucket can accept?',
    [
      {
        key: 'what-holds',
        question:
          'An architect enables Requester Pays on a general purpose bucket that holds a public-interest data set. Which two statements about the result are correct?',
        right: [
          'Anonymous requests are refused, because each request must come from an authenticated AWS identity',
          'The bucket owner continues to pay for the storage of the objects in the bucket',
        ],
        wrong: [
          'Each requester is billed a share of the storage in proportion to what it downloads',
          'The bucket becomes readable by any AWS account without a bucket policy or other grant',
          'Requests from the same Region as the bucket stay on the bucket owner’s bill',
        ],
        why: 'Requester Pays moves the request and data download charges to the requester, and that requires knowing who the requester is: anonymous access is not allowed, and each request must state that the requester accepts the charge. Storage is always paid by the bucket owner. The setting changes who pays, not who is permitted, so access still has to be granted, and it applies to requesters wherever they are.',
      },
    ],
  ),

  // Lowest-cost transfer and migration to storage services
  ...scenarioFamily(
    'awsa-storage-cost-transfer-method',
    4,
    'Turn the data size into megabits and divide by the megabits per second you can really use. The answer in days decides between the network and a physical route.',
    [
      {
        key: 'link-fits',
        question:
          'A company must copy the file server below to Amazon S3 once, within 21 days. It wants the lowest cost and no new circuits or equipment. Which approach meets the deadline?',
        code: plain(`Data to move:     60 TB on an NFS file server
Existing link:    500 Mbps internet connection
Usable for this:  80% (400 Mbps), around the clock
Conversion:       1 TB = 8,000,000 megabits`),
        correct: 'AWS DataSync over the existing link, which needs about 14 days',
        wrong: [
          'A new 10 Gbps AWS Direct Connect connection, which needs about 1 day once installed',
          'AWS Transfer Family with SFTP over the existing link, which needs about 3 days',
          'An AWS Storage Gateway Tape Gateway over the existing link, which needs about 7 days',
        ],
        why: '60 TB x 8,000,000 = 480,000,000 megabits; divided by 400 Mbps that is 1,200,000 seconds, or about 13.9 days, inside the 21 days. DataSync is the managed online transfer service for NFS to S3 and uses the link the company already has. A new Direct Connect circuit adds cost and installation time for a one-time copy, and the other services do not make the same link faster: the arithmetic is the same for every protocol.',
      },
      {
        key: 'link-too-slow',
        difficulty: 5,
        question:
          'A media company that became an AWS customer this year, with Enterprise Support, must move the archive below to Amazon S3 within 60 days. Which approach meets the deadline?',
        code: plain(`Data to move:     400 TB on network-attached storage the company owns
Existing link:    100 Mbps, all of it usable around the clock
Conversion:       1 TB = 8,000,000 megabits
Note:             AWS Snowball Edge is closed to new customers`),
        correct:
          'Take the storage devices to an AWS Data Transfer Terminal and upload over its high-speed connection',
        wrong: [
          'Run AWS DataSync over the existing link with its bandwidth limit removed and verification off',
          'Order Snowball Edge Storage Optimized devices and ship them back in several rounds',
          'Enable S3 Transfer Acceleration on the bucket and upload over the existing link in parallel',
        ],
        why: '400 TB x 8,000,000 = 3,200,000,000 megabits; at 100 Mbps that is 32,000,000 seconds, about 370 days, so no tool that uses this link can meet 60 days. Transfer Acceleration and tuning do not widen the company’s own connection. Snowball Edge is no longer offered to new customers. A Data Transfer Terminal is an AWS facility where a customer brings its own devices and uploads over a fast link.',
      },
      {
        key: 'partner-sftp',
        difficulty: 2,
        question:
          'Suppliers deliver invoice files every night with SFTP clients they will not replace. The company wants the files to land in Amazon S3 and does not want to run or patch servers. Which service fits with the least operational overhead?',
        correct: 'AWS Transfer Family',
        wrong: ['AWS DataSync', 'AWS Storage Gateway', 'AWS Direct Connect'],
        why: 'AWS Transfer Family is a managed endpoint for SFTP, FTPS, FTP and AS2 that stores what it receives in Amazon S3 or Amazon EFS, so the suppliers keep their clients and nobody operates a server. DataSync copies between storage systems the company controls and is not an SFTP endpoint for outsiders. Storage Gateway presents AWS storage to on-premises applications, and Direct Connect is a network link, not a file service.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-storage-cost-recurring-sync',
    3,
    'A recurring copy has to share the line with daytime traffic and has to prove that what arrived is what was sent. Which features do that for you?',
    [
      {
        key: 'nightly-nas',
        question:
          'An on-premises NAS must be copied to Amazon EFS every night. The office shares one internet link, so the copy may use only part of it, and only files that changed should be sent. Which two capabilities of AWS DataSync meet these needs without custom scripts?',
        right: [
          'Task scheduling together with a bandwidth limit for the transfer',
          'Incremental transfers with verification of the copied data',
        ],
        wrong: [
          'A managed SFTP endpoint that the NAS pushes files to',
          'A virtual tape library that the backup software writes to',
          'A dedicated private circuit that is included with each task',
        ],
        why: 'DataSync runs tasks on a schedule, can limit the bandwidth a task uses, transfers only what changed since the last run, and verifies the data at the destination, and it writes directly to Amazon EFS, Amazon S3 or Amazon FSx. An SFTP endpoint is AWS Transfer Family, a virtual tape library is the Tape Gateway of AWS Storage Gateway, and DataSync uses whatever network path exists; it does not come with a circuit.',
      },
    ],
  ),

  // Hybrid storage options
  ...scenarioFamily(
    'awsa-storage-cost-hybrid',
    3,
    'Ask what the on-premises software speaks today (files, disks or tapes), and let AWS storage sit behind that same interface.',
    [
      {
        key: 'local-cache-s3',
        question:
          'A factory application writes inspection images to an NFS share. The file server is full, and buying more disks is not approved. The application cannot be changed, recent images must stay fast to read locally, and all images should end up as objects in Amazon S3. Which option fits at the lowest cost?',
        correct:
          'An Amazon S3 File Gateway, which presents an NFS share and caches recent files locally',
        wrong: [
          'A Volume Gateway with stored volumes, which keeps the full data set on local disks',
          'An Amazon EFS file system mounted from the factory over the public internet',
          'A nightly AWS Transfer Family job that pulls the images from the file server',
        ],
        why: 'S3 File Gateway offers NFS and SMB shares on premises, stores each file as an object in Amazon S3 and keeps a local cache of recently used data, so the application is unchanged and local disks stop growing. Stored volumes keep everything on site, which is the capacity the factory lacks. EFS would not store objects in S3, and Transfer Family receives transfers from clients rather than pulling from a share.',
      },
      {
        key: 'tape-replace',
        difficulty: 2,
        question:
          'A company’s backup software writes to a physical tape library and ships tapes to a vault. It wants to stop buying tapes and paying for the vault, without replacing the backup software. Which option fits?',
        correct: 'AWS Storage Gateway Tape Gateway',
        wrong: ['Amazon S3 File Gateway', 'AWS DataSync', 'Amazon FSx for Lustre'],
        why: 'Tape Gateway presents a virtual tape library to existing backup software and stores the virtual tapes in Amazon S3, archiving them to S3 Glacier Flexible Retrieval or S3 Glacier Deep Archive, so the tapes and the vault go away while the software stays. S3 File Gateway presents file shares, not tapes. DataSync copies files between storage systems, and FSx for Lustre is a file system for compute workloads.',
      },
    ],
  ),

  // Designing storage strategies: batch uploads compared with individual uploads
  ...scenarioFamily(
    'awsa-storage-cost-batch-uploads',
    3,
    'Amazon S3 charges for each write request as well as for the bytes. Count the requests in each design.',
    [
      {
        key: 'sensor-readings',
        question:
          'One thousand machines each produce small readings, 2,000,000 a day in total, and each reading is uploaded to Amazon S3 as its own object. Analysts query the data once a day. With the illustrative price below, which design lowers the request cost the most while meeting the need?',
        code: plain(`Illustrative price (not a real AWS price)
  PUT request:  $0.005 per 1,000 requests

Today:  2,000,000 PUT requests per day`),
        correct:
          'Buffer on each machine and upload one combined object per hour: 24,000 requests, $0.12 a day instead of $10',
        wrong: [
          'Upload each reading with a multipart upload: 2,000,000 requests, but billed at a tenth of the rate',
          'Upload each reading to S3 One Zone-IA: 2,000,000 requests, with no request charge in that class',
          'Upload each reading through S3 Transfer Acceleration: 2,000,000 requests, billed as one session',
        ],
        why: 'Today: 2,000,000 / 1,000 x $0.005 = $10.00 a day in PUT requests. Batched: 1,000 machines x 24 uploads = 24,000 requests, and 24,000 / 1,000 x $0.005 = $0.12 a day, with fewer, larger objects that are also cheaper to list, transition and query. Analysts read once a day, so an hour of delay costs nothing. Multipart uploads add requests, and every storage class and transfer feature bills per request.',
      },
    ],
  ),

  // Determining the correct storage size; when storage auto scaling is required
  ...scenarioFamily(
    'awsa-storage-cost-volume-sizing',
    3,
    'Which direction can a volume be resized in without rebuilding it? Size for today with that answer in mind.',
    [
      {
        key: 'growth-headroom',
        question:
          'A new application will store about 150 GiB in its first year and grow by roughly 15 GiB a month. A developer proposes a 2 TiB `gp3` data volume "so that we never have to touch it". Which sizing approach costs the least without risking the workload?',
        correct:
          'Provision near the current need and increase the size with Elastic Volumes as the data grows',
        wrong: [
          'Provision the 2 TiB now, because only the blocks that are written on a `gp3` volume are billed',
          'Provision the 2 TiB now and shrink the volume with Elastic Volumes if the space stays empty',
          'Provision 2 TiB of `sc1` instead, because Cold HDD is billed for used space rather than size',
        ],
        why: 'A `gp3` volume bills for its provisioned size, so 2 TiB costs the same full or empty. Elastic Volumes can increase the size of a volume while it is in use, but cannot decrease it, so the low-cost path is to start close to the need and grow. Starting big cannot be undone without building a new volume and copying. `sc1` is also billed by provisioned size and suits cold sequential data, not an application volume.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-storage-cost-auto-scaling-need',
    4,
    'Sort the stores into two groups: those with a size somebody chose, and those with no size at all. Only the first group can run full.',
    [
      {
        key: 'which-run-full',
        question:
          'A design contains the five data stores below. Data volumes are hard to predict, and the team does not want to over-provision "to be safe". For which two stores must the team plan storage auto scaling or capacity increases, because the store has an allocated size that can run full?',
        right: [
          'An Amazon RDS for PostgreSQL DB instance with allocated storage',
          'An Amazon FSx for Windows File Server file system',
        ],
        wrong: [
          'An Amazon S3 general purpose bucket',
          'An Amazon EFS file system',
          'An Amazon DynamoDB table in on-demand mode',
        ],
        why: 'An RDS DB instance has allocated storage; RDS storage autoscaling can raise it automatically when free space runs low, and without it someone must watch and modify the instance. An FSx for Windows File Server file system has a storage capacity that is increased on request. Amazon S3, Amazon EFS and DynamoDB have no storage size to set: they grow with the data and bill for what is stored, so nothing has to scale.',
      },
    ],
  ),

  // Selecting the appropriate backup and archival solution
  ...selectFamily(
    'awsa-storage-cost-backup-plan',
    3,
    'Separate two ages of a backup: the weeks when a restore is likely and must be quick, and the years when it only has to exist.',
    [
      {
        key: 'monthly-efs',
        question:
          'Monthly backups of an Amazon EFS file system must be kept for 5 years for an audit. Restores from backups older than a few weeks are very unlikely and may be slow. The team wants one managed, policy-driven solution. Which two parts of an AWS Backup plan give the lowest cost for this?',
        right: [
          'A lifecycle setting that moves each recovery point to cold storage after about a month',
          'A retention period of 5 years, after which AWS Backup deletes the recovery point',
        ],
        wrong: [
          'A copy of every recovery point to a second Region, kept in warm storage',
          'A daily schedule in addition to the monthly one, so that each backup is smaller',
          'A retention period that never expires, so that no recovery point is billed for early deletion',
        ],
        why: 'An AWS Backup plan can move recovery points of supported resources such as Amazon EFS from warm storage to lower-priced cold storage after a set number of days, and delete them when the retention period ends; retention must be at least 90 days longer than the move to cold storage, which 5 years easily is. A second-Region copy and extra daily backups add storage nobody asked for, and keeping backups forever pays for years beyond the requirement.',
      },
    ],
  ),

  // Cost management tools and features for storage
  ...selectFamily(
    'awsa-storage-cost-attribution',
    3,
    'To split a bill by team you need two things: a label on every resource that the billing system knows about, and a tool that groups by it.',
    [
      {
        key: 'per-team-buckets',
        question:
          'Six teams keep their data in buckets in one AWS account, and the monthly S3 charge has doubled. Every bucket already has a `team` tag. The finance lead wants a monthly chart of S3 cost per team. Which two steps produce it with the least effort?',
        right: [
          'Activate `team` as a cost allocation tag in the Billing and Cost Management console',
          'Group the S3 cost by the `team` tag in AWS Cost Explorer',
        ],
        wrong: [
          'Create one AWS Budgets budget per team and read the cost from its alerts',
          'Enable Requester Pays on each bucket so that each team is invoiced separately',
          'Turn on S3 Versioning so that each change is recorded with its owner',
        ],
        why: 'A tag on a resource is not used by billing until it is activated as a cost allocation tag; after that, AWS Cost Explorer can filter and group cost by it and chart the result per month. AWS Budgets compares cost with a threshold and alerts; it is not the reporting tool. Requester Pays charges whoever downloads, not whoever owns the data, and versioning adds storage without adding billing information.',
      },
      {
        key: 'line-item-analysis',
        difficulty: 4,
        question:
          'A data platform team wants to load the most detailed billing data available (hourly, per resource, with tags) into its own Amazon Athena tables, join it with internal project data, and receive an email when the forecast for the month passes a limit. Which two tools meet these needs?',
        right: [
          'AWS Data Exports with the Cost and Usage Report, delivered to an S3 bucket',
          'AWS Budgets with an alert on forecasted cost',
        ],
        wrong: [
          'AWS Cost Explorer saved reports, shared with the team by link',
          'AWS Pricing Calculator estimates, exported at the start of the month',
          'S3 Storage Lens dashboards, scheduled as a daily metrics export',
        ],
        why: 'The Cost and Usage Report, delivered through AWS Data Exports to Amazon S3, is the most detailed billing data set and is designed to be queried with Athena. AWS Budgets alerts on actual or forecasted cost against a limit. Cost Explorer is for interactive charts, not raw line items in your own tables. The Pricing Calculator estimates before you build, and S3 Storage Lens reports storage usage and activity, not charges.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-storage-cost-multi-account',
    2,
    'AWS can treat the accounts of one organization as a single customer for billing. What does a single large customer get that many small ones do not?',
    [
      {
        key: 'combined-usage',
        question:
          'A company has nine AWS accounts, each paying its own bill and each storing a moderate amount of data in Amazon S3. It joins them into one organization in AWS Organizations with consolidated billing. Which two cost effects follow?',
        right: [
          'Usage is combined across the accounts, so volume pricing tiers are reached sooner',
          'One bill shows the charges of every account, at no extra fee for consolidation',
        ],
        wrong: [
          'Each account’s buckets move to the management account, which then owns the data',
          'Storage in member accounts is billed at the S3 Standard-IA rate from then on',
          'Cost allocation tags are no longer needed, because accounts are merged in reports',
        ],
        why: 'With consolidated billing the organization gets a single bill and AWS combines the usage of all accounts, so services with volume pricing tiers apply the lower tiers to the total, and commitment discounts can be shared. Consolidation itself is free. Resources stay in the accounts that own them, storage classes do not change, and tags remain useful for splitting cost inside and across accounts.',
      },
    ],
  ),
];

const computeCost: readonly QuestionSource[] = [
  // Purchasing options
  ...scenarioFamily(
    'awsa-compute-cost-purchasing-terms',
    1,
    'Each purchasing option trades something for a lower price. Name what is given up: flexibility, or the certainty of keeping the instance.',
    [
      {
        key: 'spot-definition',
        question: 'Which statement correctly describes how Amazon EC2 Spot Instances work?',
        correct:
          'Spare EC2 capacity at a large discount, which EC2 can reclaim after a two-minute interruption notice',
        wrong: [
          'Capacity held for one account in one Availability Zone at the On-Demand rate, with no term',
          'A discount on matching usage in return for a one-year or three-year commitment to one configuration',
          'Instances on a physical server used by one customer only, billed for the whole host',
        ],
        why: 'Spot Instances use capacity that EC2 is not otherwise using, at a price well below On-Demand, and EC2 can take the capacity back with a two-minute notice. Holding capacity in one Availability Zone at the On-Demand rate describes an On-Demand Capacity Reservation, a term commitment to a configuration describes a Reserved Instance, and a server for one customer describes a Dedicated Host.',
      },
      {
        key: 'savings-plan-unit',
        question: 'What does a customer commit to when buying a Savings Plan?',
        correct: 'An amount of spend per hour, in dollars, for a term of one or three years',
        wrong: [
          'A number of instances of one size in one Availability Zone for a term of one or three years',
          'A maximum price per instance hour, above which the instances are stopped',
          'A total number of instance hours per month, which can be carried over when unused',
        ],
        why: 'A Savings Plan is a commitment to a steady amount of spend per hour for one or three years. Usage up to the commitment is billed at the lower Savings Plans rates, and usage beyond it at On-Demand rates. It is not a count of instances (that is closer to a Reserved Instance), it sets no maximum price, and commitment that goes unused in an hour is lost rather than carried over.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-cost-purchasing-mix',
    3,
    'Take the workloads one at a time. Is it always running? Can it be interrupted and resumed? Is its future shape known?',
    [
      {
        key: 'three-workloads',
        question:
          'A company runs the three workloads below on Amazon EC2 and wants the lowest cost that still meets each requirement. Which assignment of purchasing options is best?',
        code: plain(`Workload         Pattern                                   Interruption
Order API        8 instances, every hour of the year        not acceptable
Month-end close  up to 20 extra instances, 3 days a month   not acceptable
Image rendering  queue of jobs, each job saves progress     acceptable, jobs resume`),
        correct:
          'Savings Plan for the Order API, On-Demand for month-end close, Spot Instances for image rendering',
        wrong: [
          'Savings Plan for all three, sized for the Order API plus the 20 month-end instances',
          'Spot Instances for the Order API, On-Demand for month-end close, Savings Plan for image rendering',
          'On-Demand for the Order API, Spot Instances for month-end close, Savings Plan for image rendering',
        ],
        why: 'The Order API runs every hour, so a commitment is used in full and gives a discount. Month-end close runs three days a month: a commitment would be paid for the other 27 days, and it cannot be interrupted, so On-Demand fits. Rendering can resume after an interruption, which makes the largest discount, Spot, safe to use. Sizing a commitment for peaks wastes it, and Spot is wrong wherever interruption is not acceptable.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-cost-savings-plan-type',
    3,
    'List what will change during the term: the instance family, the Region, the operating system, the compute service itself. The commitment must stay valid through each change.',
    [
      {
        key: 'moving-to-containers',
        question:
          'A company spends a steady amount on EC2 today. Over the next two years it will move part of the workload to AWS Fargate, try newer instance families, and open a second Region. It wants a commitment discount that keeps applying through all of this. Which option fits?',
        correct: 'A Compute Savings Plan',
        wrong: [
          'An EC2 Instance Savings Plan',
          'Standard Reserved Instances with regional scope',
          'On-Demand Capacity Reservations',
        ],
        why: 'A Compute Savings Plan applies to EC2 usage whatever the instance family, size, Region, operating system or tenancy, and also to AWS Fargate and AWS Lambda, so it follows the workload through every planned change. An EC2 Instance Savings Plan is tied to one instance family in one Region, and Standard Reserved Instances to a configuration. A Capacity Reservation holds capacity and gives no discount.',
      },
      {
        key: 'fixed-family',
        difficulty: 4,
        question:
          'A licensed application is certified only for one EC2 instance family and will run in one Region for the next three years at a steady level. Instance sizes will change, and some servers will move from Linux to Windows. The company wants the largest commitment discount that tolerates those changes. Which option fits?',
        correct: 'An EC2 Instance Savings Plan for that family in that Region',
        wrong: [
          'A Compute Savings Plan covering all compute usage',
          'Standard Reserved Instances with zonal scope for the current sizes',
          'Spot Instances with a persistent request for that family',
        ],
        why: 'An EC2 Instance Savings Plan gives a larger discount than a Compute Savings Plan in exchange for staying in one instance family in one Region, and it stays valid when size, operating system or tenancy change. A Compute Savings Plan would work but pays for flexibility this workload does not need. Zonal Standard Reserved Instances match one size and platform, and Spot is not a commitment and can be interrupted.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-cost-commitment-size',
    4,
    'A committed instance is paid for all 24 hours. Work out how many hours a day an instance must really run before that beats paying On-Demand for those hours.',
    [
      {
        key: 'baseline-and-peak',
        question:
          'A fleet runs 10 instances all day and 20 more for 8 hours each day. With the illustrative rates below, which commitment gives the lowest daily cost?',
        code: plain(`Illustrative rates per instance hour (not real AWS prices)
  On-Demand:      $0.10, billed only for hours that run
  Savings Plan:   $0.06, billed for 24 hours a day per committed instance`),
        correct: 'Commit for 10 instances: $30.40 a day',
        wrong: [
          'Commit for 30 instances: $28.80 a day',
          'Commit for nothing: $24.00 a day',
          'Commit for 30 instances: $43.20 a day',
        ],
        why: 'Commit for 10: 10 x 24 x $0.06 = $14.40, plus the peak On-Demand, 20 x 8 x $0.10 = $16.00, in total $30.40. Commit for 30: 30 x 24 x $0.06 = $43.20, which is the true cost of that option and more than no commitment at all: 10 x 24 x $0.10 + 20 x 8 x $0.10 = $40.00. A commitment pays off only for capacity that runs most of the day.',
      },
      {
        key: 'three-tiers',
        difficulty: 5,
        question:
          'A fleet has three layers of demand, shown below with illustrative rates. For how many instances should the company commit to reach the lowest daily cost?',
        code: plain(`Layer   Instances   Hours per day
A       10          24
B       10          16
C       10           6

Illustrative rates per instance hour (not real AWS prices)
  On-Demand:      $0.10, billed only for hours that run
  Savings Plan:   $0.06, billed for 24 hours a day per committed instance`),
        correct: 'For 20 instances (layers A and B): $34.80 a day',
        wrong: [
          'For 10 instances (layer A only): $36.40 a day',
          'For 30 instances (all three layers): $43.20 a day',
          'For 10 instances (layer A only): $30.40 a day',
        ],
        why: 'A committed instance costs 24 x $0.06 = $1.44 a day, which equals 14.4 On-Demand hours, so committing pays for anything that runs longer than that. Layer B runs 16 hours: commit. Layer C runs 6: do not. Commit for 20: 20 x $1.44 = $28.80, plus 10 x 6 x $0.10 = $6.00, in total $34.80. Commit for 10: $14.40 + $16.00 + $6.00 = $36.40. Commit for 30: $43.20.',
      },
    ],
  ),

  // Spot Instances
  ...selectFamily(
    'awsa-compute-cost-spot-fit',
    2,
    'Imagine the instance disappears two minutes from now. For which workloads is that an inconvenience, and for which is it an outage?',
    [
      {
        key: 'which-workloads',
        question:
          'A company wants to use Spot Instances wherever an interruption does no harm. Which two workloads are suitable?',
        right: [
          'Build agents that pick jobs from a queue, where an unfinished job is simply run again',
          'A nightly simulation that writes a checkpoint to Amazon S3 every few minutes',
        ],
        wrong: [
          'The single primary instance of a self-managed relational database',
          'A stateful game server that holds each match in memory for an hour',
          'A license server that must keep the same host for the whole year',
        ],
        why: 'Spot suits work that is fault tolerant: stateless workers fed by a queue and jobs that save progress can lose an instance and continue elsewhere. A single database primary, a server that holds an hour of state in memory, and a host-bound license server all fail when the instance is reclaimed, so they belong on On-Demand capacity, covered by a commitment where the usage is steady.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-cost-spot-interruption',
    3,
    'EC2 tells an instance before it takes it back. What can a job do with that warning, and what should already have happened before the warning comes?',
    [
      {
        key: 'checkpointing',
        question:
          'A genomics pipeline runs each sample for about three hours on Spot Instances. When an instance is reclaimed, the sample starts again from zero, and the wasted hours cancel much of the saving. Which design change keeps the Spot discount while fixing this?',
        correct:
          'Save progress to Amazon S3 at intervals and on the interruption notice, and resume from the last checkpoint',
        wrong: [
          'Request Spot Instances with a maximum price above On-Demand, so that EC2 does not reclaim them',
          'Enable termination protection on the Spot Instances, so that EC2 must ask before reclaiming them',
          'Move the pipeline to Dedicated Hosts, so that the capacity belongs to the account',
        ],
        why: 'A Spot interruption cannot be refused, only prepared for: with regular checkpoints, and a final save when the two-minute notice arrives, a replacement instance continues where the old one stopped. A high maximum price does not prevent interruptions, because EC2 also reclaims Spot capacity when it needs it back. Termination protection does not apply to Spot interruptions, and Dedicated Hosts give up the discount entirely.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-cost-spot-diversification',
    4,
    'An interruption hits one pool of spare capacity: one instance type in one Availability Zone. How many pools does this group draw from?',
    [
      {
        key: 'single-pool-group',
        question:
          'A stateless worker fleet runs in an Auto Scaling group that requests Spot capacity for a single instance type with the lowest-price allocation strategy. Several times a week most of the fleet is interrupted at once and the queue backs up. Which two changes reduce these mass interruptions while keeping Spot pricing?',
        right: [
          'Allow many instance types across Availability Zones with the `price-capacity-optimized` strategy',
          'Turn on Capacity Rebalancing, so replacements launch when an instance is at elevated risk',
        ],
        wrong: [
          'Add a warm pool of stopped Spot Instances that start when others are interrupted',
          'Raise the maximum price of the Spot request to twice the On-Demand rate',
          'Switch the group to a single larger instance type with the same strategy',
        ],
        why: 'With one instance type, the whole fleet depends on one pool per Availability Zone and falls together. Many instance types give the group many pools, and `price-capacity-optimized`, the recommended strategy, favors pools that are least likely to be interrupted while still looking at price. Capacity Rebalancing acts on the rebalance recommendation and starts a replacement early. Warm pools do not support Spot, and neither price nor instance size widens the pool.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-cost-asg-mix',
    4,
    'Read the distribution in two steps: first the base, which is always On-Demand, then the percentage, which applies only to what is above the base.',
    [
      {
        key: 'count-on-demand',
        question:
          'An Auto Scaling group uses the mixed instances policy below and currently has a desired capacity of 20. How many instances are On-Demand and how many are Spot?',
        code: yaml(`MixedInstancesPolicy:
  InstancesDistribution:
    OnDemandBaseCapacity: 4
    OnDemandPercentageAboveBaseCapacity: 25
    SpotAllocationStrategy: price-capacity-optimized
DesiredCapacity: 20`),
        correct: '8 On-Demand and 12 Spot',
        wrong: ['5 On-Demand and 15 Spot', '4 On-Demand and 16 Spot', '9 On-Demand and 11 Spot'],
        why: 'The first 4 instances are the On-Demand base. Of the remaining 20 - 4 = 16, 25% are On-Demand: 16 x 0.25 = 4. That gives 4 + 4 = 8 On-Demand and 16 - 4 = 12 Spot. Taking 25% of all 20 gives 5 and ignores the base; counting only the base gives 4 and ignores the percentage.',
      },
      {
        key: 'design-distribution',
        difficulty: 5,
        question:
          'A web tier needs 6 instances at night and up to 30 at peak. The business accepts slower responses if Spot capacity is lost, provided at least 6 instances always keep running. A Savings Plan already covers 6 instances of steady usage. Which distribution gives the lowest cost within these rules?',
        code: yaml(`MixedInstancesPolicy:
  InstancesDistribution:
    OnDemandBaseCapacity: ?
    OnDemandPercentageAboveBaseCapacity: ?
MinSize: 6
MaxSize: 30`),
        correct: 'Base capacity 6 and 0 percent On-Demand above the base',
        wrong: [
          'Base capacity 0 and 20 percent On-Demand above the base',
          'Base capacity 6 and 100 percent On-Demand above the base',
          'Base capacity 30 and 0 percent On-Demand above the base',
        ],
        why: 'A base of 6 keeps exactly the guaranteed minimum on On-Demand capacity, which the Savings Plan already discounts, and 0 percent above the base puts every additional instance on Spot, the cheapest option the business accepts for peaks. A 20 percent share with no base gives only about 1 On-Demand instance at night. The other two settings make the whole group On-Demand and pay full price for capacity that could be Spot.',
      },
    ],
  ),

  // Load balancing strategy
  ...scenarioFamily(
    'awsa-compute-cost-load-balancer',
    2,
    'Which layer does the routing decision need to see: the HTTP request, the TCP or UDP connection, or the raw IP packet on its way to an appliance?',
    [
      {
        key: 'http-paths',
        question:
          'A web application serves `/api/*` from one group of instances and `/images/*` from another, over HTTPS. Which load balancer type provides this routing?',
        correct: 'Application Load Balancer',
        wrong: [
          'Network Load Balancer',
          'Gateway Load Balancer',
          'Classic Load Balancer in TCP mode',
        ],
        why: 'Routing by URL path requires reading the HTTP request, which is Layer 7, the layer an Application Load Balancer works at; it routes by host name, path and other request attributes. A Network Load Balancer works at Layer 4 and sees connections, not paths. A Gateway Load Balancer sends traffic through virtual appliances, and a load balancer in TCP mode cannot inspect HTTP either.',
      },
      {
        key: 'static-ip-tcp',
        difficulty: 3,
        question:
          'A trading gateway accepts a custom protocol over TCP. Clients allow-list fixed IP addresses in their firewalls, and the service must handle sudden surges of millions of connections with very low latency. Which load balancer type fits?',
        correct: 'Network Load Balancer',
        wrong: [
          'Application Load Balancer',
          'Gateway Load Balancer',
          'Application Load Balancer with sticky sessions',
        ],
        why: 'A Network Load Balancer works at Layer 4 for TCP, UDP and TLS, offers a static IP address per Availability Zone that clients can allow-list, and is built for very high connection rates at low latency. An Application Load Balancer understands HTTP and HTTPS only, so a custom TCP protocol cannot pass through it, with or without sticky sessions. A Gateway Load Balancer exists to insert appliances into a traffic path.',
      },
      {
        key: 'inline-appliances',
        difficulty: 3,
        question:
          'A security team must send all traffic that enters a VPC through a fleet of third-party firewall appliances, and the fleet must scale and survive the failure of an appliance without changes to the applications. Which load balancer type is designed for this?',
        correct: 'Gateway Load Balancer',
        wrong: [
          'Network Load Balancer',
          'Application Load Balancer',
          'Application Load Balancer with AWS WAF',
        ],
        why: 'A Gateway Load Balancer works at Layer 3: it passes IP packets transparently to a group of virtual appliances such as firewalls and intrusion detection systems, balances across them and stops using an unhealthy one. A Network Load Balancer or Application Load Balancer terminates or forwards connections to application targets rather than inserting appliances in the path, and AWS WAF is a managed web filter, not a way to run third-party appliances.',
      },
      {
        key: 'consolidate',
        difficulty: 4,
        question:
          'Twelve small internal HTTP services each have their own Application Load Balancer, and each load balancer is billed for every hour it exists plus the capacity it uses. Traffic to all twelve together is light. Which change lowers the load balancing cost the most while keeping every service reachable under its own host name?',
        correct:
          'One shared Application Load Balancer with a host-based rule and a target group per service',
        wrong: [
          'Twelve Network Load Balancers, because Layer 4 load balancers have no hourly charge',
          'One Gateway Load Balancer in front of the twelve Application Load Balancers',
          'Twelve Application Load Balancers moved into a single Availability Zone each',
        ],
        why: 'Each load balancer carries its own hourly charge, so twelve lightly used ones pay that charge twelve times. An Application Load Balancer can serve many host names: listener rules match the host and forward to a separate target group for each service, so one load balancer does the work. Network Load Balancers are also billed per hour, a Gateway Load Balancer is for appliances and adds cost, and removing Availability Zones lowers availability without removing a load balancer.',
      },
    ],
  ),

  // Scaling methods and strategies
  ...scenarioFamily(
    'awsa-compute-cost-scaling-method',
    3,
    'Compare the capacity that is paid for with the capacity that is used, hour by hour. Which design lets the first follow the second?',
    [
      {
        key: 'scale-out-not-up',
        question:
          'A stateless web tier runs on two very large instances sized for the evening peak. For 18 hours a day CPU utilization is under 10%. Which change lowers the cost the most while still serving the peak?',
        correct:
          'Use smaller instances in an Auto Scaling group that adds instances for the peak and removes them after it',
        wrong: [
          'Use two instances of the next larger size, so that the peak is served with more headroom',
          'Keep the two instances and resize them by hand before and after each evening peak',
          'Keep the two instances and place them in a cluster placement group in one Availability Zone',
        ],
        why: 'A stateless tier can scale horizontally: many small instances whose number follows the load, so quiet hours are paid for with a small fleet. Scaling vertically means paying for peak size all day, and a larger size makes it worse. Resizing an instance requires stopping it, which interrupts service twice a day and depends on a person. A placement group changes network placement, not the hours that are billed.',
      },
      {
        key: 'known-schedule',
        question:
          'A reporting portal is used only from 08:00 to 18:00 on working days, and its load during those hours is flat and well known. Its Auto Scaling group runs 10 instances all week. Which scaling approach lowers the cost with the least complexity?',
        correct:
          'Scheduled scaling that sets the group to 10 for working hours and to a minimum outside them',
        wrong: [
          'Target tracking on CPU utilization with a target of 90 percent, left on all week',
          'Predictive scaling trained on the last two weeks, with 10 instances as the minimum',
          'A larger instance type for the same group, so that fewer instances run all week',
        ],
        why: 'When the pattern is fixed by the calendar, scheduled scaling states it directly: full capacity for the 50 working hours, a minimum for the other 118. Target tracking would also shrink the group but reacts after the fact and is more than a flat, known schedule needs. Predictive scaling with a minimum of 10 never scales in, and fewer, larger instances still run all week.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-cost-hibernation',
    2,
    'Hibernation writes the memory to the root volume and then stops the instance. Which meters keep running while it is in that state?',
    [
      {
        key: 'what-is-billed',
        question:
          'An EC2 instance is hibernated on Friday evening and started again on Monday. What is billed for the instance during the weekend?',
        correct:
          'Its EBS volumes, including the saved memory contents, and any Elastic IP address; not instance usage',
        wrong: [
          'Instance usage at a reduced hibernation rate, and nothing for its EBS volumes',
          'Instance usage at the full On-Demand rate, because the memory is being preserved',
          'Nothing at all, because a hibernated instance releases its volumes until it starts',
        ],
        why: 'A hibernated instance is in the stopped state: instance usage is not billed, but the EBS volumes still exist and are billed, including the space that holds the saved memory, as is an Elastic IP address that is kept. There is no reduced hibernation rate, and the volumes are not released: they are what makes it possible to resume where the instance left off.',
      },
      {
        key: 'slow-warm-up',
        difficulty: 4,
        question:
          'A pricing engine on EC2 takes 25 minutes after boot to load reference data into memory. Analysts use it for a few hours on some days and need it ready within a couple of minutes of asking. The company wants to stop paying for instance hours between uses. Which approach meets both needs?',
        correct:
          'Enable hibernation at launch and hibernate the instance between uses, so that it resumes with memory intact',
        wrong: [
          'Stop the instance between uses and start it on request, so that the data reloads from the root volume',
          'Keep the instance running on a smaller size between uses, and resize it when analysts ask',
          'Terminate the instance between uses and launch from an AMI created after the data was loaded',
        ],
        why: 'Hibernation saves the contents of memory to the encrypted EBS root volume and restores them on start, so the 25-minute load is not repeated and no instance hours are billed in between. A plain stop loses memory and repeats the load, as does a launch from an AMI, which captures disks and not memory. A smaller running instance is still billed every hour and must be stopped to be resized.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-cost-hibernation-rules',
    3,
    'The memory has to be written somewhere safe, and the decision cannot be made at the last minute. What does that imply for the root volume and for the launch?',
    [
      {
        key: 'prerequisites',
        question:
          'An architect plans to hibernate a group of Linux instances every evening to save cost. Which two conditions must the design satisfy for hibernation to work?',
        right: [
          'Hibernation is enabled when the instance is launched; it cannot be switched on later',
          'The root volume is an encrypted EBS volume with enough space for the contents of memory',
        ],
        wrong: [
          'The instance uses an instance store root volume, so that memory is written locally',
          'The instance is a Spot Instance, because On-Demand Instances can only be stopped',
          'The instance stays hibernated for at least 60 days before it is started again',
        ],
        why: 'Hibernation must be enabled at launch, and the memory is written to the EBS root volume, which must be encrypted and large enough to hold it. An instance store volume does not persist through a stop, so it cannot hold the saved memory. On-Demand Instances can hibernate. Sixty days is the longest an instance can remain hibernated, not a minimum.',
      },
    ],
  ),

  // Cost-effective compute services
  ...scenarioFamily(
    'awsa-compute-cost-service-choice',
    2,
    'Look at the shape of the work: how long one unit runs, how often units arrive, and who the company wants to be responsible for the servers.',
    [
      {
        key: 'sporadic-events',
        question:
          'A function resizes an image whenever a user uploads one. Uploads arrive in bursts, with hours of silence in between, and each resize finishes in a few seconds. Which compute option has the lowest cost for this pattern?',
        correct: 'AWS Lambda, invoked by the upload event',
        wrong: [
          'Two EC2 instances behind a load balancer, running all day',
          'An AWS Fargate service with one task running all day',
          'An EC2 Dedicated Host with a worker polling for uploads',
        ],
        why: 'AWS Lambda bills for requests and for the time the code runs, so the silent hours cost nothing and bursts are absorbed automatically. Instances and an always-on Fargate task are billed for every hour they exist, most of which would be idle here. A Dedicated Host is the most expensive way to run a small, occasional job and exists for licensing and isolation needs.',
      },
      {
        key: 'containers-no-hosts',
        difficulty: 3,
        question:
          'A team of two runs a containerized API that must answer around the clock. Each request can hold a connection open for many minutes. The team has no time to patch, scale and replace container hosts, and wants to pay for the CPU and memory its containers request. Which option fits best?',
        correct: 'Amazon ECS with AWS Fargate',
        wrong: [
          'Amazon ECS on EC2 instances in an Auto Scaling group',
          'A self-managed Kubernetes cluster on EC2 Spot Instances',
          'An EC2 instance per container, behind a load balancer',
        ],
        why: 'With AWS Fargate there are no container hosts to operate: each task is billed for the vCPU and memory it is configured with, per second, for as long as it runs. Amazon ECS on EC2 and a self-managed cluster can cost less per unit of compute, but someone must patch, scale and replace the instances, which this team cannot do. One instance per container multiplies both the idle capacity and the work.',
      },
      {
        key: 'low-volume-math',
        difficulty: 4,
        question:
          'An API receives 3 million requests a month. Each request runs for 200 ms in a function configured with 1 GB of memory. The alternative is two small EC2 instances (two for availability) running all month. With the illustrative prices below, which option costs less?',
        code: plain(`Illustrative prices (not real AWS prices)
  Lambda requests:   $0.20 per million
  Lambda duration:   $0.000015 per GB-second
  EC2 instance:      $0.04 per hour, 730 hours in a month`),
        correct: 'Lambda at $9.60 a month, compared with $58.40 for the two instances',
        wrong: [
          'Lambda at $0.60 a month, compared with $29.20 for the two instances',
          'The two instances at $58.40 a month, compared with $90.60 for Lambda',
          'The two instances at $29.20 a month, compared with $45.60 for Lambda',
        ],
        why: 'Lambda requests: 3 x $0.20 = $0.60. Lambda duration: 3,000,000 x 0.2 s x 1 GB = 600,000 GB-seconds, x $0.000015 = $9.00. Total $9.60. EC2: 2 x 730 h x $0.04 = $58.40, most of it for idle time. At this volume paying per request wins. The $0.60 figure leaves out duration, and $29.20 counts only one of the two instances.',
      },
      {
        key: 'high-volume-math',
        difficulty: 5,
        question:
          'The same API grows to a steady 300 million requests a month, spread evenly over the day, still 200 ms each at 1 GB. Load tests show that six small EC2 instances in an Auto Scaling group across two Availability Zones serve this with headroom. With the illustrative prices below, which option costs less, and why?',
        code: plain(`Illustrative prices (not real AWS prices)
  Lambda requests:   $0.20 per million
  Lambda duration:   $0.000015 per GB-second
  EC2 instance:      $0.04 per hour, 730 hours in a month`),
        correct:
          'The six instances at $175.20, because steady load keeps them busy; Lambda would cost $960',
        wrong: [
          'Lambda at $60, because only requests are billed once volume is steady; the instances cost $175.20',
          'Lambda at $96, because duration is billed per million requests; the instances cost $175.20',
          'The six instances at $29.20, because an Auto Scaling group bills for one instance at a time',
        ],
        why: 'Lambda requests: 300 x $0.20 = $60. Duration: 300,000,000 x 0.2 s x 1 GB = 60,000,000 GB-seconds, x $0.000015 = $900. Total $960. EC2: 6 x 730 h x $0.04 = $175.20. Paying per request is cheapest when capacity would otherwise sit idle; under steady, high load the instances are well used, and a commitment could lower their cost further. Every instance in a group is billed.',
      },
    ],
  ),

  // Required availability by workload class
  ...scenarioFamily(
    'awsa-compute-cost-workload-class',
    2,
    'Redundancy is bought to avoid the cost of an outage. Ask what an outage of this environment actually costs, and when anyone would notice.',
    [
      {
        key: 'dev-environment',
        question:
          'A development environment copies production: instances in three Availability Zones behind a load balancer. Developers use it during the day and can wait an hour if it breaks, since it can be rebuilt from templates. Which change lowers its cost in line with what the workload needs?',
        correct:
          'Run it on a small fleet in one Availability Zone, and rebuild it if that zone fails',
        wrong: [
          'Keep three Availability Zones and add a second Region, so that developers are never blocked',
          'Keep three Availability Zones and buy a three-year commitment sized for the whole environment',
          'Keep three Availability Zones and move the instances to Dedicated Hosts for isolation',
        ],
        why: 'High availability across Availability Zones protects against an outage that this environment can simply wait out: an hour of delay is acceptable and it can be recreated from templates. One zone and fewer instances match that need. A second Region and Dedicated Hosts add cost for protection nobody asked for, and a three-year commitment sized for an environment that is idle at night pays for unused hours.',
      },
      {
        key: 'schedule-math',
        difficulty: 3,
        question:
          'A test fleet of 10 On-Demand instances runs all week but is used only 10 hours a day, Monday to Friday. With the illustrative rate below, what does stopping the fleet outside those hours save per week in instance charges, and what remains billed while it is stopped?',
        code: plain(`Illustrative rate (not a real AWS price)
  On-Demand:  $0.20 per instance hour
  Week:       168 hours`),
        correct: '$236 of $336 is saved; the EBS volumes of the stopped instances are still billed',
        wrong: [
          '$100 of $336 is saved; the EBS volumes of the stopped instances are still billed',
          '$236 of $336 is saved; nothing is billed for a stopped instance or its volumes',
          '$336 of $336 is saved; stopped hours are refunded and working hours are free',
        ],
        why: 'Always on: 10 x 168 h x $0.20 = $336. Scheduled: 10 x 50 h x $0.20 = $100. Saving: $336 - $100 = $236, about 70%. A stopped instance is not billed for instance usage, but its EBS volumes still exist and are billed, as are Elastic IP addresses it keeps. The $100 figure is what is still paid for the working hours, not what is saved.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-cost-production-class',
    3,
    'Decide per environment what must never be down and what may be down at night. Each answer points to a different way of buying and running capacity.',
    [
      {
        key: 'prod-and-qa',
        question:
          'A company runs a production web tier that must stay available if an Availability Zone fails, and a QA copy that testers use on working days only. Which two decisions give each environment the availability it needs at the lowest cost?',
        right: [
          'Production: an Auto Scaling group across several Availability Zones, with a commitment for its steady baseline',
          'QA: instances started and stopped on a schedule, for example with Instance Scheduler on AWS',
        ],
        wrong: [
          'Production: one large instance in one Availability Zone, with a three-year commitment',
          'QA: the same multi-zone fleet as production, with a commitment sized for working hours',
          'Both: Spot Instances only, with the minimum size of each group set to zero',
        ],
        why: 'Production pays for redundancy because an outage is costly: several Availability Zones, with the always-on part discounted by a commitment. QA is needed only during working days, so the cheapest capacity is the capacity that is switched off: Instance Scheduler on AWS starts and stops tagged EC2 and RDS instances on a schedule. A single instance fails the availability requirement, a production-sized QA fleet overpays, and Spot alone can leave production with nothing.',
      },
    ],
  ),

  // Instance family and size
  ...scenarioFamily(
    'awsa-compute-cost-instance-family',
    2,
    'Find the resource the workload runs out of first: memory, CPU, or neither most of the time. The family should have a lot of that and no more than needed of the rest.',
    [
      {
        key: 'memory-bound',
        question:
          'An in-memory analytics engine keeps a 200 GB data set in RAM and uses little CPU. It currently runs on a general purpose instance chosen for its memory, which leaves most of its many vCPUs idle. Which instance family gives the needed memory at a lower cost?',
        correct: 'Memory optimized, such as the R family',
        wrong: [
          'Compute optimized, such as the C family',
          'Burstable general purpose, such as the T family',
          'Storage optimized, such as the I family',
        ],
        why: 'Memory optimized instances provide more memory per vCPU, so the 200 GB is reached with fewer vCPUs to pay for. Compute optimized instances have the opposite ratio and would need an even larger size to reach that memory. Burstable instances are for small workloads with low average CPU, and storage optimized instances are built for fast local disks, which this workload does not use.',
      },
      {
        key: 'burstable-fit',
        difficulty: 3,
        question:
          'An internal wiki runs on a fixed-performance general purpose instance. The metrics for the last month are below. Which change lowers the cost without hurting users?',
        code: plain(`CPU utilization     average 4%, short peaks to 60% a few times a day
Memory utilization  average 35% (CloudWatch agent)
Traffic             working hours only, a few hundred users`),
        correct: 'Move to a burstable instance (T family) with similar memory',
        wrong: [
          'Move to a compute optimized instance (C family) of the same size',
          'Move to a memory optimized instance (R family) of the same size',
          'Move to a bare metal instance of the same family',
        ],
        why: 'Burstable instances cost less because they provide a baseline share of CPU and earn credits while idle, which they spend during short peaks. A workload that averages 4% CPU with brief bursts is exactly that profile. Compute and memory optimized instances add a resource this workload does not lack, and bare metal is for software that needs direct access to the hardware.',
      },
      {
        key: 'unlimited-surprise',
        difficulty: 4,
        question:
          'After a move to burstable `t3` instances, a batch service shows the figures below, and its bill is higher than before. What explains this, and what should the architect change?',
        code: plain(`Instance:          t3.large, credit specification: unlimited
CPU utilization:   steady 75% around the clock
Bill line items:   instance hours, plus CPU surplus credit charges every day`),
        correct:
          'CPU stays above the baseline, so surplus credits are charged; use a fixed-performance family such as M or C',
        wrong: [
          'The instances are throttled to the baseline, so more of them run; use a smaller `t3` size',
          'Unlimited mode doubles the hourly rate; switch the credit specification to standard and keep the load',
          'Burstable instances bill memory separately; use a memory optimized family such as R',
        ],
        why: 'A burstable instance is priced for a low baseline. In unlimited mode it may run above the baseline for as long as it likes, and the extra is billed as surplus credits when average use over 24 hours exceeds the baseline. At a steady 75% that happens every day. A fixed-performance instance includes full use of its CPUs in the hourly price. Standard mode would avoid the charge only by throttling a job that needs the CPU.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-cost-rightsizing',
    2,
    'A size recommendation is only as good as the metrics behind it. Check which metrics the analysis could see.',
    [
      {
        key: 'which-tool',
        question:
          'An architect wants recommendations, based on the utilization history of the resources, that say which EC2 instances are larger than their workload needs and what type to use instead. Which service provides this?',
        correct: 'AWS Compute Optimizer',
        wrong: ['AWS Budgets', 'AWS Pricing Calculator', 'AWS Cost and Usage Report'],
        why: 'AWS Compute Optimizer analyzes utilization metrics and classifies resources such as EC2 instances as over-provisioned, under-provisioned or optimized, with recommended alternatives. AWS Budgets alerts when cost or usage crosses a threshold, the Pricing Calculator estimates the cost of a planned design, and the Cost and Usage Report is detailed billing data without recommendations.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-cost-rightsizing-evidence',
    4,
    'The default metrics come from outside the operating system. What can the hypervisor see about an instance, and what can only the guest report?',
    [
      {
        key: 'memory-blind-spot',
        question:
          'AWS Compute Optimizer reports the finding below for a Java application server. The team knows the JVM heap is sized close to the memory of the instance. Which two actions should come before any downsizing?',
        code: plain(`Instance:        m7i.2xlarge (8 vCPU, 32 GiB)
Finding:         Over-provisioned
Recommendation:  m7i.large (2 vCPU, 8 GiB)
Metrics used:    CPU max 14%, network low, EBS low; memory: not available
Lookback:        14 days`),
        right: [
          'Install the CloudWatch agent so that memory utilization is collected and used in the analysis',
          'Check that the 14-day lookback includes the monthly peak, or enable a longer lookback',
        ],
        wrong: [
          'Apply the recommendation immediately, because an over-provisioned finding is always safe',
          'Buy a three-year commitment for the current size first, so that the saving is locked in',
          'Move the instance to a Dedicated Host, so that Compute Optimizer can read its memory',
        ],
        why: 'Memory utilization is not visible from outside the instance: without the CloudWatch agent, the recommendation rests on CPU, network and disk only, and a move from 32 GiB to 8 GiB could starve the heap. The default lookback is 14 days, which can miss a monthly peak; enhanced infrastructure metrics extend it. Commitments come after rightsizing, not before, and tenancy does not change what metrics exist.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-cost-graviton',
    3,
    'Price per hour is half of the comparison. Divide it by the work one instance does in that hour, and check that the software can run there at all.',
    [
      {
        key: 'measured-benefit',
        question:
          'A team load-tested its Python web service on two instance types of the same size, with the illustrative results below. Every dependency is available for both architectures. Measured by cost per million requests, what should the architect conclude?',
        code: plain(`Illustrative figures (not real AWS prices or benchmarks)
                      Price per hour   Requests per second
x86 instance          $0.20            1,000
Graviton instance     $0.16            1,100`),
        correct:
          'Graviton is cheaper: about $0.040 per million requests, compared with about $0.056 on x86',
        wrong: [
          'x86 is cheaper: about $0.040 per million requests, compared with about $0.056 on Graviton',
          'They cost the same per request, because the lower price is offset by the architecture change',
          'Graviton is cheaper by exactly the price difference, since throughput does not enter the cost',
        ],
        why: 'x86: 1,000 x 3,600 = 3.6 million requests an hour, and $0.20 / 3.6 = $0.056 per million. Graviton: 1,100 x 3,600 = 3.96 million an hour, and $0.16 / 3.96 = $0.040 per million. The lower price and the higher throughput both count, which is what price performance means. The numbers come from the team’s own test, which is the right basis for the decision.',
      },
      {
        key: 'x86-only-dependency',
        difficulty: 4,
        question:
          'A company wants to move every workload to Graviton instances to lower cost. One service loads a vendor library that is shipped only as an x86 binary, with no source code and no vendor plan for other architectures. What is the right decision for this service?',
        correct:
          'Keep it on x86 instances and optimize it by rightsizing and commitments; move the other services',
        wrong: [
          'Move it to Graviton and run it under the same AMI, since AMIs are independent of architecture',
          'Move it to Graviton on Dedicated Hosts, since dedicated tenancy allows x86 binaries on Arm',
          'Move it to Graviton and enable hibernation, which translates the binary when it resumes',
        ],
        why: 'Graviton processors use the arm64 architecture, so everything the service loads must exist for arm64. A closed x86-only library cannot run there, and neither tenancy nor hibernation changes the instruction set; an AMI is built for one architecture as well. The service stays on x86, where rightsizing and a commitment still reduce cost, while workloads without such a dependency can move.',
      },
    ],
  ),

  // Hybrid compute, edge and utilization
  ...scenarioFamily(
    'awsa-compute-cost-hybrid-edge',
    2,
    'Where must the compute physically be for the requirement to hold: in a Region, near the users, or inside the customer’s own building?',
    [
      {
        key: 'on-premises-aws',
        question:
          'A plant must run control software within a few milliseconds of its machines and keep the data on site, and the company wants the same AWS services, APIs and tools it uses in the cloud, operated by AWS. Which option fits?',
        correct: 'AWS Outposts installed at the plant',
        wrong: [
          'An EC2 Dedicated Host in the nearest Region',
          'An AWS Direct Connect link to the nearest Region',
          'A Spot Fleet in the nearest Region',
        ],
        why: 'AWS Outposts is AWS infrastructure delivered to the customer’s site as racks or servers and managed by AWS, so workloads run locally with the same services and APIs, which meets the latency and data location needs. A Dedicated Host and a Spot Fleet still run in the Region, and Direct Connect makes the path to the Region private and steady but does not move the compute to the plant.',
      },
      {
        key: 'pack-services',
        difficulty: 3,
        question:
          'Fourteen small microservices each run on their own EC2 instance "to keep them separate". Average CPU utilization across the fleet is 6%. The services are already packaged as containers. Which change lowers the compute cost the most while keeping the services independently deployable?',
        correct:
          'Run them as tasks on a shared Amazon ECS cluster, so that several services use each instance',
        wrong: [
          'Move each service to a larger instance, so that it has room to grow without changes',
          'Put each service in its own Auto Scaling group with a minimum of two instances',
          'Give each service its own Dedicated Host, so that capacity is reserved per service',
        ],
        why: 'Fourteen instances at 6% utilization are mostly paid-for idle capacity. Containers let several services share an instance while staying separately deployable, so a few well-used instances (or right-sized Fargate tasks) replace fourteen idle ones. Larger instances, two instances per service and Dedicated Hosts all add capacity to a fleet whose problem is that it already has too much.',
      },
    ],
  ),

  // Cost management tools for compute
  ...selectFamily(
    'awsa-compute-cost-commitment-reports',
    3,
    'Two different questions: how much of what I committed to is being used, and how much of what I run is covered by a commitment?',
    [
      {
        key: 'utilization-and-coverage',
        question:
          'Cost Explorer shows the Savings Plans figures below for last month. Which two conclusions are correct?',
        code: plain(`Savings Plans utilization:  100%
Savings Plans coverage:      45% of eligible compute spend
On-Demand spend:             steady every hour of the month`),
        right: [
          'The existing commitment is fully used, so none of it is being wasted',
          'More than half of the eligible usage is billed at On-Demand rates, so a larger commitment could save more',
        ],
        wrong: [
          'The commitment is too large, because coverage is below 100%',
          'Coverage of 45% means that 55% of the commitment was not used',
          'Spot Instances should be added to the plan to raise its utilization',
        ],
        why: 'Utilization measures how much of the commitment was applied to usage: 100% means nothing was wasted. Coverage measures how much eligible usage received the discount: 45% means the rest ran at On-Demand rates, and because that spend is steady, a larger commitment would be used. An oversized commitment shows up as low utilization, not low coverage, and Savings Plans do not apply to Spot usage.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-cost-capacity-and-discount',
    4,
    'Being sure an instance will launch and paying less for it are two separate purchases. Which option gives which?',
    [
      {
        key: 'guaranteed-launch',
        question:
          'For a product launch, a company must be certain that 40 instances of a given type can start in one Availability Zone during a two-week window, and it already runs that instance family steadily all year. Which two statements describe a design that provides the certainty at the lowest cost?',
        right: [
          'An On-Demand Capacity Reservation in that Availability Zone for the window holds the capacity',
          'A Savings Plan or regional Reserved Instance can apply its discount to instances running in the reservation',
        ],
        wrong: [
          'A Compute Savings Plan by itself guarantees that the instances can launch in that zone',
          'A Spot request with a high maximum price guarantees the capacity for the two weeks',
          'A Capacity Reservation is cheaper than On-Demand, so no commitment is needed with it',
        ],
        why: 'An On-Demand Capacity Reservation holds capacity for an instance type in one Availability Zone for as long as it exists, with no term, and gives no discount by itself. Savings Plans and regional Reserved Instances give a discount and reserve nothing, and they can be combined with a Capacity Reservation so that the reserved instances are billed at the lower rate. Spot capacity can be reclaimed at any time whatever the price.',
      },
    ],
  ),
  // Serverless and container cost levers, edge processing, guardrails
  ...selectFamily(
    'awsa-compute-cost-serverless-levers',
    3,
    'A function is billed for the memory it is configured with, multiplied by the time it runs, and for anything kept warm on its behalf.',
    [
      {
        key: 'oversized-function',
        question:
          'A Lambda function that runs a few thousand times a day costs more than expected. Its configuration and a typical invocation are shown. Which two changes are likely to lower its cost?',
        code: plain(`Configuration:   memory 3,008 MB, provisioned concurrency 20
Typical run:     duration 1,900 ms, max memory used 410 MB
Traffic:         a few thousand invocations a day, latency not critical`),
        right: [
          'Lower the configured memory toward what the function uses, and test that duration stays acceptable',
          'Remove the provisioned concurrency, which is billed for as long as it is configured',
        ],
        wrong: [
          'Raise the function timeout, so that each invocation is billed at a lower rate',
          'Attach the function to a VPC, so that its duration is billed by the subnet',
          'Raise reserved concurrency, so that invocations share one billed environment',
        ],
        why: 'Lambda duration is billed in GB-seconds: configured memory times run time. A function that uses 410 MB of 3,008 MB pays for memory it never touches, although the change should be tested because memory also sets CPU share. Provisioned concurrency keeps environments ready and is billed while configured, which a low-traffic function without a latency need does not justify. Timeout, VPC attachment and reserved concurrency do not lower the rate.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-cost-fargate-spot',
    3,
    'Fargate has its own interruptible capacity. Ask which orchestrator offers it, and what a task must do when the warning arrives.',
    [
      {
        key: 'batch-tasks',
        question:
          'A company runs two container workloads without managing hosts: a customer-facing API that must not drop requests, and nightly report tasks that can be restarted. It wants to lower the cost of the report tasks. Which two statements describe a correct design?',
        right: [
          'Run the report tasks on Amazon ECS with Fargate Spot capacity',
          'Have the report tasks save progress when they receive the two-minute interruption warning',
        ],
        wrong: [
          'Run the report tasks on Amazon EKS with Fargate Spot capacity',
          'Run the customer-facing API on Fargate Spot as well, with a minimum of one task',
          'Buy Standard Reserved Instances to discount the Fargate tasks',
        ],
        why: 'Fargate Spot runs interruption-tolerant Amazon ECS tasks on spare capacity at a lower price and gives a two-minute warning before a task is reclaimed, so tasks should save their progress and be restartable. Amazon EKS does not support Fargate Spot. An API that must not drop requests should stay on regular Fargate capacity, and Reserved Instances apply to EC2 instances, not to Fargate; a Compute Savings Plan is the commitment that covers Fargate.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-compute-cost-edge-processing',
    3,
    'Work that is done before a request reaches the origin never needs origin capacity. How heavy is the work, and which edge option is built for that weight?',
    [
      {
        key: 'header-rewrites',
        question:
          'Every request to a global website passes through Amazon CloudFront to an origin fleet that only normalizes a header and redirects old URLs before serving cached pages. The logic is a few lines, needs no network calls and must run on every viewer request at very high rates. Which option removes this work from the origin with the lightest footprint?',
        correct: 'A CloudFront Function on the viewer request event',
        wrong: [
          'A Lambda@Edge function on the origin request event',
          'A larger origin Auto Scaling group in each Region',
          'An AWS Outposts rack in each country served',
        ],
        why: 'CloudFront Functions are the lightweight edge option: short JavaScript functions that run on viewer request and viewer response events with sub-millisecond execution, intended for header manipulation, redirects and URL rewrites at very high request rates. Lambda@Edge is the heavier option for logic that needs more time, network access or origin events. More origin capacity pays for the work instead of removing it, and Outposts is for running AWS on premises.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-compute-cost-budget-guardrails',
    2,
    'One tool watches spend against a limit, warns before the limit is reached, and can act when it is crossed.',
    [
      {
        key: 'sandbox-accounts',
        question:
          'Developers experiment in sandbox accounts, and twice a forgotten fleet of large instances ran for weeks. The company wants an early warning and an automatic brake per account. Which two features provide this?',
        right: [
          'An AWS Budgets cost budget that alerts when the forecasted monthly spend passes the limit',
          'A budget action that applies a restrictive policy or stops chosen EC2 instances at a threshold',
        ],
        wrong: [
          'An AWS Compute Optimizer finding that marks the forgotten instances as over-provisioned',
          'A Cost and Usage Report delivered every hour to a bucket in each sandbox account',
          'A Compute Savings Plan sized to the limit, so that spend cannot go beyond it',
        ],
        why: 'AWS Budgets compares actual and forecasted cost with a limit and sends alerts, so a warning can arrive before the money is spent. Budget actions can respond at a threshold, for example by applying an IAM or service control policy or by stopping targeted EC2 or RDS instances. Compute Optimizer suggests sizes, the Cost and Usage Report is data without alerts, and a Savings Plan does not cap spend: usage beyond it is billed On-Demand.',
      },
    ],
  ),
];

const databaseCost: readonly QuestionSource[] = [
  // Capacity planning: capacity units and capacity modes
  ...scenarioFamily(
    'awsa-database-cost-capacity-units',
    1,
    'DynamoDB measures throughput in units that have a size limit per item and a consistency attached. Recall both parts of the definition.',
    [
      {
        key: 'read-unit',
        question: 'In DynamoDB provisioned mode, what does one read capacity unit (RCU) pay for?',
        correct:
          'One strongly consistent read per second, or two eventually consistent reads, of an item up to 4 KB',
        wrong: [
          'One read per second of an item of any size, whatever the consistency of the read',
          'One strongly consistent read per second, or two eventually consistent reads, of an item up to 1 KB',
          'One thousand reads per month of items up to 4 KB, billed when the reads happen',
        ],
        why: 'A read capacity unit covers one strongly consistent read per second of an item up to 4 KB, and the same unit covers two eventually consistent reads. Larger items use more units, in steps of 4 KB. The 1 KB step belongs to write capacity units, and provisioned capacity is a rate per second that is billed whether it is used or not, not a count of reads.',
      },
      {
        key: 'on-demand-mode',
        question:
          'Which statement describes how a DynamoDB table in on-demand capacity mode is billed for throughput?',
        correct:
          'For each read and write request the application makes, with no capacity to set in advance',
        wrong: [
          'For the read and write capacity units provisioned per second, used or not',
          'For a fixed monthly fee per table that includes unlimited requests',
          'For the number of items stored, with reads and writes included in the storage price',
        ],
        why: 'On-demand mode bills per request: you pay for the reads and writes that happen and plan no capacity, which is why it is the default and suits new or unpredictable workloads. Paying for capacity units per second, used or not, is provisioned mode. There is no flat fee per table, and storage is a separate charge from throughput in both modes.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-cost-capacity-math',
    3,
    'Round the item size up to the next step (4 KB for reads, 1 KB for writes), multiply by the rate, and only then apply the consistency.',
    [
      {
        key: 'strong-reads',
        question:
          'A table in provisioned mode must serve 100 strongly consistent reads per second of items that are 6 KB each. How many read capacity units are needed?',
        correct: '200 RCU',
        wrong: ['100 RCU', '150 RCU', '600 RCU'],
        why: 'One RCU covers a strongly consistent read of up to 4 KB. A 6 KB item is rounded up to the next 4 KB step, 8 KB, which is 2 RCU per read. 100 reads per second x 2 = 200 RCU. The answer 100 ignores item size, 150 divides 6 by 4 without rounding up, and 600 counts one unit per kilobyte, which is the rule for writes.',
      },
      {
        key: 'eventual-reads-and-writes',
        difficulty: 4,
        question:
          'A table in provisioned mode must serve the workload below. How much capacity should be provisioned, before any headroom?',
        code: plain(`Reads:   80 per second, eventually consistent, items of 9 KB
Writes:  50 per second, items of 2.5 KB`),
        correct: '120 RCU and 150 WCU',
        wrong: ['240 RCU and 150 WCU', '120 RCU and 125 WCU', '90 RCU and 50 WCU'],
        why: 'Reads: 9 KB rounds up to 12 KB, which is 3 RCU for a strongly consistent read; 80 x 3 = 240, and eventually consistent reads cost half, so 120 RCU. Writes: 2.5 KB rounds up to 3 KB, which is 3 WCU; 50 x 3 = 150 WCU. The answer 240 forgets the consistency, 125 forgets to round the item size up, and 50 ignores item size altogether.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-cost-dynamodb-mode',
    2,
    'Provisioned capacity is paid for every hour, used or not. Compare the hours the peak lasts with the hours in a month.',
    [
      {
        key: 'unknown-traffic',
        question:
          'A startup launches a mobile game backed by a DynamoDB table. Nobody knows whether traffic will be a trickle or a flood, and it may change within minutes. The team wants no throttling and no capacity planning. Which capacity mode fits?',
        correct: 'On-demand mode',
        wrong: [
          'Provisioned mode with a fixed capacity set for the hoped-for peak',
          'Provisioned mode with reserved capacity for one year',
          'Provisioned mode with the lowest possible capacity and no auto scaling',
        ],
        why: 'On-demand mode bills per request and absorbs traffic that cannot be predicted, with nothing to plan. Provisioning for a hoped-for peak pays for capacity that may never be used, reserved capacity commits for a year to a level nobody can know yet, and minimal fixed capacity throttles as soon as the game succeeds.',
      },
      {
        key: 'steady-curve',
        difficulty: 3,
        question:
          'An order table has served the same gentle daily curve for two years: load rises slowly each morning and falls each evening, and never jumps. The table is in on-demand mode. Which change is most likely to lower its throughput cost without risking throttling?',
        correct: 'Provisioned mode with auto scaling set to a target utilization',
        wrong: [
          'Provisioned mode at the yearly peak, with no auto scaling',
          'On-demand mode with a lower maximum throughput setting',
          'On-demand mode with the Standard-IA table class',
        ],
        why: 'For predictable load that changes gradually, provisioned capacity costs less per request than on-demand, and auto scaling follows the daily curve so that capacity is not paid for at night. Fixing capacity at the yearly peak pays for the peak all year. A maximum throughput setting caps usage rather than lowering its price, and the Standard-IA table class raises the price of reads and writes.',
      },
      {
        key: 'steady-math',
        difficulty: 4,
        question:
          'A table receives a steady 500 writes per second of 1 KB items, every hour of a 730-hour month. With the illustrative prices below, which mode costs less for writes, and by how much?',
        code: plain(`Illustrative prices (not real AWS prices)
  On-demand:     $1.25 per million write requests
  Provisioned:   $0.00065 per WCU-hour, with 700 WCU provisioned (500 at about 70% utilization)`),
        correct: 'Provisioned at $332.15, compared with $1,642.50 on demand',
        wrong: [
          'On demand at $164.25, compared with $332.15 provisioned',
          'Provisioned at $237.25, compared with $1,642.50 on demand',
          'On demand at $456.25, compared with $511.00 provisioned',
        ],
        why: 'On demand: 500 x 3,600 s x 730 h = 1,314,000,000 writes = 1,314 million, x $1.25 = $1,642.50. Provisioned: 700 WCU x 730 h x $0.00065 = $332.15. When capacity is used steadily, paying for the rate is far cheaper than paying per request. The $237.25 figure provisions exactly 500 WCU and leaves no headroom, which the stem rules out.',
      },
      {
        key: 'spiky-math',
        difficulty: 5,
        question:
          'A ticketing table is almost idle except during sales: about 2 hours a day at 500 writes per second of 1 KB items, starting within seconds and at unannounced times. With the illustrative prices below (30-day month, 720 hours), which design costs less while serving every sale without throttling?',
        code: plain(`Illustrative prices (not real AWS prices)
  On-demand:     $1.25 per million write requests
  Provisioned:   $0.00065 per WCU-hour; 700 WCU are needed to serve 500 writes per second`),
        correct:
          'On-demand mode at $135.00; capacity for the peak would cost $327.60 and idle 22 hours a day',
        wrong: [
          'Provisioned 700 WCU at $27.30, because provisioned capacity is billed only in hours with traffic',
          'Provisioned with auto scaling from 5 WCU, because scaling reaches 700 WCU within a second',
          'On-demand mode at $1,620.00, because on-demand bills the peak rate for the whole month',
        ],
        why: 'On demand: 500 x 7,200 s x 30 days = 108,000,000 writes = 108 million, x $1.25 = $135.00. Provisioned for the peak: 700 WCU x 720 h x $0.00065 = $327.60, billed in idle hours too. Auto scaling reacts to sustained use over minutes, so a sale that starts within seconds would be throttled from a low setting. On-demand bills requests that happen, not a rate.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-cost-dynamodb-commitment',
    4,
    'A reservation needs something fixed to attach to. Which capacity mode has a fixed quantity, and which table class does the offer name?',
    [
      {
        key: 'reserved-capacity-rules',
        question:
          'A DynamoDB table has run for years with a provisioned baseline of 2,000 WCU that never drops, plus daily peaks handled by auto scaling. The architect considers DynamoDB reserved capacity. Which two statements are correct?',
        right: [
          'Reserved capacity can discount the steady provisioned baseline of a table in the Standard table class',
          'Reserved capacity does not apply to on-demand tables or to the Standard-IA table class',
        ],
        wrong: [
          'Reserved capacity also discounts the storage and the backups of the table',
          'Reserved capacity bought in one Region applies to replicas of the table in every Region',
          'Reserved capacity requires auto scaling to be turned off for the table',
        ],
        why: 'DynamoDB reserved capacity is a commitment to a quantity of provisioned read and write capacity in one Region, for tables in the Standard table class: a good match for a baseline that never drops, with the peaks above it billed at the normal provisioned rate. It does not cover on-demand throughput, the Standard-IA table class, storage or backups, it is specific to its Region, and it works alongside auto scaling.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-cost-table-class',
    3,
    'Split the bill of the table into storage and throughput. Which part is larger decides which table class is cheaper.',
    [
      {
        key: 'storage-dominant',
        question:
          'A DynamoDB table keeps seven years of audit entries. The bill for last month is shown. Entries are written once and almost never read. Which change lowers the total cost the most?',
        code: plain(`Illustrative bill (not real AWS prices)
  Storage:             $4,100
  Read and write:        $350
  Table class:         Standard`),
        correct: 'Switch the table to the Standard-Infrequent Access table class',
        wrong: [
          'Switch the table from on-demand mode to provisioned mode with auto scaling',
          'Buy reserved capacity for the read and write throughput of the table',
          'Add a global secondary index so that the rare reads use fewer capacity units',
        ],
        why: 'The Standard-Infrequent Access table class lowers the storage price and raises the price of reads and writes, so it pays when storage is the larger part of the bill, as it is here by a wide margin. Capacity mode and reserved capacity act on the $350 throughput part only, and reserved capacity is not available for that class anyway. An index adds storage and write cost.',
      },
    ],
  ),

  // Database services and types
  ...scenarioFamily(
    'awsa-database-cost-service-choice',
    2,
    'Write down how the data is read: by a known key, or by questions that join and filter in ways nobody listed in advance.',
    [
      {
        key: 'key-value-scale',
        question:
          'A shopping cart service stores one small document per customer and reads and writes it by customer id only. Traffic ranges from near zero at night to very high during promotions, and the team wants no instances to size or patch. Which database is the most cost-effective fit?',
        correct: 'Amazon DynamoDB in on-demand mode',
        wrong: [
          'Amazon RDS for PostgreSQL on a large Multi-AZ instance',
          'Amazon Redshift with a provisioned cluster',
          'Amazon RDS for Oracle with License Included',
        ],
        why: 'Access by a single key with no joins is what a key-value database is for, and DynamoDB in on-demand mode bills per request with no instance to size, so quiet nights cost little and promotions are absorbed. A relational instance must be sized for the promotion peak and is paid for all night. Redshift is an analytics warehouse, and a commercial engine adds licence cost for features the cart does not use.',
      },
      {
        key: 'relational-need',
        difficulty: 3,
        question:
          'A small accounting application has 60 related tables, uses multi-table transactions, and its analysts write new SQL joins every week. Load is modest and steady during office hours. A developer proposes DynamoDB "because serverless is always cheaper". Which choice is the most cost-effective for this workload?',
        correct: 'Amazon RDS with an open-source engine on a small instance',
        wrong: [
          'Amazon DynamoDB with one table per entity and joins done in application code',
          'Amazon DynamoDB with a global secondary index for every query analysts write',
          'Amazon Redshift, with the application writing each transaction to the warehouse',
        ],
        why: 'Ad hoc joins and multi-table transactions are relational work. A small RDS instance with an open-source engine does this directly, without a licence fee, at a modest steady cost. In DynamoDB every new query shape needs new application code or a new index, each of which adds development and write cost, so the lower price per request is lost. Redshift is built for analytics over large data sets, not for transaction processing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-cost-serverless',
    3,
    'For a relational database, compare paying for a fixed instance every hour with paying for capacity that follows the load, down to nothing.',
    [
      {
        key: 'intermittent-relational',
        question:
          'A relational reporting database is busy for unpredictable bursts of 10 to 40 minutes several times a day and nearly idle otherwise. It runs on a provisioned Aurora instance sized for the bursts. Which change lowers the cost while still serving the bursts?',
        correct:
          'Aurora Serverless v2, with capacity that scales with the load between a minimum and a maximum',
        wrong: [
          'A larger provisioned instance, so that bursts finish sooner and the instance idles longer',
          'A second provisioned instance of the same size as a reader, to split the bursts',
          'The same instance with a three-year commitment sized for the bursts',
        ],
        why: 'Aurora Serverless v2 adjusts capacity, measured in Aurora capacity units, to the load and bills for the capacity used, so the idle hours between bursts cost little while bursts still get what they need. A larger instance or an extra reader pays even more for idle time, and a commitment sized for bursts fixes that waste for three years.',
      },
      {
        key: 'dev-auto-pause',
        difficulty: 4,
        question:
          'Each of 30 developers has a personal Aurora PostgreSQL database for testing. A database is used for an hour or two on some days and not at all on others, at no fixed times, and a wait of some seconds on the first connection is acceptable. Which design gives the lowest cost with the least administration?',
        correct:
          'Aurora Serverless v2 with a minimum capacity of 0 ACUs, so that an idle database pauses automatically',
        wrong: [
          'Provisioned instances that a script stops every evening and each developer starts when needed',
          'Provisioned instances covered by Reserved DB instances for one year',
          'Aurora Serverless v2 with a high minimum capacity, so that the first connection is immediate',
        ],
        why: 'With a minimum of 0 ACUs, Aurora Serverless v2 pauses a database that has no connections and resumes it on the next one, so idle days cost no compute and nobody has to operate anything. Stopped clusters restart by themselves after seven days and need scripts and manual starts. Reservations pay for every hour of mostly idle instances, and a high minimum pays to avoid a wait the developers accept.',
      },
    ],
  ),

  // Commitments for databases
  ...scenarioFamily(
    'awsa-database-cost-commitment',
    3,
    'Check what will still be true at the end of the term: the engine, the instance family, the Region. The commitment has to survive whatever changes.',
    [
      {
        key: 'steady-production',
        question:
          'A production Amazon RDS for PostgreSQL database has run on the same instance class in the same Region for two years at steady load, and nothing about it is planned to change in the next three. Which purchasing choice gives the lowest cost?',
        correct: 'Reserved DB instances for that engine, instance class and Region',
        wrong: [
          'On-Demand DB instances, stopped for seven days at a time when load is low',
          'EC2 Spot Instances, with the database restored from a snapshot after each interruption',
          'On-Demand Capacity Reservations for the DB instance class in one Availability Zone',
        ],
        why: 'A reserved DB instance is a one-year or three-year commitment that discounts matching usage: the right tool for a database whose engine, instance class and Region are fixed and that runs all the time. A production database cannot be stopped or interrupted, RDS does not run on Spot capacity, and a Capacity Reservation is an EC2 feature that holds capacity without lowering the price.',
      },
      {
        key: 'changing-engine',
        difficulty: 4,
        question:
          'A company spends a steady amount on databases. Within the year it will move its largest database from Amazon RDS for Oracle to Aurora PostgreSQL, change instance families, and shift some workloads to Aurora Serverless and DynamoDB. It wants a commitment discount that keeps applying through these changes. Which option fits?',
        correct: 'A Database Savings Plan',
        wrong: [
          'Reserved DB instances for the current Oracle instance class',
          'A Compute Savings Plan sized to the database spend',
          'DynamoDB reserved capacity sized to the database spend',
        ],
        why: 'A Database Savings Plan is a commitment to an hourly amount of database spend whose discount applies across supported database services, engines, instance families, sizes and Regions, including serverless usage, so it follows the migration. Reserved DB instances are tied to an engine and instance class and would stop matching. A Compute Savings Plan covers EC2, Fargate and Lambda, not databases, and DynamoDB reserved capacity covers only provisioned DynamoDB throughput.',
      },
    ],
  ),

  // Non-production databases
  ...selectFamily(
    'awsa-database-cost-stop-instance',
    2,
    'Stopping a DB instance switches off one meter. List the things that still exist while it is stopped.',
    [
      {
        key: 'what-stays-billed',
        question:
          'A test Amazon RDS DB instance is stopped every Friday evening and started on Monday morning. Which two statements about the weekend are correct?',
        right: [
          'DB instance hours are not billed while the instance is stopped',
          'Provisioned storage and backup storage continue to be billed',
        ],
        wrong: [
          'Nothing is billed, because a stopped instance releases its storage',
          'Instance hours are billed at half the rate, because the endpoint is kept',
          'Automated backups are deleted when the instance stops, which removes their cost',
        ],
        why: 'A stopped DB instance is not billed for instance hours, which is the saving. Its storage, any Provisioned IOPS and its backups still exist and are still billed, so the bill falls but does not reach zero. There is no reduced stopped rate, the storage is not released (the data is there when the instance starts), and backups are kept through a stop.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-cost-long-pause',
    4,
    'How long can a DB instance stay stopped before the service does something on its own? Compare that with how long the project is paused.',
    [
      {
        key: 'three-months',
        question:
          'A project is paused for three months. Its Amazon RDS for MySQL instance holds 400 GB that must be available again when the project resumes; nobody needs the database in between. Which approach gives the lowest cost for the three months with the least effort?',
        correct:
          'Take a final snapshot, delete the DB instance, and restore from the snapshot when the project resumes',
        wrong: [
          'Stop the DB instance once and leave it stopped until the project resumes',
          'Scale the DB instance down to the smallest class and leave it running',
          'Convert the DB instance to Multi-AZ and stop the standby for the three months',
        ],
        why: 'A stopped RDS DB instance starts again automatically after seven days, so stopping once does not last three months: the instance would run, and be billed, for most of the pause unless someone stops it again every week. A snapshot keeps the data at snapshot storage cost only, with no instance or provisioned storage to pay for. A small running instance is still billed every hour, and a standby cannot be stopped separately.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-cost-workload-class',
    2,
    'A standby and a long backup history are insurance. Decide whether this environment has anything to insure.',
    [
      {
        key: 'dev-database',
        question:
          'A development database on Amazon RDS was created from the production template: Multi-AZ, 35 days of automated backups, and a large instance class. Its data is reloaded from seed scripts whenever needed, and developers can wait an hour if it fails. Which two changes lower its cost without failing any stated need?',
        right: [
          'Change the deployment from Multi-AZ to Single-AZ',
          'Shorten the backup retention period and move to a smaller instance class',
        ],
        wrong: [
          'Add a read replica, so that the primary can be stopped at night',
          'Keep Multi-AZ and buy reserved DB instances for three years',
          'Raise the retention period beyond 35 days, so that fewer manual snapshots are needed',
        ],
        why: 'Multi-AZ keeps a standby that is paid for to shorten outages, which a development database that can wait an hour and be reseeded does not need. A long backup history and a production-sized instance are equally unnecessary. An instance that has a read replica cannot be stopped, and the replica is billed as another instance. A commitment locks in the oversized setup, and 35 days is the maximum retention.',
      },
    ],
  ),

  // Caching, replicas, connections
  ...scenarioFamily(
    'awsa-database-cost-caching',
    3,
    'Look at what the extra load consists of. If the same question is asked thousands of times, where is the cheapest place to keep the answer?',
    [
      {
        key: 'repeated-reads',
        question:
          'The CPU of an Amazon RDS for MySQL instance is near its limit. Query statistics show that most of the load is the same few catalog queries, repeated by every visitor, and that the results change only a few times a day. Showing a result that is a minute old is acceptable. Which change relieves the database at the lowest cost?',
        correct: 'Cache the query results in Amazon ElastiCache with a short time to live',
        wrong: [
          'Move the DB instance up two instance sizes',
          'Convert the DB instance to a Multi-AZ deployment',
          'Increase the allocated storage and Provisioned IOPS',
        ],
        why: 'When the load is the same few queries with results that may be slightly stale, a cache answers them from memory and the database sees only the first request after each expiry: a small cache node replaces a much larger database instance. Scaling up pays every hour for CPU that recomputes identical answers. A Multi-AZ standby does not serve reads, and storage performance is not what the instance lacks.',
      },
      {
        key: 'cache-or-replica-math',
        difficulty: 5,
        question:
          'A database instance runs at 85% CPU. The evidence and three proposals are below, with illustrative prices. Which proposal meets the need at the lowest monthly cost (730 hours)?',
        code: plain(`Evidence
  90% of the load: 20 product-list queries, identical for all users
  Product lists may be up to 5 minutes out of date
  Writes: 5% of the load, must stay on the current instance

Illustrative prices per hour (not real AWS prices)
  Current DB instance   $0.40
  Next DB instance size $0.80
  Read replica          $0.40 (same class as the current instance)
  Cache node            $0.10`),
        correct: 'Add the cache node: $365.00 a month in total',
        wrong: [
          'Add the read replica: $292.00 a month in total',
          'Move to the next instance size: $584.00 a month in total',
          'Add the cache node: $73.00 a month in total',
        ],
        why: 'Cache: ($0.40 + $0.10) x 730 h = $365.00. Read replica: ($0.40 + $0.40) x 730 h = $584.00, since a replica is billed as another instance; $292.00 is the price of the replica alone. Next size: $0.80 x 730 h = $584.00. All three would relieve the instance, but identical queries that may be five minutes stale are exactly what a cache serves, at the lowest total.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-cost-read-replica',
    3,
    'Which copies of a database can answer queries, and which exist only to take over? And what kind of query can a cache not help with?',
    [
      {
        key: 'ad-hoc-reports',
        question:
          'Analysts run long, different reports against a production Amazon RDS for PostgreSQL instance and slow the application down. Reports may be a few minutes behind. The instance is a Multi-AZ DB instance deployment, and a manager suggests "pointing the reports at the standby we already pay for". What should the architect recommend?',
        correct:
          'Add a read replica for the reports, because the standby of a Multi-AZ DB instance does not serve reads',
        wrong: [
          'Point the reports at the standby endpoint, because the standby is an exact synchronous copy',
          'Cache the report results in Amazon ElastiCache, because each report is run many times',
          'Double the instance size, because replicas cannot be used with Multi-AZ deployments',
        ],
        why: 'The standby in a Multi-AZ DB instance deployment exists for failover and cannot be queried. A read replica is an asynchronous copy that can, which suits reports that tolerate a few minutes of lag; it is billed as an additional instance, which is still less than doubling the primary for the sake of occasional reports. A cache helps only with repeated identical queries, and these reports are all different.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-cost-connections',
    3,
    'Each open connection uses memory on the database. If connections are the problem, fix how connections are made before buying memory.',
    [
      {
        key: 'lambda-connection-storm',
        question:
          'Hundreds of Lambda function instances each open their own connection to an Amazon RDS for MySQL instance. CPU is low, but the database runs out of connections and memory during bursts. The team has twice moved to a larger instance class to raise the connection limit. Which change addresses the cause at a lower cost?',
        correct:
          'Put Amazon RDS Proxy between the functions and the database to pool and share connections',
        wrong: [
          'Add a read replica of the same class and send half of the functions to its endpoint',
          'Move to the next larger instance class once more to raise the connection limit',
          'Convert the DB instance to a Multi-AZ deployment to spread the connections',
        ],
        why: 'The instance is not short of compute; it is spending memory on hundreds of mostly idle connections. Amazon RDS Proxy keeps a pool of database connections and shares them among the functions, so many clients need far fewer connections and the instance can return to a size that matches its real work. A replica or a larger class buys more connection slots without removing the cause, and Multi-AZ adds a standby, not capacity.',
      },
    ],
  ),

  // Backup and retention policies
  ...scenarioFamily(
    'awsa-database-cost-backup-retention',
    2,
    'Translate the requirement into two numbers: how far back a restore must reach, and how long anything must be kept. Then see which backup feature covers each.',
    [
      {
        key: 'one-week-window',
        question:
          'The only recovery requirement for an Amazon RDS database is: restore to any point in time within the last 7 days. The instance was created with 35 days of automated backups, and its backup storage exceeds the free allowance. Which setting meets the requirement at the lowest cost?',
        correct: 'An automated backup retention period of 7 days',
        wrong: [
          'An automated backup retention period of 0 days',
          'An automated backup retention period of 35 days',
          'A manual snapshot every hour, kept for 7 days',
        ],
        why: 'Automated backups support restoring to a point in time within the retention period, so 7 days of retention is exactly the requirement, and it stores a fifth of the history that 35 days does. A retention of 0 disables automated backups and point-in-time restore altogether. Hourly manual snapshots restore only to the hour, need tooling to create and delete, and add storage.',
      },
      {
        key: 'seven-years',
        difficulty: 4,
        question:
          'A regulator requires one copy of a database per month to be kept for 7 years, and day-to-day recovery needs point-in-time restore for the last 14 days. Which design meets both at the lowest cost with the least manual work?',
        correct:
          'Automated backups with 14 days of retention, plus a monthly AWS Backup rule with 7 years of retention',
        wrong: [
          'Automated backups with the retention period set to 7 years',
          'Automated backups with 35 days of retention, plus a daily manual snapshot that is never deleted',
          'A read replica in another Region that is kept running for 7 years',
        ],
        why: 'Automated backups cover the short window with point-in-time restore, and their retention period cannot exceed 35 days, so the long-term copies must be separate: a monthly backup rule with a retention of 7 years creates and deletes them on schedule. Daily snapshots kept forever store about thirty times more copies than the rule asks for, and a running replica is an instance bill, not a backup that preserves each month.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-cost-snapshot-policy',
    3,
    'One kind of backup is cleaned up by the service when its time is over. The other kind stays until somebody deletes it.',
    [
      {
        key: 'growing-snapshot-bill',
        question:
          'The backup storage charge of an Amazon RDS database grows every month. Automated backups are retained for 3 days, which meets the recovery requirement, and a script written years ago takes a manual snapshot every hour "to be safe" and never deletes any. Which two statements are correct?',
        right: [
          'Manual snapshots are kept until they are deleted, so the hourly ones accumulate without limit',
          'The script can be removed, because automated backups already allow point-in-time restore within 3 days',
        ],
        wrong: [
          'Manual snapshots expire with the automated backup retention period, so the growth has another cause',
          'Raising the automated retention to 35 days would make RDS delete the old manual snapshots',
          'Hourly snapshots are required, because automated backups can restore only to the daily backup',
        ],
        why: 'Automated backups are removed when they pass the retention period; manual snapshots are not subject to it and stay, billed, until someone deletes them, so an hourly script that never cleans up grows forever. Automated backups restore to a point in time within the retention period, not just to the daily backup, which already satisfies a 3-day requirement. Changing the retention period never touches manual snapshots.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-cost-data-retention',
    3,
    'Deleting old data is itself a workload. Who should do the deleting, and what does each way of doing it consume?',
    [
      {
        key: 'expiring-sessions',
        question:
          'A DynamoDB table stores session items that are useless 24 hours after creation. The table keeps growing, and a nightly job that scans the table and deletes old items consumes a large amount of read and write capacity. Which design removes old sessions at the lowest cost?',
        correct:
          'Enable Time to Live on an expiry attribute, so that DynamoDB deletes expired items itself',
        wrong: [
          'Run the scan-and-delete job every hour, so that each run has fewer items to remove',
          'Switch the table to the Standard-IA table class, so that old items cost less to keep',
          'Enable point-in-time recovery, so that old items are moved into the backup',
        ],
        why: 'With Time to Live, each item carries an expiry time and DynamoDB deletes expired items in the background without consuming write throughput, so the cleanup job and its capacity disappear and storage stops growing. Running the job more often consumes capacity more often. A cheaper table class still stores data nobody wants, and point-in-time recovery is a backup feature that removes nothing from the table.',
      },
    ],
  ),

  // Engines and licensing
  ...scenarioFamily(
    'awsa-database-cost-engine-choice',
    2,
    'An engine choice is cheap when the application already speaks that engine. Count what would have to be rewritten for each alternative.',
    [
      {
        key: 'existing-postgres-app',
        question:
          'An application written for PostgreSQL uses PostgreSQL-specific data types, functions and extensions throughout. It moves from a self-managed server to a managed database on AWS. Measured by migration effort and cost, which engine should the architect choose?',
        correct: 'PostgreSQL, on Amazon RDS or Aurora, so that the migration is homogeneous',
        wrong: [
          'MySQL on Amazon RDS, because MySQL instances need less memory',
          'Oracle on Amazon RDS, because it supports the most SQL features',
          'Amazon DynamoDB, because it removes the need for an engine',
        ],
        why: 'Staying on the same engine is a homogeneous migration: schema and code move as they are, with no conversion. Moving a PostgreSQL-specific application to MySQL means converting the schema and rewriting every engine-specific feature, which costs far more than any difference between the engines. Oracle adds a licence on top of a conversion, and DynamoDB would require redesigning the data model and the application.',
      },
      {
        key: 'new-app-engine',
        difficulty: 3,
        question:
          'A team starts a new internal application that needs an ordinary relational database: tables, joins and transactions, nothing engine-specific. The team knows MySQL well and PostgreSQL slightly. Company policy says to avoid licence fees where a requirement does not force them. Which choice is the most cost-effective?',
        correct: 'Amazon RDS for MySQL, an open-source engine the team already knows',
        wrong: [
          'Amazon RDS for SQL Server with License Included, for its management tools',
          'Amazon RDS for Oracle with Bring Your Own License, with newly bought licences',
          'Amazon RDS for Db2, because commercial engines need smaller instances',
        ],
        why: 'When no requirement points to a particular engine, the choice between MySQL and PostgreSQL follows the team’s skills and the application’s needs, and both are open source with no licence fee. The commercial engines add a licence cost, either inside the hourly price (License Included) or bought separately (Bring Your Own License), for features this application does not need. Instance sizing does not depend on whether the engine is commercial.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-cost-licence',
    4,
    'Find where the licence shows up in each option: inside the hourly price, on a separate invoice, or nowhere.',
    [
      {
        key: 'leave-commercial-engine',
        question:
          'A company runs a custom application on Amazon RDS for Oracle. The licence is its largest database cost, the vendor contract ends in a year, and the developers can change the application’s SQL. Which two actions form a sound plan to remove the licence cost?',
        right: [
          'Convert the schema and code to Aurora PostgreSQL with DMS Schema Conversion or the AWS Schema Conversion Tool',
          'Move the data with AWS DMS, using ongoing replication to keep the cutover short',
        ],
        wrong: [
          'Switch the instance from Bring Your Own License to License Included, which removes the licence fee',
          'Buy reserved DB instances for the Oracle instance, which removes the licence fee',
          'Restore an Oracle snapshot directly as an Aurora PostgreSQL cluster',
        ],
        why: 'Leaving a commercial engine for an open-source-compatible one is a heterogeneous migration with two parts: convert the schema and code objects (DMS Schema Conversion, or the AWS Schema Conversion Tool, converts what it can and reports what needs manual work), then move the data with AWS DMS, replicating changes until cutover. License Included still charges for the licence inside the hourly price, a reservation discounts it without removing it, and a snapshot restores only to its own engine.',
      },
    ],
  ),

  // Migrating schemas and data
  ...scenarioFamily(
    'awsa-database-cost-migration',
    2,
    'Ask two questions: is the target the same engine as the source, and how long may the application be offline?',
    [
      {
        key: 'same-engine-little-downtime',
        question:
          'A 600 GB on-premises MySQL database moves to Amazon RDS for MySQL. The application may be offline for a few minutes at most. Which approach fits with the least work?',
        correct:
          'AWS DMS with a full load followed by ongoing replication, then a short cutover; no schema conversion',
        wrong: [
          'The AWS Schema Conversion Tool to convert the schema, then an export and import over a weekend',
          'A dump of the database and a restore into RDS while the application stays offline',
          'A new application version that writes to both databases until they match',
        ],
        why: 'Source and target are the same engine, so this is a homogeneous migration and nothing needs converting. AWS DMS copies the existing data while the source stays in use, then replicates ongoing changes until the application is switched over in minutes. A dump and restore of 600 GB keeps the application offline far longer than allowed, and dual writes move the work and the risk into application code.',
      },
      {
        key: 'copy-to-another-region',
        difficulty: 3,
        question:
          'A company moves a small Amazon RDS for PostgreSQL database to another Region, where its users now are. The engine stays the same, and a maintenance window of several hours on a Sunday is acceptable. Which approach has the lowest cost and effort?',
        correct: 'Copy a snapshot to the new Region and restore a DB instance from it there',
        wrong: [
          'Convert the schema with DMS Schema Conversion, then replicate with AWS DMS for a month',
          'Export the snapshot to Amazon S3 as Parquet and load the files into a new instance',
          'Enable Multi-AZ and fail over to the standby in the new Region',
        ],
        why: 'For the same engine with hours of downtime available, a snapshot copied to the target Region and restored there moves schema and data in one step with nothing to convert and nothing to run in parallel. Schema conversion is for changing engines, and a month of replication solves a downtime problem that does not exist. A Parquet export is for analytics and cannot be restored as a database, and a Multi-AZ standby is in the same Region.',
      },
      {
        key: 'heterogeneous-cutover',
        difficulty: 5,
        question:
          'A 2 TB SQL Server database with hundreds of stored procedures moves to Aurora PostgreSQL to end its licence cost. The application runs around the clock and may be offline for 10 minutes at most. Which sequence meets the requirements?',
        correct:
          'Convert schema and procedures first, then run a DMS full load with ongoing replication, test, and cut over',
        wrong: [
          'Run a DMS full load with ongoing replication first and let DMS convert the procedures as it copies',
          'Convert schema and procedures first, then stop the application and run a DMS full load only',
          'Restore a native SQL Server backup into Aurora PostgreSQL, then replicate the changes with DMS',
        ],
        why: 'A heterogeneous migration has two jobs. Schema conversion (DMS Schema Conversion or the AWS Schema Conversion Tool) creates the target schema and converts procedures, flagging what needs manual rewriting; AWS DMS moves data and does not convert code objects. With the target schema in place, a full load followed by ongoing replication keeps the target current while the source stays in use, so cutover takes minutes. A full load alone means hours offline for 2 TB.',
      },
    ],
  ),

  // Database types: columnar and time series
  ...scenarioFamily(
    'awsa-database-cost-database-type',
    2,
    'How is the data laid out by the question being asked: one whole row at a time, a few columns across billions of rows, or measurements ordered by time?',
    [
      {
        key: 'columnar-analytics',
        question:
          'Analysts sum and average three or four columns across billions of sales rows. On the row-based transactional database these queries take hours and force ever larger instances. Which database type and service suit these queries at a lower cost?',
        correct: 'A columnar data warehouse, Amazon Redshift',
        wrong: [
          'A key-value database, Amazon DynamoDB',
          'A larger row-based instance, Amazon RDS for MySQL',
          'An in-memory cache, Amazon ElastiCache',
        ],
        why: 'A columnar store keeps each column together, so a query that needs four columns reads only those, compressed, instead of every full row: far less data scanned for the same answer. Amazon Redshift is the columnar data warehouse. A key-value table has no efficient way to aggregate across all items, a bigger row-based instance still reads whole rows, and a cache does not help with queries that analysts keep changing.',
      },
      {
        key: 'time-series',
        difficulty: 3,
        question:
          'A new monitoring product will ingest millions of timestamped measurements per minute and query them by time range, with automatic expiry of old measurements. The company wants a managed, purpose-built time-series database and is a new AWS customer. Which service should the architect plan for?',
        correct: 'Amazon Timestream for InfluxDB',
        wrong: [
          'Amazon Timestream for LiveAnalytics',
          'Amazon RDS for Oracle with partitioned tables',
          'Amazon Neptune with one node per measurement',
        ],
        why: 'Amazon Timestream for InfluxDB is the managed time-series offering AWS directs new workloads to. Amazon Timestream for LiveAnalytics is closed to new customers, so a company that is new to AWS cannot plan on it. A commercial relational engine can store measurements but adds licence cost and custom partitioning and expiry work, and Neptune is a graph database for connected data.',
      },
      {
        key: 'office-hours-warehouse',
        difficulty: 4,
        question:
          'A provisioned Amazon Redshift cluster is queried only from 08:00 to 18:00 on working days, and nothing loads data outside those hours. The company wants to cut its cost without redesigning the warehouse or losing data. Which change fits?',
        correct: 'Pause the cluster outside working hours on a schedule and resume it each morning',
        wrong: [
          'Delete the cluster each evening and reload all data from the source systems each morning',
          'Move the tables to Amazon RDS for PostgreSQL on an instance of the same size',
          'Add nodes to the cluster, so that queries finish sooner during working hours',
        ],
        why: 'A paused provisioned Redshift cluster is charged for its storage only, not for compute, and resumes with its data intact, so pausing for the 118 idle hours of the week removes most of the compute bill with no redesign. Reloading everything daily adds work, risk and load on the sources. A row-based engine is the wrong type for analytic queries, and more nodes raise the cost of the hours that are used.',
      },
    ],
  ),

  // Aurora storage configuration, version support, cost tools
  ...scenarioFamily(
    'awsa-database-cost-aurora-storage',
    4,
    'Aurora can bill input/output per request, or fold it into higher instance and storage prices. Which is better depends on the share of the bill that is I/O.',
    [
      {
        key: 'io-heavy-cluster',
        question:
          'The monthly bill of an Aurora cluster on the Aurora Standard configuration is shown. The workload is stable. Which change is most likely to lower the total?',
        code: plain(`Illustrative bill (not real AWS prices)
  DB instances:   $3,000
  Storage:          $600
  I/O requests:   $2,400   (40% of the total)`),
        correct: 'Switch the cluster to Aurora I/O-Optimized, which has no separate I/O charge',
        wrong: [
          'Add an Aurora Replica, so that I/O requests are split between two instances',
          'Move the cluster to Provisioned IOPS storage with a fixed IOPS setting',
          'Keep Aurora Standard, which is the cheaper configuration for every workload',
        ],
        why: 'Aurora Standard bills I/O requests separately; Aurora I/O-Optimized charges nothing for I/O in exchange for higher instance and storage prices. AWS documents I/O-Optimized as the cheaper configuration when I/O is about a quarter or more of the Aurora spend, and here it is 40%. A replica reads the same shared storage and adds an instance, Aurora storage has no Provisioned IOPS setting to buy, and Standard is cheaper only for workloads with little I/O.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-database-cost-version-support',
    3,
    'A line item appeared without any change to the workload. What about the database changed by itself as time passed?',
    [
      {
        key: 'extended-support-charge',
        question:
          'Without any change in usage, the bill for several Amazon RDS for MySQL instances shows a new line item named RDS Extended Support. The instances run a major engine version that passed its end of standard support last month. What removes the charge?',
        correct: 'Upgrade the instances to a major engine version that is in standard support',
        wrong: [
          'Buy reserved DB instances for the affected instances',
          'Convert the affected instances from Multi-AZ to Single-AZ',
          'Lower the backup retention period of the affected instances',
        ],
        why: 'When a major engine version passes the end of standard support, an instance still running it is charged for Amazon RDS Extended Support until it is upgraded or deleted. Planning major version upgrades before that date is therefore a cost task. A reservation discounts instance hours, not this charge; a Multi-AZ standby is charged Extended Support too, but removing it lowers availability and leaves the charge on the primary; and backups are unrelated.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-cost-visibility',
    3,
    'Two questions need two tools: which application is this database cost for, and is this database larger or busier than it needs to be?',
    [
      {
        key: 'find-waste',
        question:
          'A company has 140 database instances across teams and suspects that many are idle or oversized. It wants cost per application and a list of candidates to shrink or remove. Which two steps provide this with managed AWS tools?',
        right: [
          'Tag each database with its application, activate the tag for cost allocation, and group by it in Cost Explorer',
          'Review AWS Compute Optimizer recommendations for the RDS and Aurora databases, including idle ones',
        ],
        wrong: [
          'Enable Multi-AZ on every database, so that the standby reports utilization',
          'Raise the backup retention of every database, so that usage history is kept longer',
          'Buy a Database Savings Plan first, and size the databases afterwards',
        ],
        why: 'Activated cost allocation tags let Cost Explorer show cost per application, which says where the money goes. AWS Compute Optimizer analyzes utilization and gives rightsizing and idle recommendations for RDS and Aurora databases, which says where it is wasted. Multi-AZ and backup retention add cost and no insight, and a commitment should be sized after rightsizing: committing first locks in the waste.',
      },
    ],
  ),
  // More on replicas, caching strategy, retention and migration roles
  ...selectFamily(
    'awsa-database-cost-replica-billing',
    3,
    'A replica is a running database of its own. List what a running database in another place costs.',
    [
      {
        key: 'cross-region-replicas',
        question:
          'To speed up reads for users abroad, a team plans three read replicas of an Amazon RDS for MySQL instance, each in a different Region. Which two statements about the cost of this design are correct?',
        right: [
          'Each read replica is billed as a DB instance of its own instance class',
          'Replicating to another Region adds data transfer charges for the replicated changes',
        ],
        wrong: [
          'Read replicas are included in the price of the primary up to its own size',
          'Replicas are synchronous standbys, so they replace Multi-AZ at no extra cost',
          'Replicas are billed only for the hours in which they receive queries',
        ],
        why: 'A read replica is a separate DB instance, billed like any other of its class for every hour it runs, with its own storage. Replication between Regions also incurs data transfer charges. Replicas are asynchronous copies for reading, not synchronous standbys, and nothing about them is free or billed by query. Whether three replicas are worth it depends on whether a cache or a content delivery network could serve those reads instead.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-cost-cache-strategy',
    3,
    'A cache holds copies. Decide when a copy is created, and what limits how old a copy can get.',
    [
      {
        key: 'lazy-loading-ttl',
        question:
          'An architect adds a cache in front of a database to avoid moving to a larger instance. Only a small part of the data is read often, and readers accept values up to two minutes old. Which two statements describe a fitting caching design?',
        right: [
          'With lazy loading, an entry is cached when it is first requested, so only data that is read uses cache memory',
          'A time to live of two minutes on each entry bounds how stale a cached value can be',
        ],
        wrong: [
          'With write-through, an entry is cached only when it is first read, so the cache stays small',
          'A cache makes the database unnecessary for reads, so the instance can be deleted',
          'A time to live must be avoided, because expired entries are billed as extra requests',
        ],
        why: 'Lazy loading fills the cache on a miss: the application reads the database once, stores the result and serves later readers from memory, so a small node holds the hot part of the data. A time to live removes entries after a set time, which limits staleness to what readers accept. Write-through caches on every write, read or not. The database remains the source of truth and of every miss.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-cost-archive-old-rows',
    4,
    'Data that the application no longer reads does not need a database. Check, for each idea, what the service actually lets you shrink, stop or extend.',
    [
      {
        key: 'closed-orders',
        question:
          'An Amazon RDS database holds ten years of orders. The application reads only the last two years; older orders must be kept for audits and are requested about once a year, with days of notice. Storage and backup charges keep rising. Which two actions lower the cost while meeting the retention need?',
        right: [
          'Export orders older than two years to Amazon S3, with a lifecycle rule to an archive storage class',
          'Delete the exported orders from the database, so that new backups and snapshots stay smaller',
        ],
        wrong: [
          'Keep every order in the database and raise the automated backup retention to ten years',
          'Keep every order, and reduce the allocated storage by modifying the DB instance',
          'Move the old orders to a read replica and keep the replica stopped between audits',
        ],
        why: 'Rarely read data that only has to exist is cheapest as objects in an archive storage class, and removing it from the database stops it from being copied into every new backup. Automated backup retention cannot exceed 35 days and is not an archive. Allocated storage cannot be reduced by modifying an instance, least of all while the data is still there. A read replica holds a full copy of the database and cannot be stopped.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-database-cost-migration-roles',
    3,
    'A migration between engines has two different jobs. Match each job to the tool that does it.',
    [
      {
        key: 'who-does-what',
        question:
          'A team plans its first migration from a commercial engine to an open-source engine on AWS. Which two statements about the tools are correct?',
        right: [
          'DMS Schema Conversion and the AWS Schema Conversion Tool convert schemas and code objects between engines',
          'AWS DMS moves the data and can keep replicating changes while the source stays in use',
        ],
        wrong: [
          'AWS DMS rewrites stored procedures for the target engine while it copies the rows',
          'AWS DataSync is the service that converts a database schema to another engine',
          'A migration between two different engines needs no schema conversion step',
        ],
        why: 'Changing engines is a heterogeneous migration. The schema, views, functions and procedures are converted by DMS Schema Conversion (inside AWS DMS) or the AWS Schema Conversion Tool, which also report what must be rewritten by hand. AWS DMS then migrates the data and replicates ongoing changes so that the source can stay in use until cutover. DMS does not rewrite code objects, and DataSync transfers files and objects, not databases.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const costQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsa-storage-cost': storageCost,
  'awsa-compute-cost': computeCost,
  'awsa-database-cost': databaseCost,
};
