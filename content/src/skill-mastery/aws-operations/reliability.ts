import type { QuestionSource } from '@pracstack/content-model';
import { json, plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Reliability and business continuity (SOA-C03 domain 2): scaling and caching,
 * health checks and fault tolerance, backups and restores, and disaster
 * recovery procedures. Artifacts are shown as text; nothing runs against AWS,
 * so every key is reviewed by hand.
 */

// SOA-C03 2.1.1, 2.1.2, 2.1.3
const scaling: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-scaling-capacity-limits',
    1,
    'Three numbers describe the size of a group: two are limits and one is the size the group is trying to hold right now.',
    [
      {
        key: 'desired-meaning',
        question:
          'An operator reads the Auto Scaling group summary below. What does the desired capacity of 4 mean?',
        code: plain(`AutoScalingGroupName: web-frontend
MinSize: 2
MaxSize: 8
DesiredCapacity: 4
Instances InService: 4`),
        correct:
          'The group currently tries to keep 4 instances running, between the limits 2 and 8',
        wrong: [
          'The group launches 4 more instances every time a scaling alarm fires',
          'The group needs 4 healthy instances before the load balancer sends traffic',
          'The group never runs fewer than 4 instances, whatever its policies decide',
        ],
        why: 'Desired capacity is the number of instances the group maintains at this moment. Scaling policies, scheduled actions and manual changes move it, but never below the minimum or above the maximum. It is not a step size, it has nothing to do with when a load balancer routes traffic, and the lower limit is the minimum size, here 2.',
      },
      {
        key: 'at-maximum',
        difficulty: 2,
        question:
          'Customers report slow pages. The group below has one target tracking policy on average CPU with a target of 50 percent, and the scaling activity history shows no launches in the last 40 minutes. Why is the group not adding instances?',
        code: plain(`AutoScalingGroupName: checkout-api
MinSize: 2   MaxSize: 6   DesiredCapacity: 6
Instances: 6 InService, 6 Healthy

CloudWatch, last 40 minutes
  CPUUtilization (group average): 83 to 91 percent
  Scale-out alarm of the policy: ALARM`),
        correct:
          'The group is already at its maximum size, so the policy cannot raise the desired capacity',
        wrong: [
          'The default cooldown of 300 seconds is still running after the last launch',
          'The alarm has too little data, so the policy cannot decide which way to scale',
          'The health check grace period stops the group from launching while it lasts',
        ],
        why: 'A scaling policy can only move the desired capacity inside the minimum and maximum. Here desired equals the maximum of 6, so the alarm fires without effect until the maximum is raised. A cooldown of 5 minutes cannot explain 40 quiet minutes and does not hold back target tracking anyway, the alarm is in `ALARM` and not short of data, and the grace period only delays health-based replacement of new instances.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-launch-template',
    1,
    'Separate what describes one instance from what describes how many instances there are.',
    [
      {
        key: 'what-it-holds',
        question:
          'An Auto Scaling group is created from a launch template. What does the launch template contribute to the group?',
        correct:
          'The instance settings to launch with, such as AMI, instance type and security groups',
        wrong: [
          'The minimum, maximum and desired number of instances for the group to hold',
          'The CloudWatch alarms that decide when the group adds or removes instances',
          'The subnets and Availability Zones that the instances are spread across',
        ],
        why: 'A launch template describes how to launch one instance: AMI, instance type, key pair, security groups, user data, instance profile and storage. The group adds everything about the fleet: its size limits, the subnets (and so the Availability Zones) to use, health checks and scaling policies. Alarms belong to scaling policies, not to the template.',
      },
      {
        key: 'new-version-not-used',
        difficulty: 3,
        question:
          'An operator creates version 7 of a launch template with a patched AMI. Instances launched by the group afterwards still use the old AMI. The group is configured as shown. What explains this?',
        code: plain(`$ aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names report-workers \\
    --query "AutoScalingGroups[0].LaunchTemplate"
{
    "LaunchTemplateId": "lt-0a1b2c3d4e5f60718",
    "LaunchTemplateName": "report-workers",
    "Version": "6"
}`),
        correct:
          'The group is pinned to version 6, so it must be updated to version 7 or to `$Latest`',
        wrong: [
          'A launch template version cannot change the AMI, only the instance type',
          'New versions take effect only after every running instance is terminated',
          'The group caches the template for 24 hours before it reads a new version',
        ],
        why: 'A group references a launch template by a fixed version number, or by `$Latest` or `$Default`. Pinned to 6, it keeps launching from version 6 no matter how many versions are added. Pointing the group at version 7 (or at `$Latest`) changes what future launches use; running instances are replaced only as the group scales in and out over time or by an instance refresh. A version can change any launch setting, and nothing is cached for a day.',
      },
    ],
  ),
  ...selectFamily(
    'awso-scaling-instance-refresh',
    3,
    'A group never changes a running instance. Ask how the old instances get exchanged, and how many may be missing at one time.',
    [
      {
        key: 'rolling-replace',
        question:
          'A group of 10 instances has just been pointed at a new launch template version. The operator then runs the command below. Which statements describe what happens?',
        code: plain(`aws autoscaling start-instance-refresh \\
  --auto-scaling-group-name invoice-web \\
  --preferences '{"MinHealthyPercentage": 90}'`),
        right: [
          'Instances are replaced a few at a time, so that about 9 of the 10 stay in service',
          'Without the refresh, running instances would keep the old version until replaced for another reason',
        ],
        wrong: [
          'All 10 instances are terminated together and then launched again from the new version',
          'The running instances are updated in place, without any instance being terminated',
          'The maximum size of the group is raised permanently by the number of new instances',
        ],
        why: 'An instance refresh is a rolling replacement: the group terminates and launches instances in batches and keeps at least the minimum healthy percentage in service, here 90 percent. A group does not modify running instances, so a new template version alone only affects future launches. Nothing is updated in place, the fleet is not emptied at once, and the size limits of the group stay as they were.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-policy-choice',
    2,
    'Ask whether the requirement names a value to hold, a set of thresholds with different reactions, or a time on the clock.',
    [
      {
        key: 'hold-average',
        question:
          'A fleet of stateless API instances should stay at roughly 55 percent average CPU as traffic rises and falls during the day. The operator wants the least configuration to maintain. Which scaling policy type fits?',
        correct:
          'A target tracking policy with average CPU utilization as the metric and 55 as the target',
        wrong: [
          'A simple scaling policy that adds one instance when CPU is above 55 percent',
          'A step scaling policy with one step above and one step below 55 percent',
          'A scheduled action that sets the desired capacity at the start of each hour',
        ],
        why: 'Target tracking takes a metric and a target value, creates and manages the alarms itself, and adds or removes capacity in proportion to how far the metric is from the target. Simple and step scaling need alarms and adjustments that the operator designs and tunes, and a schedule follows the clock and not the load.',
      },
      {
        key: 'graded-response',
        difficulty: 3,
        question:
          'A queue worker group must add 1 instance when average CPU is between 70 and 85 percent, add 3 instances when it is above 85 percent, and must be able to react again while earlier instances are still starting. Which policy type does this?',
        correct: 'A step scaling policy with two step adjustments on one CloudWatch alarm',
        wrong: [
          'A simple scaling policy with a scaling adjustment of 3 and a short cooldown',
          'A target tracking policy with a target value of 70 percent average CPU',
          'Two scheduled actions, one for each of the two CPU ranges in the requirement',
        ],
        why: 'Step scaling maps ranges of the alarm breach to different adjustments and keeps responding to further breaches while a scaling activity is in progress. Simple scaling has a single adjustment and waits for its cooldown before acting again. Target tracking decides the amount itself and cannot be given fixed steps, and scheduled actions do not look at metrics.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-target-tracking',
    3,
    'Target tracking favors availability: think about who owns its alarms, and what must be true before it removes capacity.',
    [
      {
        key: 'edited-alarm',
        question:
          'An operator wants a group to scale out earlier and edits the threshold of the CloudWatch alarm named `TargetTracking-orders-AlarmHigh-...` from 60 to 45. Some time later the alarm shows 60 again. What is the correct way to make the change?',
        correct:
          'Change the target value in the target tracking policy, which owns and rewrites those alarms',
        wrong: [
          'Disable alarm actions first, so that CloudWatch keeps the edited threshold',
          'Create a second alarm at 45 percent and attach it to the same scaling policy',
          'Edit the alarm in the Region where the Auto Scaling group was first created',
        ],
        why: 'Amazon EC2 Auto Scaling creates, updates and deletes the alarms of a target tracking policy and may replace them at any time, so manual edits do not last and are not supported. The behavior is changed by updating the policy: a lower target value makes the group add capacity earlier. A target tracking policy takes no extra alarms, and alarms live in the same Region as the group.',
      },
      {
        key: 'two-policies',
        difficulty: 4,
        question:
          'A group has the two target tracking policies below, both with scale in enabled. During an evening the metrics settle at the values shown. What does the group do?',
        code: plain(`Policy A: ASGAverageCPUUtilization      target 50
Policy B: ALBRequestCountPerTarget      target 800

Current values (stable for 20 minutes)
  Average CPU:               34 percent
  Requests per target:       1150 per minute`),
        correct: 'It scales out, because one policy calls for more capacity',
        wrong: [
          'It scales in, because CPU is below its target and CPU has priority',
          'It does nothing, because the two policies disagree with each other',
          'It scales in and out in turn, following whichever alarm fired last',
        ],
        why: 'With several target tracking policies the group scales out when any one of them asks for more capacity and scales in only when all of them (with scale in enabled) agree. Policy B is above its target, so capacity is added even though CPU alone would allow a reduction. There is no priority between metrics and no alternation.',
      },
      {
        key: 'queue-depth-metric',
        difficulty: 4,
        question:
          'A worker group reads jobs from an Amazon SQS queue. Its target tracking policy uses the queue metric `ApproximateNumberOfMessagesVisible` with a target of 500. The group repeatedly grows to its maximum and then shrinks to its minimum while the backlog swings. Which change addresses the cause?',
        correct: 'Track a metric of backlog per instance, computed from queue depth and group size',
        wrong: [
          'Keep the queue depth metric and lengthen the default cooldown of the group',
          'Keep the queue depth metric and halve the target value to 250 messages',
          'Replace the metric with `ALBRequestCountPerTarget` for the worker group',
        ],
        why: 'Target tracking assumes the metric falls in proportion as instances are added. Total queue depth does not: it depends on arrivals, not on fleet size, so the policy overshoots in both directions. Messages per instance (queue depth divided by the number of instances, published as a custom metric or built with metric math) behaves proportionally. A cooldown does not govern target tracking, a different target keeps the wrong metric, and workers behind no load balancer have no request count.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-step-adjustments',
    4,
    'Step bounds are measured from the alarm threshold, not from zero. Work out the size of the breach first.',
    [
      {
        key: 'which-step',
        question:
          'The step scaling policy below is attached to an alarm with a threshold of 60 percent average CPU. The group has 4 instances and a maximum of 10 when the metric reaches 84 percent. What is the new desired capacity?',
        code: json(`{
  "PolicyType": "StepScaling",
  "AdjustmentType": "ChangeInCapacity",
  "StepAdjustments": [
    { "MetricIntervalLowerBound": 0, "MetricIntervalUpperBound": 20, "ScalingAdjustment": 1 },
    { "MetricIntervalLowerBound": 20, "ScalingAdjustment": 3 }
  ]
}`),
        correct: '7 instances',
        wrong: ['5 instances', '8 instances', '10 instances'],
        why: 'In a policy definition the bounds are offsets from the threshold. A value of 84 breaches the threshold of 60 by 24, which falls in the second step (20 and above), so 3 instances are added to the 4 that exist: 7. The first step would apply to values from 60 up to 80. Steps are alternatives and are not added together, and `ChangeInCapacity` adds a number of instances and does not jump to the maximum.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-cooldown-warmup',
    3,
    'A cooldown pauses a simple scaling policy after an activity. A warm-up keeps a new instance out of the group metrics until it is really working.',
    [
      {
        key: 'simple-cooldown',
        question:
          'A group uses a simple scaling policy that adds 2 instances, with the default cooldown of 300 seconds. Two minutes after the new instances are in service the alarm is still in `ALARM`. What does the group do now?',
        correct:
          'Nothing yet: the simple scaling policy acts again only after the cooldown has ended',
        wrong: [
          'It adds 2 more instances at once, because the alarm is still in `ALARM`',
          'It removes the 2 new instances, because they did not clear the alarm',
          'It replaces the 2 new instances, because they count as unhealthy',
        ],
        why: 'After a simple scaling activity the group waits for the cooldown before it starts another activity from a simple scaling policy, so that the effect of the first one can show in the metrics. Only when the 300 seconds are over and the alarm still breaches does it add again. An alarm does not make instances unhealthy, and scale in needs its own policy and alarm.',
      },
      {
        key: 'warmup-overshoot',
        difficulty: 4,
        question:
          'Instances in a group need about 5 minutes after launch before the application serves requests, and they use a lot of CPU while starting. With the policy below, a small traffic increase makes the group launch far more instances than needed and then remove them. Which change fixes this?',
        code: json(`{
  "PolicyName": "cpu-steps",
  "PolicyType": "StepScaling",
  "AdjustmentType": "ChangeInCapacity",
  "EstimatedInstanceWarmup": 20,
  "StepAdjustments": [{ "MetricIntervalLowerBound": 0, "ScalingAdjustment": 2 }]
}`),
        correct:
          'Set the instance warm-up to about 300 seconds, the time an instance needs to become useful',
        wrong: [
          'Set the health check grace period of the group to about 20 seconds',
          'Change the adjustment type of the policy to `PercentChangeInCapacity`',
          'Turn on scale-in protection for instances that the policy has launched',
        ],
        why: 'During its warm-up an instance is left out of the aggregated metrics and is still counted as capacity already added. With a warm-up of 20 seconds the high start-up CPU of new instances enters the group average almost immediately and each further breach adds 2 more. A warm-up that matches the real start time stops this. The grace period concerns health checks, the adjustment type changes the unit and not the timing, and protection only hides the excess from scale in.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-health-check-type',
    3,
    'Find out who is judging the instance: Amazon EC2 status checks, or the load balancer that sends it requests.',
    [
      {
        key: 'elb-not-used',
        question:
          'Two instances of a group have failed the Application Load Balancer health check for three hours because the application process crashed. The group still reports them as healthy and has not replaced them. Which change makes the group replace such instances?',
        code: plain(`AutoScalingGroupName: catalog-web
HealthCheckType: EC2
HealthCheckGracePeriod: 300
TargetGroupARNs: arn:aws:elasticloadbalancing:eu-west-1:123456789012:targetgroup/catalog/6d0ecf831eec9f09

Target group: 4 targets, 2 healthy, 2 unhealthy
EC2 status checks: 4 of 4 instances passing`),
        correct: 'Add the `ELB` health check type to the Auto Scaling group',
        wrong: [
          'Lower the unhealthy threshold of the target group health check',
          'Shorten the health check grace period of the group to 0 seconds',
          'Add a lifecycle hook that runs when an instance is terminating',
        ],
        why: 'By default a group uses only Amazon EC2 status checks, which pass as long as the instance and its operating system respond, even when the application is dead. With the `ELB` health check type the group also treats a target that fails the load balancer health check as unhealthy and replaces it. The load balancer already sees the failure, so its thresholds are not the problem, and the grace period and hooks do not change what counts as unhealthy.',
      },
    ],
  ),
  ...selectFamily(
    'awso-scaling-replacement-loop',
    4,
    'Compare how long the application needs before it can pass a check with how long the group waits before it believes a failed check.',
    [
      {
        key: 'grace-too-short',
        question:
          'A group with the `ELB` health check type replaces every new instance about three minutes after launch, as the history below shows. The application needs about six minutes to start and then passes the load balancer health check. Which changes each stop the loop while the group keeps replacing instances that really fail?',
        code: plain(`HealthCheckType: ELB        HealthCheckGracePeriod: 120

Scaling activities (newest first)
10:21  Terminating i-0f3a91c22d7e4b610
       Cause: an instance was taken out of service in response to an ELB system health check failure
10:18  Launching   i-0f3a91c22d7e4b610
10:15  Terminating i-04be7719a0c35d2e8
       Cause: an instance was taken out of service in response to an ELB system health check failure
10:12  Launching   i-04be7719a0c35d2e8`),
        right: [
          'Raise the health check grace period above the time the application needs to start',
          'Add a launch lifecycle hook that is completed only when the application is ready',
        ],
        wrong: [
          'Change the health check type of the group back to `EC2` only',
          'Raise the healthy threshold of the target group health check to 10',
          'Raise the maximum size so that more instances start in parallel',
          'Lengthen the default cooldown of the group to 600 seconds',
        ],
        why: 'The grace period starts when an instance enters `InService`, and during it the group ignores failed health checks. At 120 seconds the group acts on failures of an application that needs six minutes. A longer grace period, or a launch hook that keeps the instance in `Pending:Wait` until it is ready, gives it the time. Going back to `EC2` checks would stop replacing crashed applications, a higher healthy threshold makes passing even slower, and neither size nor cooldown affects health replacement.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-lifecycle-hooks',
    3,
    'A hook holds an instance in a wait state at launch or at termination until something says "continue" or a timer runs out.',
    [
      {
        key: 'before-traffic',
        difficulty: 2,
        question:
          'New instances of a group must download a 4 GB data set and register with a license server before they receive any traffic. The time this takes varies. Which Auto Scaling feature holds an instance back until that work is finished?',
        correct:
          'A lifecycle hook for instance launch, completed by the bootstrap script when it is done',
        wrong: [
          'A longer default cooldown, sized for the slowest download that was observed',
          'Scale-in protection, switched on for every instance when it is launched',
          'A termination policy of `NewestInstance`, so that new instances are spared',
        ],
        why: 'A launch lifecycle hook puts the instance in `Pending:Wait` before it goes into service. The script signals the end of its work with `complete-lifecycle-action`, and only then does the instance enter `InService` and get registered for traffic. A cooldown pauses simple scaling and does not hold an instance back, scale-in protection and termination policies decide which instances are removed, not when they start serving.',
      },
      {
        key: 'save-logs',
        question:
          'When a group scales in, the application logs on the terminated instances are lost before the log shipper has sent the last minutes. Which configuration gives each instance time to flush its logs?',
        correct:
          'A lifecycle hook on instance termination that waits until the flush is reported complete',
        wrong: [
          'A longer health check grace period, which delays the end of the instance',
          'A higher deregistration delay on the target group of the load balancer',
          'An instance warm-up equal to the time that the log shipper needs to finish',
        ],
        why: 'A termination lifecycle hook holds the instance in `Terminating:Wait`, where a script or an automation triggered by the hook event can upload logs and then complete the action. The deregistration delay only lets in-flight requests finish at the load balancer, and the grace period and warm-up apply to new instances, not to ones being removed.',
      },
      {
        key: 'abandon-timeout',
        difficulty: 5,
        question:
          'A group never reaches its desired capacity. Every instance stays in `Pending:Wait` for five minutes and is then terminated, and a new one is launched. The bootstrap script takes about nine minutes and calls `complete-lifecycle-action` as its last step. With the hook below, what is the cause?',
        code: json(`{
  "LifecycleHookName": "bootstrap-finished",
  "LifecycleTransition": "autoscaling:EC2_INSTANCE_LAUNCHING",
  "HeartbeatTimeout": 300,
  "DefaultResult": "ABANDON"
}`),
        correct:
          'The hook times out before the script finishes, and the default result ends the launch',
        wrong: [
          'The health check grace period ends before the script finishes its work',
          'The load balancer marks the instance unhealthy during the wait state',
          'The default cooldown expires and the group retries the scaling activity',
        ],
        why: 'The instance may wait for `HeartbeatTimeout` seconds. After 300 seconds without a completion or a heartbeat the default result applies, and `ABANDON` on a launch hook terminates the instance, after which the group launches a replacement. The fix is a timeout longer than the script, or heartbeats sent with `record-lifecycle-action-heartbeat`. The grace period only starts at `InService`, an instance that is still waiting is not yet judged by load balancer health, and a cooldown terminates nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-scheduled-predictive',
    2,
    'Decide whether the load is known in advance by the calendar, repeats in a pattern that can be learned, or cannot be foreseen.',
    [
      {
        key: 'known-event',
        question:
          'A ticket shop opens sales every Friday at 18:00 and traffic rises tenfold within a minute. Instances need eight minutes to become ready, so the target tracking policy always reacts too late. Which addition solves this with the least effort?',
        correct:
          'A scheduled action that raises the minimum and desired capacity shortly before 18:00 on Fridays',
        wrong: [
          'A lower target value for the target tracking policy during the whole week',
          'A termination lifecycle hook that keeps the instances of last Friday alive',
          'A larger instance type in the launch template for the days around Friday',
        ],
        why: 'A scheduled action changes minimum, maximum or desired capacity at a given time, once or on a recurring schedule, so capacity is ready before a load that the calendar predicts. Dynamic scaling still handles the rest. A lower target wastes capacity all week and still reacts after the surge starts, hooks do not create capacity, and a larger type does not shorten the start time.',
      },
      {
        key: 'learned-pattern',
        difficulty: 3,
        question:
          'Traffic to an internal portal follows office hours: it climbs every weekday morning and falls every evening, with weeks that look alike. The operator wants capacity launched ahead of the morning climb without maintaining a list of times. Which feature does this?',
        correct:
          'A predictive scaling policy that forecasts load from history and scales ahead of it',
        wrong: [
          'A simple scaling policy with a cooldown that matches the length of a workday',
          'A step scaling policy with one step for each hour of the morning climb',
          'A target tracking policy on the same metric with a much lower target',
        ],
        why: 'Predictive scaling analyzes the history of a load metric, forecasts the coming hours and raises capacity before the forecast demand arrives, which suits recurring daily and weekly cycles. Step, simple and target tracking policies are reactive: they act after the metric has moved. Predictive scaling is normally combined with a dynamic policy, which also does the scaling in.',
      },
      {
        key: 'forecast-only',
        difficulty: 3,
        question:
          'A predictive scaling policy was created two weeks ago. The console shows a plausible forecast, yet the group never launches instances ahead of the morning peak. With the configuration below, what is the reason?',
        code: json(`{
  "PolicyName": "weekday-forecast",
  "PolicyType": "PredictiveScaling",
  "PredictiveScalingConfiguration": {
    "MetricSpecifications": [
      {
        "TargetValue": 50,
        "PredefinedMetricPairSpecification": { "PredefinedMetricType": "ASGCPUUtilization" }
      }
    ],
    "Mode": "ForecastOnly"
  }
}`),
        correct: 'The policy is in forecast-only mode, which produces forecasts and does not scale',
        wrong: [
          'Predictive scaling needs at least one month of history before it acts',
          'The target value of 50 is too low for predictive scaling to add capacity',
          'Predictive scaling acts only when the group has no other scaling policy',
        ],
        why: 'A predictive scaling policy can run in `ForecastOnly` mode, in which it generates forecasts for review and changes nothing, or in `ForecastAndScale` mode, in which it also schedules capacity. Switching the mode makes it act. Forecasts already exist, so history is not missing, the target value sets how much capacity a forecast translates to, and predictive scaling is designed to work beside dynamic policies.',
      },
    ],
  ),
  ...selectFamily(
    'awso-scaling-scale-in-choice',
    3,
    'Scale in first looks at the balance between Availability Zones, then at the termination policy, and never at instances that are protected.',
    [
      {
        key: 'statements',
        question:
          'A group in three Availability Zones is about to scale in by one instance. Which statements about how the instance is chosen are correct?',
        right: [
          'The group first looks at the Availability Zone that has the most instances',
          'An instance with scale-in protection is not chosen when the desired capacity drops',
        ],
        wrong: [
          'The `OldestInstance` termination policy takes precedence over zone balance',
          'Scale-in protection also prevents replacement of an instance that is unhealthy',
          'The default termination policy removes the most recently launched instance',
        ],
        why: 'Balance across Availability Zones comes first: the termination policy is applied inside the zone with the most unprotected instances. Protected instances are skipped by scale in, but protection does not stop health check replacement, manual termination or Spot interruptions. The default policy prefers instances with the oldest launch template or configuration, not the newest instance.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-launch-failures',
    3,
    'A failed scaling activity carries a status message. Read which resource it names: the image, the capacity, or a key.',
    [
      {
        key: 'deregistered-ami',
        question:
          'After a cleanup job ran, a group cannot scale out. Each scaling activity fails at once with a status message saying that the AMI ID in the launch template does not exist. Running instances are unaffected. What should the operator do?',
        correct: 'Create a launch template version with an existing AMI and point the group at it',
        wrong: [
          'Raise the maximum size of the group so that the failed launches are retried',
          'Suspend the `Launch` process of the group until the message disappears',
          'Restart the running instances so that the group registers their image again',
        ],
        why: 'A group launches every new instance from the AMI named in its launch template version. If that AMI was deregistered, every launch fails, while existing instances keep running. The fix is a new template version that names an AMI that exists and a group that uses that version. Size limits, suspended processes and restarts do not bring an image back.',
      },
      {
        key: 'encrypted-volume-key',
        difficulty: 5,
        question:
          'A group moved to an AMI whose root snapshot is encrypted with a customer managed KMS key. Since then every scaling activity fails with the message below, before any health check runs. An administrator can start an instance from the same launch template by hand. What is the most likely cause?',
        code: plain(`StatusCode: Failed
StatusMessage: Client.InternalError: Client error on launch. Launching EC2 instance failed.`),
        correct:
          'The service-linked role of Amazon EC2 Auto Scaling is not allowed to use the KMS key',
        wrong: [
          'The health check grace period is 0, so the instances are replaced too early',
          'The instance profile in the launch template may not decrypt the AMI snapshot',
          'The account has reached its quota of running instances in the Region',
        ],
        why: 'Instances launched by a group are started by the service-linked role `AWSServiceRoleForAutoScaling`. To create a volume from a snapshot encrypted with a customer managed key, that role needs permission on the key through the key policy or a grant; without it the launch fails with this client error. The administrator succeeds because their own identity may use the key. Health checks have not run yet, the instance profile is for software on the instance, and a quota would also stop the manual launch.',
      },
    ],
  ),
  ...selectFamily(
    'awso-scaling-capacity-shortage',
    4,
    'The message names one instance type in one Availability Zone. Which settings of the group give Amazon EC2 more places to find capacity?',
    [
      {
        key: 'insufficient-capacity',
        question:
          'Scale-out activities of the group below fail with a message that AWS currently does not have sufficient capacity of the requested instance type in the requested Availability Zone. The account is far below its quotas. Which changes make it more likely that the group can launch?',
        code: plain(`AutoScalingGroupName: render-farm
VPCZoneIdentifier: subnet-0aa41c7d9e2b35f06        (us-east-2a)
Launch template: instance type c7i.4xlarge, On-Demand
MinSize: 4   MaxSize: 40   DesiredCapacity: 22`),
        right: [
          'Add subnets in other Availability Zones to the Auto Scaling group',
          'Allow several instance types through a mixed instances policy',
        ],
        wrong: [
          'Request a higher quota for On-Demand Instances in the Region',
          'Raise the maximum size of the group from 40 to 80 instances',
          'Shorten the default cooldown so that launches are retried sooner',
          'Enable detailed monitoring in the launch template of the group',
        ],
        why: 'The error means AWS currently has no spare capacity for that type in that zone. A group that may use more Availability Zones and more instance types has more pools to draw from, so it can launch elsewhere. A quota is a limit on the account, which the stem rules out; the maximum was not reached; and cooldown and monitoring do not create capacity.',
      },
    ],
  ),
  ...selectFamily(
    'awso-scaling-application-auto-scaling',
    2,
    'Amazon EC2 Auto Scaling manages instances in a group. Another service scales the capacity of resources that are not instances.',
    [
      {
        key: 'what-it-scales',
        question:
          'An operator wants to use Application Auto Scaling. Which of the following can it scale?',
        right: [
          'The desired task count of an Amazon ECS service',
          'The provisioned read and write capacity of a DynamoDB table',
        ],
        wrong: [
          'The number of EC2 instances in an Auto Scaling group',
          'The allocated storage of an Amazon RDS DB instance',
          'The size of an Amazon EBS volume attached to an instance',
        ],
        why: 'Application Auto Scaling scales resources beyond EC2 instances, among them ECS service task counts, DynamoDB provisioned capacity, Lambda provisioned concurrency and Aurora replicas, with target tracking, step and scheduled scaling. Instances in a group belong to Amazon EC2 Auto Scaling, RDS storage grows through RDS storage autoscaling, and an EBS volume is resized by modifying the volume.',
      },
      {
        key: 'ecs-service',
        difficulty: 3,
        question:
          'An Amazon ECS service on AWS Fargate always runs 4 tasks, and its average CPU reaches 90 percent every afternoon. The operator wants the number of tasks to follow the load. Which steps set this up?',
        right: [
          'Register the desired count of the service as a scalable target with a minimum and a maximum',
          'Attach a target tracking policy on the `ECSServiceAverageCPUUtilization` metric',
        ],
        wrong: [
          'Attach a target tracking policy to the Auto Scaling group behind the service',
          'Raise the `cpu` value in the task definition whenever the alarm fires',
          'Enable managed scaling on a capacity provider for the Fargate tasks',
          'Create a CloudWatch alarm that restarts the tasks at 90 percent CPU',
        ],
        why: 'Service auto scaling is Application Auto Scaling at work: the service is registered as a scalable target with limits, and a policy (here target tracking on the average CPU of the service) changes the desired count. Fargate has no Auto Scaling group to scale, managed scaling of a capacity provider adjusts EC2 instances for a cluster and not task counts, a bigger task size is vertical and needs a new deployment, and restarting tasks adds no capacity.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-lambda-concurrency',
    4,
    'Provisioned concurrency is configured on something that has a fixed identity. Check what the scaling target points at and which metric says "almost used up".',
    [
      {
        key: 'provisioned-follows-load',
        question:
          'The alias `live` of a Lambda function has 40 provisioned concurrent executions. On weekday mornings more than 40 requests run at once and some see cold starts; at night almost all of the 40 are idle. Which configuration makes provisioned concurrency follow demand?',
        correct:
          'Register the alias with Application Auto Scaling and track provisioned concurrency utilization',
        wrong: [
          'Set reserved concurrency on the function to the morning peak plus a margin',
          'Register the unpublished `$LATEST` version as the scalable target instead',
          'Place the function behind an EC2 Auto Scaling group with a CPU policy',
        ],
        why: 'Application Auto Scaling can adjust the provisioned concurrency of a function alias or version, with a target tracking policy on the `LambdaProvisionedConcurrencyUtilization` metric or with scheduled actions. Reserved concurrency caps and guarantees how many executions the function may have and keeps nothing initialized. Provisioned concurrency cannot be configured on `$LATEST`, and a function is not an instance in a group.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-cloudfront-caching',
    3,
    'CloudFront keeps an object for a time that comes from the origin headers, clamped by the limits of the cache policy.',
    [
      {
        key: 'edge-cache-effect',
        difficulty: 1,
        question:
          'A product catalog site puts Amazon CloudFront in front of its web servers and caches the catalog pages. How does this help the site scale?',
        correct:
          'Edge locations answer repeated requests from their cache, so fewer requests reach the servers',
        wrong: [
          'CloudFront launches additional web servers in the origin when traffic increases',
          'CloudFront stores a replica of the database in every edge location for reads',
          'Edge locations run the application code, so the origin servers can be stopped',
        ],
        why: 'A content delivery network keeps copies of responses at edge locations close to users. A request that hits the cache is answered there, with lower latency and without touching the origin, so the origin needs less capacity for the same number of viewers. CloudFront does not manage origin instances or replicate databases, and caching responses is not the same as running the application.',
      },
      {
        key: 'origin-max-age',
        question:
          'A cache behavior uses a cache policy with the values below. The origin answers a request for `/prices/list.json` with the header `Cache-Control: max-age=300`. For how long does CloudFront serve this object from its cache before it asks the origin again?',
        code: plain(`Cache policy: prices-policy
  Minimum TTL:  0 seconds
  Default TTL:  86400 seconds
  Maximum TTL:  31536000 seconds`),
        correct:
          'For 300 seconds, because the origin value lies between the minimum and maximum TTL',
        wrong: [
          'For 86400 seconds, because the default TTL of the policy overrides the origin',
          'For 0 seconds, because a minimum TTL of 0 turns caching off for the behavior',
          'For 31536000 seconds, because CloudFront always caches up to the maximum TTL',
        ],
        why: 'When the origin sends `Cache-Control: max-age` (or `s-maxage`, or `Expires`), CloudFront uses that value as long as it is not below the minimum TTL or above the maximum TTL of the cache policy. The default TTL applies only when the origin sends no caching header. A minimum of 0 merely allows short lifetimes.',
      },
    ],
  ),
  ...selectFamily(
    'awso-scaling-cloudfront-stale',
    3,
    'One action removes a copy that is already at the edge. Another makes sure a changed file can never be mistaken for the old one.',
    [
      {
        key: 'stale-after-deploy',
        question:
          'A deployment replaced `/css/site.css` at the origin, but for hours viewers keep receiving the old file from the CloudFront cache with the headers shown. Which actions correct the page now and prevent the same problem at the next deployment?',
        code: plain(`HTTP/2 200
content-type: text/css
cache-control: max-age=86400
age: 5123`),
        right: [
          'Create an invalidation for `/css/site.css` in the distribution',
          'Put a version or content hash in the file name from now on',
        ],
        wrong: [
          'Lower the default TTL of the cache policy to 60 seconds',
          'Restart the origin web servers so that they send the new file',
          'Disable and enable the distribution to empty the edge caches',
          'Raise the maximum TTL of the cache policy to one year',
        ],
        why: 'The edge holds a copy that stays valid for a day because the origin said so, and the `age` header shows it was not fetched just now. An invalidation removes the object from the edge caches before it expires. A file name that changes with the content (`site.4f2a.css`) is a new object for CloudFront, so later deployments need no invalidation. The default TTL is not in play when the origin sends `max-age`, the origin already has the new file, and toggling the distribution is not a cache purge.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-cloudfront-behaviors',
    4,
    'A distribution evaluates its cache behaviors in their listed order and uses the first path pattern that matches.',
    [
      {
        key: 'pattern-order',
        question:
          'An operator adds behavior 2 below so that report downloads are cached, but requests such as `/api/reports/2026-11.pdf` still reach the origin every time. What explains this?',
        code: plain(`Cache behaviors (in order)
  0  /static/*        cache policy: long-lived    origin: assets-bucket
  1  /api/*           cache policy: caching off   origin: api-alb
  2  /api/reports/*   cache policy: one-hour      origin: api-alb
  -  Default (*)      cache policy: caching off   origin: api-alb`),
        correct:
          'The request matches `/api/*` first, so the more specific behavior below it is never used',
        wrong: [
          'A distribution may have only one cache behavior per origin, so the second is ignored',
          'A PDF file is not cacheable by CloudFront unless it is served from Amazon S3',
          'The default behavior is evaluated before the others and turns caching off',
        ],
        why: 'CloudFront compares the request path with the path patterns in the order in which the behaviors are listed and applies the first match; the default behavior is used last. `/api/reports/2026-11.pdf` matches `/api/*`, which disables caching. Moving the more specific pattern above the general one fixes it. Several behaviors can share an origin, and file type or origin kind does not decide cacheability.',
      },
    ],
  ),
  ...selectFamily(
    'awso-scaling-elasticache-engine',
    2,
    'One engine is a plain multithreaded cache. The other family adds copies of the data and ways to survive a node failure.',
    [
      {
        key: 'needs-replication',
        question:
          'A team chooses an engine for a node-based Amazon ElastiCache cluster. Which requirements call for Valkey or Redis OSS and cannot be met by Memcached nodes?',
        right: [
          'A replica in another Availability Zone that is promoted automatically if the primary fails',
          'Backups of the cache contents that can be restored into a new cluster',
        ],
        wrong: [
          'Response times below a millisecond for simple key lookups',
          'More cache memory by adding nodes to the cluster',
          'Use of several processor cores on one large node',
          'Automatic expiry of entries after a time to live',
        ],
        why: 'Valkey and Redis OSS (Valkey is the open source successor that ElastiCache now offers beside Redis OSS) support replication, Multi-AZ with automatic failover, and backups of node-based clusters. Memcached is a simple multithreaded cache: fast lookups, scaling out by adding nodes, and expiry all work there, but a failed node loses its data and nothing is promoted.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-cache-strategy',
    3,
    'Follow one record: when is it written to the cache, and what happens to the cached copy when the database changes?',
    [
      {
        key: 'stale-after-update',
        question:
          'An application reads user profiles through a cache: on a miss it loads the profile from the database and stores it for one hour. Users complain that a changed display name shows the old value for up to an hour. Reads must stay fast. Which change removes the stale reads?',
        correct:
          'Update or delete the cached profile whenever the application writes it to the database',
        wrong: [
          'Raise the time to live of cached profiles from one hour to one day',
          'Add a read replica and load profiles from it on every cache miss',
          'Move the cache to larger nodes so that fewer profiles are evicted',
        ],
        why: 'Loading on a miss (lazy loading) fills the cache only with what is read, but a cached entry knows nothing about later writes, so it is stale until it expires. Writing through to the cache, or invalidating the entry, on each database write keeps the two in step; a time to live remains as a safety net. A longer lifetime makes entries stale for longer, a replica changes where misses are loaded from, and node size affects evictions only.',
      },
      {
        key: 'cold-after-node-loss',
        difficulty: 4,
        question:
          'A service uses a write-through cache: every database write also updates the cache, and entries have no time to live. After a cache node was replaced, read latency rose sharply because most keys were missing, and the cache memory had been full of records that nobody had read in months. Which combination addresses both observations?',
        correct: 'Add lazy loading for misses and give entries a time to live',
        wrong: [
          'Disable write-through and cache only the newest record',
          'Add more nodes and turn the eviction of entries off',
          'Write every record twice so that one copy survives',
        ],
        why: 'Write-through alone only caches what is written while the cache is up: a new or replaced node starts empty and nothing refills it until the next write, and without expiry every written record stays for ever, read or not. Lazy loading repopulates missing keys on demand, and a time to live lets unused entries drop out. The other options either give up fresh data or keep the unused data and the empty-node problem.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-rds',
    2,
    'Name the resource that is running out: read capacity, storage space, or the application is not using the capacity it has.',
    [
      {
        key: 'read-heavy',
        question:
          'Hourly reporting queries, which only read, push the CPU of an Amazon RDS for PostgreSQL instance to 95 percent and slow down order processing. Which change takes this load off the instance with the least change to the application?',
        correct: 'Create a read replica and point the reporting queries at its endpoint',
        wrong: [
          'Enable storage autoscaling with a higher maximum storage threshold',
          'Convert the instance to a Multi-AZ deployment with one standby',
          'Increase the backup retention period of the instance to 35 days',
        ],
        why: 'A read replica is a separate DB instance kept up to date by asynchronous replication and reachable through its own endpoint, so read-only work can move to it. Storage autoscaling adds disk space, not query capacity. The standby of a Multi-AZ DB instance deployment cannot be read, and backups do not serve queries.',
      },
      {
        key: 'storage-keeps-filling',
        difficulty: 3,
        question:
          'An RDS for MySQL instance has run out of storage twice this quarter. Each time an operator increased the allocated storage by hand during the night. Growth is steady but hard to predict. Which setting removes the manual work?',
        correct:
          'Enable storage autoscaling by setting a maximum storage threshold above the current size',
        wrong: [
          'Create a read replica, so that half of the data moves to a second instance',
          'Schedule a weekly reboot, which releases storage held by temporary files',
          'Switch the instance to a larger instance class with more memory and vCPUs',
        ],
        why: 'With storage autoscaling RDS increases the allocated storage by itself when free space runs low, up to the maximum storage threshold that the operator sets. A read replica holds a full copy of the data and frees nothing, a reboot does not shrink data, and the instance class decides compute and memory, not disk space.',
      },
      {
        key: 'autoscaling-at-threshold',
        difficulty: 4,
        question:
          'An RDS instance with storage autoscaling enabled reported the storage-full state. The last storage change was three weeks ago. With the values below, why did autoscaling not add storage?',
        code: plain(`DBInstanceIdentifier: ledger-prod
AllocatedStorage:        400 GiB
MaxAllocatedStorage:     400 GiB
FreeStorageSpace:        2.1 GiB for the last 6 hours
StorageType:             gp3`),
        correct:
          'Allocated storage has reached the maximum storage threshold, so there is no room to grow',
        wrong: [
          'Autoscaling acts only after free space has been low for a full day',
          'Autoscaling has used up its allowance of storage changes for the day',
          'Autoscaling is unavailable for instances that use gp3 storage volumes',
        ],
        why: 'Storage autoscaling grows the allocation only up to `MaxAllocatedStorage`. Here both values are 400 GiB, so nothing more can be added until the threshold is raised. Low free space is acted on after minutes, not a day; a limit on how often storage may change cannot matter when the last change is weeks old; and General Purpose SSD storage supports autoscaling.',
      },
    ],
  ),
  ...selectFamily(
    'awso-scaling-read-replica-facts',
    3,
    'A replica is a copy that follows the source with a delay and has its own address. Check each statement against that picture.',
    [
      {
        key: 'statements',
        question:
          'An operator plans to add an Amazon RDS read replica to a busy MySQL instance. Which statements are correct?',
        right: [
          'Replication is asynchronous, so a query on the replica can return slightly older data',
          'The replica has its own endpoint, and the application must send read queries to it',
        ],
        wrong: [
          'The replica takes over writes automatically when the source instance fails',
          'The replica raises the number of writes per second that the source can accept',
          'The replica can be created only after automated backups are switched off',
        ],
        why: 'RDS read replicas replicate asynchronously and can lag, and nothing routes reads to them unless the application uses the replica endpoint. A replica becomes writable only when someone promotes it, which also ends replication; automatic failover is what Multi-AZ provides. Replicas do not add write capacity, and the source needs automated backups enabled, not disabled.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-aurora',
    4,
    'Aurora gives a cluster more than one address. Check which one the application connects to before adding more capacity.',
    [
      {
        key: 'idle-replicas',
        question:
          'An Amazon Aurora cluster uses Aurora Auto Scaling for its replicas. During peaks the writer runs at 95 percent CPU while the replicas stay below 10 percent, as shown. Which change relieves the writer?',
        code: plain(`Cluster: shop-aurora
  Writer    shop-aurora-1    CPU 95 percent    connections 1840
  Reader    shop-aurora-2    CPU  7 percent    connections 3
  Reader    shop-aurora-3    CPU  6 percent    connections 2

Application setting
  DB_HOST = shop-aurora.cluster-c9akexample.eu-central-1.rds.amazonaws.com`),
        correct:
          'Send the read-only queries of the application to the reader endpoint of the cluster',
        wrong: [
          'Raise the maximum number of replicas in the Aurora Auto Scaling policy',
          'Lower the promotion tier of both replicas so that they receive traffic',
          'Enable storage autoscaling on the writer instance of the cluster',
        ],
        why: 'The cluster endpoint always points at the writer, so an application that uses only that endpoint sends every query there and replicas stay idle however many exist. The reader endpoint (the `cluster-ro` name) spreads connections across the replicas. Promotion tiers decide failover order, not traffic, and Aurora storage grows by itself and is not what is short here.',
      },
      {
        key: 'serverless-v2',
        difficulty: 3,
        question:
          'A reporting database on Amazon Aurora is idle most of the day and very busy for unpredictable bursts. The operator wants compute capacity to follow the load without choosing and changing an instance class. Which option does this?',
        correct: 'Aurora Serverless v2 instances with a minimum and a maximum capacity in ACUs',
        wrong: [
          'Aurora storage autoscaling with a higher maximum storage threshold',
          'An Aurora provisioned instance with a scheduled weekly reboot',
          'A second Aurora cluster that receives every other connection',
        ],
        why: 'Aurora Serverless v2 scales the compute and memory of a DB instance up and down in fine steps, measured in Aurora capacity units (ACUs), between a minimum and maximum that the operator sets. Aurora storage already grows automatically and is not compute, a reboot changes no capacity, and a second cluster would hold different data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-dynamodb-capacity',
    2,
    'One mode bills per request and absorbs what arrives. The other reserves throughput and adjusts it after watching consumption for a while.',
    [
      {
        key: 'unknown-traffic',
        question:
          'A new mobile game stores sessions in a DynamoDB table. Nobody can predict the traffic: it may be nearly idle for days and then jump when the game is featured. Operations wants no capacity settings to manage. Which capacity mode fits?',
        correct: 'On-demand mode, which serves requests as they arrive and bills per request',
        wrong: [
          'Provisioned mode with fixed read and write capacity sized for the peak',
          'Provisioned mode with auto scaling and a minimum of one capacity unit',
          'Provisioned mode with a DAX cluster in front to absorb the write peaks',
        ],
        why: 'On-demand mode needs no capacity planning and adapts to sudden changes, which suits unknown or spiky traffic. Fixed provisioning for the peak pays for idle capacity, auto scaling from a very low minimum reacts only after a sustained rise and throttles the first surge, and DAX is a read cache that does not absorb writes.',
      },
      {
        key: 'burst-throttled',
        difficulty: 4,
        question:
          'A table in provisioned mode has auto scaling for writes (target 70 percent, minimum 100, maximum 5000 write capacity units). Every night at 02:00 an import raises writes from about 60 to 3000 per second within seconds, and the first minutes show the metrics below. The import time is fixed. Which change prevents the throttling at the lowest cost?',
        code: plain(`02:00 to 02:06
  ConsumedWriteCapacityUnits:    rising toward 3000 per second
  ProvisionedWriteCapacityUnits: 100, then 100, then 430, then 1900 ...
  WriteThrottleEvents:           several thousand per minute`),
        correct:
          'A scheduled scaling action that raises the minimum write capacity shortly before 02:00',
        wrong: [
          'A lower target utilization of 20 percent for the write scaling policy',
          'A maximum of 10000 write capacity units for the write scaling policy',
          'A DAX cluster in front of the table for the hours of the import',
        ],
        why: 'DynamoDB auto scaling is target tracking: it raises capacity after consumption has stayed above the target for some minutes, so a jump from 60 to 3000 writes within seconds is throttled until it catches up. Because the time is known, a scheduled action in Application Auto Scaling can lift the minimum just before the import and lower it afterwards. A lower target still starts from 100 units, the maximum was never the limit, and DAX does not buffer writes.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-scaling-dax',
    3,
    'DAX answers from memory only what may be slightly out of date. Look at the kind of read the application asks for.',
    [
      {
        key: 'read-heavy-table',
        question:
          'A leaderboard service reads the same few thousand DynamoDB items millions of times per hour with eventually consistent reads, and needs lower read latency without writing cache logic into the application. Which option fits?',
        correct: 'A DynamoDB Accelerator (DAX) cluster, used through the DAX client',
        wrong: [
          'A global secondary index that projects every attribute of the table',
          'Switching the table from on-demand mode to provisioned capacity mode',
          'Strongly consistent reads, which are answered from the fastest replica',
        ],
        why: 'DAX is an in-memory cache built for DynamoDB: the application swaps its client for the DAX client, and repeated eventually consistent reads are answered from the cluster in the VPC without consuming table read capacity. An index offers another key, not faster repeated reads; the capacity mode changes billing and limits; and strongly consistent reads cost more and are not cached.',
      },
      {
        key: 'consistent-reads-bypass',
        difficulty: 5,
        question:
          'After a DAX cluster was added, the read latency of most functions fell sharply. One function shows no improvement, and the consumed read capacity of the table for its requests is unchanged. It calls the table as shown through the DAX client. What explains this?',
        code: plain(`GetItem
  TableName:       "accounts"
  Key:             { "accountId": "A-48213" }
  ConsistentRead:  true`),
        correct:
          'DAX passes strongly consistent reads through to DynamoDB and does not cache the results',
        wrong: [
          'DAX caches only `Query` and `Scan` results and never single items',
          'DAX needs one hour to learn which items of a table are read most often',
          'DAX is skipped for tables in which the partition key is a string',
        ],
        why: 'DAX serves eventually consistent reads from its item and query caches. A request with `ConsistentRead: true` is forwarded to DynamoDB, answered from the table, and not stored in the cache, so latency and consumed capacity stay as before. If the function can accept eventual consistency, removing the flag lets DAX answer. DAX caches single items from the first read and does not depend on key types.',
      },
    ],
  ),
];

// SOA-C03 2.2.1, 2.2.2
const highAvailability: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-high-availability-health-check-settings',
    2,
    'A health check is a request repeated on a timer. A target changes state only after a run of results in a row.',
    [
      {
        key: 'what-unhealthy-means',
        difficulty: 1,
        question:
          'A target behind an Application Load Balancer starts failing its health checks and is marked unhealthy. What does the load balancer do with that target?',
        correct: 'It stops routing new requests to the target and keeps checking it',
        wrong: [
          'It terminates the instance and launches a replacement for it',
          'It restarts the application process on the target to recover it',
          'It removes the target from the target group for good',
        ],
        why: 'A load balancer only decides where requests go. An unhealthy target stays registered, receives no new requests while other targets are healthy, and is put back in service once it passes enough consecutive checks. Replacing an instance is the job of an Auto Scaling group that uses the load balancer health check, and nothing in the load balancer can restart software on a target.',
      },
      {
        key: 'time-to-unhealthy',
        difficulty: 3,
        question:
          'The application on one target of the target group below crashes and stops answering. Roughly how long does the load balancer keep sending requests to that target?',
        code: yaml(`OrdersTargetGroup:
  Type: AWS::ElasticLoadBalancingV2::TargetGroup
  Properties:
    Protocol: HTTP
    Port: 8080
    HealthCheckPath: /ready
    HealthCheckIntervalSeconds: 15
    HealthCheckTimeoutSeconds: 5
    HealthyThresholdCount: 3
    UnhealthyThresholdCount: 4`),
        correct: 'About 60 seconds: four failed checks, 15 seconds apart',
        wrong: [
          'About 15 seconds: the first failed check is enough',
          'About 20 seconds: four timeouts of 5 seconds each',
          'About 45 seconds: three failed checks, 15 seconds apart',
        ],
        why: 'A healthy target becomes unhealthy after `UnhealthyThresholdCount` consecutive failures, and checks are sent every `HealthCheckIntervalSeconds`, so detection takes about 4 times 15 seconds. The timeout only decides when a single check counts as failed, and the healthy threshold of 3 governs the way back into service. Shorter intervals and lower thresholds detect faster, at the price of reacting to brief glitches.',
      },
      {
        key: 'success-codes',
        question:
          'A new service answers its health endpoint `/alive` with status 204 and an empty body. Its targets never become healthy, and the reason shown is `Target.ResponseCodeMismatch` with code 204. The target group uses the default success codes. Which change makes the targets healthy?',
        correct:
          'Set the success codes (the matcher) of the health check to include 204, for example `200-299`',
        wrong: [
          'Raise the health check timeout so that the empty response has time to arrive',
          'Change the health check protocol from HTTP to HTTPS on the same port',
          'Lower the healthy threshold so that a single answer is enough to pass',
        ],
        why: 'An Application Load Balancer counts a check as passed only when the status code matches the matcher, which is 200 by default. A 204 is a successful answer for the application but a mismatch for the default, so the matcher must include it. The response is not late, the protocol is not in question, and no threshold turns a mismatch into a success.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-unhealthy-targets',
    3,
    'The reason code says which side failed and how: an answer with the wrong status, no answer in time, or a target the load balancer does not use at all.',
    [
      {
        key: 'wrong-path',
        difficulty: 2,
        question:
          'All targets of a new target group are unhealthy. The output below is the same for each target, and the web server access log on a target shows the health checker requests answered with 404. The application serves its health page at `/health`. What should the operator change?',
        code: plain(`$ aws elbv2 describe-target-health --target-group-arn arn:aws:elasticloadbalancing:us-east-1:123456789012:targetgroup/billing/0f9a2c41b7d3e856
  Target.Id: i-0c7d21e9a4b3f5d18    Port: 8080
  TargetHealth.State:  unhealthy
  TargetHealth.Reason: Target.ResponseCodeMismatch

Target group health check: HTTP, traffic port, path /healthz, success codes 200`),
        correct: 'The health check path, from `/healthz` to `/health`',
        wrong: [
          'The inbound rule of the target security group for port 8080',
          'The deregistration delay of the target group, to a lower value',
          'The health check timeout, from the default to 30 seconds',
        ],
        why: '`Target.ResponseCodeMismatch` means the target answered, but with a status outside the success codes: here 404, because nothing is served at `/healthz`. Pointing the check at the path that exists fixes it. The request arrived and was answered, so the security group and the timeout are not the problem, and the deregistration delay only matters when targets leave.',
      },
      {
        key: 'slow-endpoint',
        difficulty: 4,
        question:
          'Targets of an API are healthy at night and are marked unhealthy with reason `Target.Timeout` during the daily peak, which removes capacity exactly when it is needed. The health check path `/status/full` queries the database and two downstream services and takes 6 to 9 seconds at peak; the check uses the default timeout of 5 seconds. Which change fixes the health check?',
        correct:
          'Point the check at a lightweight path that answers without calling the other systems',
        wrong: [
          'Open the health check port in the security group of the target instances',
          'Lower the unhealthy threshold so that slow targets are removed earlier',
          'Turn off cross-zone load balancing for the target group of the API',
        ],
        why: 'A check that does real work becomes slow when the system is busy, exceeds the timeout, and takes healthy capacity out of service, which makes the overload worse. A health endpoint should answer quickly and say only whether this target can serve. The security group cannot be at fault because checks pass at night, a lower threshold removes targets even sooner, and cross-zone balancing has nothing to do with health results.',
      },
      {
        key: 'zone-not-enabled',
        difficulty: 4,
        question:
          'An operator registers a third instance with a target group. It never receives traffic, and its state is shown below. The other two targets are healthy. What is the cause?',
        code: plain(`Load balancer shop-alb: subnets subnet-0a11 (eu-west-1a), subnet-0b22 (eu-west-1b)

Target              Zone         State      Reason
i-08d1f3a2c5b7e9041 eu-west-1a   healthy
i-02a9c4e6f1b3d5078 eu-west-1b   healthy
i-0e5b7d9f2a4c6e813 eu-west-1c   unused     Target.NotInUse`),
        correct:
          'The instance is in an Availability Zone that is not enabled for the load balancer',
        wrong: [
          'The security group of the instance blocks the health check requests',
          'The instance returns a status code outside the configured success codes',
          'The instance is still within its deregistration delay from a previous use',
        ],
        why: 'A load balancer sends requests and health checks only into Availability Zones it has a subnet in. A target in another zone is registered but `unused`, with the reason `Target.NotInUse`. Adding a subnet in eu-west-1c to the load balancer fixes it. A blocked or failed check would show `unhealthy` with a timeout or code mismatch, and a draining target shows `draining`.',
      },
      {
        key: 'fail-open',
        difficulty: 5,
        question:
          'A database outage makes the health endpoint of every target in a target group return 500, so all targets are unhealthy. The access log of the Application Load Balancer nevertheless shows requests still being forwarded to those targets. No other target group is involved. Why?',
        correct:
          'When every target of a group is unhealthy, the load balancer routes to all of them anyway',
        wrong: [
          'Unhealthy targets keep receiving traffic until their deregistration delay ends',
          'Sticky sessions override health checks for clients that already have a cookie',
          'Health checks only inform CloudWatch metrics and never influence routing',
        ],
        why: 'A load balancer fails open: if a target group contains only unhealthy targets, requests are sent to all of them regardless of health, on the reasoning that some answer is better than none. With at least one healthy target, traffic goes only to healthy ones. The deregistration delay applies to targets being removed, a stuck session is moved to a healthy target when its own target fails, and health checks normally do steer routing.',
      },
    ],
  ),
  ...selectFamily(
    'awso-high-availability-health-check-rules',
    3,
    'A health check is network traffic from the load balancer to the target on its own port. Two security groups sit on that path.',
    [
      {
        key: 'health-port-blocked',
        question:
          'Targets receive traffic on port 8080 and expose a health endpoint on port 9090. Every target shows `Target.Timeout`. With the rules below, which changes are needed for the health checks to pass?',
        code: plain(`Target group: traffic port 8080, health check port 9090, path /ready

sg-alb (load balancer)
  inbound   tcp 443   from 0.0.0.0/0
  outbound  tcp 8080  to sg-app
sg-app (targets)
  inbound   tcp 8080  from sg-alb`),
        right: [
          'Add an outbound rule to `sg-alb` for TCP 9090 to `sg-app`',
          'Add an inbound rule to `sg-app` for TCP 9090 from `sg-alb`',
        ],
        wrong: [
          'Add an inbound rule to `sg-alb` for TCP 9090 from `sg-app`',
          'Add an inbound rule to `sg-app` for TCP 9090 from 0.0.0.0/0',
          'Change the listener of the load balancer from port 443 to 9090',
          'Change the success codes of the health check to `200-499`',
        ],
        why: 'Health checks originate at the load balancer and go to the health check port of each target. The load balancer security group must allow that traffic out, and the target security group must allow it in from the load balancer. Here both groups only know port 8080, so the checks time out. Targets never connect to the load balancer, opening 9090 to the world is unnecessary exposure, the listener is the client side, and success codes cannot help when no answer arrives.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-deregistration-delay',
    3,
    'A target that is being removed gets no new requests, but it is given a set time to finish the ones it already has.',
    [
      {
        key: 'long-requests-cut',
        question:
          'An export service behind an Application Load Balancer answers some requests only after three to four minutes. Whenever its Auto Scaling group scales in, a few clients receive errors for exports that were in progress. With the attribute below, which change prevents this?',
        code: plain(`$ aws elbv2 describe-target-group-attributes --target-group-arn ... \\
    --query "Attributes[?Key=='deregistration_delay.timeout_seconds']"
[ { "Key": "deregistration_delay.timeout_seconds", "Value": "30" } ]`),
        correct:
          'Raise the deregistration delay above the longest request, for example to 300 seconds',
        wrong: [
          'Raise the health check interval so that targets are checked less often',
          'Enable sticky sessions so that clients keep their target while it drains',
          'Lower the idle timeout of the load balancer to 30 seconds as well',
        ],
        why: 'A deregistering target is in the `draining` state: it gets no new requests, and in-flight requests may finish until the deregistration delay (also known as connection draining) runs out. With 30 seconds, a four-minute export is cut off when the instance is terminated. A delay longer than the longest request lets it complete. Health check timing and stickiness do not protect requests in progress, and a shorter idle timeout would break long requests even without scale in.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-cross-zone',
    4,
    'Each Availability Zone of a load balancer has its own node. Ask whether a node may send to targets in the other zones.',
    [
      {
        key: 'nlb-uneven',
        question:
          'A Network Load Balancer has nodes in two Availability Zones and the targets shown. Each target in zone A carries about three times the load of a target in zone B. Which change evens out the load without moving instances?',
        code: plain(`Network Load Balancer: ingest-nlb   (zones us-west-2a, us-west-2b)
  load_balancing.cross_zone.enabled = false

Targets
  us-west-2a:  2 healthy
  us-west-2b:  6 healthy`),
        correct: 'Turn on cross-zone load balancing for the Network Load Balancer',
        wrong: [
          'Turn on sticky sessions for the target group of the load balancer',
          'Raise the healthy threshold of the health check for zone A',
          'Register the targets by IP address and not by instance ID',
        ],
        why: 'Clients are spread over the two zonal nodes about equally. With cross-zone load balancing off, which is the default for a Network Load Balancer, each node distributes only to targets in its own zone, so half of the traffic lands on 2 targets and the other half on 6. With cross-zone on, every node distributes across all 8. Stickiness, thresholds and target type do not change how zones share load.',
      },
    ],
  ),
  ...selectFamily(
    'awso-high-availability-cross-zone-facts',
    3,
    'The two load balancer types start from opposite defaults. Recall which one can be changed where.',
    [
      {
        key: 'statements',
        question:
          'An operator compares cross-zone load balancing on the two main load balancer types. Which statements are correct?',
        right: [
          'For an Application Load Balancer it is always on at the load balancer level',
          'For a Network Load Balancer it is off by default and can be turned on',
        ],
        wrong: [
          'With it turned off, a node spreads requests over targets in every enabled zone',
          'It copies session data between zones so that users survive a zone failure',
          'It must be on before a load balancer can run health checks on its targets',
        ],
        why: 'An Application Load Balancer always balances across zones at the load balancer level (a target group can opt out), while a Network Load Balancer starts with it off. Off means a node only uses targets in its own zone. The feature is about where requests are sent; it does not replicate sessions, and health checks run either way.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-nlb-health-check',
    3,
    'Ask what the check proves: that a port accepts a connection, or that the application gives a correct answer.',
    [
      {
        key: 'tcp-check-passes',
        question:
          'Targets of a Network Load Balancer run an HTTP service on port 8443. One target has a hung worker pool: it still accepts connections but answers every request with an error. The target group shows it as healthy, and it keeps receiving traffic. The health check uses the default protocol. Which change detects such a target?',
        correct:
          'Use an HTTP or HTTPS health check with a path that the service must answer successfully',
        wrong: [
          'Use a shorter interval for the TCP health check of the target group',
          'Use cross-zone load balancing so that other zones take over the traffic',
          'Use a longer deregistration delay so that the target has time to recover',
        ],
        why: 'The default health check of a Network Load Balancer target group is TCP, which passes as soon as a connection can be opened. A process that accepts connections and then fails looks healthy. An HTTP or HTTPS check requests a path and compares the status code, so it tests the application. A faster TCP check tests the same thing more often, and the other two settings do not judge health.',
      },
    ],
  ),
  ...selectFamily(
    'awso-high-availability-route53-check-types',
    2,
    'Route 53 can test something it reaches itself, combine results it already has, or read a signal that another service produces.',
    [
      {
        key: 'what-can-be-monitored',
        question: 'Which of the following can an Amazon Route 53 health check monitor?',
        right: [
          'An endpoint, given by IP address or domain name, over HTTP, HTTPS or TCP',
          'The status of other health checks, combined in a calculated health check',
        ],
        wrong: [
          'The result of a SQL query that Route 53 runs against a database',
          'The free disk space of an instance, read through the hypervisor',
          'The number of messages waiting in an Amazon SQS queue, read directly',
        ],
        why: 'Route 53 health checks come in three kinds: endpoint checks over HTTP, HTTPS or TCP, calculated checks that combine child health checks, and checks that follow a CloudWatch alarm. Anything else, such as a queue depth or disk space, must first become a CloudWatch metric with an alarm. Route 53 does not log in to instances or run queries.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-route53-check-choice',
    3,
    'Decide what the signal is: a reachable address, a metric inside AWS, or several results that must be counted together.',
    [
      {
        key: 'metric-based',
        question:
          'DNS failover for an internal reporting database should happen when its replication lag, a CloudWatch metric, stays above ten minutes. The database has no public address. Which kind of Route 53 health check fits?',
        correct: 'A health check that monitors a CloudWatch alarm on the replication lag metric',
        wrong: [
          'A TCP endpoint health check against the private IP address of the database',
          'An HTTPS endpoint health check with string matching on the word "lag"',
          'A calculated health check with the database endpoint as its only child',
        ],
        why: 'When health is defined by a metric, the health check follows a CloudWatch alarm: Route 53 reads the data stream of the alarm and reports unhealthy when it indicates the alarm state. A TCP check only proves the port answers, and the public health checkers cannot reach a private address anyway; a database does not serve a web page to match; and a calculated check combines other health checks, it does not look at metrics.',
      },
      {
        key: 'calculated',
        question:
          'A service runs on three independent endpoints, each with its own Route 53 health check. The DNS record for the service should count as healthy as long as at least two of the three endpoints are healthy. How is this configured?',
        correct: 'A calculated health check over the three checks with a healthy threshold of 2',
        wrong: [
          'One endpoint health check with a failure threshold of 2 for the service',
          'A CloudWatch alarm health check on the status metric of the first check',
          'Three failover records, each associated with one of the three checks',
        ],
        why: 'A calculated health check is a parent that watches child health checks and is healthy while at least the configured number of children is healthy: 2 of 3 here. A failure threshold counts consecutive failures of one endpoint, an alarm on one check ignores the other two, and failover routing knows only a primary and a secondary record.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-route53-checker-access',
    4,
    'An endpoint check is a request from Route 53 servers on the internet. Something has to let that request in.',
    [
      {
        key: 'firewall-blocks-checkers',
        question:
          'A Route 53 HTTPS health check for a web server on Amazon EC2 reports unhealthy from every checker location, with connection timeouts. Staff in the office use the site without problems. With the rule below, what should the operator change?',
        code: plain(`Security group sg-web (inbound)
  tcp 443   from 198.51.100.0/24     office network

Health check: HTTPS, 203.0.113.25, port 443, path /health`),
        correct:
          'Allow inbound HTTPS from the Route 53 health checkers, for example with their managed prefix list',
        wrong: [
          'Change the health check from HTTPS to TCP on the same port of the server',
          'Raise the failure threshold of the health check from 3 to 10 failures',
          'Move the web server to a private subnet that has a NAT gateway',
        ],
        why: 'Endpoint health checks are sent from Route 53 health checkers around the world, and the security group only admits the office range, so every check times out. Allowing the published health checker ranges, most easily through the AWS-managed prefix list for Route 53 health checks, lets them in. A TCP check is blocked by the same rule, a higher threshold only delays the same verdict, and in a private subnet the checkers could not reach the server at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-failover-timing',
    4,
    'Two clocks run one after the other: the time Route 53 needs to decide, and the time resolvers keep the old answer.',
    [
      {
        key: 'detection-plus-ttl',
        question:
          'A failover record pair uses the settings below. The primary server stops answering completely. In the worst case, roughly how long after the failure can a client still be sent to the primary?',
        code: plain(`Health check on the primary
  Request interval:   30 seconds
  Failure threshold:  3

Primary and secondary records
  Type A, TTL 60 seconds`),
        correct: 'About 150 seconds',
        wrong: ['About 30 seconds', 'About 60 seconds', 'About 90 seconds'],
        why: 'Route 53 declares the endpoint unhealthy after 3 consecutive failed checks at 30-second intervals, about 90 seconds. Only then does it answer with the secondary, and a resolver that fetched the primary just before that may keep it for the TTL of 60 seconds. Together that is about 150 seconds. Faster detection needs the 10-second interval or a lower threshold, and a shorter TTL shrinks the second part.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-failover-records',
    4,
    'For each record ask: what tells Route 53 whether this answer is healthy, and what exactly does that check look at?',
    [
      {
        key: 'what-failover-does',
        difficulty: 1,
        question:
          'Two records with the same name use the Route 53 failover routing policy, one marked primary and one marked secondary. How does Route 53 answer queries for that name?',
        correct:
          'With the primary record while it is healthy, and with the secondary record when it is not',
        wrong: [
          'With both records in turn, so that each receives half of the queries',
          'With the record whose Region is closest to the location of the resolver',
          'With the secondary record first, keeping the primary as the reserve',
        ],
        why: 'Failover routing is active-passive: the primary record is returned as long as it is considered healthy, and the secondary only when the primary is unhealthy. Splitting queries is weighted routing, choosing by location is latency or geolocation routing, and the secondary never goes first.',
      },
      {
        key: 'evaluate-target-health',
        question:
          'Every target behind the primary load balancer is unhealthy, yet Route 53 keeps answering `app.example.com` with the primary. The standby in the other Region is working. With the records below, which change makes failover happen?',
        code: json(`[
  {
    "Name": "app.example.com.", "Type": "A",
    "SetIdentifier": "primary", "Failover": "PRIMARY",
    "AliasTarget": {
      "DNSName": "dualstack.shop-alb-1122334455.eu-west-1.elb.amazonaws.com.",
      "EvaluateTargetHealth": false
    }
  },
  {
    "Name": "app.example.com.", "Type": "A",
    "SetIdentifier": "secondary", "Failover": "SECONDARY",
    "AliasTarget": {
      "DNSName": "dualstack.shop-alb-5544332211.eu-central-1.elb.amazonaws.com.",
      "EvaluateTargetHealth": true
    }
  }
]`),
        correct: 'Set `EvaluateTargetHealth` to true on the primary alias record',
        wrong: [
          'Set a TTL of 30 seconds on the primary alias record',
          'Set `EvaluateTargetHealth` to false on the secondary record',
          'Set the routing policy of both records to weighted routing',
        ],
        why: 'The primary record has no health check and does not evaluate the health of its alias target, so Route 53 has no reason ever to consider it unhealthy. With Evaluate Target Health on, an alias to a load balancer is unhealthy when a target group has no healthy targets, and Route 53 then returns the secondary. An alias to an AWS resource has no TTL to set, the secondary setting is already right, and weighted routing is not failover.',
      },
      {
        key: 'check-follows-record',
        difficulty: 5,
        question:
          'After the primary server failed, answers for `www.example.com` alternate between the two addresses every few minutes, and half of the visitors get errors. The secondary server is working throughout. With the configuration below, what is the cause?',
        code: plain(`Health check hc-www
  Type: HTTPS endpoint, specified by domain name
  Domain name: www.example.com     Path: /health

Records
  www.example.com  A  PRIMARY     203.0.113.10   health check: hc-www
  www.example.com  A  SECONDARY   203.0.113.80   no health check`),
        correct:
          'The health check resolves the very name it controls, so after failover it tests the secondary',
        wrong: [
          'The secondary record has no health check, so Route 53 rotates the two records',
          'The failure threshold is too low, so brief glitches flip the result repeatedly',
          'The records are type A, and failover routing needs alias records to stay stable',
        ],
        why: 'The check asks for `www.example.com`, which is the failover record itself. Once Route 53 fails over, the name points at the working secondary, the check passes, the primary is considered healthy again and receives traffic, fails, and so on; AWS describes the results of such a check as unpredictable. A health check for a failover record must target something unique to that record: the IP address of the primary or a name that only it has. A secondary needs no check, the server is down and not glitching, and record type is irrelevant.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-rds-multi-az',
    2,
    'A standby exists to take over, a replica exists to be read. Ask which one the requirement describes, and what address the application uses.',
    [
      {
        key: 'automatic-failover-need',
        question:
          'A Single-AZ Amazon RDS for MySQL instance must survive the loss of its Availability Zone without anyone taking action and without a change to the connection string of the application. Which change meets this?',
        correct: 'Modify the instance to a Multi-AZ deployment with a standby in another zone',
        wrong: [
          'Create a read replica in another zone and keep it ready for promotion',
          'Take a manual snapshot every hour and copy it to a second zone',
          'Move the instance to a larger instance class with more memory',
        ],
        why: 'A Multi-AZ DB instance deployment keeps a synchronously replicated standby in a second Availability Zone. On failure RDS fails over by itself and points the same endpoint name at the standby, typically within one to two minutes. A read replica has to be promoted by hand and has another endpoint, snapshots require a restore to a new instance, and a larger class is still one instance in one zone.',
      },
      {
        key: 'test-failover',
        question:
          'Before a release, an operator wants to prove that the application reconnects correctly when a Multi-AZ RDS DB instance fails over. How is a failover triggered on purpose?',
        correct: 'Reboot the DB instance and choose the option to reboot with failover',
        wrong: [
          'Stop the DB instance and start it again after a few minutes',
          'Delete the standby and wait for RDS to create a new one',
          'Promote the standby through the read replica promotion action',
        ],
        why: 'A reboot with failover makes RDS switch to the standby in the other Availability Zone, which is the supported way to rehearse a failover. Stopping the instance takes the database offline and is not a failover, the standby of a Multi-AZ DB instance deployment is not a resource that can be deleted or promoted separately, and promotion applies to read replicas.',
      },
      {
        key: 'standby-not-readable',
        difficulty: 3,
        question:
          'A team wants to run heavy reports against the standby of its Multi-AZ RDS for PostgreSQL DB instance deployment, reasoning that the standby is idle anyway. What should the operator tell them?',
        correct:
          'That standby accepts no connections; reports need a read replica or a Multi-AZ DB cluster',
        wrong: [
          'The standby can be read through the reader endpoint of the DB instance',
          'The standby becomes readable once backups are moved to the primary',
          'The standby can be read after it is placed in the same zone as the primary',
        ],
        why: 'In a Multi-AZ DB instance deployment the single standby exists only for failover and cannot serve reads. Read capacity comes from a read replica, or from a Multi-AZ DB cluster deployment, which has two readable standby instances behind a reader endpoint. A DB instance deployment has no reader endpoint, and neither backups nor zone placement open the standby.',
      },
      {
        key: 'hardcoded-address',
        difficulty: 4,
        question:
          'A Multi-AZ RDS DB instance failed over at 03:12, and the event log shows the failover completed two minutes later. The application has reported connection timeouts ever since, for hours. With the settings below, what is the cause?',
        code: plain(`RDS events
  03:12  Multi-AZ instance failover started
  03:14  Multi-AZ instance failover completed

Application configuration
  DB_HOST=10.40.12.87
  DB_PORT=3306`),
        correct:
          'The application connects to the IP address of the old primary and not to the endpoint name',
        wrong: [
          'The standby still has to be promoted by an operator before it accepts writes',
          'The failover gave the DB instance a new endpoint name that must be configured',
          'The security group of the DB instance is reset to its default after a failover',
        ],
        why: 'A failover keeps the endpoint name and changes the DNS record behind it to the address of the new primary. An application that stored the IP address keeps calling the old primary in the failed zone. Using the endpoint name, and not caching its lookup for long, lets the application follow the failover. Promotion is automatic, the name does not change, and security groups are untouched.',
      },
    ],
  ),
  ...selectFamily(
    'awso-high-availability-multi-az-facts',
    3,
    'Compare the two Multi-AZ deployment shapes of Amazon RDS: how many standbys there are and whether anything can read from them.',
    [
      {
        key: 'statements',
        question: 'Which statements about Amazon RDS Multi-AZ deployments are correct?',
        right: [
          'A Multi-AZ DB cluster has two standby instances that can serve read queries',
          'After a failover of a Multi-AZ DB instance, the endpoint name stays the same',
        ],
        wrong: [
          'A Multi-AZ DB instance deployment replicates its data to a second Region',
          'A failover completes only after an operator promotes the standby instance',
          'A Multi-AZ DB instance deployment doubles the write throughput of the database',
        ],
        why: 'A Multi-AZ DB cluster has one writer and two readable standbys in three Availability Zones, with a reader endpoint; a Multi-AZ DB instance deployment has one standby that cannot be read. Both fail over automatically inside one Region and keep their endpoint names. Another Region needs a cross-Region read replica or copied backups, and a standby adds availability, not write capacity.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-aurora-failover',
    4,
    'Aurora picks the new writer by a number on each replica before it looks at anything else.',
    [
      {
        key: 'promotion-tier',
        question:
          'The writer of the Aurora cluster below fails. Which instance does Aurora promote to be the new writer?',
        code: plain(`Cluster: ledger-aurora
  ledger-1   writer   db.r7g.2xlarge   tier 1   eu-north-1a
  ledger-2   reader   db.r7g.2xlarge   tier 1   eu-north-1b
  ledger-3   reader   db.r7g.large     tier 0   eu-north-1c
  ledger-4   reader   db.r7g.xlarge    tier 2   eu-north-1b`),
        correct: '`ledger-3`, because it has the lowest promotion tier number',
        wrong: [
          '`ledger-2`, because it is the largest of the reader instances',
          '`ledger-4`, because it has the highest promotion tier number',
          '`ledger-2`, because it is in the zone closest to the old writer',
        ],
        why: 'Each Aurora instance has a promotion tier from 0 to 15, and failover prefers the replica with the lowest number; size only breaks a tie between replicas in the same tier. Here the small `ledger-3` in tier 0 wins, which is probably not what the team intended: the replica meant to take over should be in the best tier and sized like the writer. Zones play no part in the choice.',
      },
      {
        key: 'no-replica',
        difficulty: 3,
        question:
          'An Aurora cluster consists of a single DB instance. When that instance failed, the database was unavailable for about eight minutes while Aurora created a new one. Which change shortens such an outage the most?',
        correct: 'Add an Aurora Replica in another Availability Zone, so that failover promotes it',
        wrong: [
          'Enable deletion protection on the cluster and on its only instance',
          'Increase the backup retention period of the cluster to 35 days',
          'Move the single instance to a larger instance class in the same zone',
        ],
        why: 'Aurora storage is already spread over three Availability Zones, but compute is not: with one instance, a failure means waiting for a new instance to be created. With a replica, Aurora promotes it and moves the cluster endpoint, typically in well under a minute. Deletion protection, backups and instance size do not provide a second instance to fail over to.',
      },
    ],
  ),
  ...selectFamily(
    'awso-high-availability-single-points',
    4,
    'Walk through the path of a request and mark every component that exists once, or in one Availability Zone only.',
    [
      {
        key: 'architecture-review',
        question:
          'An operator reviews the environment below for single points of failure. Which changes remove them?',
        code: plain(`VPC with public and private subnets in us-east-1a and us-east-1b
- Application Load Balancer in both public subnets
- Auto Scaling group: min 2, spread over both private subnets
- One NAT gateway in the public subnet of us-east-1a; both private route tables use it
- Amazon RDS for PostgreSQL: Single-AZ DB instance in us-east-1a
- Amazon EFS Regional file system with a mount target in each zone`),
        right: [
          'Create a NAT gateway in us-east-1b and route the private subnet of that zone to it',
          'Convert the RDS DB instance to a Multi-AZ deployment',
        ],
        wrong: [
          'Create a second Application Load Balancer in the same two subnets',
          'Convert the EFS file system to the One Zone file system type',
          'Enable termination protection for the instances of the group',
          'Create a read replica of the DB instance in us-east-1a',
        ],
        why: 'Two components live only in us-east-1a: the NAT gateway, on which outbound traffic from both zones depends, and the database. A NAT gateway per zone with zone-local routes, and a Multi-AZ database, remove them. The load balancer already has nodes in both zones, the Regional file system already stores data across zones (One Zone would add a weakness), termination protection does not help when a zone fails, and a replica in the same zone fails with it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-nat-zone',
    5,
    'Follow a packet from an instance in the healthy zone to the internet and note which zone each hop is in.',
    [
      {
        key: 'nat-in-failed-zone',
        question:
          'Availability Zone eu-west-1a is impaired. Instances in eu-west-1b still pass the load balancer health checks and serve pages, but every call they make to an external payment API times out. These calls worked yesterday, and no rule was changed. With the routes below, what is the cause?',
        code: plain(`Route table rtb-private-a   (subnet 10.20.10.0/24, eu-west-1a)
  10.20.0.0/16    local
  0.0.0.0/0       nat-0b4e2f8a61c9d3e57

Route table rtb-private-b   (subnet 10.20.20.0/24, eu-west-1b)
  10.20.0.0/16    local
  0.0.0.0/0       nat-0b4e2f8a61c9d3e57

NAT gateway nat-0b4e2f8a61c9d3e57: zonal, in public subnet 10.20.1.0/24 (eu-west-1a)`),
        correct:
          'Outbound traffic from eu-west-1b depends on a NAT gateway that sits in the impaired zone',
        wrong: [
          'The internet gateway of the VPC is located in eu-west-1a and failed with it',
          'The load balancer has stopped forwarding responses from the payment API',
          'The local route of the VPC cannot be used while one of its zones is impaired',
        ],
        why: 'A zonal NAT gateway lives in one Availability Zone. Both private route tables send internet-bound traffic to the gateway in eu-west-1a, so instances in the healthy zone lose outbound access when that zone fails, although inbound traffic through the load balancer still works. The remedy is a NAT gateway in each zone with each private subnet routed to its own, or a regional NAT gateway. An internet gateway is not tied to a zone, outbound calls do not pass the load balancer, and local routing is unaffected.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-group-zones',
    2,
    'A group can only place instances in the subnets it was given, and it tries to keep the zones even.',
    [
      {
        key: 'one-subnet',
        question:
          'During a zone outage every instance of the group below was lost at once, and replacements could not be launched until the zone recovered. Which change lets the group ride out the loss of one zone?',
        code: plain(`AutoScalingGroupName: portal-web
MinSize: 4   MaxSize: 12   DesiredCapacity: 4
VPCZoneIdentifier: subnet-07c2e9a14b5d8f360     (ap-southeast-2a)`),
        correct: 'Add subnets in other Availability Zones to the group',
        wrong: [
          'Raise the minimum size of the group from 4 to 8 instances',
          'Switch the health check type of the group to `ELB`',
          'Turn on scale-in protection for all four instances',
        ],
        why: 'A group launches instances only in the subnets listed for it. With a single subnet all capacity is in one Availability Zone, and nothing can be launched elsewhere when that zone fails. With subnets in several zones the group spreads instances evenly and replaces lost capacity in the zones that remain. More instances in the same zone, a different health check and scale-in protection all stay inside the failed zone.',
      },
      {
        key: 'rebalance-over-max',
        difficulty: 3,
        question:
          'A group with a maximum size of 10 runs 10 instances in two zones because the third zone had an outage. When that zone recovers, the operator briefly sees 11 instances and then 10 again, now spread over three zones. No scaling policy fired. What happened?',
        correct:
          'The group rebalanced across zones, launching new instances before terminating old ones',
        wrong: [
          'A scheduled action raised the maximum size of the group for a few minutes',
          'The load balancer launched a spare instance to test the recovered zone',
          'The health check grace period expired for the instances in the old zones',
        ],
        why: 'Amazon EC2 Auto Scaling keeps capacity even across the enabled Availability Zones. When a zone returns, it rebalances: it launches instances in the under-used zone first and then terminates instances elsewhere, and for this it may exceed the maximum size temporarily by a small margin. No schedule is involved, a load balancer never launches instances, and an expired grace period would not add one.',
      },
    ],
  ),
  ...selectFamily(
    'awso-high-availability-single-instance',
    3,
    'To survive the loss of a zone there must be a working copy somewhere else, and something that sends users to it.',
    [
      {
        key: 'stateless-web',
        question:
          'A stateless web application runs on one EC2 instance with an Elastic IP address. It must keep serving users without interruption when one Availability Zone fails. Which changes achieve this?',
        right: [
          'Run it in an Auto Scaling group with at least two instances in two zones',
          'Put an Application Load Balancer with subnets in both zones in front of it',
        ],
        wrong: [
          'Move it to a larger instance type with more network bandwidth',
          'Take an Amazon EBS snapshot of its root volume every hour',
          'Attach a second network interface in the same subnet to it',
          'Enable termination protection and detailed monitoring for it',
        ],
        why: 'Fault tolerance across zones needs running capacity in more than one zone and a front door that only sends requests to healthy targets: an Auto Scaling group across two zones behind a load balancer that spans both. A bigger instance, a second interface and termination protection all remain in one zone, and snapshots allow recovery later, which is not uninterrupted service.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-high-availability-efs',
    3,
    'Look at where the file system keeps its data and where the door to it (the mount target) is.',
    [
      {
        key: 'one-zone-file-system',
        question:
          'Web servers in two Availability Zones share uploads on an Amazon EFS file system of the One Zone type, created in zone A. During an outage of zone A the servers in zone B could not read or write uploads. Which change prevents this?',
        correct: 'Use a Regional file system with a mount target in each Availability Zone',
        wrong: [
          'Use a larger throughput setting for the existing One Zone file system',
          'Use a second mount target for the One Zone file system in zone B',
          'Use lifecycle management to move the uploads to a colder storage class',
        ],
        why: 'A One Zone file system stores its data in a single Availability Zone and has its one mount target there, so it is unavailable when that zone is. A Regional file system stores data redundantly across several zones and can have a mount target in each, so servers in the surviving zone carry on. Throughput and storage classes do not add zones, and a One Zone file system cannot have a mount target in another zone.',
      },
      {
        key: 'missing-mount-target',
        difficulty: 4,
        question:
          'After a group was extended to a third Availability Zone, instances in the new zone fail to mount a Regional Amazon EFS file system by its DNS name: the name does not resolve for them. Instances in the first two zones mount it normally. With the listing below, what is missing?',
        code: plain(`$ aws efs describe-mount-targets --file-system-id fs-0c3a9e17d2b46f805 \\
    --query "MountTargets[].[AvailabilityZoneName,LifeCycleState]"
[ ["ca-central-1a", "available"], ["ca-central-1b", "available"] ]

New instances: subnet in ca-central-1d`),
        correct: 'A mount target for the file system in the Availability Zone of the new instances',
        wrong: [
          'A copy of the file system, replicated to the new Availability Zone',
          'A larger provisioned throughput value for the three zones together',
          'An access point that maps the new instances to the root directory',
        ],
        why: 'Clients reach a file system through a mount target, a network interface in a subnet, and there is one per Availability Zone. The file system DNS name resolves to the mount target of the zone the client is in, so a zone without one has nothing to resolve to. Creating a mount target in ca-central-1d (with a security group that allows NFS) fixes it. The data of a Regional file system is already available in every zone of the Region, and throughput or access points do not provide connectivity.',
      },
    ],
  ),
  ...selectFamily(
    'awso-high-availability-elasticache',
    3,
    'A cache node that fails takes its memory with it unless another node already holds a copy and is allowed to take over.',
    [
      {
        key: 'single-node',
        question:
          'A session store on Amazon ElastiCache for Valkey consists of one node. When the node failed, all users were logged out and the application was down until a new node was ready. Which changes let the store survive a node or zone failure?',
        right: [
          'Add a replica node in a different Availability Zone from the primary',
          'Enable Multi-AZ with automatic failover for the replication group',
        ],
        wrong: [
          'Change the engine of the cluster from Valkey to Memcached',
          'Change the single node to a node type with more memory',
          'Add a second node in the same zone without replication',
          'Shorten the time to live of the session keys in the store',
        ],
        why: 'With a replica in another zone and Multi-AZ automatic failover, ElastiCache promotes the replica when the primary fails and keeps the primary endpoint, so the data and the service survive. Memcached has no replication or failover, a bigger node is still one node, an unreplicated second node holds different keys, and shorter lifetimes lose sessions even sooner.',
      },
    ],
  ),
];

// SOA-C03 2.3.1, 2.3.2, 2.3.3
const backupRestore: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-backup-restore-objectives',
    3,
    'One objective is about how much data may be lost, counted back from the failure. The other is about how long the service may be down, counted forward.',
    [
      {
        key: 'backup-interval',
        difficulty: 1,
        question:
          'A team decides to back up a file server every four hours instead of once a day. Which recovery objective does the backup interval directly limit?',
        correct: 'The recovery point objective: how much recent data can be lost at most',
        wrong: [
          'The recovery time objective: how long the restore is allowed to take',
          'The retention period: how long each backup is kept before deletion',
          'The availability target: the share of time the service is reachable',
        ],
        why: 'The recovery point objective (RPO) is the maximum acceptable age of the data that can be recovered. With a backup every four hours, at most four hours of changes are missing after a restore. How long the restore takes is the recovery time objective (RTO), which depends on the restore method and not on the interval. Retention and availability are different measures.',
      },
      {
        key: 'which-objective-missed',
        question:
          'A database is backed up by a snapshot every night at 01:00. Its objectives are an RPO of 24 hours and an RTO of 2 hours. It fails at 23:00, and restoring the last snapshot and redirecting the application takes 3 hours. Which objective was met?',
        correct: 'The RPO was met with 22 hours of lost data; the RTO was missed',
        wrong: [
          'The RTO was met with 3 hours of downtime; the RPO was missed',
          'Both objectives were met, because the restore finished the same night',
          'Neither objective was met, because the snapshot was almost a day old',
        ],
        why: 'The newest recovery point is from 01:00, so 22 hours of changes are lost, inside the 24 hours allowed by the RPO. The service was down for 3 hours, more than the RTO of 2 hours. To meet the RTO the restore must be faster (a standby, a smaller data set, a rehearsed procedure); more frequent backups would only improve the RPO.',
      },
      {
        key: 'dropped-table',
        difficulty: 5,
        question:
          'At 14:07 a faulty script drops a table in an Amazon RDS for MySQL instance that is Multi-AZ, has a read replica, automated backups with 7 days of retention, and a manual snapshot from last night. The data must come back as it was no more than 5 minutes before the mistake, within about an hour, at the lowest extra cost. Which method fits?',
        correct:
          'A point-in-time restore to 14:06 into a new DB instance, then copy the table back',
        wrong: [
          'A failover to the Multi-AZ standby, which still holds the table',
          'A promotion of the read replica, which then serves the old data',
          'A restore of the manual snapshot that was taken last night',
        ],
        why: 'Replication copies mistakes: the standby receives the drop synchronously and the replica moments later, so neither still has the table. The nightly snapshot does, but about 14 hours of changes would be lost. Automated backups keep transaction logs, so the instance can be restored to any second in the retention period, here just before 14:07, as a new instance from which the table is taken. It uses what is already paid for.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-backup-plan',
    2,
    'A plan says when to back up and how long to keep the result. A separate assignment says which resources, usually by a tag.',
    [
      {
        key: 'tag-selection',
        question:
          'An AWS Backup plan has the resource assignment below. Which resources does the plan back up?',
        code: json(`{
  "SelectionName": "daily-tagged",
  "IamRoleArn": "arn:aws:iam::123456789012:role/service-role/AWSBackupDefaultServiceRole",
  "ListOfTags": [
    {
      "ConditionType": "STRINGEQUALS",
      "ConditionKey": "backup",
      "ConditionValue": "daily"
    }
  ]
}`),
        correct:
          'Every supported resource with the tag `backup` = `daily`, including ones tagged later',
        wrong: [
          'Every supported resource in the account that the IAM role is able to read',
          'Only the resources that carried the tag on the day the plan was created',
          'Only Amazon EBS volumes, because tag selection is limited to volumes',
        ],
        why: 'A resource assignment by tag is evaluated each time the plan runs: whatever supported resource carries the tag at that moment is backed up, so new resources join by being tagged and leave by losing the tag. The role defines what AWS Backup is allowed to do, not what is selected, and tags work across the supported services, not only for volumes.',
      },
      {
        key: 'tag-case',
        difficulty: 3,
        question:
          'A plan selects resources with the tag key `backup` and the value `daily`. A new Amazon EBS volume has never been backed up, although the other volumes of the same application are. With the tags below, what is the reason?',
        code: plain(`$ aws ec2 describe-tags --filters "Name=resource-id,Values=vol-0d2f6a8c1e3b5974a"
  Key: Backup        Value: daily
  Key: Application   Value: payroll
  Key: Environment   Value: production`),
        correct:
          'The tag key `Backup` does not match `backup`, because tag keys are case sensitive',
        wrong: [
          'A volume is selected only after it has been attached for a full day',
          'A volume with more than two tags is skipped by tag-based selection',
          'The plan must be recreated before it can see any volume created later',
        ],
        why: 'Tag keys and values are case sensitive, so `Backup` and `backup` are different keys and the volume is not selected. Correcting the tag (or enforcing tag spelling with a tag policy) brings it into the plan at the next run. Selection does not depend on attachment time or the number of tags, and a plan picks up newly tagged resources by itself.',
      },
      {
        key: 'cold-storage-rule',
        difficulty: 4,
        question:
          'An operator tries to save the backup rule below and AWS Backup rejects the lifecycle. Which change makes the rule valid while keeping the move to cold storage after 30 days?',
        code: json(`{
  "RuleName": "monthly-archive",
  "TargetBackupVaultName": "archive-vault",
  "ScheduleExpression": "cron(0 3 1 * ? *)",
  "Lifecycle": {
    "MoveToColdStorageAfterDays": 30,
    "DeleteAfterDays": 60
  }
}`),
        correct: 'Set `DeleteAfterDays` to at least 120',
        wrong: [
          'Set `DeleteAfterDays` to at most 30',
          'Set `MoveToColdStorageAfterDays` to 60',
          'Set the schedule to run once every day',
        ],
        why: 'A recovery point moved to cold storage must stay there for at least 90 days, so the retention has to be at least 90 days longer than the transition: 30 plus 90 is 120. Deleting at 30 days leaves no time in cold storage, moving at 60 days changes the requirement and is still invalid with deletion at 60, and the schedule has nothing to do with the lifecycle check.',
      },
    ],
  ),
  ...selectFamily(
    'awso-backup-restore-plan-rule',
    2,
    'Think of what must be decided once for every backup the rule creates: when, where to, and for how long.',
    [
      {
        key: 'rule-contents',
        question: 'Which settings are part of a backup rule in an AWS Backup plan?',
        right: [
          'The schedule on which backups are started',
          'The backup vault that stores the recovery points',
        ],
        wrong: [
          'The IAM users who are allowed to start a restore',
          'The instance type that restored resources will use',
          'The CloudWatch alarm that pauses the plan on errors',
        ],
        why: 'A backup rule holds the schedule and backup window, the target vault, the lifecycle (transition to cold storage and retention) and optional copies to other Regions or accounts. Who may restore is governed by IAM and vault access policies, restore settings are chosen when a restore is started, and a plan has no alarm that pauses it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-vault-lock',
    3,
    'Ask who must be unable to delete a backup, and whether there is still time to change one’s mind.',
    [
      {
        key: 'compliance-mode',
        question:
          'A regulator requires that backups of financial records cannot be deleted or have their retention shortened by anyone for seven years, including administrators and the root user of the account. Which AWS Backup feature enforces this?',
        correct: 'AWS Backup Vault Lock in compliance mode on the vault that holds the backups',
        wrong: [
          'AWS Backup Vault Lock in governance mode on the vault that holds the backups',
          'A vault access policy that denies the delete action to every principal',
          'A backup rule with a retention of seven years and no cold storage',
        ],
        why: 'Vault Lock makes the recovery points in a vault write-once: they cannot be deleted before their retention ends, and retention cannot be shortened. In compliance mode, once the lock takes effect, nobody can remove or change it, not even the root user. Governance mode can be lifted by principals with the right IAM permissions, an access policy can be edited by an administrator, and a retention setting alone can be changed or bypassed by deleting recovery points.',
      },
      {
        key: 'cooling-off',
        difficulty: 4,
        question:
          'An operator applied the lock below yesterday and notices today that the minimum retention should have been 2555 days. Can the configuration still be corrected?',
        code: plain(`aws backup put-backup-vault-lock-configuration \\
  --backup-vault-name ledger-vault \\
  --changeable-for-days 3 \\
  --min-retention-days 365 \\
  --max-retention-days 3650`),
        correct: 'Yes: until the three days have passed, the lock can still be changed or removed',
        wrong: [
          'No: a lock with `--changeable-for-days` is immutable from the first second',
          'Yes: the root user can change a compliance lock at any time afterwards',
          'No: only AWS Support can alter a lock once the command has succeeded',
        ],
        why: '`--changeable-for-days` starts a cooling-off period, at least three days long, during which the lock configuration can be modified or deleted. When it ends, the vault is locked in compliance mode and the configuration is immutable for everyone, the root user included. Without that parameter the lock would be in governance mode. So the fix is possible today and impossible after the grace time.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-copies',
    2,
    'A backup kept only where the original lives shares its fate. Look for the setting that sends a copy somewhere else.',
    [
      {
        key: 'cross-region-copy',
        question:
          'Company policy says that every backup created by an AWS Backup plan in eu-west-1 must also exist in eu-central-1, without manual steps. How is this configured?',
        correct:
          'Add a copy action to the backup rule with a vault in eu-central-1 as the destination',
        wrong: [
          'Add an S3 replication rule to the bucket in which the backup vault keeps its data',
          'Add a second resource assignment that selects the resources of eu-central-1',
          'Add a vault lock to the vault, which mirrors it to the paired Region',
        ],
        why: 'A backup rule can copy each recovery point it creates to a vault in another Region (or another account) as part of the plan. A backup vault is not a bucket that the customer can configure replication on, a resource assignment chooses what is backed up and not where copies go, and Vault Lock protects against deletion and copies nothing.',
      },
    ],
  ),
  ...selectFamily(
    'awso-backup-restore-cross-account',
    4,
    'A copy into another account needs two kinds of agreement: at the level of the organization, and at the door of the vault that receives it.',
    [
      {
        key: 'copy-job-fails',
        question:
          'A backup rule should copy recovery points from a workload account to a vault in a dedicated backup account. Every copy job fails with an access error. Which conditions must be in place for cross-account copies?',
        right: [
          'Both accounts belong to the same organization, with cross-account backup enabled in it',
          'The access policy of the destination vault allows the source account to copy into it',
        ],
        wrong: [
          'The destination vault has the same name as the vault in the source account',
          'The two accounts are connected by a VPC peering connection for the copy traffic',
          'The destination is the default backup vault of the dedicated backup account',
          'The recovery points are unencrypted before they leave the source account',
        ],
        why: 'Cross-account copy works between accounts of one AWS Organizations organization after the feature is turned on in the management account, and the destination vault needs an access policy that permits `backup:CopyIntoBackupVault` from the source. Vault names are free, no network path between VPCs is involved, the default vault cannot be a cross-account destination, and backups stay encrypted (which is why the KMS keys involved must be shared as well).',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-s3-backup',
    3,
    'AWS Backup protects a bucket by its object versions. Check what the bucket must have before a backup can start.',
    [
      {
        key: 'versioning-required',
        question:
          'A plan backs up Amazon EBS volumes and an Amazon S3 bucket with the same tag. The volume backups complete, while every backup job for the bucket fails immediately with a message about the bucket configuration. The backup role has the permissions for S3 backups. What should the operator check first?',
        correct: 'Whether S3 Versioning is enabled on the bucket',
        wrong: [
          'Whether the bucket has a lifecycle rule for old objects',
          'Whether the bucket is in the same zone as the volumes',
          'Whether the bucket contains fewer than a million objects',
        ],
        why: 'AWS Backup for Amazon S3 requires S3 Versioning on the bucket, because backups are built from object versions; without it the job fails at once. Lifecycle rules are optional (though sensible for old versions), a bucket is a Regional resource with no zone, and there is no such object limit that would explain an immediate failure.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-dlm',
    2,
    'For block storage alone there is a scheduler built into the EBS side of Amazon EC2.',
    [
      {
        key: 'snapshot-policy',
        question:
          'An operator only needs snapshots of the Amazon EBS volumes tagged `tier` = `db`, every 12 hours, keeping the newest 14 of each. Other services are not involved. Which tool automates creation and deletion with the least setup?',
        correct: 'An Amazon Data Lifecycle Manager snapshot policy that targets the tag',
        wrong: [
          'A cron job on one instance that calls the snapshot API for each volume',
          'An S3 Lifecycle rule on the bucket in which the snapshots are stored',
          'An increase of the automated backup retention of the volumes to 14 days',
        ],
        why: 'Amazon Data Lifecycle Manager creates, retains and deletes EBS snapshots (and EBS-backed AMIs) on a schedule for resources selected by tags, with retention by count or age. A cron job is something to host, secure and monitor, snapshots are not in a bucket the customer can attach lifecycle rules to, and EBS volumes have no automated backup retention setting; that is an RDS concept.',
      },
    ],
  ),
  ...selectFamily(
    'awso-backup-restore-ebs-snapshot-facts',
    3,
    'A snapshot stores only what changed since the one before, yet each snapshot must be usable alone. Hold on to both halves.',
    [
      {
        key: 'statements',
        question: 'Which statements about Amazon EBS snapshots are correct?',
        right: [
          'A snapshot saves only the blocks that changed since the previous snapshot',
          'Deleting an older snapshot leaves newer snapshots of the volume fully restorable',
        ],
        wrong: [
          'A snapshot is kept in the Availability Zone of its volume and is lost with it',
          'A copy of an encrypted snapshot can be made unencrypted when it is created',
          'A volume created from a snapshot is unusable until all its blocks are loaded',
        ],
        why: 'Snapshots are incremental, and EBS keeps every block that a remaining snapshot still needs, so deleting an older one never breaks a newer one. They are stored redundantly in the Region, not in one zone. Encryption can be added during a copy but never removed. A volume restored from a snapshot can be used at once; blocks are fetched on first access, which is slower until the volume is initialized.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-ebs-restore',
    3,
    'Separate two questions: is the snapshot still there to restore from, and how fast is the volume that comes out of it?',
    [
      {
        key: 'recycle-bin',
        question:
          'An operator deleted the wrong EBS snapshot yesterday. The account has had the Recycle Bin retention rule below for months. What can the operator do?',
        code: plain(`Recycle Bin retention rule
  Resource type:     EBS snapshots
  Applies to:        all snapshots in the Region
  Retention period:  7 days`),
        correct:
          'Restore the snapshot from the Recycle Bin, where it is kept for 7 days after deletion',
        wrong: [
          'Ask AWS Support to undelete the snapshot from the Region archive',
          'Recreate the snapshot from the newer snapshots of the same volume',
          'Nothing: a deleted snapshot is removed from the Region immediately',
        ],
        why: 'When a retention rule covers a snapshot at the moment it is deleted, the snapshot goes to the Recycle Bin and can be restored unchanged until the retention period ends. The rule has to exist before the deletion; creating one afterwards rescues nothing. Newer snapshots describe later states of the volume, and there is no archive that support can restore from.',
      },
      {
        key: 'slow-first-read',
        difficulty: 4,
        question:
          'During recovery drills a database volume is created from a snapshot in us-east-1b. The volume is available within seconds, but the database is very slow for the first hour, with high read latency on blocks that are touched for the first time. The drill must show full performance from the start. Which setting achieves this?',
        correct: 'Enable fast snapshot restore for that snapshot in us-east-1b',
        wrong: [
          'Enable EBS encryption by default for the Region of the drill',
          'Copy the snapshot to a second Region before restoring it',
          'Raise the snapshot retention count in the lifecycle policy',
        ],
        why: 'A volume restored from a snapshot loads each block from snapshot storage the first time it is read, which causes the latency. Fast snapshot restore, enabled per snapshot and per Availability Zone, creates volumes that are fully initialized and deliver their provisioned performance at once (the alternative is to read every block once before use). Encryption, copies and retention do not change how blocks are loaded.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-rds-pitr',
    3,
    'A restore of an RDS database never rewinds the instance you have. Ask what it produces, and how far forward and back it can reach.',
    [
      {
        key: 'creates-new-instance',
        difficulty: 2,
        question:
          'An operator runs the command below to undo a faulty data migration on `orders-db`. What is the result?',
        code: plain(`aws rds restore-db-instance-to-point-in-time \\
  --source-db-instance-identifier orders-db \\
  --target-db-instance-identifier orders-db-restored \\
  --restore-time 2026-11-18T09:40:00Z`),
        correct:
          'A new DB instance `orders-db-restored` with the data as of 09:40 and its own endpoint',
        wrong: [
          'The existing instance `orders-db` is rewound in place to its state at 09:40',
          'A manual snapshot named `orders-db-restored` with the data as of 09:40',
          'A read replica `orders-db-restored` that keeps following `orders-db`',
        ],
        why: 'A point-in-time restore always creates a new DB instance from the automated backups and transaction logs; the source instance keeps running unchanged. The new instance has a new endpoint, so the application must be pointed at it (or the instances renamed). It is neither a snapshot nor a replica, and RDS has no in-place rewind for DB instances.',
      },
      {
        key: 'retention-too-short',
        question:
          'A data error from nine days ago has just been discovered. The operator wants a point-in-time restore of the RDS instance below to the day before the error, but that time cannot be selected. Why?',
        code: plain(`DBInstanceIdentifier:    crm-db
BackupRetentionPeriod:   7
LatestRestorableTime:    2026-12-14T10:55:00Z
Manual snapshots:        none`),
        correct: 'Automated backups reach back only 7 days, the backup retention period',
        wrong: [
          'A point-in-time restore is offered only for the last 24 hours',
          'A point-in-time restore needs at least one manual snapshot',
          'The instance must be stopped before older times can be chosen',
        ],
        why: 'Point-in-time restore works within the backup retention period: RDS keeps daily backups and transaction logs for that many days (up to 35) and discards older ones. With 7 days, a time nine days back is gone, and no manual snapshot exists to fall back on. The fix for the future is a longer retention period or periodic manual snapshots, which are kept until deleted.',
      },
      {
        key: 'latest-restorable',
        question:
          'The storage of an RDS instance is corrupted at 10:42. The operator checks the instance and sees the value below. What does it mean for the restore?',
        code: plain(`LatestRestorableTime: 2026-12-14T10:38:00Z`),
        correct:
          'The newest state that can be restored is from 10:38, so about four minutes of changes are lost',
        wrong: [
          'The restore must be started before 10:38 on the next day, or the backups expire',
          'The newest automated snapshot was taken at 10:38, and logs after it are replayed',
          'The restored instance becomes available at 10:38 on the following day',
        ],
        why: 'RDS uploads transaction logs to backup storage every five minutes, and the latest restorable time is the most recent moment those logs cover, typically within the last five minutes. A restore can go up to that point and no further, which here means roughly four minutes of lost changes: the achievable recovery point. It is not a deadline, a snapshot time, or an estimate of when the restore finishes.',
      },
    ],
  ),
  ...selectFamily(
    'awso-backup-restore-after-pitr',
    4,
    'The restore hands over a second database next to the first. Think about what the application and the new instance still lack.',
    [
      {
        key: 'finish-the-restore',
        question:
          'A point-in-time restore of `billing-db` has produced the new instance `billing-db-pitr`. The application still shows the damaged data. Which steps remain for the operator?',
        right: [
          'Point the application at the endpoint of the new instance, or rename the two instances',
          'Verify that the new instance has the intended security group and parameter group',
        ],
        wrong: [
          'Wait until RDS swaps the restored data into the original instance',
          'Promote the new instance so that it starts to accept write requests',
          'Delete the automated backups of the original to activate the restore',
          'Reboot the original instance so that it reads the restored data',
        ],
        why: 'The restored instance is independent and writable from the start, but nothing connects the application to it: either the connection string changes or the instances are renamed so that the new one takes the old name. Settings such as the security group and parameter group should be checked, because a restore uses defaults unless they are specified. RDS never merges data back into the source, promotion is for replicas, and deleting backups or rebooting restores nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-rds-deletion',
    3,
    'Two kinds of backup behave differently when their database goes away: one belongs to the instance, the other to the account.',
    [
      {
        key: 'what-survives',
        question:
          'A test RDS instance was deleted with the options shown. A week later someone needs its data. Which backups still exist?',
        code: plain(`Delete DB instance: reports-test
  Create final snapshot:        No
  Retain automated backups:     No

Before deletion
  Automated backups:  7 days of retention
  Manual snapshots:   reports-test-before-upgrade (taken 3 weeks ago)`),
        correct: 'Only the manual snapshot from three weeks ago',
        wrong: [
          'The automated backups, for the rest of their 7 days',
          'A final snapshot that RDS always takes at deletion',
          'Nothing: all backups are deleted with the instance',
        ],
        why: 'Automated backups belong to the instance and are removed with it unless "retain automated backups" is chosen. A final snapshot is taken only when requested. Manual snapshots are independent of the instance and stay until someone deletes them, so the three-week-old snapshot is the only way back, as a restore to a new instance.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-backtrack',
    3,
    'Most restores build a second database. One Aurora feature moves the existing cluster back along its own timeline.',
    [
      {
        key: 'rewind-in-place',
        question:
          'Fifteen minutes ago a wrong `UPDATE` changed every row of a table in an Aurora MySQL cluster. The cluster was created with a backtrack window of 24 hours. Which action undoes the change fastest?',
        correct: 'Backtrack the cluster to a time just before the statement ran',
        wrong: [
          'Restore the cluster to that time, which creates a new cluster',
          'Fail over to an Aurora Replica that has not applied the change',
          'Restore the most recent automated snapshot of the cluster',
        ],
        why: 'Backtrack rewinds an existing Aurora MySQL cluster in place to an earlier time within its backtrack window, in minutes and without a new cluster or endpoint. It must have been enabled when the cluster was created or restored. A point-in-time restore also works but builds a new cluster and takes longer, replicas share the storage of the writer and so have the change too, and a snapshot is older and slower.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-dynamodb',
    2,
    'Continuous backups let a table be rebuilt as of a chosen second, but only as a second table.',
    [
      {
        key: 'pitr-new-table',
        question:
          'A bug deleted thousands of items from the DynamoDB table `sessions` two hours ago. Point-in-time recovery is enabled for the table. How does the operator get the data back?',
        correct:
          'Restore the table to a time before the bug into a new table, then use or copy from it',
        wrong: [
          'Rewind the table `sessions` in place to the time before the bug',
          'Read the deleted items again with strongly consistent reads',
          'Remove the delete markers that DynamoDB placed on the items',
        ],
        why: 'Point-in-time recovery keeps continuous backups and can restore a table to any second in its recovery period, always as a new table with a new name. The operator then switches the application to it or copies the missing items back. There is no in-place rewind, consistency settings cannot bring back deleted items, and delete markers are an Amazon S3 versioning concept.',
      },
    ],
  ),
  ...selectFamily(
    'awso-backup-restore-dynamodb-restored-table',
    4,
    'A restore brings back the data and the shape of the table. Ask which settings live around the table and not in it.',
    [
      {
        key: 'set-up-again',
        question:
          'A DynamoDB table has been restored to a new table with point-in-time recovery, and the application will switch to it. Which settings does the operator have to configure again on the new table?',
        right: [
          'The auto scaling policies for its read and write capacity',
          'The Time to Live setting and the stream settings',
        ],
        wrong: [
          'The partition key and sort key of the table',
          'The global secondary indexes of the source table',
          'The items as they were at the chosen restore time',
        ],
        why: 'A restore recreates the data, the key schema and, by default, the indexes of the source. Settings attached to the table from outside are not carried over: auto scaling policies, IAM policies, CloudWatch alarms, tags, stream settings, Time to Live and point-in-time recovery itself. An operator who forgets them gets a table that no longer scales, expires items or feeds its stream consumers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-s3-versioning',
    3,
    'In a versioned bucket nothing is overwritten or removed by an ordinary request: a new version, or a marker, goes on top.',
    [
      {
        key: 'delete-marker',
        difficulty: 2,
        question:
          'A user reports that `contracts/2026/acme.pdf` has disappeared from a versioned bucket. The operator sees the listing below. How is the file made visible again?',
        code: plain(`$ aws s3api list-object-versions --bucket legal-docs --prefix contracts/2026/acme.pdf
DeleteMarkers:
  Key: contracts/2026/acme.pdf   VersionId: Xq2f...m1   IsLatest: true    LastModified: 2026-12-02T08:14:07Z
Versions:
  Key: contracts/2026/acme.pdf   VersionId: 7Lp9...c4   IsLatest: false   LastModified: 2026-11-20T16:02:44Z`),
        correct: 'Delete the delete marker by specifying its version ID',
        wrong: [
          'Delete the object once more without specifying a version ID',
          'Suspend versioning on the bucket and list the objects again',
          'Delete the older version by specifying its version ID',
        ],
        why: 'A delete without a version ID does not remove data in a versioned bucket; it adds a delete marker as the newest version, which makes the object look gone. Removing that marker (a delete request that names the version ID of the marker) makes the previous version current again. Another plain delete adds a second marker, suspending versioning changes nothing that exists, and deleting the older version would destroy the only copy of the file.',
      },
      {
        key: 'restore-overwritten',
        question:
          'An automated job overwrote `config/app.json` in a versioned bucket with a broken file an hour ago. The previous version is still listed. The file must be correct again, and the history of what happened should be kept. What should the operator do?',
        correct: 'Copy the previous version onto the same key, which makes it the newest version',
        wrong: [
          'Suspend versioning, so that the previous version becomes the current one',
          'Delete the object without a version ID, which reveals the previous version',
          'Enable MFA delete, which rolls the key back to its last approved version',
        ],
        why: 'Copying an earlier version to the same key creates a new current version with the good content and leaves both the broken version and the original in the history. Permanently deleting the broken version by its ID would also restore the old content but erases the evidence. Suspending versioning does not reorder versions, a plain delete hides the object behind a delete marker, and MFA delete is a protection for deletions, not a rollback.',
      },
      {
        key: 'lifecycle-noncurrent',
        question:
          'Storage costs of a versioned bucket keep growing because files are overwritten daily. The operator adds the lifecycle rule below. What does the rule do?',
        code: json(`{
  "Rules": [
    {
      "ID": "trim-old-versions",
      "Status": "Enabled",
      "Filter": {},
      "NoncurrentVersionExpiration": { "NoncurrentDays": 30 }
    }
  ]
}`),
        correct:
          'It permanently deletes each version 30 days after a newer version has replaced it',
        wrong: [
          'It permanently deletes every object 30 days after the object was created',
          'It moves each current version to a colder storage class after 30 days',
          'It suspends versioning for objects that were not changed for 30 days',
        ],
        why: 'A noncurrent version is one that has been replaced by a newer version or a delete marker. `NoncurrentVersionExpiration` removes such versions for good once they have been noncurrent for the given number of days; current versions are untouched. Expiring current objects would be an `Expiration` action, moving them is a transition, and a lifecycle rule never changes the versioning state of a bucket.',
      },
      {
        key: 'suspended-gap',
        difficulty: 5,
        question:
          'Versioning on a bucket was enabled last year and suspended on 1 November. The file `rates.csv` was uploaded in October, and overwritten on 10 November and again on 20 November. On 25 November the operator is asked for the contents of all three uploads. Which can still be retrieved?',
        correct: 'The October upload and the upload of 20 November, but not that of 10 November',
        wrong: [
          'All three uploads, because suspending versioning keeps creating versions',
          'Only the upload of 20 November, because suspension removed older versions',
          'The uploads of 10 and 20 November, but not the one from October',
        ],
        why: 'Versions written while versioning was enabled keep their version IDs and stay in the bucket after suspension. While versioning is suspended, each upload is stored with the version ID `null` and replaces the existing `null` version, so the upload of 20 November overwrote that of 10 November for good. The October version, created under versioning, is still there as a noncurrent version.',
      },
      {
        key: 'version-delete-and-replica',
        difficulty: 5,
        question:
          'A versioned bucket replicates to a bucket in another Region with a current replication rule that also replicates delete markers. Someone permanently deletes a version of `ledger/2026-10.parquet` in the source bucket by specifying its version ID. Where can that version still be found?',
        correct:
          'In the destination bucket, because deletions of specific versions are not replicated',
        wrong: [
          'In the source bucket, behind a delete marker that can be removed again',
          'Nowhere, because the replication rule deleted the version in both buckets',
          'In the source bucket, in the noncurrent versions, for another 30 days',
        ],
        why: 'A delete request that names a version ID removes that version permanently from the source and creates no delete marker. S3 Replication never replicates such version-specific deletions, precisely so that a malicious or mistaken deletion cannot propagate; only delete markers from plain deletes can be replicated, when that is enabled. The version therefore still exists in the destination bucket and can be copied back.',
      },
    ],
  ),
  ...selectFamily(
    'awso-backup-restore-mfa-delete',
    3,
    'This protection is about destroying history. Ask who may switch it on, and which requests it then guards.',
    [
      {
        key: 'statements',
        question:
          'A security team wants MFA delete on a versioned bucket that holds audit records. Which statements about MFA delete are correct?',
        right: [
          'Only the root user of the account that owns the bucket can enable it',
          'It demands an MFA code to delete an object version permanently',
        ],
        wrong: [
          'It can be enabled in the S3 console by any administrator',
          'It demands an MFA code for every upload to the bucket',
          'It demands an MFA code for a delete that adds a delete marker',
        ],
        why: 'MFA delete is enabled by the bucket owner, signed in as the root user, through the CLI or API; the console cannot do it. Once on, an MFA code is required to permanently delete a version and to change the versioning state of the bucket. Uploads and ordinary deletes, which only add a delete marker and destroy nothing, need no code.',
      },
    ],
  ),
  ...selectFamily(
    'awso-backup-restore-s3-replication',
    3,
    'Replication copies versions from one bucket to another on behalf of the owner. Both of those words point at a requirement.',
    [
      {
        key: 'requirements',
        question:
          'An operator sets up S3 Replication from a bucket to a bucket in another Region. Which requirements must be met?',
        right: [
          'Versioning is enabled on the source bucket and on the destination bucket',
          'Amazon S3 has an IAM role that lets it read the source and write the destination',
        ],
        wrong: [
          'The destination bucket is empty when the replication rule is created',
          'MFA delete is enabled on the source bucket and on the destination bucket',
          'The two buckets have the same name with a different Region suffix',
        ],
        why: 'Replication works on object versions, so both buckets need versioning, and S3 performs the copies with an IAM role that it assumes, which must allow reading from the source and replicating into the destination. The destination may already contain objects, MFA delete is unrelated, and bucket names are independent.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-s3-replication-gap',
    4,
    'A replication rule looks forward from the moment it is switched on.',
    [
      {
        key: 'existing-objects',
        question:
          'A replication rule from `media-prod` to a bucket in a second Region was enabled a week ago. New uploads appear in the destination within minutes, but the two million objects that were already in `media-prod` are missing there. Versioning and permissions are correct. How are the older objects replicated?',
        correct: 'Run an S3 Batch Replication job for the existing objects',
        wrong: [
          'Disable the rule and enable it again to restart replication',
          'Enable S3 Replication Time Control on the replication rule',
          'Wait: older objects are replicated after the new ones are done',
        ],
        why: 'Live replication applies to objects written after the rule is in place. Objects that existed before are not picked up by themselves, however long one waits; S3 Batch Replication is the feature that replicates existing objects (and ones that failed earlier). Toggling the rule changes nothing for old objects, and Replication Time Control bounds the delay for new objects only.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-fsx',
    2,
    'One feature lets a user go back to an earlier state of a file on the same file system. The other keeps a copy outside it.',
    [
      {
        key: 'previous-versions',
        question:
          'Users of a share on Amazon FSx for Windows File Server often overwrite documents by mistake and ask the operations team to restore yesterday’s state. Which feature lets users restore earlier versions of their files themselves?',
        correct: 'Shadow copies, which users reach through the Previous Versions tab of a file',
        wrong: [
          'S3 Versioning, which is enabled on the bucket underneath the file share',
          'Vault Lock, which keeps earlier versions of each file in a locked vault',
          'Automatic daily backups, which users can mount as a second drive letter',
        ],
        why: 'FSx for Windows File Server supports shadow copies: point-in-time snapshots of the file system, taken on a schedule, from which users restore files or folders in Windows File Explorer. They are off until configured. There is no customer-visible bucket under a share, Vault Lock protects AWS Backup recovery points, and a backup is restored by an administrator as a new file system.',
      },
      {
        key: 'shadow-copies-not-backup',
        difficulty: 4,
        question:
          'A team disabled the automatic daily backups of its FSx for Windows File Server file system, arguing that the shadow copies taken every four hours are enough. Then the file system was deleted by mistake. What is the state of the data?',
        correct:
          'Lost: shadow copies are stored on the file system itself and were deleted with it',
        wrong: [
          'Recoverable: shadow copies are stored in a backup vault of the account',
          'Recoverable: a deleted file system stays in the Recycle Bin for 7 days',
          'Recoverable: shadow copies are replicated to the standby file server',
        ],
        why: 'Shadow copies live inside the file system and use its storage, so they vanish with it; they protect against changes to files, not against the loss of the file system. Backups are stored separately and can be restored to a new file system, which is why the two are used together. FSx file systems are not covered by a Recycle Bin, and a standby file server belongs to the same file system.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-backup-restore-restore-testing',
    1,
    'A backup that has never been restored is only a hope. Look for the feature that restores on a schedule.',
    [
      {
        key: 'prove-restorable',
        question:
          'An auditor asks for regular proof that backups in AWS Backup can actually be restored. Which AWS Backup feature restores recovery points on a schedule and then removes the restored resources?',
        correct: 'Restore testing, configured with a restore testing plan',
        wrong: [
          'Vault Lock, configured in compliance mode',
          'A copy action, configured in a backup rule',
          'A resource assignment, configured by tags',
        ],
        why: 'A restore testing plan periodically restores selected recovery points, optionally lets a validation step check the result, and deletes the restored resources afterwards, which produces evidence that restores work and how long they take. Vault Lock prevents deletion, a copy action duplicates recovery points, and a resource assignment selects what is backed up.',
      },
    ],
  ),
];

// SOA-C03 2.3.4
const disasterRecovery: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-disaster-recovery-objectives',
    3,
    'Put the events on a timeline. Data loss is measured backwards from the disaster, downtime forwards from it.',
    [
      {
        key: 'rto-definition',
        difficulty: 1,
        question:
          'A disaster recovery plan states: "After a Regional outage, the booking service must be available again within four hours." Which objective does this sentence define?',
        correct: 'The recovery time objective (RTO)',
        wrong: [
          'The recovery point objective (RPO)',
          'The backup retention period',
          'The replication lag threshold',
        ],
        why: 'The recovery time objective is the longest acceptable delay between the interruption of a service and its restoration, here four hours. The recovery point objective would be stated as an amount of data, measured in time, that may be lost. Retention says how long backups are kept, and replication lag is a measurement, not an objective of the plan.',
      },
      {
        key: 'drill-report',
        question:
          'The plan for a workload sets an RTO of 60 minutes and an RPO of 15 minutes. The report of a failover exercise is shown. How did the exercise turn out?',
        code: plain(`Failover exercise, payments workload
  09:00  Primary Region declared unavailable (simulated)
  08:52  Timestamp of the last transaction present in the recovery Region
  09:35  Database in the recovery Region promoted
  10:10  First successful customer request served from the recovery Region`),
        correct: 'The RPO was met with 8 minutes of data loss; the RTO was missed with 70 minutes',
        wrong: [
          'The RTO was met with 35 minutes of downtime; the RPO was missed with 70 minutes',
          'Both objectives were met, because the database was promoted within 60 minutes',
          'Both objectives were missed, because customers waited longer than 15 minutes',
        ],
        why: 'Data loss is the gap between the last transaction that reached the recovery Region (08:52) and the disaster (09:00): 8 minutes, within the RPO of 15. Recovery time runs from the disaster until the service works for customers again (10:10): 70 minutes, beyond the RTO of 60. Promoting the database is only one step; the clock stops when users are served.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-strategy-recognition',
    2,
    'Look at the recovery Region on an ordinary day: is only data there, is anything running, and could it answer a request right now?',
    [
      {
        key: 'pilot-light',
        difficulty: 1,
        question:
          'On a normal day the recovery Region of a workload looks as described below. Which disaster recovery strategy is this?',
        code: plain(`Recovery Region, normal operation
- Database: read replica of the production database, running and replicating
- Machine images and launch templates: copied and up to date
- Network, load balancer, security groups: deployed
- Application servers: none running`),
        correct: 'Pilot light',
        wrong: ['Backup and restore', 'Warm standby', 'Multi-site active/active'],
        why: 'In a pilot light the data is kept live in the recovery Region and the core infrastructure is in place, but the application servers are switched off or not yet launched, so nothing can serve requests until they are started. Backup and restore would have only backups there, a warm standby would already run a small but working copy of the application, and active/active would serve live traffic.',
      },
      {
        key: 'warm-standby',
        question:
          'A workload runs 20 application instances in its primary Region. In the recovery Region the same stack is deployed and running with 2 instances behind a load balancer and a replicated database; it receives no customer traffic but would answer correctly. Which strategy is this?',
        correct: 'Warm standby',
        wrong: ['Pilot light', 'Backup and restore', 'Multi-site active/active'],
        why: 'A warm standby is a scaled-down but fully functional copy of the workload that is always running in the recovery Region. It can take traffic at once, at reduced capacity, and is scaled up during failover. A pilot light has no running application tier, backup and restore has only backups, and in active/active both Regions serve customers all the time.',
      },
      {
        key: 'zero-desired',
        difficulty: 4,
        question:
          'A team calls its setup a warm standby. An operator reads the state of the recovery Region below. Why is that label wrong, and what follows for the runbook?',
        code: plain(`Recovery Region
  Aurora secondary cluster:   1 reader instance, replication lag under 1 second
  Application Load Balancer:  active, target group has 0 registered targets
  Auto Scaling group:         MinSize 0, DesiredCapacity 0, MaxSize 30`),
        correct:
          'Nothing can serve a request yet, so it is a pilot light, and the runbook must launch the fleet first',
        wrong: [
          'The database is only readable, so it is backup and restore, and the runbook must restore a snapshot',
          'The load balancer is active, so it is active/active, and the runbook needs no steps besides DNS',
          'The maximum size is 30, so it is a warm standby after all, and traffic can be switched at once',
        ],
        why: 'The dividing line between the two strategies is whether the recovery Region can handle requests without further action. With a desired capacity of 0 there are no application servers, so this is a pilot light: the failover has to start instances and wait until they are healthy before traffic is moved, which adds to the recovery time. A live replica is far more than backups, an idle load balancer serves nobody, and a maximum size is only a limit.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-strategy-order',
    2,
    'The more that is already running in the recovery Region, the faster the recovery and the higher the bill.',
    [
      {
        key: 'cost-order',
        question:
          'Which list orders the four disaster recovery strategies from the lowest ongoing cost (and slowest recovery) to the highest ongoing cost (and fastest recovery)?',
        correct: 'Backup and restore, pilot light, warm standby, multi-site active/active',
        wrong: [
          'Pilot light, backup and restore, warm standby, multi-site active/active',
          'Backup and restore, warm standby, pilot light, multi-site active/active',
          'Multi-site active/active, warm standby, pilot light, backup and restore',
        ],
        why: 'Backup and restore keeps only backups and rebuilds everything, so it is cheapest and takes hours. A pilot light adds live data and core infrastructure, a warm standby adds a small running copy of the application, and active/active runs full capacity in more than one Region. Each step shortens recovery and raises the cost of normal operation.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-strategy-match',
    3,
    'Start from the objectives: hours, tens of minutes, minutes, or no noticeable interruption. Then take the cheapest strategy that still meets them.',
    [
      {
        key: 'hours-acceptable',
        difficulty: 2,
        question:
          'An internal documentation site may be unavailable for up to 24 hours after a Regional disaster and may lose up to a day of edits. The business wants the lowest cost. Which strategy matches these objectives?',
        correct: 'Backup and restore, with backups copied to the recovery Region',
        wrong: [
          'Pilot light, with a database replica in the recovery Region',
          'Warm standby, with a small copy of the site always running',
          'Multi-site active/active, with both Regions serving readers',
        ],
        why: 'Objectives measured in many hours are met by restoring from backups that were copied to another Region and rebuilding the infrastructure from templates, which costs little while nothing is wrong. The other strategies would meet the objectives too, but pay continuously for replicas or running capacity that these objectives do not require.',
      },
      {
        key: 'minutes-reduced-capacity',
        question:
          'An order system has an RTO of 10 minutes and an RPO of 1 minute. During a disaster it is acceptable to serve customers more slowly for a short while, and the business will not pay for a second full-size environment. Which strategy matches?',
        correct: 'Warm standby, scaled up to full size as part of the failover',
        wrong: [
          'Backup and restore, with backups taken every minute',
          'Pilot light, with servers launched during the failover',
          'Multi-site active/active, with full capacity in two Regions',
        ],
        why: 'A warm standby already runs a working, smaller copy with replicated data, so traffic can move within minutes and capacity grows afterwards. A pilot light must first launch and warm its application tier, which typically takes tens of minutes, and restoring from backups takes hours whatever the backup interval. Active/active meets the objectives but is exactly the full second environment the business declined.',
      },
      {
        key: 'no-interruption',
        question:
          'A payment API must continue without a noticeable interruption if a Region fails, and customers on two continents should each be served from a nearby Region in normal operation. Cost is secondary. Which strategy matches?',
        correct: 'Multi-site active/active',
        wrong: ['Warm standby', 'Pilot light', 'Backup and restore'],
        why: 'In an active/active design the workload runs at full capacity in more than one Region and all of them serve traffic all the time, so the loss of one Region only removes one of the serving sites. Every other strategy has a recovery Region that takes no customer traffic in normal operation and needs a failover, however quick, before it does.',
      },
    ],
  ),
  ...selectFamily(
    'awso-disaster-recovery-pilot-light-contents',
    3,
    'A pilot light keeps alive what cannot be recreated quickly and leaves switched off what can be started on demand.',
    [
      {
        key: 'what-exists',
        question:
          'A workload uses the pilot light strategy. What must already exist in the recovery Region before a disaster?',
        right: [
          'A continuously replicated copy of the production database',
          'Current machine images and templates from which the servers can be launched',
        ],
        wrong: [
          'An application fleet of the same size as the one in production',
          'A small application fleet that already answers a share of live requests',
          'Nothing besides backups, since everything is restored after the disaster',
        ],
        why: 'Pilot light means the data is live (replicated) and everything needed to start the application is prepared: images, launch templates, infrastructure as code and the core network. Running application servers are what distinguishes a warm standby (a small fleet) and active/active (a full, serving fleet), and having only backups is the backup and restore strategy.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-backup-restore-runbook',
    4,
    'Read the runbook as if the primary Region were already gone. Which step reaches for something that only exists there?',
    [
      {
        key: 'backups-in-one-region',
        difficulty: 3,
        question:
          'A team reviews its backup and restore plan for the loss of eu-west-1. The first step of the runbook is shown. What is missing from the preparation?',
        code: plain(`Runbook step 1
  In the recovery Region (eu-central-1), open AWS Backup and restore the latest
  recovery points of the database and the volumes.

Current setup
  Backup plan in eu-west-1, daily, vault "prod-vault" in eu-west-1, no copy actions`),
        correct: 'Copies of the recovery points in a vault in the recovery Region',
        wrong: [
          'A second backup plan with the same name in the recovery Region',
          'A Vault Lock in compliance mode on the vault in eu-west-1',
          'A shorter backup interval for the plan in eu-west-1',
        ],
        why: 'Recovery points live in the vault and Region where they were created. If eu-west-1 is lost, so is access to its vault, and there is nothing to restore in eu-central-1. A copy action in the backup rule that sends each recovery point to a vault in the recovery Region is the missing preparation. An empty plan in the other Region, a lock, or more frequent backups all leave the data in the lost Region.',
      },
      {
        key: 'ami-not-copied',
        question:
          'During an exercise the step below fails in the recovery Region with an error saying that the image ID does not exist. The image is in use in production in eu-west-1. What should be changed in the preparation?',
        code: plain(`aws ec2 run-instances --region us-west-2 \\
  --image-id ami-0f1e2d3c4b5a69788 \\
  --instance-type m7i.large --count 4 \\
  --subnet-id subnet-0b7a5c3e1d9f24680`),
        correct: 'Copy the AMI to us-west-2 ahead of time and use the ID of the copy there',
        wrong: [
          'Share the AMI with the same account so that it is visible in every Region',
          'Add the `--source-region eu-west-1` option to the `run-instances` command',
          'Request a higher quota for images in us-west-2 before the next exercise',
        ],
        why: 'AMIs are Regional: an image ID is valid only in the Region where the image is registered. For recovery, each image is copied to the recovery Region in advance (by a pipeline, Amazon Data Lifecycle Manager or AWS Backup), and the copy has its own ID, which the launch templates of that Region must reference. Sharing is between accounts and not Regions, `run-instances` cannot launch from another Region, and no quota is involved.',
      },
      {
        key: 'copy-encrypted-with-dr-key',
        difficulty: 5,
        question:
          'Nightly, EBS snapshots are copied from the primary Region to the recovery Region and encrypted there with the customer managed key `alias/dr-data` of that Region. In an exercise the recovery role creates volumes from the copies, and each attempt fails with a KMS access error. The same role launches unencrypted test volumes without trouble. What is the fix?',
        correct: 'Allow the recovery role to use `alias/dr-data` in the recovery Region',
        wrong: [
          'Copy the KMS key of the primary Region into the recovery Region',
          'Copy the snapshots again without encryption for the recovery Region',
          'Run the restore from the primary Region, where the snapshots originate',
        ],
        why: 'The copies are encrypted with a key in the recovery Region, and whoever creates volumes from them needs permission to use that key (through the key policy, an IAM policy that the key policy permits, or a grant). The role lacks it, which only shows when encrypted resources are involved. KMS keys are Regional and the copies no longer depend on the key of the primary Region, encryption cannot be removed by copying, and a recovery procedure must not depend on the primary Region.',
      },
    ],
  ),
  ...selectFamily(
    'awso-disaster-recovery-rebuild-infrastructure',
    4,
    'Rebuilding under pressure works only from something written down beforehand, in a Region that is allowed to hold what you need.',
    [
      {
        key: 'preparation',
        question:
          'A backup and restore plan must rebuild the network, load balancers and instance fleet of a workload in the recovery Region within a few hours. Which preparations make that realistic?',
        right: [
          'Keep infrastructure as code templates that deploy the stack in the recovery Region',
          'Check that the service quotas of the recovery Region cover the production footprint',
        ],
        wrong: [
          'Keep console screenshots from which operators recreate the resources by hand',
          'Rely on the recovery Region inheriting the raised quotas of the primary Region',
          'Keep the templates in a bucket in the primary Region only, next to the workload',
        ],
        why: 'Infrastructure as code (AWS CloudFormation, the AWS CDK or a similar tool) recreates an environment repeatably and quickly, and it must be stored where it survives the disaster. Service quotas are set per Region, so the recovery Region needs its own increases before the day they are needed. Manual rebuilding is slow and error-prone, quotas do not carry over, and templates in the lost Region are lost with it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-failover-order',
    4,
    'Users should arrive last: after the data can be written and after there is something healthy to answer them.',
    [
      {
        key: 'pilot-light-steps',
        question:
          'A pilot light runbook for a web application with a cross-Region database replica contains four steps. In which order should they be carried out after a disaster is declared?',
        correct:
          'Promote the database replica, scale out the application tier, verify the application, switch DNS',
        wrong: [
          'Switch DNS, promote the database replica, scale out the application tier, verify the application',
          'Scale out the application tier, verify the application, switch DNS, promote the database replica',
          'Promote the database replica, switch DNS, scale out the application tier, verify the application',
        ],
        why: 'Traffic is moved last, once the recovery Region can do the job: the database has to be writable (promoted) before the application can be verified, and the application tier has to be running and healthy before users are sent to it. Switching DNS first, or before capacity exists, sends users to an environment that cannot serve them, and verifying against a read-only replica proves little.',
      },
    ],
  ),
  ...selectFamily(
    'awso-disaster-recovery-warm-standby-scale',
    3,
    'A warm standby answers correctly but is small. Ask what has to grow before it carries the whole load.',
    [
      {
        key: 'overwhelmed-standby',
        question:
          'After a failover to a warm standby, DNS sends all customers to the recovery Region. Within minutes response times explode: the standby runs 2 application instances and a small database instance, while production ran 16 instances and a database class four sizes larger. Which runbook steps were skipped?',
        right: [
          'Raise the desired capacity of the Auto Scaling group to the production size',
          'Scale the database instance in the recovery Region up to the production class',
        ],
        wrong: [
          'Raise the TTL of the DNS records so that fewer lookups reach Route 53',
          'Disable the load balancer health checks until the load has settled',
          'Restore the newest backups into the recovery Region before serving',
        ],
        why: 'A warm standby is functional at reduced capacity; the failover procedure has to scale it to production size, both the application tier and the data tier, ideally before or while traffic is shifted. A longer TTL does nothing for capacity, switching off health checks hides failing targets, and the standby already holds replicated data, so no restore is needed.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-quotas',
    5,
    'The same request that works in one Region can be refused in another, because limits are counted separately in each.',
    [
      {
        key: 'scale-out-refused',
        question:
          'In a failover exercise the Auto Scaling group of a warm standby is raised from 4 to 60 instances. It reaches 32, and further launches fail with a message that the allowed number of instances is already running. Production in the primary Region runs 60 instances of the same type. Capacity in the Region is available. What should be done before the next exercise?',
        correct: 'Request a higher On-Demand Instance quota for the recovery Region',
        wrong: [
          'Raise the maximum size of the Auto Scaling group above 60',
          'Add a second instance type from the same family to the group',
          'Copy the launch template from the primary Region once more',
        ],
        why: 'Service quotas apply per Region. The primary Region was raised over time to run 60 instances; the recovery Region still has a lower limit, which the scale-out hit at 32. The remedy is a quota increase there in advance, sized for the full production footprint. The maximum size of the group was not the barrier, another type of the same family counts against the same quota, and the template is not at fault.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-database-failover',
    3,
    'A replica follows; it does not lead. Ask what turns it into a database that accepts writes, and what the application must be told afterwards.',
    [
      {
        key: 'promote-replica',
        question:
          'The primary Region of a workload is unavailable. Its Amazon RDS for PostgreSQL database has a cross-Region read replica in the recovery Region. Which action makes a writable database available there?',
        correct: 'Promote the read replica, which turns it into a standalone DB instance',
        wrong: [
          'Reboot the read replica with failover, which swaps it with its source',
          'Enable Multi-AZ on the read replica, which makes its standby writable',
          'Restore the read replica to a point in time, which rewinds it in place',
        ],
        why: 'Promoting a read replica stops replication and makes it an independent, writable DB instance. It keeps its own endpoint, so the application in the recovery Region must use that endpoint. Reboot with failover exists for Multi-AZ deployments within a Region, Multi-AZ on the replica adds a standby and does not make the replica writable, and a point-in-time restore creates another instance.',
      },
      {
        key: 'still-read-only',
        difficulty: 4,
        question:
          'After a failover, pages load in the recovery Region but every order fails with a database error saying that the transaction is read-only. The application there uses the endpoint of the instance below. Which step of the runbook was missed?',
        code: plain(`$ aws rds describe-db-instances --region us-west-2 --db-instance-identifier shop-db-dr \\
    --query "DBInstances[0].[DBInstanceStatus,ReadReplicaSourceDBInstanceIdentifier]"
[
    "available",
    "arn:aws:rds:us-east-1:123456789012:db:shop-db"
]`),
        correct: 'Promoting the read replica in the recovery Region',
        wrong: [
          'Renewing the TLS certificate of the database endpoint',
          'Raising the provisioned storage of the read replica',
          'Rebooting the application servers after the DNS change',
        ],
        why: 'The instance still names a source, which means it is still a read replica: it serves reads, so pages render, and rejects writes. The promotion step turns it into a standalone, writable instance. Certificates, storage and application restarts would not produce a read-only error that affects exactly the writes.',
      },
    ],
  ),
  ...selectFamily(
    'awso-disaster-recovery-failback',
    5,
    'While the recovery Region was in charge, it collected changes that the original Region has never seen.',
    [
      {
        key: 'return-to-primary',
        question:
          'A workload has run for two days in its recovery Region on a promoted RDS read replica. The original Region is healthy again, and its old primary DB instance still exists with the data from before the outage. Which steps belong to a correct failback?',
        right: [
          'Create a new read replica of the promoted database in the original Region and let it catch up',
          'Switch back in a planned window: stop writes, promote the new replica, then redirect traffic',
        ],
        wrong: [
          'Point DNS at the original Region as soon as its health checks pass again',
          'Wait until the old primary has synchronized itself with the promoted database',
          'Restore the old primary from its last snapshot before the outage and switch to it',
        ],
        why: 'Promotion made the recovery database the source of truth and ended replication; the old primary is out of date and nothing resynchronizes it. Failback is a second, planned failover: build a fresh replica from the current database into the original Region, wait until it has caught up, then stop writes, promote and redirect. Sending traffic to the old primary, or to a restore of an old snapshot, would discard two days of data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-aurora-global',
    3,
    'Aurora Global Database has one operation for a calm day and one for an emergency. Ask whether the primary Region is healthy.',
    [
      {
        key: 'planned-drill',
        question:
          'An operator rehearses Regional recovery for an Aurora Global Database. Both Regions are healthy, and the rehearsal must not lose any data. Which operation moves the writer role to the secondary Region?',
        correct: 'A switchover of the global database to the secondary Region',
        wrong: [
          'A failover of the global database that allows data loss',
          'A deletion of the primary cluster, which promotes the secondary',
          'A backtrack of the secondary cluster to the current time',
        ],
        why: 'A switchover (formerly called managed planned failover) is meant for healthy clusters: Aurora waits until the chosen secondary has caught up, then swaps the roles, so no data is lost and replication continues in the other direction. A failover is the emergency operation and can lose the changes that had not been replicated, deleting clusters is not a procedure, and backtrack rewinds one cluster in time.',
      },
      {
        key: 'region-down',
        difficulty: 4,
        question:
          'The primary Region of an Aurora Global Database has been unreachable for 20 minutes, and the business decides to recover in the secondary Region now. A switchover attempt is refused. What should the operator do, and with what consequence?',
        correct:
          'Fail over to the secondary cluster, accepting the loss of changes that were not yet replicated',
        wrong: [
          'Retry the switchover until it succeeds, which guarantees that no data is lost',
          'Restore the latest snapshot into the secondary Region, which loses a day at most',
          'Add a reader instance to the primary cluster, which restarts the replication',
        ],
        why: 'A switchover needs a healthy primary to synchronize with, so it cannot run during an outage. The emergency path is a failover to a secondary cluster (or detaching and promoting it), which makes that cluster writable. Because replication is asynchronous, though typically less than a second behind, the last changes may be missing: that is the recovery point the plan accepted. A snapshot is far older than the replica, and the primary cannot be changed while its Region is down.',
      },
    ],
  ),
  ...selectFamily(
    'awso-disaster-recovery-replication-blocks',
    3,
    'Each data store has its own way to keep a copy in another Region. Match the store to the mechanism that really exists for it.',
    [
      {
        key: 'pairs',
        question:
          'A runbook lists how each kind of data reaches the recovery Region. Which entries name a mechanism that exists?',
        right: [
          'Amazon S3 objects: Cross-Region Replication to a bucket in the recovery Region',
          'Amazon DynamoDB tables: global tables with a replica in the recovery Region',
        ],
        wrong: [
          'Amazon EBS volumes: the same volume attached to instances in both Regions',
          'Amazon RDS: a Multi-AZ standby placed in the recovery Region',
          'Machine images: AMIs are available in every Region once registered',
        ],
        why: 'S3 Cross-Region Replication and DynamoDB global tables continuously replicate data to another Region. An EBS volume exists in one Availability Zone; its data reaches another Region through copied snapshots. Multi-AZ stays within a Region, and the cross-Region tools for RDS are read replicas, replicated automated backups and copied snapshots. AMIs are Regional and must be copied.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-data-services',
    2,
    'Ask whether the copy in the other Region is already a full member that takes writes, and how far behind it is allowed to be.',
    [
      {
        key: 'global-table',
        question:
          'A workload stores its data in a DynamoDB global table with replicas in two Regions. One Region becomes unavailable. What does the operator have to do to the table so that the application in the other Region can write?',
        correct: 'Nothing: the replica in the other Region already accepts reads and writes',
        wrong: [
          'Promote the replica in the other Region to become the primary table',
          'Restore the table into the other Region with point-in-time recovery',
          'Switch the replica in the other Region from read-only to read-write',
        ],
        why: 'A global table is multi-active: every replica is a full table that accepts reads and writes, and changes are replicated between Regions. There is no primary to promote and nothing to restore; the work of the failover is to direct the application to the surviving Region. With the default eventual consistency mode, writes that had not yet replicated from the lost Region are missing until it returns.',
      },
      {
        key: 'replication-time',
        difficulty: 4,
        question:
          'A plan sets an RPO of 15 minutes for documents stored in Amazon S3. The bucket uses Cross-Region Replication, but during large batch uploads the team has seen objects arrive in the recovery Region more than an hour late, and it has no measurement of the delay. Which change addresses the objective?',
        correct:
          'Enable S3 Replication Time Control on the rule and alarm on its replication metrics',
        wrong: [
          'Enable S3 Versioning on the destination bucket of the replication rule',
          'Enable S3 Transfer Acceleration on the source bucket of the rule',
          'Enable a lifecycle rule that expires noncurrent versions after 15 minutes',
        ],
        why: 'Ordinary replication is asynchronous with no stated time bound. S3 Replication Time Control is designed to replicate nearly all objects within 15 minutes and comes with replication metrics and events, so the delay can be watched and alarmed on. Versioning is already required for replication to work at all, Transfer Acceleration speeds up uploads from clients, and a lifecycle rule deletes versions and replicates nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-traffic-failover',
    4,
    'In a disaster, prefer mechanisms that keep working by themselves over ones that need a change to be made in the middle of it.',
    [
      {
        key: 'zonal-shift',
        difficulty: 2,
        question:
          'One Availability Zone of a Region shows elevated error rates. The operator wants to move the traffic of a load balancer away from that zone for a few hours, without changing the application. Which AWS service provides this as a zonal shift?',
        correct: 'Amazon Application Recovery Controller (ARC)',
        wrong: ['AWS Backup', 'Amazon Data Lifecycle Manager', 'AWS Resource Access Manager'],
        why: 'Amazon Application Recovery Controller (ARC) offers zonal shift and zonal autoshift to move traffic away from an impaired Availability Zone, and routing controls and Region switch for recovery across Regions. AWS Backup and Amazon Data Lifecycle Manager protect data, and AWS Resource Access Manager shares resources between accounts.',
      },
      {
        key: 'edit-records-by-hand',
        question:
          'A runbook for a Regional failover contains the step below. A reviewer objects that the step depends on making a configuration change during the disaster. Which design removes that dependency?',
        code: plain(`Step 6
  Sign in to the console, open the hosted zone, and edit the record
  app.example.com so that it points at the load balancer in the recovery Region.`),
        correct:
          'Failover records created in advance, switched by health checks or routing controls',
        wrong: [
          'A lower TTL on the existing record, so that the manual edit spreads faster',
          'A second hosted zone for the same domain name, kept in the recovery Region',
          'A script that performs the same edit of the record through the Route 53 API',
        ],
        why: 'Changing records is a control plane operation, and control planes are the part most likely to be impaired or slow during a large event. Records that already exist for both Regions, with the answer decided by health checks or by routing controls in Amazon Application Recovery Controller, fail over on the data plane, which is built to keep working. A lower TTL or a script still needs the edit to succeed, and hosted zones are not Regional copies.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-disaster-recovery-multi-site',
    4,
    'When one of two serving sites disappears, all of its users arrive at the other.',
    [
      {
        key: 'half-capacity',
        question:
          'An active/active workload serves customers from two Regions, each sized for its own share of the traffic with little headroom. One Region fails, and health checks move its customers to the other Region as designed. There, error rates climb within minutes although nothing is broken. What does the operator need to do?',
        correct: 'Scale out the surviving Region so that it can carry the load of both',
        wrong: [
          'Fail the database over to the Region that has become unavailable',
          'Turn off the health checks so that traffic is split evenly again',
          'Restore the workload from backups into a third Region first',
        ],
        why: 'Active/active removes the failover of data and infrastructure, but not the arithmetic: the surviving Region suddenly receives everything. Unless each Region is run with enough spare capacity, the recovery step is to scale the survivor quickly (and the plan should say how, with quotas raised in advance). Health checks are what protect users from the failed Region, and nothing needs restoring.',
      },
    ],
  ),
  ...selectFamily(
    'awso-disaster-recovery-drift',
    4,
    'A standby is only as good as its resemblance to production on the day it is needed.',
    [
      {
        key: 'stale-standby',
        question:
          'A failover to a warm standby succeeded technically, but customers saw errors: the recovery Region ran an application version from three months ago, and a configuration parameter added since then was missing. Which practices prevent this?',
        right: [
          'Deploy every release and configuration change to the recovery Region through the same pipeline',
          'Run failover exercises regularly and compare versions and settings as part of them',
        ],
        wrong: [
          'Deploy to the recovery Region only during a disaster, to save on deployment time',
          'Keep the recovery Region frozen on a known good version until a disaster occurs',
          'Raise the health check interval in the recovery Region to reduce false alarms',
        ],
        why: 'The recovery Region drifts unless it is treated as part of production: the same templates and pipeline deploy to both, so versions and configuration match, and regular exercises reveal whatever slipped through. Deploying only in an emergency or freezing the standby guarantees a mismatch on the day it matters, and health check timing does not keep software current.',
      },
    ],
  ),
  ...selectFamily(
    'awso-disaster-recovery-testing',
    3,
    'A plan is a prediction. Ask what turns it into something that has been observed.',
    [
      {
        key: 'practices',
        question: 'Which practices show that a disaster recovery plan will work when it is needed?',
        right: [
          'Carrying out the failover procedure regularly and measuring the achieved RTO and RPO',
          'Updating the runbook after each exercise and whenever the workload changes',
        ],
        wrong: [
          'Treating successful backup job reports as proof that recovery will succeed',
          'Testing the plan once when it is written and again only after a real disaster',
          'Limiting exercises to the primary Region so that the recovery Region stays untouched',
        ],
        why: 'Only an exercise that actually performs the recovery shows whether the steps work, how long they take and how much data is lost, and each exercise and each change to the workload feeds back into the runbook. A completed backup says nothing about restoring it, a plan tested once goes stale, and an exercise that avoids the recovery Region does not test recovery.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const reliabilityQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awso-scaling': scaling,
  'awso-high-availability': highAvailability,
  'awso-backup-restore': backupRestore,
  'awso-disaster-recovery': disasterRecovery,
};
