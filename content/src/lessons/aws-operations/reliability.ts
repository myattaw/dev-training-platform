import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text } from '../helpers';

const VERSIONS = 'AWS services and exam guide SOA-C03 as of December 2026';

const scalingLesson: LessonSource = {
  skillId: 'awso-scaling',
  version: 1,
  versions: VERSIONS,
  summary:
    'How an operator makes capacity follow load: Amazon EC2 Auto Scaling groups and their policies, Application Auto Scaling for containers, functions and tables, caches that take requests away from the origin, and the scaling controls of managed databases.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Scaling means changing capacity to match demand. Scaling out and in (horizontal) adds or removes units such as instances or tasks; scaling up and down (vertical) makes one unit bigger or smaller. Elasticity is doing this automatically in both directions. On AWS the operator rarely adds servers by hand: the job is to configure the mechanism, read what it did, and find out why it did not do what was expected.',
    },
    {
      kind: 'paragraph',
      text: 'The central mechanism for EC2 is the Auto Scaling group. A launch template says how to start one instance (AMI, instance type, security groups, user data, instance profile). The group says how many: a minimum size, a maximum size and a desired capacity, which is the number it maintains right now, plus the subnets to place instances in. Anything that scales the group only moves the desired capacity, and never outside the two limits. A group pinned to launch template version `12` keeps using it; `$Latest` and `$Default` follow the template. Launch configurations are the older form of a launch template and can no longer be created in newer accounts.',
    },
    {
      kind: 'list',
      items: [
        'Target tracking: you name a metric and a value, such as 50 percent average CPU or a request count per target. The group creates and owns the CloudWatch alarms and adds or removes capacity to hold the value. It is cautious when removing capacity.',
        'Step scaling: you create the alarm and a list of steps, each with a range of how far the metric is past the threshold and an adjustment (`ChangeInCapacity`, `ExactCapacity` or `PercentChangeInCapacity`). It keeps reacting while earlier instances are still starting.',
        'Simple scaling: one alarm, one adjustment, then a cooldown (300 seconds by default) during which the policy does nothing more. It is the oldest type and is rarely the right choice now.',
        'Scheduled actions: set minimum, maximum or desired capacity at a time or on a recurring cron schedule (UTC unless a time zone is given).',
        'Predictive scaling: learns daily and weekly patterns from at least a day of history, forecasts the next two days and launches ahead of the forecast. It only adds capacity; a dynamic policy beside it removes what is not needed.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Timing settings decide whether scaling is smooth or erratic. The instance warm-up is how long a new instance needs before its metrics are meaningful: while it warms up, it is kept out of the group average but counted as capacity that is already on its way, so one burst does not trigger launch after launch. Set a default instance warm-up on the group; without one, policies fall back to the default cooldown. The health check grace period is different: it starts when an instance enters `InService` and tells the group to ignore failed health checks for that long, so a slow-starting application is not replaced before it has had a chance.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  P[Pending] --> PW["Pending:Wait (launch hook)"]
  PW --> PP["Pending:Proceed"]
  PP --> IS[InService]
  IS --> T[Terminating]
  T --> TW["Terminating:Wait (termination hook)"]
  TW --> TP["Terminating:Proceed"]
  TP --> X[Terminated]`,
      caption:
        'The life of an instance in an Auto Scaling group with lifecycle hooks: a launch hook holds it in Pending:Wait before it goes into service, and a termination hook holds it in Terminating:Wait before it is terminated.',
    },
    {
      kind: 'paragraph',
      text: 'Not everything that scales is an instance. Application Auto Scaling applies the same ideas (target tracking, step and scheduled scaling) to other resources: the desired task count of an Amazon ECS service, the provisioned concurrency of a Lambda alias or version, DynamoDB provisioned capacity, Aurora replicas. You register the resource as a scalable target with a minimum and maximum, then attach a policy.',
    },
    {
      kind: 'paragraph',
      text: 'The cheapest request is the one that never reaches your servers. Amazon CloudFront keeps responses at edge locations, and Amazon ElastiCache keeps query results in memory next to the application. For databases, scaling depends on what is short: read capacity (replicas), storage (storage autoscaling), or compute that should follow load (Aurora Serverless v2, DynamoDB capacity modes).',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'When a group misbehaves, read the scaling activities first (`aws autoscaling describe-scaling-activities`). Every launch and termination is listed with a cause and, when it failed, a status message that usually names the problem.',
    },
  ],
  concepts: [
    {
      term: 'Health check type',
      text: 'A group always uses EC2 status checks, which only know whether the instance and its operating system respond. Adding the `ELB` health check type makes the group also replace instances that the load balancer reports as unhealthy, which is how a crashed application gets replaced. Unhealthy instances are replaced regardless of cooldowns and scale-in protection.',
    },
    {
      term: 'Lifecycle hooks',
      text: 'A hook pauses an instance at launch (`Pending:Wait`) or at termination (`Terminating:Wait`) so that something can happen: install software, register with a system, drain a queue, ship logs. The wait ends when `complete-lifecycle-action` is called or when the heartbeat timeout (one hour by default) runs out, at which point the default result applies. `ABANDON` on a launch hook terminates the instance; `CONTINUE` lets it go into service. A long task extends its time with `record-lifecycle-action-heartbeat`.',
    },
    {
      term: 'Termination policy and scale-in protection',
      text: 'When the group scales in, it first picks the Availability Zone with the most instances, to keep zones balanced, and only then applies the termination policy. The default prefers instances from the oldest launch template or configuration. Alternatives include `OldestInstance` and `NewestInstance`. An instance with scale-in protection is skipped by scale in, but it is still replaced when unhealthy and can still be terminated by hand.',
    },
    {
      term: 'Instance refresh',
      text: 'A group never changes a running instance. After a new launch template version, old instances linger until something replaces them. An instance refresh replaces them in a rolling fashion while keeping a minimum healthy percentage in service (90 percent unless you say otherwise), optionally with checkpoints and automatic rollback.',
    },
    {
      term: 'CloudFront TTLs and cache behaviors',
      text: 'A cache policy has a minimum, default and maximum time to live. If the origin sends `Cache-Control: max-age` or `s-maxage`, CloudFront uses it, clamped between minimum and maximum. If the origin sends nothing, the default TTL applies (24 hours unless changed). A distribution can have several cache behaviors, each with a path pattern such as `/images/*`; they are tried in listed order, the first match wins, and the default behavior `*` comes last. An invalidation removes objects from the edge before they expire; file names that carry a version make invalidations unnecessary.',
    },
    {
      term: 'ElastiCache engines and caching strategies',
      text: 'ElastiCache runs Valkey, Redis OSS and Memcached. Valkey is the open source continuation of Redis and the usual choice for new caches; with it or Redis OSS you get replication, Multi-AZ failover and backups. Memcached nodes are a simple multithreaded cache with none of those. Lazy loading reads the cache first and loads from the database on a miss: only requested data is cached, but the first read is slow and entries can be stale. Write-through updates the cache on every write: reads are fresh, but data that nobody reads fills memory and a new node starts empty. Most systems combine both and add a time to live.',
    },
    {
      term: 'Scaling Amazon RDS and Aurora',
      text: 'A read replica is a separate instance fed by asynchronous replication, with its own endpoint; it adds read capacity and may lag. Storage autoscaling raises allocated storage when free space falls to about 10 percent, up to a maximum storage threshold that you set; storage never shrinks. An Aurora cluster has a cluster endpoint for the writer and a reader endpoint that spreads connections over up to 15 replicas, and Aurora Auto Scaling can add and remove replicas. Aurora Serverless v2 scales the compute of an instance between a minimum and maximum number of Aurora capacity units (ACUs).',
    },
    {
      term: 'DynamoDB capacity modes and DAX',
      text: 'On-demand mode bills per request and suits unknown or spiky traffic. Provisioned mode reserves read and write capacity units, cheaper for steady load, and is normally paired with auto scaling: target tracking on consumed capacity as a percentage of provisioned, which reacts after a few minutes of sustained change, plus scheduled actions for known peaks. Requests beyond capacity are throttled. DynamoDB Accelerator (DAX) is an in-memory cache in your VPC that answers eventually consistent reads; strongly consistent reads pass through to the table.',
    },
  ],
  examples: [
    {
      title: 'A target tracking policy and what surrounds it',
      goal: 'Keep a web fleet near 45 percent CPU, with instances that need about three minutes to become useful.',
      code: text(`aws autoscaling update-auto-scaling-group \\
  --auto-scaling-group-name storefront-web \\
  --min-size 3 --max-size 18 \\
  --default-instance-warmup 180 \\
  --health-check-type ELB --health-check-grace-period 240

aws autoscaling put-scaling-policy \\
  --auto-scaling-group-name storefront-web \\
  --policy-name hold-cpu-45 \\
  --policy-type TargetTrackingScaling \\
  --target-tracking-configuration '{
    "PredefinedMetricSpecification": { "PredefinedMetricType": "ASGAverageCPUUtilization" },
    "TargetValue": 45.0
  }'`),
      steps: [
        'The limits come first: the policy can move the desired capacity only between 3 and 18. If the fleet sits at 18 with high CPU, the policy is working and the maximum is the constraint.',
        'The warm-up of 180 seconds keeps the start-up CPU of new instances out of the average, so a single surge is answered once and not again every minute.',
        'The `ELB` health check type lets the group replace instances whose application has stopped answering, and the grace period of 240 seconds is longer than the start-up time so that new instances are not judged too early.',
        'The policy needs no alarms from you. Two alarms appear in CloudWatch with names starting `TargetTracking-`; leave them alone and change the target value when you want different behavior.',
      ],
    },
    {
      title: 'Reading a failed scaling activity',
      goal: 'Find out why a group stays below its desired capacity.',
      code: text(`$ aws autoscaling describe-scaling-activities --auto-scaling-group-name batch-encoders --max-items 1
ActivityId:     5f1e7c0a-88d2-4b6e-9a3f-2c41d7e90b15
Description:    Launching a new EC2 instance.  Status Reason: The security group
                'sg-0e83b1a47c2d95f16' does not exist. Launching EC2 instance failed.
Cause:          At 2026-12-03T07:15:22Z an instance was started in response to a
                difference between desired and actual capacity, increasing the
                capacity from 5 to 9.
StatusCode:     Failed`),
      steps: [
        'The cause line shows the group wanted to grow from 5 to 9, so the policy did its part. The failure is in the launch itself.',
        'The status reason names a security group that no longer exists. It is referenced by the launch template, so every launch fails the same way while running instances are unaffected.',
        'The fix is a new launch template version with a valid security group, and a group that uses that version.',
        'Other messages read just as directly: an AMI that does not exist or is still pending, an instance type that is not offered in the chosen Availability Zone, no capacity for the type in that zone (add zones or instance types), or a quota reached.',
      ],
    },
    {
      title: 'Which TTL does CloudFront use?',
      goal: 'Predict how long three responses stay at the edge under one cache policy.',
      code: text(`Cache policy "docs-pages":  minimum TTL 60 s, default TTL 600 s, maximum TTL 3600 s

Origin response header             Time at the edge
---------------------------------  ----------------
Cache-Control: max-age=30          60 s    (raised to the minimum)
(no caching header)                600 s   (the default)
Cache-Control: max-age=86400       3600 s  (capped at the maximum)`),
      steps: [
        'The origin header is the starting point whenever there is one. The policy only clamps it: 30 is below the minimum and becomes 60, a day is above the maximum and becomes an hour.',
        'The default TTL is used in exactly one case, when the origin sends no caching header.',
        'If viewers must see a change sooner than the TTL allows, create an invalidation for the path. For files that change with each release, put a hash in the name and cache them for a long time.',
      ],
    },
    {
      title: 'Auto scaling for a DynamoDB table',
      goal: 'Let read capacity follow consumption and prepare for a report that runs every weekday at 06:00 UTC.',
      code: text(`aws application-autoscaling register-scalable-target \\
  --service-namespace dynamodb \\
  --resource-id table/inventory \\
  --scalable-dimension dynamodb:table:ReadCapacityUnits \\
  --min-capacity 50 --max-capacity 2000

aws application-autoscaling put-scaling-policy \\
  --service-namespace dynamodb --resource-id table/inventory \\
  --scalable-dimension dynamodb:table:ReadCapacityUnits \\
  --policy-name read-65 --policy-type TargetTrackingScaling \\
  --target-tracking-scaling-policy-configuration '{
    "PredefinedMetricSpecification": { "PredefinedMetricType": "DynamoDBReadCapacityUtilization" },
    "TargetValue": 65.0
  }'

aws application-autoscaling put-scheduled-action \\
  --service-namespace dynamodb --resource-id table/inventory \\
  --scalable-dimension dynamodb:table:ReadCapacityUnits \\
  --scheduled-action-name before-report \\
  --schedule "cron(50 5 ? * MON-FRI *)" \\
  --scalable-target-action MinCapacity=900`),
      steps: [
        'The table is registered as a scalable target with limits, exactly as an ECS service or a Lambda alias would be, with a different namespace and dimension.',
        'The policy keeps consumed read capacity near 65 percent of what is provisioned. It follows gradual change well and lags behind sudden jumps.',
        'The scheduled action lifts the minimum ten minutes before the report, so capacity is already there. A second action later in the morning lowers the minimum again.',
        'A global secondary index has its own capacity and needs its own scalable target, or it becomes the bottleneck of the table.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Confusing cooldown, warm-up and grace period',
      text: 'They sound alike and do different jobs. The cooldown pauses simple scaling policies after an activity. The warm-up keeps a new instance out of the metrics used by target tracking and step scaling. The grace period delays health-based replacement of a new instance. Tuning the wrong one leaves the symptom in place.',
    },
    {
      title: 'Expecting the group to replace an instance whose application died',
      text: 'With only EC2 status checks, a server that runs but answers nothing stays in the group for ever. Add the load balancer health check type, and give it a grace period longer than the start-up time, or the group will replace healthy instances that are merely still booting.',
    },
    {
      title: 'Scaling on a metric that does not change with fleet size',
      text: 'Target tracking needs a metric that drops when instances are added, such as average CPU or requests per target. The total number of requests at the load balancer or the total length of a queue stays the same however many instances exist, so the policy keeps adding. Use a per-instance version of the metric.',
    },
    {
      title: 'Adding replicas that nobody reads from',
      text: 'A read replica or an Aurora reader takes load only if the application connects to it. Code that uses a single writer endpoint for everything leaves replicas idle. Send read-only work to the replica endpoint or the Aurora reader endpoint, and remember that replicas can lag.',
    },
    {
      title: 'Treating a cache as free of consequences',
      text: 'A long TTL at the edge or in ElastiCache means changes are invisible until it runs out. Decide per kind of data how stale it may be, set the TTL from that, and have a way to remove an entry early: an invalidation in CloudFront, a delete or overwrite of the key in the cache.',
    },
  ],
  docs: [
    doc(
      'Amazon EC2 Auto Scaling: Target tracking scaling policies',
      'https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html',
    ),
    doc(
      'Amazon EC2 Auto Scaling: Default instance warmup',
      'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ec2-auto-scaling-default-instance-warmup.html',
    ),
    doc(
      'Amazon EC2 Auto Scaling: How lifecycle hooks work',
      'https://docs.aws.amazon.com/autoscaling/ec2/userguide/lifecycle-hooks-overview.html',
    ),
    doc(
      'Amazon EC2 Auto Scaling: Troubleshooting instance launch failures',
      'https://docs.aws.amazon.com/autoscaling/ec2/userguide/ts-as-instancelaunchfailure.html',
    ),
    doc(
      'Amazon CloudFront: Managing how long content stays in the cache',
      'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Expiration.html',
    ),
    doc(
      'Amazon ElastiCache: Caching strategies',
      'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html',
    ),
    doc(
      'Amazon RDS: Storage autoscaling',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIOPS.Autoscaling.html',
    ),
    doc(
      'Amazon DynamoDB: Managing throughput capacity with auto scaling',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/AutoScaling.html',
    ),
  ],
};

const highAvailabilityLesson: LessonSource = {
  skillId: 'awso-high-availability',
  version: 1,
  versions: VERSIONS,
  summary:
    'How health checks decide where traffic goes and how Multi-AZ deployments keep a workload running when an instance or an Availability Zone fails, with the evidence to read when targets are unhealthy or a failover does not happen.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A highly available system keeps working when a part of it fails. Two things make that possible: redundancy, meaning there is a second copy of every part somewhere that does not share the same fate, and detection, meaning something notices the failure and sends work to the copy. On AWS the unit of shared fate is the Availability Zone (AZ): one or more data centers with their own power and networking. A fault-tolerant design in one Region spreads every tier over at least two zones. Health checks are the detection half.',
    },
    {
      kind: 'paragraph',
      text: 'A load balancer checks each registered target on a timer. For an Application Load Balancer the check is an HTTP or HTTPS request to a path, and it passes when the status code matches the success codes (the matcher, 200 by default). A healthy target becomes unhealthy after a number of consecutive failures (the unhealthy threshold, 2 by default) and healthy again after a number of consecutive successes (the healthy threshold, 5 by default). With the default interval of 30 seconds, a dead target is noticed after about a minute and a recovered one returns after about two and a half. A Network Load Balancer checks with TCP by default, which only proves that a port accepts connections; it can use HTTP or HTTPS checks when the answer matters.',
    },
    {
      kind: 'list',
      items: [
        '`Target.ResponseCodeMismatch`: the target answered with a status outside the success codes. Look at the path and at what the application returns there (a 404, a redirect, a 401).',
        '`Target.Timeout`: no answer within the timeout (5 seconds by default on an Application Load Balancer). Look at security groups on both sides, the port, and whether the health endpoint is slow.',
        '`Target.FailedHealthChecks`: the checks failed, for example because the connection was refused; is the application listening on that port?',
        '`Target.NotInUse` with state `unused`: the target is in an Availability Zone the load balancer has no subnet in, or its target group is not used by any listener rule.',
        '`Elb.InitialHealthChecking` with state `initial`: registration is still in progress; wait.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'A load balancer only steers traffic; it never repairs anything. If every target of a group is unhealthy it fails open and sends requests to all of them, since refusing everything would certainly be worse. Replacement is the job of an Auto Scaling group that uses the load balancer health check. When a target is removed on purpose, it enters the `draining` state: no new requests, and in-flight ones may finish within the deregistration delay (300 seconds by default, historically called connection draining).',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TB
  U[Users] --> R53[Route 53 record with health check]
  R53 --> ALB[Application Load Balancer, nodes in both zones]
  subgraph ZA[Availability Zone A]
    A1[App instances]
    NA[NAT gateway A]
    DBP[(RDS primary)]
  end
  subgraph ZB[Availability Zone B]
    B1[App instances]
    NB[NAT gateway B]
    DBS[(RDS standby)]
  end
  ALB --> A1
  ALB --> B1
  A1 --> DBP
  B1 --> DBP
  DBP -. synchronous replication .-> DBS
  A1 --> NA
  B1 --> NB`,
      caption:
        'A workload that survives the loss of one Availability Zone: the load balancer and the application run in both zones, each zone has its own NAT gateway, and the database has a synchronous standby in the second zone.',
    },
    {
      kind: 'paragraph',
      text: 'Amazon Route 53 adds detection at the DNS level, typically between Regions or between a site and a static fallback. A Route 53 health check can test an endpoint (HTTP, HTTPS or TCP, from checker locations around the world, every 30 or every 10 seconds, unhealthy after 3 consecutive failures by default), combine other checks (a calculated health check), or follow a CloudWatch alarm, which is the way to express health as a metric and to cover resources without a public address. Records with the failover routing policy come in pairs: Route 53 answers with the primary while it is healthy and with the secondary when it is not.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'DNS failover is never instant. Detection takes the interval times the failure threshold, and resolvers may then keep the old answer for the TTL of the record. Add the two when you estimate how long clients keep going to a dead endpoint.',
    },
  ],
  concepts: [
    {
      term: 'Security groups on the health check path',
      text: 'A health check is ordinary traffic from the load balancer to the target, on the health check port, which may differ from the traffic port. The target security group must allow it in from the load balancer security group, and the load balancer security group must allow it out. Route 53 endpoint checks come from the internet: the endpoint must admit the Route 53 health checker address ranges, most easily through the AWS-managed prefix list for them.',
    },
    {
      term: 'Cross-zone load balancing',
      text: 'Each enabled zone has a load balancer node. With cross-zone load balancing a node spreads requests over targets in all zones; without it, only over targets in its own zone, so uneven target counts mean uneven load per target. An Application Load Balancer always has it on at the load balancer level (a target group can opt out). A Network Load Balancer has it off by default.',
    },
    {
      term: 'Evaluate Target Health',
      text: 'An alias record that points at a load balancer does not need a separate health check. With Evaluate Target Health set to yes, Route 53 treats the alias as unhealthy when a target group of the load balancer has no healthy targets. Without it, and without a health check, a primary record is always considered healthy and failover never happens. A health check on a failover record must test something that belongs to that record alone, never the shared record name.',
    },
    {
      term: 'RDS Multi-AZ',
      text: 'A Multi-AZ DB instance deployment keeps one standby in another zone with synchronous replication. The standby takes no connections. On failure RDS fails over by itself, usually within one to two minutes, and the endpoint name stays the same while the address behind it changes, so applications must connect by name. A Multi-AZ DB cluster has one writer and two readable standbys in three zones, a reader endpoint, and faster failover. A read replica is something else: asynchronous, readable, and promoted only by hand. "Reboot with failover" rehearses a failover.',
    },
    {
      term: 'Aurora failover',
      text: 'Aurora keeps six copies of the data across three zones regardless of how many instances exist. Compute is separate: with one or more Aurora Replicas, a failed writer is replaced by promoting a replica, usually in well under a minute, and the cluster endpoint follows. The replica with the lowest promotion tier number (0 to 15) is chosen; size breaks ties. With no replica, Aurora has to create a new instance, which takes minutes.',
    },
    {
      term: 'EFS and ElastiCache across zones',
      text: 'An Amazon EFS Regional file system stores data in several zones and is reached through a mount target in each zone; instances use the mount target of their own zone. A One Zone file system lives in a single zone and has one mount target. An ElastiCache replication group for Valkey or Redis OSS survives a node failure when it has a replica in another zone and Multi-AZ with automatic failover: the replica is promoted and the primary endpoint keeps its name.',
    },
    {
      term: 'Zonal single points of failure',
      text: 'Some resources live in exactly one zone: an EC2 instance, an EBS volume, a subnet, a zonal NAT gateway. A design is only as available as its least redundant hop, so trace each path. A common trap is one NAT gateway for all private subnets: when its zone fails, instances in the healthy zones lose outbound internet access. Use one NAT gateway per zone with zone-local routes, or a regional NAT gateway.',
    },
    {
      term: 'Auto Scaling groups and zones',
      text: 'A group given subnets in several zones spreads instances evenly and replaces lost capacity in the zones that remain. When a zone returns, the group rebalances by launching in the under-used zone before terminating elsewhere, and may exceed its maximum size briefly while it does. A group with a minimum and maximum of 1 across two zones is a cheap way to make a single instance self-healing, though not uninterrupted.',
    },
  ],
  examples: [
    {
      title: 'Tuning a health check and working out its timing',
      goal: 'Detect a failed target of an internal API in about half a minute without flapping on a single slow answer.',
      code: text(`aws elbv2 modify-target-group \\
  --target-group-arn arn:aws:elasticloadbalancing:eu-north-1:123456789012:targetgroup/quotes-api/3b6f0d9e2a7c4518 \\
  --health-check-protocol HTTP \\
  --health-check-path /internal/ping \\
  --health-check-interval-seconds 10 \\
  --health-check-timeout-seconds 3 \\
  --unhealthy-threshold-count 3 \\
  --healthy-threshold-count 2 \\
  --matcher HttpCode=200-204`),
      steps: [
        'Time to mark a target unhealthy is roughly interval times unhealthy threshold: 10 seconds times 3 is about 30 seconds. One slow answer is tolerated, three in a row are not.',
        'Time back into service is interval times healthy threshold: about 20 seconds after the application recovers.',
        'The path `/internal/ping` should answer from memory. A health endpoint that queries the database turns a slow database into "all targets unhealthy".',
        'The matcher accepts 200 to 204, because this service answers its ping with 204 and the default of 200 alone would fail it.',
      ],
    },
    {
      title: 'From reason code to cause',
      goal: 'Explain why the targets of a service went unhealthy right after the load balancer was recreated.',
      code: text(`$ aws elbv2 describe-target-health --target-group-arn <quotes-api target group>
Target i-0a5c9e3b7d1f24680:8080   State: unhealthy   Reason: Target.Timeout
Target i-07e2b4d6f8a1c3950:8080   State: unhealthy   Reason: Target.Timeout

Security group sg-quotes (targets), inbound
  tcp 8080   from sg-0c1a (the security group of the old load balancer, now deleted)

New load balancer security group: sg-0f7d`),
      steps: [
        'A timeout means no answer came back at all. A wrong path or a failing application would answer with some status and show a response code mismatch.',
        'Both targets fail in the same way at the same moment, which points at something shared: the network path, not the application.',
        'The inbound rule still names the security group of the old load balancer. Requests from the new one, including health checks, are dropped.',
        'Fix: allow TCP 8080 from `sg-0f7d` in `sg-quotes`. Within two successful checks the targets are healthy again.',
      ],
    },
    {
      title: 'Failover records in Route 53',
      goal: 'Send users to a static maintenance site when the main site in one Region is down.',
      code: json(`{
  "Changes": [
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "portal.example.org.", "Type": "A",
        "SetIdentifier": "main", "Failover": "PRIMARY",
        "AliasTarget": {
          "HostedZoneId": "<zone ID of the load balancer>",
          "DNSName": "dualstack.portal-alb-900150983.sa-east-1.elb.amazonaws.com.",
          "EvaluateTargetHealth": true
        }
      }
    },
    {
      "Action": "UPSERT",
      "ResourceRecordSet": {
        "Name": "portal.example.org.", "Type": "A",
        "SetIdentifier": "fallback", "Failover": "SECONDARY",
        "AliasTarget": {
          "HostedZoneId": "<zone ID of the CloudFront distribution>",
          "DNSName": "d111111abcdef8.cloudfront.net.",
          "EvaluateTargetHealth": false
        }
      }
    }
  ]
}`),
      steps: [
        'Both records share a name and type and differ in `SetIdentifier` and `Failover`. Route 53 returns the primary while it is healthy.',
        'The primary is an alias to a load balancer with `EvaluateTargetHealth` set to true, so its health is the health of the targets behind it. No separate health check is needed.',
        'The secondary points at a static site and has no health evaluation; it is the answer of last resort.',
        'Alias records to AWS resources have no TTL of their own to tune. For a non-alias primary (an IP address), attach an endpoint health check that tests that address.',
      ],
    },
    {
      title: 'Removing single points of failure',
      goal: 'Review a small production stack and list what to change so that it survives the loss of one zone.',
      code: text(`Before                                        After
--------------------------------------------  ---------------------------------------------
Auto Scaling group: 1 subnet (zone A)         Subnets in zones A and B, minimum 2
Load balancer: subnets in zones A and B       unchanged
NAT gateway: one, in zone A                   One per zone, route tables point to their own
RDS MySQL: Single-AZ in zone A                Multi-AZ DB instance deployment
ElastiCache Valkey: single node               Replica in zone B, Multi-AZ automatic failover
EFS: One Zone file system in zone A           Regional file system, mount target per zone
Application config: database IP address       Database endpoint name`),
      steps: [
        'Go tier by tier and ask the same question: if zone A disappears, what is left? Before the change the answer is an empty load balancer.',
        'Compute becomes redundant through subnets in a second zone and a minimum of 2, so one instance is always in the surviving zone.',
        'Managed services each have their own switch: Multi-AZ for RDS, a replica plus automatic failover for the cache, the Regional type for EFS.',
        'The last line is easy to miss. A failover changes the address behind the database endpoint, so an application that stored the address does not follow it.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'A health endpoint that tests the whole world',
      text: 'A deep check that calls the database and other services makes every target fail together when one dependency is slow, and the load balancer removes capacity during the incident. Keep the load balancer health check shallow and monitor dependencies separately.',
    },
    {
      title: 'Opening the traffic port and forgetting the health check port',
      text: 'When the health check uses its own port, both security groups need a rule for that port too. The symptom is a timeout on every target while the application works when called directly.',
    },
    {
      title: 'Reading from, or failing over to, the wrong kind of copy',
      text: 'The standby of a Multi-AZ DB instance deployment cannot be queried, and a read replica does not take over by itself. Choose Multi-AZ for availability and replicas for read capacity; many production databases use both.',
    },
    {
      title: 'Counting zones for compute and forgetting the rest of the path',
      text: 'Two zones of instances behind one NAT gateway, one cache node or a One Zone file system are still a single-zone system for every request that needs those parts.',
    },
    {
      title: 'A failover record that can never fail',
      text: 'A primary alias with Evaluate Target Health off and no health check is healthy by definition. Route 53 will keep returning it while every target behind it is down.',
    },
  ],
  docs: [
    doc(
      'Elastic Load Balancing: Health checks for Application Load Balancer target groups',
      'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/target-group-health-checks.html',
    ),
    doc(
      'Elastic Load Balancing: Health checks for Network Load Balancer target groups',
      'https://docs.aws.amazon.com/elasticloadbalancing/latest/network/target-group-health-checks.html',
    ),
    doc(
      'Amazon Route 53: How Route 53 determines whether a health check is healthy',
      'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-determining-health-of-endpoints.html',
    ),
    doc(
      'Amazon Route 53: Router and firewall rules for health checks',
      'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover-router-firewall-rules.html',
    ),
    doc(
      'Amazon RDS: Failing over a Multi-AZ DB instance',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Concepts.MultiAZ.Failover.html',
    ),
    doc(
      'Amazon Aurora: High availability',
      'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Concepts.AuroraHighAvailability.html',
    ),
    doc(
      'Amazon VPC: NAT gateway basics',
      'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-basics.html',
    ),
    doc(
      'Amazon ElastiCache: Minimizing downtime with Multi-AZ',
      'https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/AutoFailover.html',
    ),
  ],
};

const backupRestoreLesson: LessonSource = {
  skillId: 'awso-backup-restore',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to automate backups with AWS Backup and Amazon Data Lifecycle Manager, what each kind of restore produces for EBS, RDS, Aurora and DynamoDB, and how versioning in Amazon S3 and Amazon FSx recovers deleted or overwritten data.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Redundancy protects against hardware failing. It does not protect against the data itself going wrong: a script that deletes rows, a release that corrupts records, an operator who removes the wrong volume. Replicas copy such mistakes faithfully and at once. Backups and versions are the defense, because they keep earlier states.',
    },
    {
      kind: 'paragraph',
      text: 'Two numbers define what a backup scheme must achieve. The recovery point objective (RPO) is how much recent data may be lost, expressed as time: with a backup every six hours the worst case is six hours of changes. The recovery time objective (RTO) is how long the service may be down while it is restored. The backup interval governs the first, the restore method the second, and both cost more as they shrink.',
    },
    {
      kind: 'paragraph',
      text: 'AWS Backup is the central service. A backup plan contains rules; each rule has a schedule, a target backup vault, a lifecycle (optionally move to cold storage after some days, delete after some days) and optional copy actions that send every recovery point to a vault in another Region or account. A resource assignment says what the plan covers, by resource ARN or, far more commonly, by tag, together with the IAM role AWS Backup uses to do the work. A recovery point is one backup of one resource, stored in a vault.',
    },
    {
      kind: 'list',
      items: [
        'Tags are case sensitive, and a resource that lacks the exact tag is silently left out. Audit for untagged resources.',
        'A recovery point in cold storage must stay there at least 90 days, so "delete after" must be at least 90 days greater than "move to cold storage after".',
        'Cross-account copies need both accounts in the same organization with the feature enabled, and a destination vault whose access policy admits the source account. Encryption keys must be usable on both sides.',
        'Backing up an S3 bucket requires S3 Versioning on the bucket. S3, RDS and Aurora also support continuous backups for point-in-time recovery, with up to 35 days of retention.',
        'Vault Lock makes a vault write-once. Governance mode can be removed by sufficiently privileged principals; compliance mode cannot be changed by anyone once its cooling-off period of at least three days has passed.',
        'Restore testing restores recovery points on a schedule and deletes the results, as standing evidence that restores work.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Amazon Data Lifecycle Manager is the narrower tool built into EC2: policies that create and expire EBS snapshots or EBS-backed AMIs for resources chosen by tag, with retention by count or age and optional copies to other Regions. Use it when block storage is all you need; use AWS Backup when one policy should cover many services and you want vaults, locks and central reporting.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  A["PUT report.xlsx (version 1)"] --> B["PUT report.xlsx (version 2 is current)"]
  B --> C["DELETE report.xlsx (delete marker is current)"]
  C --> D["GET returns 404, versions 1 and 2 still stored"]
  D --> E["DELETE the delete marker by version ID"]
  E --> F["Version 2 is current again"]`,
      caption:
        'In a versioned bucket an ordinary delete adds a delete marker on top of the existing versions. Removing the marker makes the previous version current again.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Almost every restore on AWS creates a new resource beside the original: a new volume, a new DB instance, a new table, a new file system. The restore is finished only when the application uses the new resource.',
    },
  ],
  concepts: [
    {
      term: 'EBS snapshots',
      text: 'A snapshot is a point-in-time copy of a volume, stored in the Region and not in the zone of the volume. Snapshots are incremental, yet each one is restorable alone: deleting an old snapshot never damages a newer one. A snapshot of an encrypted volume is encrypted; a copy can add encryption or change the key but cannot remove encryption. Snapshots and AMIs can be copied to other Regions. A volume created from a snapshot is usable immediately but loads blocks on first access; fast snapshot restore, enabled per snapshot and zone, removes that penalty.',
    },
    {
      term: 'Recycle Bin',
      text: 'A retention rule keeps deleted EBS snapshots and AMIs (1 day to 1 year) and deleted volumes (up to 7 days) recoverable. A rule applies by tag or to everything in the Region, and it helps only for deletions that happen while it exists.',
    },
    {
      term: 'RDS automated backups and point-in-time restore',
      text: 'RDS takes a daily snapshot in the backup window and uploads transaction logs every five minutes, for the backup retention period of 0 to 35 days (0 turns backups off). A point-in-time restore builds a new DB instance as of any second between the start of retention and the latest restorable time, which is usually a few minutes ago. The new instance has its own endpoint and takes default settings for anything you do not specify. Manual snapshots are kept until deleted and are the only backups that outlive an instance deleted without a final snapshot or retained backups.',
    },
    {
      term: 'Aurora backtrack',
      text: 'For Aurora MySQL only, backtrack rewinds the existing cluster in place to a time within its backtrack window (at most 72 hours), in minutes and without a new endpoint. It has to be switched on when the cluster is created or restored. Other Aurora restores, like RDS, create a new cluster.',
    },
    {
      term: 'DynamoDB backups',
      text: 'Point-in-time recovery (PITR) keeps continuous backups for a recovery period of 1 to 35 days and restores to any second in it, always into a new table. On-demand backups are full copies kept until deleted. A restored table has the data, keys and indexes, but not the settings around it: auto scaling, alarms, tags, streams, Time to Live and PITR itself must be configured again. PITR must be on before the incident.',
    },
    {
      term: 'S3 Versioning',
      text: 'A bucket is unversioned, versioning-enabled or versioning-suspended; once enabled it can only be suspended. With versioning on, every write creates a new version, and a delete without a version ID adds a delete marker. A delete that names a version ID is permanent. Under suspension new writes use the version ID `null` and overwrite each other, while versions created earlier are kept. Lifecycle rules expire noncurrent versions so that history does not grow without bound. MFA delete, which only the root user of the bucket owner can enable through the CLI or API, demands a code for permanent deletions.',
    },
    {
      term: 'S3 Replication',
      text: 'Replication copies new object versions to another bucket in the same or another Region. Both buckets need versioning and S3 needs an IAM role. Objects that existed before the rule are covered only by S3 Batch Replication. Deletions by version ID are never replicated, and delete markers only when the rule asks for it, so a replica is not a mirror of every mistake.',
    },
    {
      term: 'Amazon FSx backups and snapshots',
      text: 'FSx takes automatic daily backups and backups on request, stored apart from the file system and restored as a new file system. FSx for Windows File Server also offers shadow copies: scheduled snapshots inside the file system that let users restore earlier versions of files from Windows File Explorer. FSx for NetApp ONTAP and FSx for OpenZFS have snapshots that play the same role. Snapshots inside a file system disappear with it and are not a substitute for backups.',
    },
  ],
  examples: [
    {
      title: 'A backup plan with a copy in another Region',
      goal: 'Back up everything tagged `protect` = `gold` every night, keep it 35 days, and hold a second copy in another Region.',
      code: json(`{
  "BackupPlanName": "gold-nightly",
  "Rules": [
    {
      "RuleName": "nightly-35d",
      "TargetBackupVaultName": "gold-vault",
      "ScheduleExpression": "cron(30 1 * * ? *)",
      "StartWindowMinutes": 60,
      "Lifecycle": { "DeleteAfterDays": 35 },
      "CopyActions": [
        {
          "DestinationBackupVaultArn": "arn:aws:backup:ap-southeast-1:123456789012:backup-vault:gold-vault-copy",
          "Lifecycle": { "DeleteAfterDays": 35 }
        }
      ]
    }
  ]
}`),
      steps: [
        'The rule answers when (01:30 UTC every day), where (the vault `gold-vault`) and how long (35 days). In steady state each resource has about 35 recovery points.',
        'The copy action sends each recovery point to a vault in a second Region with its own retention. Without it, losing the Region means losing the backups with the originals.',
        'What gets backed up is not in the plan at all. A separate resource assignment selects resources whose tag `protect` equals `gold` and names the IAM role to use.',
        'A new database joins the plan when someone tags it. Make the tag part of how resources are created, and report on resources that have no backup tag.',
      ],
    },
    {
      title: 'Point-in-time restore of an RDS instance, start to finish',
      goal: 'Undo a bad batch job that ran at 13:20 UTC on the instance `hr-db`.',
      code: text(`aws rds describe-db-instances --db-instance-identifier hr-db \\
  --query "DBInstances[0].[BackupRetentionPeriod,LatestRestorableTime]"
# [ 14, "2026-12-09T13:41:00+00:00" ]

aws rds restore-db-instance-to-point-in-time \\
  --source-db-instance-identifier hr-db \\
  --target-db-instance-identifier hr-db-1319 \\
  --restore-time 2026-12-09T13:19:00Z \\
  --db-subnet-group-name hr-private \\
  --vpc-security-group-ids sg-04c8e2a6b0d17f395 \\
  --db-parameter-group-name hr-mysql8

# when hr-db-1319 is available and checked:
aws rds modify-db-instance --db-instance-identifier hr-db --new-db-instance-identifier hr-db-damaged --apply-immediately
aws rds modify-db-instance --db-instance-identifier hr-db-1319 --new-db-instance-identifier hr-db --apply-immediately`),
      steps: [
        'First check what is possible: retention is 14 days and the latest restorable time is a few minutes ago, so 13:19 is inside the window.',
        'The restore creates `hr-db-1319`. Security group and parameter group are given explicitly, because a restore does not copy them from the source.',
        'The original keeps running with the damaged data, which is useful for comparing and for extracting changes made after 13:19.',
        'Renaming the instances swaps the endpoint names, so the application reconnects to the restored data without a configuration change. Changing the connection string to the new endpoint is the alternative.',
        'Measured against the objectives: data after 13:19 is lost unless recovered by hand, and the downtime is the restore plus the checks. Rehearse to know that number before you need it.',
      ],
    },
    {
      title: 'Recovering objects in a versioned bucket',
      goal: 'Bring back a deleted file, and roll another file back to its earlier content.',
      code: text(`# 1. A file that "disappeared": remove the delete marker
aws s3api list-object-versions --bucket team-reports --prefix q3/summary.docx
#   DeleteMarkers: VersionId "dm-3F9a" IsLatest true
#   Versions:      VersionId "v-81Kc"  IsLatest false
aws s3api delete-object --bucket team-reports --key q3/summary.docx --version-id dm-3F9a

# 2. A file overwritten with bad content: copy the good version on top
aws s3api copy-object --bucket team-reports --key q3/budget.xlsx \\
  --copy-source "team-reports/q3/budget.xlsx?versionId=v-52Tb"`),
      steps: [
        'The listing shows a delete marker as the latest version and the real data underneath. Deleting the marker, by its version ID, makes the data visible again.',
        'For the overwritten file, copying the older version to the same key creates a new current version with the old content. Nothing is destroyed, and the bad version stays for investigation.',
        'Both commands depend on versioning having been enabled before the accident. Enabling it afterwards recovers nothing.',
        'A delete that names the version ID of real data is permanent. Limit who may call it, or require MFA delete for buckets that hold records.',
      ],
    },
    {
      title: 'Choosing a restore method from objectives',
      goal: 'Compare what three approaches achieve for one database and pick the cheapest that meets an RPO of 15 minutes and an RTO of 2 hours.',
      code: text(`Method                               Worst-case data loss   Typical time to recover   Extra cost
-----------------------------------  ---------------------  ------------------------  ----------------
Nightly manual snapshot              about 24 hours         restore, about 40 min     snapshot storage
Automated backups, point-in-time     about 5 minutes        restore, about 40 min     backup storage
Cross-Region read replica, promote   seconds                minutes                   a second instance

Illustrative numbers from one team's restore rehearsals.`),
      steps: [
        'The nightly snapshot fails the RPO: up to a day of changes would be gone.',
        'Point-in-time restore meets both objectives. Logs are shipped every five minutes, and the rehearsed restore of 40 minutes fits within two hours.',
        'The replica is faster on both counts and costs a running instance. It also does nothing against a bad write, which reaches the replica within seconds.',
        'The answer is automated backups with a retention that covers how late a problem might be discovered. The replica belongs to a different requirement: surviving the loss of a Region quickly.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Believing a replica is a backup',
      text: 'A standby, a read replica and a replicated bucket reproduce a deletion or a corruption within seconds. Only something that keeps earlier states (a backup, a snapshot, a version) can undo it.',
    },
    {
      title: 'Expecting a restore to repair the original',
      text: 'A point-in-time restore does not rewind the running database. It delivers a second one. Plans that end at "restore completed" leave the application on the damaged data; the final steps are redirecting the application and reapplying settings.',
    },
    {
      title: 'Turning on protection after the accident',
      text: 'Versioning, point-in-time recovery, backtrack and Recycle Bin rules protect only what happens after they are enabled. Check that they are on as part of provisioning, not during the incident.',
    },
    {
      title: 'Keeping every backup beside the original',
      text: 'Backups in the same account and Region share risks with the data: a compromised account, a mistaken cleanup, a Regional event. Copy to another Region for distance and to another account, with a locked vault, for separation of control.',
    },
    {
      title: 'Never restoring until it matters',
      text: 'A green backup job says a recovery point exists. It does not say that the restore works, how long it takes, or that anyone knows the steps. Schedule restore tests and time them against the RTO.',
    },
  ],
  docs: [
    doc(
      'AWS Backup: Backup plan options and configuration',
      'https://docs.aws.amazon.com/aws-backup/latest/devguide/plan-options-and-configuration.html',
    ),
    doc(
      'AWS Backup: Vault Lock',
      'https://docs.aws.amazon.com/aws-backup/latest/devguide/vault-lock.html',
    ),
    doc(
      'AWS Backup: Restore testing',
      'https://docs.aws.amazon.com/aws-backup/latest/devguide/restore-testing.html',
    ),
    doc(
      'Amazon EBS: Recycle Bin',
      'https://docs.aws.amazon.com/ebs/latest/userguide/recycle-bin.html',
    ),
    doc(
      'Amazon RDS: Restoring a DB instance to a specified time',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PIT.html',
    ),
    doc(
      'Amazon DynamoDB: Point-in-time recovery',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Point-in-time-recovery.html',
    ),
    doc(
      'Amazon S3: Retaining multiple versions of objects with S3 Versioning',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/Versioning.html',
    ),
    doc(
      'Amazon S3: Replicating objects',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication.html',
    ),
    doc(
      'Amazon FSx for Windows File Server: Shadow copies',
      'https://docs.aws.amazon.com/fsx/latest/WindowsGuide/shadow-copies-fsxW.html',
    ),
  ],
};

const disasterRecoveryLesson: LessonSource = {
  skillId: 'awso-disaster-recovery',
  version: 1,
  versions: VERSIONS,
  summary:
    'What an operator does when a whole Region is lost: the four recovery strategies and what each keeps ready, how data reaches the recovery Region, the order of a failover and a failback, and why a plan counts only once it has been exercised.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'High availability handles the failure of a component or an Availability Zone inside a Region, usually automatically. Disaster recovery (DR) handles events that take out the whole workload: a Regional outage, a destructive mistake, an attack. It relies on a second location, the recovery Region, and on a written procedure, the runbook. For this role the architecture is given; your part is to know what the chosen strategy keeps ready, to carry out the steps in the right order, and to spot what is missing before the day it is needed.',
    },
    {
      kind: 'paragraph',
      text: 'Every plan starts from two objectives set by the business. The recovery time objective (RTO) is the longest acceptable time from the interruption until the service works again. The recovery point objective (RPO) is the largest acceptable gap between the last data that survived and the moment of the disaster. Tighter objectives need more to be running in the recovery Region all the time, which costs more.',
    },
    {
      kind: 'list',
      items: [
        'Backup and restore: only backups (and templates) are in the recovery Region. Everything is rebuilt and restored after the disaster. Lowest cost; recovery in hours.',
        'Pilot light: data is replicated live, and the core is in place (network, images, templates, perhaps an idle load balancer), but application servers are off. Recovery in tens of minutes, after servers are started and scaled.',
        'Warm standby: a complete, working, smaller copy of the workload runs all the time. It can take traffic at once and is scaled up during failover. Recovery in minutes.',
        'Multi-site active/active: full capacity in two or more Regions, all serving users. A Region is removed from service by health checks. Highest cost; little or no interruption.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'The test that separates pilot light from warm standby is simple: could the recovery Region answer a request right now, without anyone doing anything? If not, it is a pilot light, and starting the application tier is part of the recovery time. A hot standby is the same idea as warm standby at full size, still passive.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  U[Users] --> DNS[Route 53 failover records]
  DNS -->|primary healthy| P[Primary Region: full stack]
  DNS -.->|primary unhealthy| R[Recovery Region: standby stack]
  P -- database replication --> R
  P -- object replication, snapshot and AMI copies --> R`,
      caption:
        'Disaster recovery across two Regions: data flows continuously from the primary Region to the recovery Region, and DNS sends users to the recovery Region when the primary is unhealthy.',
    },
    {
      kind: 'paragraph',
      text: 'Data is the part that cannot be recreated, so every strategy begins with getting it to the other Region. Each store has its own mechanism, and each mechanism has a lag that becomes the real recovery point. Infrastructure is the part that can be recreated, provided its definition (AWS CloudFormation templates or similar) is stored where it survives and the recovery Region is allowed to hold it: service quotas are per Region and start at defaults.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'During a large event, operations that change configuration (control plane) are the ones most likely to be slow or unavailable. Prefer failover mechanisms that are already in place and only need the data plane to keep working, such as Route 53 health checks, over steps like editing records or creating resources mid-incident.',
    },
  ],
  concepts: [
    {
      term: 'Copies of backups, snapshots and images',
      text: 'Snapshots, AMIs and AWS Backup recovery points belong to the Region where they were made. A backup and restore plan needs them copied ahead of time: copy actions in AWS Backup rules, cross-Region copies in Amazon Data Lifecycle Manager, replication of RDS automated backups. A copied AMI gets a new ID, so the launch templates of the recovery Region must name it. Encrypted copies use a KMS key in the destination Region, and the people and roles that restore must be allowed to use that key.',
    },
    {
      term: 'RDS cross-Region read replicas',
      text: 'A read replica in another Region follows the source asynchronously. In a disaster it is promoted, which ends replication and turns it into a standalone, writable instance with its own endpoint. Promotion is deliberate and cannot be undone: the old primary does not become a replica of the new one.',
    },
    {
      term: 'Aurora Global Database',
      text: 'One primary Region takes writes, and secondary Regions hold read-only clusters fed by storage-level replication that is typically less than a second behind. Two operations move the writer. A switchover is for planned moves between healthy Regions and loses nothing. A failover is for emergencies when the primary Region is impaired, and the changes not yet replicated are lost.',
    },
    {
      term: 'DynamoDB global tables',
      text: 'A global table has a replica table in each chosen Region, and every replica accepts reads and writes (multi-active). No promotion exists; failing over means sending the application to another Region. By default replication is asynchronous with the last writer winning a conflict; a strongly consistent mode exists for workloads that need a recovery point of zero.',
    },
    {
      term: 'S3 Cross-Region Replication',
      text: 'Replication is asynchronous and unbounded unless S3 Replication Time Control is enabled, which is designed to replicate almost all new objects within 15 minutes and publishes metrics to alarm on. Replication can run in both directions between two buckets, which helps failback.',
    },
    {
      term: 'Moving traffic',
      text: 'Route 53 failover records with health checks move users without anyone touching DNS during the event. Amazon Application Recovery Controller (ARC) adds deliberate control: zonal shift and zonal autoshift move traffic away from one Availability Zone, and routing controls and Region switch support failover between Regions with safeguards. Whatever the tool, clients follow only after health detection and DNS caching have run their course.',
    },
    {
      term: 'Failback',
      text: 'Returning to the original Region is a second migration, not an undo. Changes made while the recovery Region was in charge exist only there. Replication is set up in the reverse direction, allowed to catch up, and the switch back is done in a planned, quiet window.',
    },
    {
      term: 'Exercises and runbooks',
      text: 'A runbook lists who decides, each step with its command, how to verify it, and how to go back. It stays correct only if it is used: regular exercises that really fail over measure the achieved recovery time and recovery point, expose missing permissions, quotas and stale images, and train the people. After every exercise and every change to the workload, the runbook is updated.',
    },
  ],
  examples: [
    {
      title: 'The four strategies side by side',
      goal: 'See what each strategy keeps in the recovery Region and what the failover consists of.',
      code: text(`Strategy            In the recovery Region before a disaster      Work during failover                 Recovery   Cost
------------------  --------------------------------------------  -----------------------------------  ---------  -------
Backup and restore  Copies of backups, templates                  Deploy infrastructure, restore data  hours      lowest
Pilot light         Live data replica, images, core network       Start and scale servers, promote     tens of    low
                                                                  data, switch traffic                 minutes
Warm standby        Live data replica, small running stack        Scale up, promote data, switch       minutes    medium
                                                                  traffic
Active/active       Full stack, serving traffic                   Health checks remove the lost        near zero  highest
                                                                  Region; scale the survivor`),
      steps: [
        'Read the second column from top to bottom: each row adds something that is already running, and that is what shortens the third column.',
        'Data replication appears from pilot light onwards. That is why the recovery point drops from "the age of the last backup" to seconds or minutes.',
        'Even active/active has a step. The surviving Region receives all users and must have, or quickly get, the capacity for them.',
        'Given objectives, choose the first row that meets them. Given a strategy, the third column is the outline of the runbook.',
      ],
    },
    {
      title: 'A warm standby failover, step by step',
      goal: 'Fail a web application with an RDS database over to its warm standby in another Region.',
      code: text(`# 1. Decide: the incident lead declares a disaster (primary Region ap-south-1 impaired)

# 2. Make the data writable in the recovery Region
aws rds promote-read-replica --region ap-southeast-2 --db-instance-identifier claims-db-standby
aws rds wait db-instance-available --region ap-southeast-2 --db-instance-identifier claims-db-standby

# 3. Bring compute to production size
aws autoscaling update-auto-scaling-group --region ap-southeast-2 \\
  --auto-scaling-group-name claims-web-standby --min-size 12 --desired-capacity 12 --max-size 36

# 4. Verify: targets healthy, a test claim can be created and read back

# 5. Traffic: the Route 53 health check on the primary has failed, so the failover
#    record already answers with the recovery Region. Confirm with a DNS lookup.`),
      steps: [
        'The decision comes first and belongs to a named person. Failing over has consequences, such as the data that had not replicated, so it is not left to a script alone.',
        'The replica is promoted before anything depends on it. Until then the standby application could only read.',
        'The fleet is raised from its standby size to production size. This works only if the quotas of the recovery Region allow that many instances, which is checked long before.',
        'Verification uses a real write. A page that loads proves much less than an order that is stored.',
        'DNS needed no change, because the failover records and the health check were prepared in advance. The operator only confirms what users are getting.',
      ],
    },
    {
      title: 'Two ways to move an Aurora Global Database',
      goal: 'Use the right operation for a rehearsal and for a real outage.',
      code: text(`# Rehearsal: both Regions healthy, no data may be lost
aws rds switchover-global-cluster \\
  --global-cluster-identifier claims-global \\
  --target-db-cluster-identifier arn:aws:rds:ap-southeast-2:123456789012:cluster:claims-secondary

# Outage: the primary Region is unreachable
aws rds failover-global-cluster \\
  --global-cluster-identifier claims-global \\
  --target-db-cluster-identifier arn:aws:rds:ap-southeast-2:123456789012:cluster:claims-secondary \\
  --allow-data-loss`),
      steps: [
        'The switchover waits for the secondary to be fully caught up and then swaps roles. The old primary becomes a secondary, so the topology stays intact and the exercise can be reversed the same way.',
        'A switchover needs a healthy primary and is refused during an outage. The emergency command says in its own name what it costs: data that had not been replicated is lost.',
        'After either operation the writer is in another Region with another endpoint. Applications in the recovery Region use the cluster endpoint there.',
        'Record the replication lag before a rehearsal and during incidents. It is the recovery point you would actually get.',
      ],
    },
    {
      title: 'Scoring an exercise',
      goal: 'Decide from the log of an exercise whether the objectives (RTO 45 minutes, RPO 5 minutes) were met and what to fix.',
      code: text(`14:00  Simulated loss of the primary Region
13:58  Newest record found in the recovery database afterwards
14:06  Disaster declared by the incident lead
14:09  Database promoted
14:31  Scale-out finished (launches paused 11 minutes at an instance quota)
14:38  Verification passed, users served from the recovery Region`),
      steps: [
        'Recovery point: the newest surviving record is from 13:58, two minutes before the event. The RPO of 5 minutes was met.',
        'Recovery time: from 14:00 to 14:38 is 38 minutes. The RTO of 45 minutes was met, with seven minutes to spare.',
        'The margin is thin, and 11 of the 38 minutes were lost to a quota in the recovery Region. Requesting the increase is the most valuable follow-up.',
        'Six minutes passed before the disaster was declared. Clear criteria for the decision are as much a part of the runbook as the commands.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Treating Multi-AZ as disaster recovery',
      text: 'Multi-AZ survives the loss of a zone and nothing more. A Regional event, or a deletion that is replicated to the standby, needs copies in another Region and, ideally, another account.',
    },
    {
      title: 'A recovery Region that has drifted',
      text: "If releases and configuration changes go only to the primary Region, the standby runs last quarter's software on the day it is needed. Deploy to both through the same pipeline and compare them in every exercise.",
    },
    {
      title: 'Sending users before the Region is ready',
      text: 'Switching traffic first, to a database that is still a read-only replica or to a fleet at standby size, turns one outage into two. Data, then capacity, then verification, then traffic.',
    },
    {
      title: 'Forgetting what is counted per Region',
      text: 'Quotas, AMI IDs, KMS keys, certificates and secrets are all Regional. A runbook that reuses an identifier from the primary Region, or assumes its limits, fails at the step where that identifier is used.',
    },
    {
      title: 'Pointing traffic back at the old primary',
      text: 'When the original Region returns, its database is missing everything written during the outage. Failback means replicating from the recovery Region back to the original and switching over in a planned window.',
    },
  ],
  docs: [
    doc(
      'Disaster Recovery of Workloads on AWS: Disaster recovery options in the cloud',
      'https://docs.aws.amazon.com/whitepapers/latest/disaster-recovery-workloads-on-aws/disaster-recovery-options-in-the-cloud.html',
    ),
    doc(
      'AWS Well-Architected Reliability Pillar: Use defined recovery strategies to meet the recovery objectives',
      'https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_planning_for_recovery_disaster_recovery.html',
    ),
    doc(
      'Amazon RDS: Promoting a read replica to be a standalone DB instance',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_ReadRepl.Promote.html',
    ),
    doc(
      'Amazon Aurora: Using switchover or failover in an Aurora Global Database',
      'https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/aurora-global-database-disaster-recovery.html',
    ),
    doc(
      'Amazon DynamoDB: Global tables',
      'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html',
    ),
    doc(
      'AWS Backup: Creating backup copies across AWS Regions',
      'https://docs.aws.amazon.com/aws-backup/latest/devguide/cross-region-backup.html',
    ),
    doc(
      'Amazon Application Recovery Controller: What is ARC?',
      'https://docs.aws.amazon.com/r53recovery/latest/dg/what-is-route53-recovery.html',
    ),
  ],
};

export const reliabilityLessons: readonly LessonSource[] = [
  scalingLesson,
  highAvailabilityLesson,
  backupRestoreLesson,
  disasterRecoveryLesson,
];
