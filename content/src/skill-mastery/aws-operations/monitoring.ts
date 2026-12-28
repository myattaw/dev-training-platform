import type { QuestionSource } from '@pracstack/content-model';
import { json, plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Monitoring, logging, remediation and performance (SOA-C03 domain 1):
 * metrics, logs and the CloudWatch agent; alarms, notifications and
 * dashboards; automated remediation with EventBridge and Systems Manager;
 * compute performance; storage and database performance. Artifacts are shown
 * as text; nothing runs against AWS, so every key is reviewed by hand.
 */

const ACCOUNT = '123456789012';

// SOA-C03 1.1.1, 1.1.2
const monitoringLogging: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-monitoring-logging-agent-metrics',
    1,
    'Ask where the measurement is taken: outside the instance by the hypervisor, or inside the operating system.',
    [
      {
        key: 'memory',
        question:
          'An operator opens the `AWS/EC2` namespace for a Linux instance that runs with default settings and finds the metrics listed below, but nothing about memory. Why?',
        code: plain(`Namespace: AWS/EC2   Dimension: InstanceId=i-0a1b2c3d4e5f60718

CPUUtilization
NetworkIn            NetworkOut
NetworkPacketsIn     NetworkPacketsOut
EBSReadOps           EBSWriteOps
StatusCheckFailed    StatusCheckFailed_Instance    StatusCheckFailed_System`),
        correct:
          'Memory use is only visible inside the operating system, so it must be collected by the CloudWatch agent',
        wrong: [
          'Memory metrics appear only after detailed monitoring is turned on for the instance',
          'Memory metrics are published only for instances that belong to an Auto Scaling group',
          'Memory metrics are stored in AWS CloudTrail and must be queried from the event history',
        ],
        why: 'Amazon EC2 publishes what the hypervisor can observe from outside: CPU, network, EBS activity and status checks. How much memory the operating system has in use is known only inside the guest, so it needs the CloudWatch agent, which publishes it as a custom metric. Detailed monitoring changes the period of the default metrics, not the list; Auto Scaling and CloudTrail have nothing to do with it.',
      },
      {
        key: 'disk-space',
        difficulty: 2,
        question:
          'A Linux instance stopped accepting uploads because its root file system filled up. The team wants an early warning next time. Where does a usable metric come from?',
        code: plain(`$ df -h /
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme0n1p1   30G   30G   20K 100% /`),
        correct:
          'From the CloudWatch agent, which can publish `disk_used_percent` for the file system as a custom metric',
        wrong: [
          'From `EBSWriteBytes` in `AWS/EC2`, which reports how many bytes of the volume are occupied',
          'From `VolumeIdleTime` in `AWS/EBS`, which drops to zero when the file system is full',
          'From `StatusCheckFailed_Instance`, which fails when a file system reaches its capacity',
        ],
        why: 'A block device does not know how much of its file system is in use; only the operating system does. The CloudWatch agent reads it and publishes `disk_used_percent` (in the `CWAgent` namespace unless configured otherwise). `EBSWriteBytes` counts bytes written in a period, `VolumeIdleTime` counts seconds without I/O, and a status check does not fail merely because a disk is full.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-resolution',
    2,
    'Separate the metrics EC2 publishes by itself from the ones you publish, and ask which setting controls the period of each.',
    [
      {
        key: 'detailed-monitoring',
        question:
          'During a short traffic spike an alarm reacted late. The graph of `CPUUtilization` for the instance has one data point every five minutes. Which change gives one data point per minute?',
        code: plain(`aws cloudwatch get-metric-statistics --namespace AWS/EC2 --metric-name CPUUtilization \\
  --dimensions Name=InstanceId,Value=i-0f9e8d7c6b5a41230 --period 60 --statistics Average ...

Datapoints returned at 14:00, 14:05, 14:10, 14:15`),
        correct: 'Enable detailed monitoring on the instance, which is charged per metric',
        wrong: [
          'Install the CloudWatch agent, which raises the frequency of the default metrics',
          'Ask for a shorter `--period`, because the data already exists at one minute',
          'Change the alarm to use the `Maximum` statistic instead of `Average`',
        ],
        why: 'With basic monitoring EC2 sends its default metrics every five minutes (status checks every minute), so a 60-second period cannot return more points than were sent. Detailed monitoring makes EC2 send them every minute, for a charge. The agent publishes additional metrics of its own and does not change the default ones, and a different statistic does not create data points.',
      },
      {
        key: 'high-resolution',
        difficulty: 3,
        question:
          'An application publishes the custom metric below once per second, yet the finest graph CloudWatch offers for it is one minute. The team needs to see ten-second detail. What is required?',
        code: plain(`aws cloudwatch put-metric-data --namespace Checkout/Queue \\
  --metric-name PendingOrders --unit Count --value 418 \\
  --dimensions Service=order-intake`),
        correct:
          'Publish the metric as a high-resolution metric, with one-second storage resolution',
        wrong: [
          'Enable detailed monitoring on the instance that runs the application',
          'Publish the metric into the `AWS/EC2` namespace instead of a custom one',
          'Add an `InstanceId` dimension so the metric is stored per instance',
        ],
        why: 'A custom metric is stored at standard resolution (one-minute granularity) unless it is published as high resolution, which keeps one-second granularity and can be read with periods of 1, 5, 10 or 30 seconds. Detailed monitoring applies only to the metrics EC2 itself publishes, custom data cannot be written into an `AWS/` namespace, and a dimension changes the identity of a metric, not its resolution.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-dimensions',
    3,
    'A metric is identified by its namespace, its name and its exact set of dimensions. Which exact set was published?',
    [
      {
        key: 'no-aggregation',
        question:
          'Two hosts publish the custom metric below. A dashboard widget that asks for `ActiveSessions` with only the dimension `Service=portal` shows no data. Why?',
        code: plain(`aws cloudwatch put-metric-data --namespace Portal/App --metric-name ActiveSessions \\
  --value 212 --dimensions Service=portal,Host=web-a
aws cloudwatch put-metric-data --namespace Portal/App --metric-name ActiveSessions \\
  --value 187 --dimensions Service=portal,Host=web-b`),
        correct:
          'CloudWatch does not aggregate custom metrics across dimensions, so no metric with only `Service` exists',
        wrong: [
          'Custom metrics need fifteen minutes before a new dimension can be used in a widget',
          'A widget can read custom metrics only when it names every host in one `Host` dimension',
          'The namespace contains a slash, which hides its metrics from dashboard widgets',
        ],
        why: 'Each distinct combination of dimensions is a separate metric. For custom metrics CloudWatch does not roll those up: only `Service=portal,Host=web-a` and `Service=portal,Host=web-b` exist. To get a service-wide number, also publish the value with `Service` alone, or combine the two metrics with metric math. There is no waiting period of that kind, and slashes are normal in namespaces.',
      },
      {
        key: 'agent-aggregation',
        difficulty: 4,
        question:
          'Instances in an Auto Scaling group run the CloudWatch agent with the configuration below. The team wants one memory metric for the whole group, to alarm on, in addition to the per-instance metrics. Which change provides it?',
        code: json(`{
  "metrics": {
    "append_dimensions": {
      "AutoScalingGroupName": "\${aws:AutoScalingGroupName}",
      "InstanceId": "\${aws:InstanceId}"
    },
    "metrics_collected": {
      "mem": { "measurement": ["mem_used_percent"] }
    }
  }
}`),
        correct:
          'Add `"aggregation_dimensions": [["AutoScalingGroupName"]]` to the `metrics` section',
        wrong: [
          'Remove `InstanceId` from `append_dimensions` so that all instances share one metric',
          'Set `"metrics_collection_interval": 1` so the values are merged per second',
          'Rename the metric to `MemoryUtilization` so CloudWatch groups it automatically',
        ],
        why: '`aggregation_dimensions` tells the agent to publish additional rolled-up metrics for the listed dimension sets, here one per Auto Scaling group, while the original per-instance metrics are still sent. Removing `InstanceId` loses the per-instance view the team wants to keep. The collection interval only changes how often values are sampled, and no metric name triggers automatic grouping.',
      },
    ],
  ),
  ...selectFamily(
    'awso-monitoring-logging-metric-retention',
    2,
    'CloudWatch keeps fine-grained data for a short time and coarser data for longer. Match each period to how long it stays.',
    [
      {
        key: 'retention-tiers',
        question:
          'An operator investigating an incident from six weeks ago can only get five-minute data points for a metric that was published every minute. Which statements about how CloudWatch keeps metric data are correct?',
        right: [
          'Data points with a one-minute period are kept for 15 days, then only coarser periods remain',
          'High-resolution data points, with a period under one minute, are kept for three hours',
        ],
        wrong: [
          'Data points of every period are kept for 15 months when detailed monitoring is enabled',
          'One-minute data points are deleted after 15 days and nothing of that time remains',
          'Metric retention is set per namespace with a retention policy, like a log group',
        ],
        why: 'CloudWatch keeps data at periods under 60 seconds for 3 hours, one-minute data for 15 days, five-minute data for 63 days and one-hour data for 455 days (15 months). Older data is not lost; it stays available at the coarser period, which is what the operator sees. Detailed monitoring does not change this, and metric retention is fixed, unlike log retention.',
      },
    ],
  ),
  ...selectFamily(
    'awso-monitoring-logging-agent-setup',
    3,
    'The agent is a process that calls AWS APIs. What does any such process need, and what does Systems Manager add for a fleet?',
    [
      {
        key: 'prerequisites',
        question:
          'The CloudWatch agent was installed and started on a new EC2 instance in a private subnet, but no agent metrics arrive. Which conditions must hold before the agent can publish?',
        right: [
          'The instance profile role allows the agent to publish, for example through `CloudWatchAgentServerPolicy`',
          'The instance can reach the CloudWatch and CloudWatch Logs endpoints, through NAT or VPC endpoints',
        ],
        wrong: [
          'Detailed monitoring is enabled on the instance so that custom metrics are accepted',
          'The security group has an inbound rule that allows HTTPS from the CloudWatch service',
          'The instance has a public IPv4 address, because the agent cannot use private routes',
          'A CloudTrail trail delivers management events to the same log group as the agent',
        ],
        why: 'The agent signs API calls with the credentials of the instance role, so the role needs the permissions in `CloudWatchAgentServerPolicy`, and the calls must reach the service endpoints: over a NAT gateway or through interface VPC endpoints in a private subnet. The agent only makes outbound calls, so no inbound rule or public address is needed. Detailed monitoring and CloudTrail are unrelated to custom metrics.',
      },
      {
        key: 'fleet-install',
        difficulty: 4,
        question:
          'An operator must roll the CloudWatch agent out to 300 managed instances with one shared configuration, without logging in to any of them. Which steps belong to that rollout?',
        code: plain(`Parameter Store
  Name:  AmazonCloudWatch-linux-fleet
  Type:  String
  Value: { "metrics": { ... }, "logs": { ... } }`),
        right: [
          'Run `AWS-ConfigureAWSPackage` with the package name `AmazonCloudWatchAgent` to install the agent',
          'Run `AmazonCloudWatch-ManageAgent` with the configuration source `ssm` and the parameter name',
        ],
        wrong: [
          'Run `AWS-RestartEC2Instance` on each instance so that the agent reads the parameter',
          'Attach the parameter to the launch template as a tag named `AmazonCloudWatch`',
          'Create one log group per instance before the agent is allowed to start',
        ],
        why: 'Systems Manager Run Command installs the agent with the document `AWS-ConfigureAWSPackage` (package `AmazonCloudWatchAgent`) and then configures and starts it with `AmazonCloudWatch-ManageAgent`, which fetches the configuration from Parameter Store. Because the parameter name starts with `AmazonCloudWatch-`, the standard agent policy may read it. No reboot is involved, parameters are not attached as tags, and the agent creates its log groups itself.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-agent-troubleshooting',
    4,
    'Read the agent log first: it says which call failed. Then ask whether the cause is identity, network or looking in the wrong place.',
    [
      {
        key: 'parameter-name',
        question:
          'The agent on an instance fails to start with the message below. The instance role has only `CloudWatchAgentServerPolicy` and `AmazonSSMManagedInstanceCore` attached. What is the cause?',
        code: plain(`$ sudo /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl \\
    -a fetch-config -m ec2 -s -c ssm:prod-agent-config

(the command reports an access-denied error for ssm:GetParameter
 on the parameter prod-agent-config)`),
        correct:
          'The agent policy allows reading only parameters whose names start with `AmazonCloudWatch-`',
        wrong: [
          'The agent may read parameters only when they are of the type `SecureString`',
          'The `-m ec2` mode forbids Parameter Store, which needs the mode `onPremise`',
          'The parameter must be stored in the US East (N. Virginia) Region to be shared',
        ],
        why: '`CloudWatchAgentServerPolicy` grants `ssm:GetParameter` only for parameter names that begin with `AmazonCloudWatch-`. A configuration stored as `prod-agent-config` is therefore denied. Rename the parameter (for example `AmazonCloudWatch-prod-agent-config`) or grant the role access to this specific name. The parameter type, the agent mode and the Region of the parameter are not the problem.',
      },
      {
        key: 'private-subnet',
        difficulty: 5,
        question:
          'Instances in a private subnet have no NAT gateway. Session Manager works. The agent runs with a valid role and configuration, yet no metrics or logs arrive, and the agent log shows the lines below. Which change fixes it with the least exposure?',
        code: plain(`VPC endpoints in vpc-0b12c34d56e78f901 (private DNS enabled):
  com.amazonaws.eu-west-1.ssm
  com.amazonaws.eu-west-1.ssmmessages
  com.amazonaws.eu-west-1.ec2messages

amazon-cloudwatch-agent.log:
  (repeated timeouts while connecting to monitoring.eu-west-1.amazonaws.com
   and logs.eu-west-1.amazonaws.com on port 443)`),
        correct:
          'Create interface VPC endpoints for CloudWatch (`monitoring`) and CloudWatch Logs (`logs`)',
        wrong: [
          'Attach `CloudWatchAgentServerPolicy` a second time through an inline policy on the role',
          'Add an inbound rule for port 443 from the VPC CIDR to the instance security group',
          'Move the agent configuration from Parameter Store to a local file on each instance',
        ],
        why: 'Timeouts are a network symptom, not an authorization one: a missing permission returns an access-denied error quickly. Session Manager works because its three endpoints exist, but the agent talks to different services, `monitoring` and `logs`, which have no path out of this subnet. Interface endpoints for those two services keep the traffic private. An inbound rule on the instance does not help outbound calls, and the configuration was already read.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-metric-filters',
    3,
    'A metric filter is evaluated as log events arrive. What does it do with events that arrived earlier, and with periods where nothing matches?',
    [
      {
        key: 'not-retroactive',
        question:
          'An operator creates the metric filter below at 10:00 and immediately graphs `PaymentErrors` for the previous seven days. The log group holds many matching events from that week, but the graph is empty. Why?',
        code: plain(`aws logs put-metric-filter --log-group-name /app/payments \\
  --filter-name payment-errors --filter-pattern '"ERROR"' \\
  --metric-transformations metricName=PaymentErrors,metricNamespace=Payments,metricValue=1`),
        correct: 'A metric filter counts only log events that are ingested after it was created',
        wrong: [
          'A metric filter needs a subscription filter on the log group before it emits data',
          'The pattern is quoted, so it matches only events that consist of the single word',
          'Metrics created from logs become visible only after a delay of 24 hours',
        ],
        why: 'Metric filters do not filter data retroactively: they turn matching events into metric data points as the events arrive, so history from before 10:00 never becomes a metric. To analyze the past week, query the log group with CloudWatch Logs Insights. Subscription filters are a separate feature, a quoted term matches events that contain it, and there is no day-long delay.',
      },
      {
        key: 'default-value',
        difficulty: 4,
        question:
          'An alarm on the metric from the filter below should be `OK` while the service logs normally without errors. Instead it sits in `INSUFFICIENT_DATA` for hours and only gets data when an error occurs. Which change to the filter gives the alarm a value in quiet periods?',
        code: json(`{
  "filterName": "ledger-5xx",
  "filterPattern": "{ $.status >= 500 }",
  "metricTransformations": [
    {
      "metricName": "Ledger5xx",
      "metricNamespace": "Ledger",
      "metricValue": "1"
    }
  ]
}`),
        correct: 'Add `"defaultValue": 0`, reported when logs arrive but none of them match',
        wrong: [
          'Change `"metricValue"` to `"0"` so that every period reports a zero',
          'Change the pattern to `{ $.status >= 200 }` and alarm on values above 500',
          'Add `"unit": "None"` so the metric is published even without a match',
        ],
        why: 'Without a default value the filter publishes nothing in periods where no event matches, so the alarm has no data to evaluate. `defaultValue` is what the filter reports for a period in which log events were ingested but none matched; 0 makes the metric continuous. Setting `metricValue` to 0 would make real errors count as zero, the changed pattern counts successes, and a unit never creates data points.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-logs-insights',
    3,
    'Read the query as a pipeline: each command after a pipe works on the output of the one before it.',
    [
      {
        key: 'read-query',
        question: 'What does the CloudWatch Logs Insights query below return?',
        code: plain(`fields @timestamp, @message
| filter @message like /upstream timed out/
| stats count(*) as timeouts by bin(15m)
| sort timeouts desc
| limit 5`),
        correct: 'The five 15-minute intervals with the most matching events, with their counts',
        wrong: [
          'The five most recent log events that contain the text, with their timestamps',
          'One row with the total number of matching events in the last 15 minutes',
          'The first five matching events of every 15-minute interval in the time range',
        ],
        why: '`filter` keeps events whose message matches the expression, `stats count(*) by bin(15m)` replaces the events with one row per 15-minute bucket, `sort ... desc` orders the buckets by their count and `limit 5` keeps the top five. After `stats` the individual events are gone, so the result cannot be a list of events, and the time range comes from the query settings, not from `bin`.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-log-delivery',
    3,
    'Decide whether the need is a one-off copy of old data or a continuous feed of new events.',
    [
      {
        key: 'near-real-time',
        question:
          'A security team wants every new event of the log group below delivered to their analytics platform within minutes, continuously. Which CloudWatch Logs feature is meant for that?',
        code: plain(`Log group:  /ecs/claims-api
Retention:  30 days
Consumer:   Amazon Data Firehose stream "claims-to-analytics"`),
        correct:
          'A subscription filter on the log group with the Firehose stream as its destination',
        wrong: [
          'An export task to Amazon S3 that an operator starts for the last hour of data',
          'A metric filter whose metric value carries the text of each matching log event',
          'A Logs Insights query that is saved and added to a dashboard for the team',
        ],
        why: 'A subscription filter forwards matching events, as they are ingested, to a Kinesis data stream, an Amazon Data Firehose stream or a Lambda function; a log group can have a small number of them. Export to S3 is a batch feature and data can take hours to become available for export. A metric filter produces numbers, never the log text, and a saved query runs only when someone opens it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-log-retention',
    1,
    'Think about what a new log group does with old events when nobody configures anything.',
    [
      {
        key: 'never-expire',
        question:
          'A cost review finds the log group below, created two years ago by an application and never configured. How long does CloudWatch Logs keep its events?',
        code: plain(`aws logs describe-log-groups --log-group-name-prefix /app/legacy-batch

logGroupName:     /app/legacy-batch
retentionInDays:  (not set)
storedBytes:      412316860416`),
        correct: 'Indefinitely, until a retention setting is applied to the log group',
        wrong: [
          'For 90 days, the same period as the CloudTrail event history',
          'For 15 months, the same period as hourly metric data points',
          'For 14 days, after which events are moved to Amazon S3',
        ],
        why: 'By default log events never expire, which is why forgotten log groups keep growing. Setting a retention period on the log group (for example with `put-retention-policy`) makes CloudWatch Logs delete older events. The 90 days and the 15 months belong to CloudTrail event history and to metric retention, and CloudWatch Logs does not move events to S3 by itself.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-cloudtrail-events',
    3,
    'Sort the activity into a category first: an API call that manages a resource, or an operation on the data inside one.',
    [
      {
        key: 'event-history',
        difficulty: 1,
        question:
          'A security group rule that allowed a partner network disappeared yesterday. No trail has been created in the account. Where can the operator find out who removed it?',
        code: plain(`Change:   ingress rule 203.0.113.0/24 tcp/443 removed from sg-0c4d5e6f7a8b90123
When:     yesterday, around 16:20 UTC
Region:   ap-southeast-2`),
        correct: 'In the CloudTrail event history, which keeps 90 days of management events',
        wrong: [
          'In the VPC flow logs of the network interfaces that use the security group',
          'In the `AWS/EC2` namespace of CloudWatch, under the metrics of the instance',
          'In the system log of an instance that was protected by the security group',
        ],
        why: 'Removing a rule is an API call (`RevokeSecurityGroupIngress`), a management event. CloudTrail records management events for every account without any setup and keeps them searchable for 90 days in the event history of the Region, including the identity that made the call. Flow logs record traffic, metrics record measurements, and an instance never sees calls made to the EC2 API.',
      },
      {
        key: 'alarm-on-api',
        difficulty: 4,
        question:
          'A team must be paged within minutes whenever someone calls `StopLogging` on a trail. The trail below exists. Which design does this with CloudWatch features?',
        code: plain(`Trail:               org-audit (multi-Region)
S3 bucket:           audit-logs-123456789012
CloudWatch Logs:     (not configured)
Management events:   Read and Write`),
        correct:
          'Send the trail to a CloudWatch Logs log group, add a metric filter for the event name, and alarm on the metric',
        wrong: [
          'Turn on S3 Transfer Acceleration for the bucket so the log files arrive within seconds',
          'Enable data events on the trail, because `StopLogging` is an operation on trail data',
          'Query the event history with Logs Insights on a schedule and email the result',
        ],
        why: 'A trail can deliver its events to a CloudWatch Logs log group in addition to S3. There a metric filter that matches `StopLogging` produces a metric, and an alarm on that metric notifies through Amazon SNS. `StopLogging` is a management event that the trail already records, Transfer Acceleration is about client uploads, and the event history is not a log group that Logs Insights can query.',
      },
    ],
  ),
  ...selectFamily(
    'awso-monitoring-logging-cloudtrail-scope',
    3,
    'A trail records one category of events unless more are selected. Which categories are extra?',
    [
      {
        key: 'not-by-default',
        question:
          'An auditor asks for a record of every `GetObject` on a bucket and for automatic detection of unusual bursts of API errors. The account has one trail with default settings. Which event types must be added because a trail does not log them by default?',
        code: plain(`Trail: account-trail
  Management events:  enabled
  Data events:        none selected
  Insights events:    disabled`),
        right: [
          'Data events, which include object-level operations in Amazon S3',
          'Insights events, which report unusual API call and error rates',
        ],
        wrong: [
          'Management events, which include creating and deleting buckets',
          'Console sign-in events of IAM users in the account',
          'Events for changes to the configuration of the trail itself',
        ],
        why: 'By default a trail logs management events only: control-plane calls such as creating a bucket, sign-ins and changes to the trail are already covered. Data events (object-level S3 calls, Lambda invocations and similar high-volume operations) and Insights events (anomalies in call and error rates) are both off until selected, and both are charged separately.',
      },
      {
        key: 'organization-trail',
        difficulty: 5,
        question:
          'A company with 60 accounts in AWS Organizations wants one audit record that covers all accounts and all Regions, that new accounts join automatically, and that an administrator of a member account cannot switch off. Which statements describe the right setup?',
        right: [
          'Create an organization trail, as a multi-Region trail, from the management account or a delegated administrator',
          'Users in member accounts can see the trail but lack the permissions to stop it or delete it',
        ],
        wrong: [
          'Create one single-Region trail per member account and aggregate them with a metric filter',
          'Rely on the event history of each account, which the management account can extend to years',
          'An organization trail records S3 data events of all accounts without further selection',
          'Member accounts must each accept an invitation before their events are recorded',
        ],
        why: 'An organization trail is created by the management account or a delegated administrator and is applied to every member account, including accounts that join later; as a multi-Region trail it covers all enabled Regions. Members cannot turn off logging or delete it. Per-account trails can be stopped locally, event history is fixed at 90 days per Region, data events must still be selected, and no invitation is involved.',
      },
    ],
  ),
  ...selectFamily(
    'awso-monitoring-logging-container-insights',
    2,
    'Container Insights needs something inside the cluster that collects, and an identity that is allowed to send.',
    [
      {
        key: 'eks-addon',
        question:
          'An operator enables Container Insights on an Amazon EKS cluster by installing the add-on below. Which components does the add-on bring into the cluster?',
        code: plain(`aws eks create-addon --cluster-name retail-prod \\
  --addon-name amazon-cloudwatch-observability`),
        right: [
          'The CloudWatch agent, which runs on every node and sends metrics',
          'Fluent Bit, which collects container logs for CloudWatch Logs',
        ],
        wrong: [
          'A Prometheus server with local storage for 15 days of metrics',
          'A CloudTrail trail that records every call to the Kubernetes API',
          'An Amazon SNS topic that receives the alarms of the cluster',
        ],
        why: 'The `amazon-cloudwatch-observability` add-on installs the CloudWatch agent (with its operator) on the nodes for infrastructure metrics and Fluent Bit for container logs, so one add-on provides both. It does not deploy a Prometheus server, it creates no trail, and alarms and their notification topics remain something the operator defines.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-container-logs',
    3,
    'Follow the log line from the container to CloudWatch: who picks it up, and with which identity is it sent?',
    [
      {
        key: 'ecs-no-log-config',
        question:
          'An Amazon ECS task on AWS Fargate runs the container below. The application writes to standard output, but no log events appear anywhere in CloudWatch Logs. What is missing?',
        code: json(`{
  "family": "quote-engine",
  "executionRoleArn": "arn:aws:iam::${ACCOUNT}:role/ecsTaskExecutionRole",
  "containerDefinitions": [
    {
      "name": "quotes",
      "image": "${ACCOUNT}.dkr.ecr.us-east-2.amazonaws.com/quotes:4.8.1",
      "essential": true,
      "portMappings": [{ "containerPort": 8080 }]
    }
  ]
}`),
        correct: 'A `logConfiguration` for the container that uses the `awslogs` log driver',
        wrong: [
          'The Container Insights account setting, which forwards application output',
          'A CloudTrail data event selector for the task definition family',
          'A metric filter on the log group that the cluster creates by default',
        ],
        why: 'Container output goes nowhere unless the container definition names a log driver. With `"logDriver": "awslogs"` and the options `awslogs-group`, `awslogs-region` and `awslogs-stream-prefix`, standard output and standard error are sent to CloudWatch Logs using the task execution role. Container Insights collects performance metrics, not application output; CloudTrail and metric filters do not transport logs.',
      },
      {
        key: 'eks-identity',
        difficulty: 5,
        question:
          'After installing the `amazon-cloudwatch-observability` add-on on an EKS cluster, the agent pods are `Running` on every node, but no Container Insights metrics or logs arrive. The evidence is below. Which change fixes it?',
        code: plain(`Node IAM role policies:        AmazonEKSWorkerNodePolicy, AmazonEKS_CNI_Policy,
                               AmazonEC2ContainerRegistryReadOnly
Pod Identity associations:     none for namespace amazon-cloudwatch
Cluster IAM role policies:     AmazonEKSClusterPolicy

cloudwatch-agent pod log:
  (access-denied errors for logs:PutLogEvents and cloudwatch:PutMetricData)`),
        correct:
          'Give the agent an identity with `CloudWatchAgentServerPolicy`: the node role or a Pod Identity role',
        wrong: [
          'Attach `CloudWatchAgentServerPolicy` to the cluster IAM role used by the control plane',
          'Turn on control plane logging for the API server and the authenticator',
          'Set the account setting `containerInsights` to `enhanced` with the Amazon ECS API',
        ],
        why: 'The pods run but their calls are denied, so the agent has no permitted identity. It uses either the IAM role of the worker nodes or, as recommended, a role associated with its service account through EKS Pod Identity; that role needs `CloudWatchAgentServerPolicy`. The cluster role belongs to the control plane, not to pods on the nodes. Control plane logging is a different data source, and the `containerInsights` account setting belongs to Amazon ECS.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-serverless-ai',
    2,
    'Ask which role the service uses to write, and whether what you want to see is a number, an API call or the content itself.',
    [
      {
        key: 'lambda-no-logs',
        question:
          'A new Lambda function runs successfully, but the log group `/aws/lambda/resize-avatars` is never created. The execution role has the single policy below. What should the operator add?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::avatar-uploads-${ACCOUNT}/*"
    }
  ]
}`),
        correct:
          'The managed policy `AWSLambdaBasicExecutionRole`, which allows writing to CloudWatch Logs',
        wrong: [
          'A resource-based policy on the function that names the CloudWatch Logs service',
          'The CloudWatch agent as a Lambda layer, configured to tail standard output',
          'A subscription filter on the log group that points to the function itself',
        ],
        why: 'Lambda sends function output to CloudWatch Logs with the permissions of the execution role. The role needs `logs:CreateLogGroup`, `logs:CreateLogStream` and `logs:PutLogEvents`, which `AWSLambdaBasicExecutionRole` grants. A resource-based policy controls who may invoke the function, the agent is not how Lambda logs, and a subscription filter reads from a log group that here does not even exist yet.',
      },
      {
        key: 'bedrock-content',
        difficulty: 3,
        question:
          'A support assistant calls Amazon Bedrock. Compliance wants the full prompt and response of each request stored for review. The team already has the graph described below. What must be turned on?',
        code: plain(`Namespace: AWS/Bedrock   Dimension: ModelId
  Invocations          InvocationLatency     InvocationThrottles
  InputTokenCount      OutputTokenCount      InvocationClientErrors`),
        correct: 'Model invocation logging, with CloudWatch Logs or Amazon S3 as the destination',
        wrong: [
          'Detailed monitoring for the model, so that the metrics include the request text',
          'A metric filter on the `AWS/Bedrock` namespace that extracts each prompt',
          'The CloudWatch agent on the hosts of the model, configured to collect its logs',
        ],
        why: 'The `AWS/Bedrock` metrics are numbers: how many invocations, how long, how many tokens, how many were throttled. The content of requests and responses is captured only by model invocation logging, which is disabled by default and delivers to CloudWatch Logs, S3 or both. Metrics never carry text, metric filters work on log groups, and customers have no hosts of a Bedrock model to install an agent on.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-monitoring-logging-prometheus',
    2,
    'Notice what the workload already speaks: its metric format and its query language decide the service.',
    [
      {
        key: 'managed-prometheus',
        question:
          'A platform team runs the stack below on Amazon EKS and no longer wants to operate, scale and patch the Prometheus servers. Dashboards and alert rules written in PromQL must keep working. Which service replaces the servers?',
        code: plain(`Applications:  expose /metrics in the Prometheus format
Collection:    2 self-managed Prometheus servers (out of disk twice this quarter)
Dashboards:    Grafana, queries in PromQL`),
        correct:
          'Amazon Managed Service for Prometheus, which stores the metrics and answers PromQL',
        wrong: [
          'AWS CloudTrail Lake, which stores the metrics as events and answers SQL',
          'CloudWatch Logs Insights, which stores the metrics as log events',
          'Amazon Data Firehose, which stores the metrics in a delivery stream',
        ],
        why: 'Amazon Managed Service for Prometheus is a managed, Prometheus-compatible store: collectors send metrics to it, and it is queried with the same PromQL, so existing Grafana dashboards and rules carry over while AWS runs and scales the storage. CloudTrail Lake holds API activity, Logs Insights queries log events with its own language, and Firehose is a delivery pipeline, not a queryable store.',
      },
    ],
  ),
  ...selectFamily(
    'awso-monitoring-logging-ai-workloads',
    4,
    'Split the requirement into what is a measurement over time and what is a record of individual requests.',
    [
      {
        key: 'bedrock-monitoring',
        question:
          'A team operates an application that calls two foundation models in Amazon Bedrock. They need a graph of token consumption per model and a searchable record of individual requests for sampled quality reviews. Which actions meet these needs?',
        right: [
          'Graph `InputTokenCount` and `OutputTokenCount` from `AWS/Bedrock` by the `ModelId` dimension',
          'Enable model invocation logging to a CloudWatch Logs log group and search it there',
        ],
        wrong: [
          'Enable detailed monitoring on both models to split the token metrics by request',
          'Install the CloudWatch agent with a `bedrock` section in its metrics configuration',
          'Read each response from the CloudTrail event history within 90 days',
          'Create a subscription filter on the `AWS/Bedrock` namespace for request bodies',
        ],
        why: 'Bedrock publishes runtime metrics, including token counts, to the `AWS/Bedrock` namespace with a `ModelId` dimension, which gives the per-model graph. Individual requests and responses are recorded only when model invocation logging is enabled; in a log group they can be searched. Detailed monitoring is an EC2 feature, the agent has nothing to collect from a managed model, CloudTrail records calls rather than content, and subscription filters exist on log groups, not namespaces.',
      },
    ],
  ),
];

// SOA-C03 1.1.3, 1.1.4, 1.1.5
const alarmsDashboards: readonly QuestionSource[] = [
  ...selectFamily(
    'awso-alarms-dashboards-states',
    1,
    'An alarm is always in exactly one of three states. Which names does CloudWatch use for them?',
    [
      {
        key: 'state-names',
        question:
          'An operator lists the alarms of an account and wants to filter them by state. Which of the following are states a CloudWatch metric alarm can be in?',
        code: plain(
          `aws cloudwatch describe-alarms --state-value <STATE> --query 'MetricAlarms[].AlarmName'`,
        ),
        right: ['`INSUFFICIENT_DATA`', '`OK`'],
        wrong: ['`PENDING`', '`DISABLED`', '`BREACHING`'],
        why: 'A metric alarm is in `OK` (the metric is within the threshold), `ALARM` (it is outside the threshold) or `INSUFFICIENT_DATA` (the alarm has just started, or there is not enough data to decide). `breaching` is a way to treat missing data, not a state; an alarm whose actions are disabled keeps evaluating and keeps one of the three states; `PENDING` does not exist for alarms.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-evaluation',
    3,
    'Write down the most recent N data points and count how many of them breach. Compare that count with M.',
    [
      {
        key: 'sustained',
        difficulty: 2,
        question:
          'The alarm below pages the team for every short CPU spike. It should fire only when CPU stays above 80 percent for 15 minutes. Which change achieves that?',
        code: json(`{
  "AlarmName": "render-cpu-high",
  "Namespace": "AWS/EC2",
  "MetricName": "CPUUtilization",
  "Statistic": "Average",
  "Period": 300,
  "EvaluationPeriods": 1,
  "DatapointsToAlarm": 1,
  "Threshold": 80,
  "ComparisonOperator": "GreaterThanThreshold"
}`),
        correct: 'Set `EvaluationPeriods` and `DatapointsToAlarm` to 3 and keep the period at 300',
        wrong: [
          'Set `Period` to 15 and keep one evaluation period with one data point',
          'Set `Threshold` to 95 so that only long spikes are able to cross it',
          'Set `Statistic` to `Maximum` so that short spikes are averaged away',
        ],
        why: 'With a five-minute period, three evaluation periods of which three must breach means every data point of the last 15 minutes is above the threshold. A period is given in seconds and 15 is not a valid way to say 15 minutes; a higher threshold changes how high, not how long; and `Maximum` makes the alarm more sensitive to spikes, since one sample sets the value of the period.',
      },
      {
        key: 'three-of-three',
        question:
          'An alarm uses a 300-second period, `EvaluationPeriods` 3, `DatapointsToAlarm` 3 and fires when the value is greater than 80. Given the data points below and a starting state of `OK`, when does it go to `ALARM`?',
        code: plain(`12:00  85
12:05  90
12:10  70
12:15  88
12:20  91
12:25  95`),
        correct:
          'With the 12:25 data point, the first time the three most recent points all breach',
        wrong: [
          'With the 12:05 data point, because two breaching points in a row are enough',
          'With the 12:15 data point, because three breaching points have occurred by then',
          'With the 12:10 data point, because the average of the first three is above 80',
        ],
        why: 'The alarm looks at the three most recent data points and needs all three to breach. At 12:10 the window is 85, 90, 70; at 12:15 it is 90, 70, 88; at 12:20 it is 70, 88, 91: each still contains the 70. Only at 12:25 is the window 88, 91, 95. The alarm does not count breaches since it started, and it does not average data points across periods.',
      },
      {
        key: 'm-of-n',
        difficulty: 4,
        question:
          'A latency alarm uses a 60-second period, `EvaluationPeriods` 5, `DatapointsToAlarm` 3 and the operator `GreaterThanThreshold` with a threshold of 400 ms. After the five data points below, starting from `OK`, which state is it in?',
        code: plain(`09:01  412
09:02  380
09:03  455
09:04  390
09:05  431`),
        correct: '`ALARM`, because three of the last five data points breach, consecutive or not',
        wrong: [
          '`OK`, because the alarm needs three breaching data points directly after each other',
          '`OK`, because the average of the five data points is only slightly above 400',
          '`INSUFFICIENT_DATA`, because two of the five data points are below the threshold',
        ],
        why: 'This is an M out of N alarm: 3 out of the most recent 5 data points must breach, and they do not have to be consecutive. 412, 455 and 431 breach, so the alarm changes to `ALARM` with the 09:05 point. The alarm never averages the points of the window, and `INSUFFICIENT_DATA` is about data that is absent, not about values on the healthy side.',
      },
    ],
  ),
  ...selectFamily(
    'awso-alarms-dashboards-missing-data',
    3,
    'Decide what silence means for this metric: nothing happened, or the sender is gone.',
    [
      {
        key: 'event-only-metric',
        question:
          'A metric filter publishes `OrderFailures` only when a failure is logged. The alarm below therefore spends most of the day in `INSUFFICIENT_DATA`, which hides it on the status board. Which changes each keep the alarm in `OK` while there are no failures?',
        code: json(`{
  "AlarmName": "order-failures",
  "MetricName": "OrderFailures",
  "Statistic": "Sum",
  "Period": 60,
  "EvaluationPeriods": 5,
  "Threshold": 0,
  "ComparisonOperator": "GreaterThanThreshold",
  "TreatMissingData": "missing"
}`),
        right: [
          'Set `TreatMissingData` to `notBreaching` on the alarm',
          'Give the metric filter a default value of 0 for periods without a match',
        ],
        wrong: [
          'Set `TreatMissingData` to `breaching` on the alarm',
          'Change the statistic of the alarm from `Sum` to `SampleCount`',
          'Lower `EvaluationPeriods` to 1 so that fewer points are needed',
        ],
        why: 'With `missing`, an alarm whose evaluated data points are all absent goes to `INSUFFICIENT_DATA`. For a metric that reports only when something happens, silence means all is well: `notBreaching` treats absent points as good, and a default value of 0 on the filter removes the gaps at the source. `breaching` would raise the alarm whenever nothing fails, and neither the statistic nor the number of periods creates data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-missing-heartbeat',
    4,
    'When the sender dies, no value arrives at all. Which setting decides what an absent data point counts as?',
    [
      {
        key: 'heartbeat',
        question:
          'A batch worker publishes `Heartbeat` with the value 1 every minute while it is healthy. Last week the worker crashed, the metric stopped, and nobody was told. Which setting makes the alarm below fire when the heartbeat stops arriving?',
        code: json(`{
  "AlarmName": "worker-heartbeat",
  "Namespace": "Batch/Worker",
  "MetricName": "Heartbeat",
  "Statistic": "Sum",
  "Period": 60,
  "EvaluationPeriods": 3,
  "Threshold": 1,
  "ComparisonOperator": "LessThanThreshold"
}`),
        correct: '`"TreatMissingData": "breaching"`, so that absent data points count as failures',
        wrong: [
          '`"TreatMissingData": "notBreaching"`, so that absent data points count as healthy',
          '`"TreatMissingData": "ignore"`, so that the alarm re-evaluates the last value',
          '`"DatapointsToAlarm": 1`, so that a single low data point is enough',
        ],
        why: 'A crashed worker sends nothing at all, so there is never a data point below 1 to compare. Only the treatment of missing data can turn silence into an alarm: `breaching` counts each absent point as outside the threshold, and after three of them the alarm fires. `notBreaching` reports health during the outage, `ignore` freezes the current state, and a lower data point count does not help when no points exist.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-statistics',
    3,
    'An average hides the slow tail. Which statistic describes what the slowest requests experience?',
    [
      {
        key: 'percentile',
        question:
          'Customers report that some checkout requests take several seconds, but the alarm below has never fired. Which change makes the alarm reflect the slowest one percent of requests?',
        code: plain(`Metric: AWS/ApplicationELB TargetResponseTime (seconds), last hour
  Average  0.21
  p50      0.12
  p90      0.34
  p99      4.80

Alarm: Statistic=Average  Threshold=1.0  ComparisonOperator=GreaterThanThreshold`),
        correct: 'Set the statistic to `p99`, a percentile, and keep a threshold in seconds',
        wrong: [
          'Set the statistic to `SampleCount` and raise the threshold to the request rate',
          'Set the statistic to `Minimum` so that the fastest requests are excluded',
          'Set the statistic to `Sum` so that slow requests add up across the period',
        ],
        why: 'The average is dominated by the many fast requests and sits far below the threshold while the 99th percentile is almost five seconds. A percentile statistic such as `p99` reports the value that 99 percent of samples stay under, which is the tail the customers feel. `SampleCount` counts requests, `Minimum` reports the single fastest one, and `Sum` of response times grows with traffic rather than slowness.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-math-anomaly',
    3,
    'Ask what the threshold is compared with: a raw metric, a value computed from several metrics, or a learned band.',
    [
      {
        key: 'metric-math',
        question: 'What does the alarm defined below compare with its threshold of 5?',
        code: json(`{
  "AlarmName": "api-error-rate",
  "ComparisonOperator": "GreaterThanThreshold",
  "Threshold": 5,
  "EvaluationPeriods": 3,
  "Metrics": [
    { "Id": "errors", "ReturnData": false,
      "MetricStat": { "Metric": { "Namespace": "AWS/ApiGateway", "MetricName": "5XXError" },
                      "Period": 60, "Stat": "Sum" } },
    { "Id": "requests", "ReturnData": false,
      "MetricStat": { "Metric": { "Namespace": "AWS/ApiGateway", "MetricName": "Count" },
                      "Period": 60, "Stat": "Sum" } },
    { "Id": "rate", "Expression": "100 * errors / requests", "ReturnData": true }
  ]
}`),
        correct: 'The percentage of requests that failed with a 5XX error in each minute',
        wrong: [
          'The number of 5XX errors in each minute, ignoring the request count',
          'Each of the three entries in turn, firing when any one of them exceeds 5',
          'The number of requests in each minute, divided by one hundred',
        ],
        why: 'An alarm can watch a metric math expression. Exactly one entry returns data, here `rate`, and that is the series the threshold applies to: errors divided by requests, times 100. The two raw metrics are inputs only (`ReturnData` is false). An error percentage stays meaningful when traffic grows or shrinks, which a fixed error count does not.',
      },
      {
        key: 'anomaly-band',
        difficulty: 4,
        question:
          'Request volume for a booking site follows the pattern below. A static low-traffic alarm at 500 requests fires every night, and at 100 it misses a daytime outage in which traffic fell to 900. Which alarm type detects "much lower than usual for this time of day"?',
        code: plain(`RequestCount per 5 minutes (typical weekday)
  03:00   180
  09:00   2,400
  13:00   3,900
  20:00   2,100`),
        correct:
          'An anomaly detection alarm that fires when the metric goes below the expected band',
        wrong: [
          'A composite alarm that combines the two static alarms with an `AND` rule',
          'A static alarm on the `Minimum` statistic with a one-day period',
          'A static alarm at 500 with missing data treated as `notBreaching`',
        ],
        why: 'Anomaly detection trains a model on the history of the metric, including its daily and weekly cycles, and produces a band of expected values; the alarm compares the metric with the band instead of a fixed number, so 900 at midday is abnormal while 180 at night is not. Combining two wrong static thresholds stays wrong, a one-day minimum is always the night value, and missing-data treatment is irrelevant because data is present.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-composite',
    3,
    'A composite alarm watches other alarms, not metrics. Put the notification where the combined judgment is made.',
    [
      {
        key: 'reduce-noise',
        question:
          'High CPU alone is normal during batch runs, and slow responses alone often come from one bad client. The on-call engineer should be paged only when both alarms below are in `ALARM` at once. What should the operator build?',
        code: plain(`web-cpu-high       ALARM   (action: arn:aws:sns:us-west-2:${ACCOUNT}:oncall-page)
web-latency-high   OK      (action: arn:aws:sns:us-west-2:${ACCOUNT}:oncall-page)`),
        correct:
          'A composite alarm with the rule `ALARM("web-cpu-high") AND ALARM("web-latency-high")` that pages, and no paging action on the two',
        wrong: [
          'A metric math alarm that adds the CPU and latency metrics and pages on the total',
          'A second SNS topic for latency so that each alarm pages through its own topic',
          'A dashboard with both alarm widgets that the on-call engineer must keep open',
        ],
        why: 'A composite alarm evaluates a rule over the states of other alarms. With `AND`, it enters `ALARM` only while both are in `ALARM`; moving the paging action to the composite and removing it from the two underlying alarms means one page for the real condition. Adding unrelated units is meaningless, separate topics still page for each alarm, and a dashboard does not notify anyone.',
      },
      {
        key: 'suppress-maintenance',
        difficulty: 5,
        question:
          'Four alarms watch one service. During an incident the team gets four pages, and during the nightly maintenance job, which sets the alarm `maintenance-active` to `ALARM`, they get pages that nobody needs. They want one page per incident and none during maintenance. Which setup achieves both?',
        code: plain(`svc-5xx-high   svc-latency-high   svc-queue-depth-high   svc-healthy-hosts-low
   each with action: arn:aws:sns:eu-central-1:${ACCOUNT}:svc-oncall

maintenance-active   (ALARM from 01:00 to 01:40 UTC every night)`),
        correct:
          'One composite alarm with an `OR` rule over the four, the SNS action on the composite only, and `maintenance-active` as its actions suppressor',
        wrong: [
          'One composite alarm with an `OR` rule over the four that pages, while the four alarms also keep their SNS action',
          'One composite alarm with the rule `NOT ALARM("maintenance-active")` and the SNS action kept on each of the four alarms',
          'A filter policy on the SNS subscription that drops messages whose subject contains the word maintenance',
        ],
        why: 'A composite alarm with `OR` is in `ALARM` when any underlying alarm is, and it notifies once on that transition, provided the underlying alarms no longer notify themselves. Naming `maintenance-active` as the actions suppressor stops the composite from running its actions while that alarm is in `ALARM`. Keeping the actions on the four alarms keeps the duplicate pages, and a subject filter cannot know why an alarm fired.',
      },
    ],
  ),
  ...selectFamily(
    'awso-alarms-dashboards-composite-actions',
    4,
    'Some alarm actions need a metric with a resource dimension to act on. A composite alarm has no metric.',
    [
      {
        key: 'allowed-actions',
        question:
          'An operator replaces several metric alarms on an instance with one composite alarm and wants to move the existing actions to it. Which actions can a composite alarm perform itself?',
        right: [
          'Publish a notification to an Amazon SNS topic',
          'Invoke an AWS Lambda function with the alarm details',
        ],
        wrong: [
          'Reboot or recover the EC2 instance through an EC2 action',
          'Run a step scaling policy of an Auto Scaling group',
          'Stop or terminate the EC2 instance through an EC2 action',
        ],
        why: 'A composite alarm can notify an SNS topic, invoke a Lambda function, and create an OpsItem or an incident in Systems Manager. EC2 actions (stop, terminate, reboot, recover) and Auto Scaling actions are available only on metric alarms. If the combined condition must restart an instance, let the composite invoke a Lambda function or route its state change through EventBridge to an automation.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-ec2-actions',
    3,
    'Match the failing status check to who can fix it: AWS hardware underneath, or the software inside the instance.',
    [
      {
        key: 'recover',
        difficulty: 2,
        question:
          'A single EC2 instance runs a license server that must keep its instance ID and private IP address. If the underlying host fails, the instance should be moved to healthy hardware without anyone being awake. Which alarm does that?',
        code: plain(`Instance:    i-0d4c3b2a19f8e7d65  (EBS-backed, not in an Auto Scaling group)
Requirement: same instance ID, same private IP, same Elastic IP after the fix`),
        correct: 'An alarm on `StatusCheckFailed_System` with the EC2 `recover` action',
        wrong: [
          'An alarm on `StatusCheckFailed_Instance` with the EC2 `terminate` action',
          'An alarm on `CPUUtilization` below 1 percent with the EC2 `stop` action',
          'An alarm on `NetworkIn` equal to zero with an Amazon SNS notification',
        ],
        why: 'The system status check fails when the AWS hardware or infrastructure under the instance has a problem. The `recover` action moves the instance to a healthy host and keeps its instance ID, private IP addresses, Elastic IP addresses and metadata; only what was in memory is lost. Terminating destroys the instance, stopping leaves it down, and a notification still needs a person to act.',
      },
      {
        key: 'reboot',
        question:
          'An instance occasionally hangs because of a kernel problem; the evidence is below. The team wants an automatic first response while they work on the real fix. Which alarm action fits this failure?',
        code: plain(`aws ec2 describe-instance-status --instance-ids i-07a6b5c4d3e2f1098

SystemStatus:    ok
InstanceStatus:  impaired   (reachability: failed)`),
        correct: 'The EC2 `reboot` action on an alarm that watches `StatusCheckFailed_Instance`',
        wrong: [
          'The EC2 `recover` action on an alarm that watches `StatusCheckFailed_Instance`',
          'The EC2 `recover` action on an alarm that watches `StatusCheckFailed_System`',
          'The EC2 `stop` action on an alarm that watches `StatusCheckFailed_System`',
        ],
        why: 'The system check passes and the instance check fails, so the host is fine and the problem is inside the instance: software, configuration or the operating system. A reboot is the matching automatic response. The `recover` action is meant for system check failures and cannot be used with the instance status check metric, and an alarm on the system metric would never fire here because that check is passing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-lambda-action',
    4,
    'The alarm calls the function as a service principal. Check whether the function allows that particular principal.',
    [
      {
        key: 'missing-permission',
        question:
          'An alarm lists the Lambda function `quarantine-host` as its `ALARM` action. The alarm changed state, and its history shows that the action failed. The function policy is below. What is the cause?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "from-rules",
      "Effect": "Allow",
      "Principal": { "Service": "events.amazonaws.com" },
      "Action": "lambda:InvokeFunction",
      "Resource": "arn:aws:lambda:us-east-1:${ACCOUNT}:function:quarantine-host"
    }
  ]
}`),
        correct:
          'The policy lacks a statement for the principal `lambda.alarms.cloudwatch.amazonaws.com`',
        wrong: [
          'The policy must name the principal `sns.amazonaws.com`, since alarms act through topics',
          'The function needs an execution role that allows `cloudwatch:DescribeAlarms`',
          'The function must be subscribed to the default event bus before alarms can call it',
        ],
        why: 'When an alarm invokes a function directly, CloudWatch calls it as the service principal `lambda.alarms.cloudwatch.amazonaws.com`, and the resource-based policy of the function must allow `lambda:InvokeFunction` for that principal, preferably limited to the account and the alarm. The existing statement only lets EventBridge rules invoke it. No topic is involved, and the execution role governs what the function may do, not who may call it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-eventbridge',
    3,
    'Every alarm state change is also an event. Read the pattern field by field: all of them must match.',
    [
      {
        key: 'state-change-rule',
        question:
          'An operator wants a ticket for alarms without editing each alarm, and creates a rule on the default event bus with the pattern below and a ticketing function as its target. For which events does the function run?',
        code: json(`{
  "source": ["aws.cloudwatch"],
  "detail-type": ["CloudWatch Alarm State Change"],
  "detail": {
    "alarmName": [{ "prefix": "prod-" }],
    "state": { "value": ["ALARM"] }
  }
}`),
        correct: 'Whenever an alarm whose name starts with `prod-` changes into the `ALARM` state',
        wrong: [
          'Whenever any alarm in the account changes state, in either direction',
          'Every minute for as long as an alarm named `prod-` stays in the `ALARM` state',
          'Whenever an alarm whose name starts with `prod-` is created or deleted',
        ],
        why: 'CloudWatch sends an event with the source `aws.cloudwatch` and the detail type `CloudWatch Alarm State Change` each time an alarm changes state. The pattern narrows that to alarm names with the prefix `prod-` and a new state of `ALARM`; every listed field must match. Events are emitted on transitions, not repeatedly while a state lasts, and returning to `OK` does not match the value.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-notification-troubleshooting',
    4,
    'Follow the message hop by hop: alarm state change, permission to publish, encryption, subscription. Find the first hop that fails.',
    [
      {
        key: 'pending-confirmation',
        difficulty: 1,
        question:
          'An alarm went to `ALARM` and its history shows that the notification was published to the topic, but the new team member received no email. The subscription list is below. What has to happen?',
        code: plain(`aws sns list-subscriptions-by-topic --topic-arn arn:aws:sns:us-east-2:${ACCOUNT}:db-alerts

Protocol  Endpoint                   SubscriptionArn
email     lead@example.com           arn:aws:sns:us-east-2:${ACCOUNT}:db-alerts:5f0c...
email     new.hire@example.com       PendingConfirmation`),
        correct: 'The recipient must open the confirmation message and confirm the subscription',
        wrong: [
          'The alarm must be recreated so that it picks up the new subscription',
          'The topic policy must list the email address as an allowed principal',
          'The email address must be verified in Amazon SES by an administrator',
        ],
        why: 'An email subscription delivers nothing until the owner of the address confirms it through the link Amazon SNS sends; until then its ARN reads `PendingConfirmation`. The alarm publishes to the topic, not to individual subscribers, so it needs no change, and neither a topic policy entry nor SES verification is part of subscribing an address.',
      },
      {
        key: 'state-transitions',
        difficulty: 3,
        question:
          'A disk-space alarm has been in `ALARM` since Friday evening. On Monday the team asks why they received a single email on Friday and nothing afterwards. The alarm history is below. What explains it?',
        code: plain(`Fri 18:42  State update   OK -> ALARM
Fri 18:42  Action         Published notification to arn:aws:sns:...:storage-alerts
(no further entries)`),
        correct:
          'Notification actions run when the alarm changes state, not while it stays in a state',
        wrong: [
          'Amazon SNS suppresses repeated messages with the same subject for 72 hours',
          'An alarm disables its own actions after the first successful notification',
          'Alarms are evaluated only on business days unless a schedule is configured',
        ],
        why: 'Apart from Auto Scaling actions, an alarm performs its actions on a state transition and does not repeat them while the condition persists. One transition on Friday means one email. If reminders are needed, something else must generate them, for example a scheduled check of alarms that are still in `ALARM`. SNS does not deduplicate standard-topic messages like that, and alarms neither disable themselves nor skip weekends.',
      },
      {
        key: 'topic-policy',
        question:
          'An alarm in account 123456789012 names the topic below, which is used for bucket notifications, as its action. The alarm history shows that publishing failed. Which change to the topic fixes it?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "s3.amazonaws.com" },
      "Action": "sns:Publish",
      "Resource": "arn:aws:sns:ap-south-1:${ACCOUNT}:platform-events",
      "Condition": { "StringEquals": { "aws:SourceAccount": "${ACCOUNT}" } }
    }
  ]
}`),
        correct:
          'Add a statement that allows `sns:Publish` for the principal `cloudwatch.amazonaws.com`',
        wrong: [
          'Add a statement that allows `sns:Subscribe` for the principal `cloudwatch.amazonaws.com`',
          'Change the condition key to `aws:SourceArn` with the ARN of the bucket',
          'Remove the condition so that the existing statement covers every source',
        ],
        why: 'The access policy of a topic decides who may publish to it. This one allows only Amazon S3. CloudWatch alarms publish as the service principal `cloudwatch.amazonaws.com`, so the policy needs a statement for it, ideally limited to the account and its alarms through conditions. Subscribing is a different action, and editing the S3 statement, with or without its condition, never admits another service.',
      },
      {
        key: 'encrypted-topic',
        difficulty: 5,
        question:
          'After server-side encryption with a customer managed key was enabled on a topic, alarms stopped notifying, while messages published by an administrator with the CLI still arrive. The topic policy allows `cloudwatch.amazonaws.com` to publish. The key policy is below. What is missing?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "account-admin",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::${ACCOUNT}:root" },
      "Action": "kms:*",
      "Resource": "*"
    }
  ]
}`),
        correct:
          'A key policy statement that lets `cloudwatch.amazonaws.com` use `kms:GenerateDataKey*` and `kms:Decrypt`',
        wrong: [
          'A key policy statement that lets `sns.amazonaws.com` use `kms:Encrypt` and `kms:ReEncrypt*`',
          'A topic policy statement that lets `kms.amazonaws.com` use `sns:Publish` on the topic',
          'An IAM policy on the administrator that allows `kms:GenerateDataKey*` for the alarm',
        ],
        why: 'To publish to an encrypted topic, the publisher must be able to use the key. The administrator can, through IAM and the account statement; CloudWatch is a service principal and is covered only if the key policy names it with `kms:GenerateDataKey*` and `kms:Decrypt`. That is why manual publishes work and alarm publishes fail. The topic policy is already correct, KMS never publishes, and permissions of a user do not transfer to the alarm.',
      },
    ],
  ),
  ...selectFamily(
    'awso-alarms-dashboards-sns-fanout',
    3,
    'A queue is a resource with its own policy. Who is the sender from the point of view of the queue?',
    [
      {
        key: 'sqs-subscription',
        question:
          'Alarm notifications published to the topic `ops-alarms` should also be stored in the Amazon SQS queue `alarm-audit` in the same account for later processing. The queue stays empty. Which pieces are required for delivery to the queue?',
        code: plain(`Topic:  arn:aws:sns:us-west-1:${ACCOUNT}:ops-alarms
Queue:  arn:aws:sqs:us-west-1:${ACCOUNT}:alarm-audit   (access policy: empty)`),
        right: [
          'A subscription on the topic with the protocol `sqs` and the queue ARN as its endpoint',
          'A queue policy that allows `sns.amazonaws.com` to send, limited to the topic ARN',
        ],
        wrong: [
          'A queue policy that allows `cloudwatch.amazonaws.com` to send to the queue',
          'A FIFO queue, because standard queues cannot be subscribed to a topic',
          'A confirmation email that the queue owner answers within three days',
        ],
        why: 'The topic delivers to its subscriptions, so the queue must be subscribed with the `sqs` protocol, and the queue must accept messages from Amazon SNS: a queue policy statement for the principal `sns.amazonaws.com` with `sqs:SendMessage`, conditioned on `aws:SourceArn` being the topic. The alarm never talks to the queue directly, standard queues are the normal case, and no email confirmation is involved for a queue.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-dashboards',
    2,
    'A dashboard is a saved view, not a copy of data. Ask where the view lives and with whose permissions the data is read.',
    [
      {
        key: 'multi-region',
        difficulty: 1,
        question:
          'An application runs in two Regions. The operator wants load balancer metrics from both next to each other on one screen. What does CloudWatch offer?',
        code: plain(`eu-west-1:       AWS/ApplicationELB RequestCount  (app/shop-eu/5c1d...)
ap-northeast-1:  AWS/ApplicationELB RequestCount  (app/shop-ap/9e7a...)`),
        correct: 'One dashboard, since dashboards are global and each widget can name its Region',
        wrong: [
          'One dashboard per Region, since a dashboard can read only its own Region',
          'A metric stream that copies the metrics of one Region into the other',
          'A composite alarm per Region, since widgets cannot show raw metrics',
        ],
        why: 'CloudWatch dashboards are not tied to a Region: one dashboard can hold widgets that read metrics from different Regions, so both load balancers fit on a single screen. Nothing needs to be copied between Regions for viewing, and widgets display metrics directly; alarms are optional additions to a dashboard, not a requirement.',
      },
      {
        key: 'shared-widgets',
        difficulty: 4,
        question:
          'A dashboard was shared with a vendor by email address. The vendor signs in and sees the metric graphs, but the widgets below are empty. Why?',
        code: plain(`Widget                               Vendor sees
CPU and latency line graphs          data
Logs Insights table (top errors)     no data
Composite alarm status               no data`),
        correct:
          'The role created for sharing grants only basic metric and alarm reads; these widget types need added permissions',
        wrong: [
          'Shared dashboards are static snapshots, and those widgets were added after sharing',
          'The vendor must first accept a resource share in AWS Resource Access Manager',
          'Log and alarm widgets are shown only to viewers in the same AWS Organization',
        ],
        why: 'Sharing creates an IAM role that the sign-in page uses on behalf of viewers, with a small set of read permissions for metric data and alarms. Logs Insights table widgets and composite alarm widgets need extra statements on that role before shared viewers can see them. Shared dashboards are live, RAM is not involved, and viewers do not need an AWS account or organization membership at all.',
      },
    ],
  ),
  ...selectFamily(
    'awso-alarms-dashboards-sharing',
    2,
    'Sharing is for people outside the console. What do they need, and what do they not need?',
    [
      {
        key: 'sharing-options',
        question:
          'A finance manager without AWS access should be able to look at one CloudWatch dashboard on a wall display and a laptop. Which statements about sharing a dashboard are correct?',
        right: [
          'It can be shared with specific email addresses, and each person signs in with a password',
          'People who view a shared dashboard do not need an AWS account or an IAM user',
        ],
        wrong: [
          'People who view a shared dashboard can edit widgets unless a deny policy is attached',
          'A dashboard can be shared only with accounts in the same AWS Organization',
          'Sharing requires copying the metrics behind each widget to a public S3 bucket',
        ],
        why: 'A dashboard can be shared with a few named email addresses (each viewer sets a password), publicly through a link, or with users of a single sign-on provider. Viewers reach it through a web page without an AWS account, and they can look but not change anything. No data is copied anywhere: the page reads the metrics through a role created for sharing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-cross-account',
    3,
    'Name the account that looks and the accounts that are looked at, and ask who must agree to what.',
    [
      {
        key: 'observability',
        question:
          'An operations team works in a dedicated monitoring account and wants to search logs, graph metrics and follow traces of 40 workload accounts in the same Region from there, without switching roles. Which feature provides this?',
        code: plain(`Monitoring account:  123456789012  (us-east-1)
Source accounts:     40 workload accounts in the organization (us-east-1)
Needed:              metrics, log groups, traces`),
        correct:
          'CloudWatch cross-account observability: a sink in the monitoring account and a link from each source account',
        wrong: [
          'Dashboard sharing by email address from each of the 40 source accounts',
          'An organization trail that delivers the metrics and logs to one S3 bucket',
          'A subscription filter in every account that forwards its metrics to SNS',
        ],
        why: 'Cross-account observability connects source accounts to a monitoring account within a Region: the monitoring account has a sink, each source account creates a link to it and chooses which telemetry to share (metrics, log groups, traces and more). The monitoring account then works with that data as if it were its own. Dashboard sharing is for viewers without AWS access, a trail records API calls, and subscription filters carry log events, not metrics.',
      },
    ],
  ),
  ...selectFamily(
    'awso-alarms-dashboards-cross-account-setup',
    5,
    'Check the scope of each link in the chain: per account, per Region, and which side creates it.',
    [
      {
        key: 'two-regions',
        question:
          'A company sets up CloudWatch cross-account observability so that a monitoring account sees the telemetry of its workload accounts. The workloads run in eu-west-1 and us-east-2, and new accounts are added monthly. Which statements about the setup are correct?',
        right: [
          'Sharing works within a Region, so a sink and links are needed in each of the two Regions',
          'The link is created in each source account and points to the sink of the monitoring account',
        ],
        wrong: [
          'One sink in eu-west-1 automatically receives the telemetry of every other Region',
          'The monitoring account creates the links and the source accounts cannot remove them',
          'Shared log groups are copied into the monitoring account and billed there a second time',
          'A source account can be linked to only one monitoring account at any time',
        ],
        why: 'Cross-account observability is configured per Region: the monitoring account has one sink per Region, and each source account creates and manages a link to that sink, which is easy to automate for new accounts. Telemetry is not copied; the monitoring account reads it in place, and sharing logs and metrics adds no charge. A source account can link to several monitoring accounts.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-alarms-dashboards-opsitem',
    2,
    'Separate telling someone from recording work to be done. Which Systems Manager tool tracks operational issues?',
    [
      {
        key: 'create-opsitem',
        question:
          'When the alarm below fires, the team wants more than an email: a tracked work item that carries the alarm details and can be assigned and resolved, in the AWS tool operators already use. Which alarm action provides that directly?',
        code: plain(`Alarm:    backup-job-failed
State:    ALARM
Wanted:   an item with status, owner and history in Systems Manager`),
        correct: 'Create an OpsItem in OpsCenter, a tool of AWS Systems Manager',
        wrong: [
          'Create a parameter in Parameter Store that holds the alarm name',
          'Create a maintenance window that opens when the alarm fires',
          'Create a patch baseline that lists the alarm as an exception',
        ],
        why: 'A metric alarm can create an OpsItem in Systems Manager OpsCenter when it goes into `ALARM`. An OpsItem is a record of an operational issue with a status, related resources and runbooks, which is what the team asks for. Parameter Store holds configuration values, a maintenance window schedules disruptive tasks, and a patch baseline defines which patches are approved.',
      },
    ],
  ),
  ...selectFamily(
    'awso-alarms-dashboards-direct-actions',
    2,
    'Recall the short list of things an alarm can do by itself. Everything else needs something in between.',
    [
      {
        key: 'metric-alarm-actions',
        question:
          'An operator designs the response to an alarm on the `CPUUtilization` of one EC2 instance. Which responses can the metric alarm perform directly, without EventBridge or other glue?',
        right: [
          'Stop, reboot or terminate that instance with an EC2 action',
          'Publish a message to an Amazon SNS topic for the team',
        ],
        wrong: [
          'Start an AWS CodePipeline execution that redeploys the application',
          'Update a record in an Amazon Route 53 hosted zone',
          'Start an update of an AWS CloudFormation stack',
        ],
        why: 'A metric alarm can notify an SNS topic, invoke a Lambda function, perform EC2 actions on the instance its metric belongs to, drive scaling policies, and create OpsItems or incidents in Systems Manager. Other reactions, such as starting a pipeline, changing DNS or updating a stack, are reached indirectly: through a Lambda function, or through an EventBridge rule on the alarm state change event.',
      },
    ],
  ),
];

// SOA-C03 1.2.1, 1.2.2, 1.2.3
const remediationAutomation: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-remediation-automation-event-buses',
    1,
    'Events from AWS services always arrive in one particular place. A rule only sees the bus it is attached to.',
    [
      {
        key: 'default-bus',
        question:
          'An EC2 instance in the account changes state and Amazon EC2 emits the event below. On which event bus must a rule be created to react to it?',
        code: json(`{
  "source": "aws.ec2",
  "detail-type": "EC2 Instance State-change Notification",
  "region": "eu-north-1",
  "detail": { "instance-id": "i-0aa11bb22cc33dd44", "state": "stopped" }
}`),
        correct: 'On the default event bus of the account in that Region',
        wrong: [
          'On a partner event bus that is associated with Amazon EC2',
          'On any custom event bus, since AWS events are copied to all buses',
          'On the event bus of the organization management account',
        ],
        why: 'When an AWS service in an account emits an event, it goes to the default event bus of that account, in the Region where it happened. Custom event buses receive only what applications or rules send to them, and partner event buses receive events from software-as-a-service partners, not from AWS services. Nothing is copied to other buses or accounts unless a rule forwards it.',
      },
      {
        key: 'custom-bus-rule',
        difficulty: 2,
        question:
          'A rule that should react to stopped EC2 instances was created as shown and never matches, although instances are stopped every evening in this Region. What is wrong?',
        code: plain(`aws events put-rule --name notify-stopped --event-bus-name ops-automation \\
  --event-pattern '{"source":["aws.ec2"],"detail-type":["EC2 Instance State-change Notification"],"detail":{"state":["stopped"]}}'`),
        correct:
          'The rule is on a custom event bus, and EC2 events are delivered to the default bus',
        wrong: [
          'The pattern must list the instance IDs, because a state alone cannot match',
          'The rule needs a schedule expression in addition to its event pattern',
          'The pattern values must be plain strings and not arrays of strings',
        ],
        why: 'A rule evaluates only the events that arrive on its own bus. `ops-automation` is a custom bus, and events from AWS services go to the default bus, so this rule never sees them. Create the rule on the default bus, or add a rule there that forwards the events. The pattern itself is valid: values are written as arrays, unlisted fields are ignored, and a rule has either a pattern or a schedule.',
      },
    ],
  ),
  ...selectFamily(
    'awso-remediation-automation-pattern-matching',
    2,
    'Inside one field, the listed values are alternatives. Across fields, every listed field has to match.',
    [
      {
        key: 'array-is-or',
        question: 'A rule on the default event bus uses the pattern below. Which events match it?',
        code: json(`{
  "source": ["aws.ec2"],
  "detail-type": ["EC2 Instance State-change Notification"],
  "detail": {
    "state": ["stopped", "terminated"]
  }
}`),
        right: [
          'An EC2 state-change event whose `detail.state` is `terminated`',
          'An EC2 state-change event whose `detail.state` is `stopped`',
        ],
        wrong: [
          'An EC2 state-change event whose `detail.state` is `stopping`',
          'An Auto Scaling event that reports a terminated instance',
          'An EC2 state-change event whose `detail.state` is `running`',
        ],
        why: 'Each field named in a pattern must match, and an array of values means any one of them. So the source must be `aws.ec2`, the detail type must be the state-change notification, and the state must be exactly `stopped` or `terminated`. `stopping` and `running` are different values, and an event from Auto Scaling has a different source, whatever its detail says.',
      },
      {
        key: 'pattern-rules',
        difficulty: 3,
        question:
          'An operator reviews the pattern below before deploying it. Which statements about how EventBridge evaluates it are correct?',
        code: json(`{
  "source": ["aws.health"],
  "detail": {
    "service": ["EC2", "EBS"],
    "eventTypeCategory": ["issue"]
  }
}`),
        right: [
          'An event must match both `detail.service` and `detail.eventTypeCategory` to be selected',
          'Fields of the event that the pattern does not mention, such as `region`, are ignored',
        ],
        wrong: [
          'An event that matches `detail.service` alone is selected, since fields are alternatives',
          'An event with the category `Issue` is selected, since values are compared without case',
          'An event must contain no fields other than the ones in the pattern to be selected',
        ],
        why: 'A pattern is a set of conditions that must all hold: the source, one of the two services, and the category. Values within one array are alternatives; fields are not. Anything the pattern does not mention may have any value. Matching is exact and case-sensitive, so `Issue` is not `issue` unless the pattern uses an operator such as `equals-ignore-case`.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-pattern-troubleshooting',
    3,
    'Compare the pattern with a real event character by character, then check each operator against the value.',
    [
      {
        key: 'case-sensitive',
        question:
          'The rule below should start a cleanup when an instance is terminated. `MatchedEvents` for the rule stays at zero while instances are terminated daily. A captured event is shown next to the pattern. Why does it not match?',
        code: plain(`Pattern:
{ "source": ["aws.ec2"],
  "detail-type": ["EC2 Instance State-change Notification"],
  "detail": { "state": ["Terminated"] } }

Event:
{ "source": "aws.ec2",
  "detail-type": "EC2 Instance State-change Notification",
  "detail": { "instance-id": "i-05f6e7d8c9b0a1234", "state": "terminated" } }`),
        correct:
          'Pattern values are matched exactly, and `Terminated` differs from `terminated` in case',
        wrong: [
          'The pattern omits `instance-id`, and every field of the event must be listed',
          'The event has a string where the pattern has an array, so the types differ',
          'The rule needs an input transformer before a pattern can read `detail`',
        ],
        why: 'EventBridge compares values exactly, including upper and lower case. The event says `terminated`; the pattern asks for `Terminated`. Correct the value, or use `{"equals-ignore-case": "terminated"}`. Fields missing from a pattern are simply ignored, arrays in a pattern are how alternatives are written for scalar event values, and an input transformer shapes what a target receives after a match.',
      },
      {
        key: 'operators',
        difficulty: 4,
        question:
          'An application puts order events on a custom bus. Which of the events is matched by the pattern below?',
        code: json(`{
  "source": ["shop.orders"],
  "detail": {
    "total": [{ "numeric": [">", 1000] }],
    "country": [{ "anything-but": "SE" }],
    "coupon": [{ "exists": false }]
  }
}`),
        correct: '`total` 1450, `country` `NO`, and no `coupon` field in the detail',
        wrong: [
          '`total` 1450, `country` `SE`, and no `coupon` field in the detail',
          '`total` 1000, `country` `NO`, and no `coupon` field in the detail',
          '`total` 2300, `country` `DK`, and `coupon` set to `SPRING10`',
        ],
        why: 'All three conditions must hold. `numeric` with `>` 1000 excludes exactly 1000; `anything-but` `SE` excludes Swedish orders; `exists: false` requires that the `coupon` field is absent. Only the order for 1450 from `NO` without a coupon satisfies every condition. Each other event fails one: the country, the amount, or the presence of a coupon.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-cloudtrail-events',
    3,
    'API-call events reach EventBridge by way of CloudTrail. Ask what CloudTrail records and which calls a rule is allowed to see.',
    [
      {
        key: 'needs-trail',
        question:
          'A rule with the pattern below should alert when a bucket is deleted. The pattern was tested against a sample event and matches, but in the real account nothing ever arrives. The account setup is listed. What is missing?',
        code: plain(`Pattern:
{ "source": ["aws.s3"],
  "detail-type": ["AWS API Call via CloudTrail"],
  "detail": { "eventName": ["DeleteBucket"] } }

Account:
  CloudTrail trails:        none
  Rule state:               ENABLED
  Event bus:                default`),
        correct: 'A CloudTrail trail with logging turned on, which these API-call events depend on',
        wrong: [
          'A custom event bus, because API-call events are not sent to the default bus',
          'A data event selector, because deleting a bucket is an object-level call',
          'An archive on the event bus, because API-call events are delivered by replay',
        ],
        why: 'Events with the detail type `AWS API Call via CloudTrail` are produced from what CloudTrail records, and EventBridge receives them only when the account has a trail with logging enabled. `DeleteBucket` is a management event, so no data event selector is needed, CloudTrail events go to the default bus, and an archive stores events for later replay rather than delivering them.',
      },
      {
        key: 'read-only-calls',
        difficulty: 5,
        question:
          'A security team wants a Lambda function to run whenever anyone calls `DescribeInstances` with a decoy access key. A trail logs all management events, and a sibling rule on `RunInstances` works. The rule below never matches although the calls appear in the trail. What must change?',
        code: plain(`aws events describe-rule --name decoy-key-used

State:         ENABLED
EventBusName:  default
EventPattern:  {"source":["aws.ec2"],"detail-type":["AWS API Call via CloudTrail"],
                "detail":{"eventName":["DescribeInstances"],
                          "userIdentity":{"accessKeyId":["AKIAIOSFODNN7EXAMPLE"]}}}`),
        correct:
          'Set the rule state to `ENABLED_WITH_ALL_CLOUDTRAIL_MANAGEMENT_EVENTS`, which includes read-only calls',
        wrong: [
          'Add data events for EC2 to the trail, since `DescribeInstances` is a data-plane call',
          'Move the rule to us-east-1, since read-only calls are reported as global events',
          'Replace the access key condition with a prefix match, since exact keys are masked',
        ],
        why: 'A rule in the state `ENABLED` receives only the mutating (write) management events from CloudTrail, which is why `RunInstances` works and `DescribeInstances` does not. Read-only management events are delivered only to rules in the state `ENABLED_WITH_ALL_CLOUDTRAIL_MANAGEMENT_EVENTS`, set through the CLI or CloudFormation. `DescribeInstances` is a management event, it is recorded in the Region where it was called, and the key ID is not masked.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-global-events',
    4,
    'A rule is a Regional resource. In which Region does a service without Regions report its events?',
    [
      {
        key: 'iam-region',
        question:
          'A company works only in eu-central-1 and created the rule below there to be told when an IAM access key is created. A trail records the calls, and the same rule for EC2 calls works. No IAM event has ever matched. Why?',
        code: plain(`Region of the rule:  eu-central-1   (default event bus)
Pattern:
{ "source": ["aws.iam"],
  "detail-type": ["AWS API Call via CloudTrail"],
  "detail": { "eventName": ["CreateAccessKey"] } }`),
        correct: 'IAM is a global service whose events are delivered in US East (N. Virginia) only',
        wrong: [
          'IAM calls are data events, which a trail records only after they are selected',
          'IAM events are delivered to a partner event bus that must be associated first',
          'IAM calls reach EventBridge only from accounts that use an organization trail',
        ],
        why: 'Rules match events on a bus in their own Region. Global services such as IAM and Amazon Route 53 report their events in US East (N. Virginia), so a rule in eu-central-1 never sees them. Create the rule in us-east-1 (and forward the events to the home Region if the target lives there). `CreateAccessKey` is an ordinary management event, and neither partner buses nor organization trails are involved.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-schedules',
    2,
    'Read the six fields in order: minutes, hours, day of month, month, day of week, year. Which time zone applies?',
    [
      {
        key: 'cron-reading',
        question:
          'A rule that starts a cleanup runbook has the schedule expression below. When does it run?',
        code: plain(`aws events put-rule --name weekday-cleanup \\
  --schedule-expression "cron(30 5 ? * MON-FRI *)"`),
        correct: 'At 05:30 UTC on every day from Monday to Friday',
        wrong: [
          'At 05:30 in the local time of the Region, every day of the week',
          'Every 30 minutes during the fifth hour from Monday to Friday',
          'At 05:30 UTC on the fifth day of each month, if it is a weekday',
        ],
        why: 'A `cron` expression in EventBridge has six fields: minutes (30), hours (5), day of month (`?`, not specified), month (`*`), day of week (`MON-FRI`) and year (`*`). Schedules are evaluated in UTC. So the rule fires once a day at 05:30 UTC on weekdays. For new schedules AWS recommends EventBridge Scheduler, which also supports time zones, but the expression reads the same.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-target-permissions',
    3,
    'A match is not a delivery. Ask how EventBridge is authorized for this kind of target: a policy on the target, or a role it assumes.',
    [
      {
        key: 'lambda-policy',
        question:
          'A rule and its target were created with the CLI as shown. The rule matches events, but the function never runs. The metrics for the last hour are listed. What is missing?',
        code: plain(`aws events put-rule --name tag-new-volumes --event-pattern file://pattern.json
aws events put-targets --rule tag-new-volumes \\
  --targets Id=1,Arn=arn:aws:lambda:us-east-2:${ACCOUNT}:function:tag-volume

AWS/Events, RuleName=tag-new-volumes
  MatchedEvents       37
  FailedInvocations   37`),
        correct:
          'A resource-based policy statement on the function that allows `events.amazonaws.com` to invoke it',
        wrong: [
          'An execution role on the function that allows `events:PutEvents` on the bus',
          'A second target on the rule that sends the matched events to CloudWatch Logs',
          'A dead-letter queue on the rule, without which no target is ever invoked',
        ],
        why: 'The rule matched 37 events and failed 37 invocations: EventBridge is not allowed to call the function. For a Lambda target, permission comes from the resource-based policy of the function, with the principal `events.amazonaws.com` and the rule ARN as the source. The console adds it automatically; with the CLI it must be added using `aws lambda add-permission`. The execution role, extra targets and a dead-letter queue do not grant that.',
      },
      {
        key: 'automation-role',
        difficulty: 4,
        question:
          'An operator wires a rule to a Systems Manager Automation runbook with the command below. Matching events occur, but no automation execution ever starts. What does the target need?',
        code: plain(`aws events put-targets --rule restart-on-impaired --targets '[{
  "Id": "restart",
  "Arn": "arn:aws:ssm:us-east-2:${ACCOUNT}:automation-definition/AWS-RestartEC2Instance",
  "Input": "{\\"InstanceId\\":[\\"i-0aa11bb22cc33dd44\\"]}"
}]'`),
        correct:
          'A `RoleArn`: an IAM role that EventBridge assumes and that may start the automation',
        wrong: [
          'A resource-based policy on the runbook that names `events.amazonaws.com`',
          'A `lambda add-permission` call that lets the rule invoke Systems Manager',
          'A version suffix on the runbook ARN, since unversioned runbooks cannot run',
        ],
        why: 'Targets such as Lambda functions and SNS topics can be authorized by their own resource-based policies. A Systems Manager Automation runbook has none, so EventBridge must assume an IAM role, given as `RoleArn` on the target, whose trust policy names `events.amazonaws.com` and whose permissions allow starting the automation. Without it the invocation fails. Lambda permissions do not apply to Systems Manager, and the ARN form shown is accepted.',
      },
    ],
  ),
  ...selectFamily(
    'awso-remediation-automation-target-auth-model',
    3,
    'Some resources carry a policy of their own that can name a service principal. The others can only be reached through a role.',
    [
      {
        key: 'resource-policy-targets',
        question:
          'An operator creates rules with CloudFormation, where nothing is added behind the scenes. For which targets can EventBridge be authorized through a resource-based policy on the target itself, without an IAM role on the rule target?',
        right: ['An AWS Lambda function', 'An Amazon SNS topic'],
        wrong: [
          'An Amazon Kinesis data stream',
          'A Systems Manager Automation runbook',
          'A Systems Manager Run Command document',
        ],
        why: 'Lambda functions, SNS topics, SQS queues and CloudWatch Logs log groups have resource-based policies, and EventBridge can be allowed there as the principal `events.amazonaws.com`. Kinesis streams and Systems Manager targets are reached with an IAM role that EventBridge assumes, specified as the role ARN of the target. The console often creates either kind of permission for you; infrastructure as code must declare it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-input-transformer',
    3,
    'Substitute each variable from the paths map into the template, and look at where quotes are and are not written.',
    [
      {
        key: 'read-transformer',
        question:
          'A rule target uses the input transformer below. For the event shown, what does the target receive?',
        code: plain(`InputPathsMap:  { "id": "$.detail.instance-id", "st": "$.detail.state", "when": "$.time" }
InputTemplate:  { "resource": <id>, "summary": "Instance <id> is now <st>" }

Event:
{ "time": "2026-11-03T08:15:00Z", "region": "ca-central-1",
  "detail": { "instance-id": "i-0c0ffee0c0ffee012", "state": "stopped" } }`),
        correct:
          '`{ "resource": "i-0c0ffee0c0ffee012", "summary": "Instance i-0c0ffee0c0ffee012 is now stopped" }`',
        wrong: [
          'The whole event, with the two fields `resource` and `summary` added to its `detail`',
          '`{ "id": "i-0c0ffee0c0ffee012", "st": "stopped", "when": "2026-11-03T08:15:00Z" }`',
          '`{ "resource": "$.detail.instance-id", "summary": "Instance <id> is now <st>" }`',
        ],
        why: 'An input transformer replaces the event with the template. The paths map extracts values into variables, and each `<variable>` in the template is substituted: `<id>` becomes the instance ID and `<st>` the state. The variable `when` is defined but unused, so the time does not appear. The target gets only what the template says, not the original event and not the map.',
      },
      {
        key: 'choose-input',
        difficulty: 4,
        question:
          'A remediation function used by several teams expects exactly the payload below. The rule matches EC2 state-change events, where the ID is found at `detail.instance-id`. Which target input setting produces this payload?',
        code: json(`{
  "action": "isolate",
  "target": "i-0b1e55ed0b1e55ed0"
}`),
        correct: 'An input transformer that maps the ID to a variable and places it in a template',
        wrong: [
          'Part of the matched event, with the JSON path `$.detail.instance-id`',
          'Constant JSON text that contains the two keys with the sample values',
          'The matched event, with the function configured to ignore other fields',
        ],
        why: 'The payload mixes a fixed value (`action`) with a value from the event under a new key name (`target`). Only an input transformer can build that: a paths map extracts the ID, and a template lays out the final JSON. Part of the matched event would pass just the bare ID, constant text cannot carry a value that changes per event, and the full event has neither key.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-retry-dlq',
    3,
    'Decide whether the failure could succeed if tried again later. EventBridge treats the two kinds differently.',
    [
      {
        key: 'default-retry',
        question:
          'A remediation function is throttled for forty minutes during an incident, while a rule keeps sending it events. The target has the default retry policy and no dead-letter queue. What happens to those events?',
        code: plain(`Target:        arn:aws:lambda:eu-west-2:${ACCOUNT}:function:rotate-credentials
RetryPolicy:   (not set)
DeadLetterConfig: (not set)`),
        correct:
          'EventBridge retries delivery with backoff, by default for up to 24 hours and 185 attempts',
        wrong: [
          'EventBridge drops each event after the first failed delivery attempt',
          'EventBridge stores the events in an archive until someone replays them',
          'EventBridge disables the rule and re-enables it when the target recovers',
        ],
        why: 'Throttling is a retryable error. By default EventBridge keeps retrying a failed delivery with exponential backoff for up to 24 hours and up to 185 times, so events sent during a forty-minute problem are normally delivered late rather than lost. Only when retries are exhausted is an event dropped, unless a dead-letter queue is configured. Archives and rule states are not changed by delivery failures.',
      },
      {
        key: 'read-dlq',
        difficulty: 4,
        question:
          'Events for a rule are landing in its dead-letter queue within seconds of being matched. One message has the attributes below. What do they tell the operator?',
        code: plain(`MessageAttributes:
  RULE_ARN        arn:aws:events:us-west-2:${ACCOUNT}:rule/snapshot-before-stop
  TARGET_ARN      arn:aws:sns:us-west-2:${ACCOUNT}:snapshot-requests
  ERROR_CODE      NO_PERMISSIONS
  RETRY_ATTEMPTS  0`),
        correct:
          'EventBridge may not publish to the topic; such errors are not retried, so fix the topic policy',
        wrong: [
          'The topic was throttled; EventBridge gave up early, so raise the retry attempts',
          'The pattern does not match the events; rewrite the pattern and replay the queue',
          'The queue lacks a policy for EventBridge; add it so that retries can begin',
        ],
        why: 'The attributes name the rule, the target and the reason. `NO_PERMISSIONS` with zero retries means EventBridge was denied by the target: missing permissions are not retried, because trying again cannot help, and the event goes straight to the dead-letter queue. The fix is the access policy of the topic. The pattern clearly matched, throttling would show a different code and many attempts, and the queue obviously accepts messages.',
      },
    ],
  ),
  ...selectFamily(
    'awso-remediation-automation-dlq-setup',
    4,
    'A dead-letter queue is itself a target that EventBridge writes to. What kind of queue, and who lets EventBridge in?',
    [
      {
        key: 'dlq-requirements',
        question:
          'An operator adds a dead-letter queue to a rule target with CloudFormation, so nothing is configured automatically. Which requirements must the setup meet?',
        code: yaml(`Targets:
  - Id: patch-notifier
    Arn: !GetAtt PatchNotifier.Arn
    DeadLetterConfig:
      Arn: !GetAtt FailedEvents.Arn
    RetryPolicy:
      MaximumRetryAttempts: 8
      MaximumEventAgeInSeconds: 3600`),
        right: [
          'The dead-letter queue is a standard Amazon SQS queue in the same Region as the rule',
          'The queue policy allows `events.amazonaws.com` to send messages, limited to the rule ARN',
        ],
        wrong: [
          'The dead-letter queue is a FIFO queue so that failed events keep their order',
          'The dead-letter destination is an SNS topic that fans out to the on-call team',
          'The retry policy is removed, since retries and a dead-letter queue exclude each other',
        ],
        why: 'A dead-letter queue for a rule target must be a standard SQS queue (FIFO is not supported) in the Region of the rule, and its queue policy must let the principal `events.amazonaws.com` call `sqs:SendMessage`, conditioned on the rule ARN. The console adds that policy for a queue in the same account; templates must include it. A retry policy and a dead-letter queue work together: events go to the queue after retries are exhausted.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-cross-account',
    4,
    'Both sides must act: one side sends and the other side must allow it and then have a rule of its own.',
    [
      {
        key: 'bus-policy',
        question:
          'Workload account 111122223333 has a rule whose target is the event bus of the operations account, with a role that allows `events:PutEvents`. Nothing arrives in the operations account, and the sender sees failed invocations. The policy of the receiving bus is below. What is missing?',
        code: plain(`aws events describe-event-bus --name central-ops     (account ${ACCOUNT})

Name:    central-ops
Arn:     arn:aws:events:eu-west-1:${ACCOUNT}:event-bus/central-ops
Policy:  (none)`),
        correct:
          'A resource-based policy on `central-ops` that allows account 111122223333 to put events',
        wrong: [
          'A rule in the sender account that matches the events a second time',
          'A partner event source that is associated with the bus `central-ops`',
          'An archive on `central-ops` from which the forwarded events are replayed',
        ],
        why: 'An event bus accepts events from another account only if its resource-based policy grants `events:PutEvents` to that account (or to the whole organization). The sender side is complete: a rule, the bus ARN as target and a role. With no policy on the receiving bus, delivery is denied. Once events arrive, the operations account still needs its own rule on `central-ops` to do something with them.',
      },
      {
        key: 'three-accounts',
        difficulty: 5,
        question:
          'Events flow from workload account A to a hub account B, where a rule forwards everything on the bus to an audit account C. All bus policies and roles are in place. Account C receives the events that originate in B, but none that originate in A. What explains this, and what is the fix?',
        code: plain(`A (workload)  --rule-->  B (hub bus)  --rule-->  C (audit bus)

Arrives in C:   events with "account": "<B>"
Missing in C:   events with "account": "<A>"`),
        correct:
          'Events received from another account are not passed on to a third account; send from A to C directly',
        wrong: [
          'The rule in B needs an input transformer that rewrites the `account` field to B',
          'The bus in C has a policy for B only; add account A so the relayed events pass',
          'The rule in B must be in the state that includes all CloudTrail management events',
        ],
        why: 'EventBridge does not chain cross-account delivery: when a receiver forwards events that came from a sender account on to a third account, those events are not sent. Events born in B travel one hop to C, which is why they arrive. The supported design is a second target or rule in A that sends to C directly (with a bus policy in C for A). A policy for A alone would not help the relay through B.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-runbook-basics',
    1,
    'A runbook is a document. Ask what kind of document, who wrote it, and what a single start of it does.',
    [
      {
        key: 'predefined',
        question:
          'An operator finds `AWS-RestartEC2Instance` in the Systems Manager console, listed with the owner Amazon. What is it?',
        code: plain(`aws ssm describe-document --name AWS-RestartEC2Instance \\
  --query 'Document.[DocumentType,Owner,Parameters[].Name]'

[ "Automation", "Amazon", [ "InstanceId", "AutomationAssumeRole" ] ]`),
        correct:
          'A predefined Automation runbook from AWS that can be run as it is with an instance ID',
        wrong: [
          'A Run Command document that must first be copied and given a script to execute',
          'A Config rule that marks instances as noncompliant when they need a restart',
          'A maintenance window that restarts all instances of the account once a week',
        ],
        why: 'A runbook is a Systems Manager document of the type Automation: a sequence of steps that call AWS APIs or run commands. AWS publishes many predefined ones, recognizable by names starting with `AWS-` and the owner Amazon; this one restarts the instances whose IDs are passed in. It needs no copy to be used, and it is neither a compliance rule nor a schedule.',
      },
      {
        key: 'read-runbook',
        difficulty: 3,
        question:
          'The custom runbook below is started for a large volume whose snapshot needs about 25 minutes to complete. What happens?',
        code: yaml(`schemaVersion: '0.3'
assumeRole: '{{ AutomationAssumeRole }}'
parameters:
  VolumeId: { type: String }
  AutomationAssumeRole: { type: String }
mainSteps:
  - name: snapshot
    action: aws:executeAwsApi
    inputs: { Service: ec2, Api: CreateSnapshot, VolumeId: '{{ VolumeId }}' }
    outputs:
      - { Name: SnapshotId, Selector: $.SnapshotId, Type: String }
  - name: waitForSnapshot
    action: aws:waitForAwsResourceProperty
    timeoutSeconds: 600
    inputs:
      Service: ec2
      Api: DescribeSnapshots
      SnapshotIds: ['{{ snapshot.SnapshotId }}']
      PropertySelector: $.Snapshots[0].State
      DesiredValues: [completed]
  - name: detach
    action: aws:executeAwsApi
    inputs: { Service: ec2, Api: DetachVolume, VolumeId: '{{ VolumeId }}' }`),
        correct:
          'The wait step times out after ten minutes, the automation stops, and the volume stays attached',
        wrong: [
          'The wait step times out after ten minutes, and the automation continues by detaching the volume',
          'The wait step runs for as long as the snapshot needs, and then the volume is detached',
          'The snapshot step fails at once, because a runbook step may not last longer than its timeout',
        ],
        why: 'Steps in `mainSteps` run in order. `waitForSnapshot` polls until the snapshot state is `completed` or its `timeoutSeconds` of 600 pass; here it times out and fails. A failed step aborts the automation unless the step says otherwise with `onFailure`, so `detach` never runs. The snapshot itself keeps being created by Amazon EBS; only the runbook has stopped. A longer timeout fits this volume better.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-approval',
    3,
    'Look for the step type that makes the automation wait for people, and at what it needs to know about them.',
    [
      {
        key: 'approve-step',
        question:
          'A custom runbook resizes a production database instance. Policy now requires that a member of the DBA role agrees before the resize step runs, and that they are told when a request is waiting. Which change to the runbook implements this?',
        code: yaml(`mainSteps:
  - name: resize
    action: aws:executeAwsApi
    inputs:
      Service: rds
      Api: ModifyDBInstance
      DBInstanceIdentifier: '{{ DbInstanceId }}'
      DBInstanceClass: '{{ TargetClass }}'
      ApplyImmediately: true`),
        correct:
          'Insert an `aws:approve` step before `resize`, with the role as approver and an SNS topic for notification',
        wrong: [
          'Insert an `aws:sleep` step before `resize`, long enough for the team to object by email',
          'Insert an `aws:branch` step before `resize` that checks a tag named `approved`',
          'Set `maxAttempts` on `resize` to the number of people who have to agree',
        ],
        why: 'The `aws:approve` action pauses an automation until the named approvers (users or roles) approve or reject it; `NotificationArn` names an SNS topic that announces the pending request, and `MinRequiredApprovals` sets how many must agree. By default it waits up to seven days. A sleep continues regardless of anyone, a tag check is not an approval by a person, and `maxAttempts` only controls retries of a failed step.',
      },
    ],
  ),
  ...selectFamily(
    'awso-remediation-automation-assume-role',
    4,
    'An automation always runs as someone. Work out who that is with and without a role in the runbook.',
    [
      {
        key: 'delegated-permissions',
        question:
          'Junior operators may start the runbook `Ops-StopIdleInstance`, but they must not have `ec2:StopInstances` themselves. Started by a junior operator today, the runbook fails with an access-denied error on its stop step. Which changes make the design work?',
        code: yaml(`schemaVersion: '0.3'
description: Stop an instance that has been idle.
parameters:
  InstanceId: { type: String }
mainSteps:
  - name: stop
    action: aws:changeInstanceState
    inputs:
      InstanceIds: ['{{ InstanceId }}']
      DesiredState: stopped`),
        right: [
          'Add an `assumeRole` to the runbook: a service role that Systems Manager can assume and that may stop instances',
          'Allow the junior operators `iam:PassRole` for that service role, next to starting the automation',
        ],
        wrong: [
          'Add `ec2:StopInstances` to the instance profile of the instances that the runbook stops',
          'Set `onFailure: Continue` on the stop step so that the access-denied error is skipped',
          'Share the runbook with the account of the operators through AWS Resource Access Manager',
        ],
        why: 'Without an assume role, Automation uses the permissions of the user who started it, which is why the step is denied. With `assumeRole`, the automation runs as a service role that trusts Systems Manager and holds the needed permissions, so the starter only needs to start the automation and to pass that role (`iam:PassRole`). Instance profiles are the identity of the instances, not of the automation, and ignoring the failure stops nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-role-troubleshooting',
    5,
    'Three parties are involved: the starter, the role, and the service that must assume it. Which link does the error name?',
    [
      {
        key: 'trust-policy',
        question:
          'An operator with administrator permissions starts a runbook and passes the role below as `AutomationAssumeRole`. The execution fails immediately with a message that the role cannot be assumed by Systems Manager. The role has the permissions the steps need. What should be fixed?',
        code: json(`{
  "RoleName": "ops-automation-ec2",
  "AssumeRolePolicyDocument": {
    "Version": "2012-10-17",
    "Statement": [
      {
        "Effect": "Allow",
        "Principal": { "Service": "ec2.amazonaws.com" },
        "Action": "sts:AssumeRole"
      }
    ]
  }
}`),
        correct:
          'The trust policy of the role: it must name `ssm.amazonaws.com` as a trusted service',
        wrong: [
          'The permissions of the operator: `iam:PassRole` for this role has to be added',
          'The permissions of the role: `ssm:StartAutomationExecution` has to be added',
          'The runbook: its `assumeRole` field has to be removed so the operator is used',
        ],
        why: 'A service role is usable only by the principals in its trust policy. This one trusts Amazon EC2, as an instance profile role would, so Systems Manager cannot assume it. Changing the principal to `ssm.amazonaws.com` fixes exactly what the message says. An administrator already has `iam:PassRole`, and a missing pass permission is reported differently; the role does not start automations itself; and removing the role abandons the design.',
      },
    ],
  ),
  ...selectFamily(
    'awso-remediation-automation-rate-control',
    3,
    'Two numbers limit the blast radius: how many targets at once, and how many failures before no new ones start.',
    [
      {
        key: 'concurrency-errors',
        question:
          'An operator starts the automation below against 120 instances that carry the tag. Which statements describe how it proceeds?',
        code: plain(`aws ssm start-automation-execution --document-name AWS-RestartEC2Instance \\
  --target-parameter-name InstanceId \\
  --targets Key=tag:PatchGroup,Values=web-blue \\
  --max-concurrency 10 --max-errors 5%`),
        right: [
          'At most ten instances are being restarted at any moment',
          'Once failures pass the error threshold, no further instances are started',
        ],
        wrong: [
          'All 120 instances are restarted together, and failures are reported at the end',
          'Exactly ten instances are restarted in total, chosen by the order of their IDs',
          'Any single failure rolls back the restarts that already completed',
        ],
        why: 'With rate control, Automation runs the runbook once per target resource. `--max-concurrency` caps how many of those run in parallel, as a number or a percentage, and `--max-errors` is the number or percentage of failures after which the automation stops sending work to new targets. Together they turn a fleet-wide action into a controlled rollout. There is no automatic rollback of targets that already finished.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-choose-mechanism',
    3,
    'Start from what detects the problem: a metric crossing a threshold, an event, or a configuration that drifted.',
    [
      {
        key: 'config-remediation',
        question:
          'Security requires that any EBS volume created without encryption settings in the approved state is reported and that the fix runs without a person, using as little custom code as possible. An AWS Config rule already flags the resources. What completes the design?',
        code: plain(`AWS Config rule:   approved-volume-settings
Evaluation:        NON_COMPLIANT   vol-0a9b8c7d6e5f41234
Remediation:       (none configured)`),
        correct:
          'An automatic remediation action on the rule that runs a Systems Manager Automation runbook',
        wrong: [
          'A CloudWatch dashboard that lists the noncompliant volumes for the weekly review',
          'A composite alarm over the rule that reboots the instance attached to the volume',
          'An S3 lifecycle rule that expires the configuration snapshots of the volume',
        ],
        why: 'AWS Config remediation applies a Systems Manager Automation runbook to noncompliant resources, either when someone chooses it or automatically, passing the resource ID as a parameter. With an AWS-owned or custom runbook this needs no function code. A dashboard only shows the problem, a composite alarm combines alarm states and cannot act on a volume, and lifecycle rules manage objects in S3.',
      },
      {
        key: 'alarm-to-runbook',
        difficulty: 4,
        question:
          'When the alarm `queue-worker-stalled` goes to `ALARM`, the runbook `Ops-RecycleWorker` should start. The team wants no Lambda function to maintain. Which wiring does this?',
        code: plain(`Alarm:    queue-worker-stalled   (metric alarm on a custom metric, no InstanceId dimension)
Runbook:  Ops-RecycleWorker      (Automation, no required parameters)`),
        correct:
          'An EventBridge rule on the alarm state change event, with the runbook as target and a role to start it',
        wrong: [
          'An EC2 `reboot` action on the alarm, which starts the runbook that is tagged for it',
          'An SNS topic as alarm action, with the runbook subscribed by the `ssm` protocol',
          'A scheduled rule every minute that starts the runbook, which then checks the alarm',
        ],
        why: 'A metric alarm cannot start a runbook as one of its direct actions, but every state change is published as an event. An EventBridge rule that matches this alarm entering `ALARM` can target the Automation runbook, using an IAM role that EventBridge assumes to start the automation. EC2 actions need an instance dimension and do not run runbooks, SNS has no such protocol, and polling every minute is wasteful and slow.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-remediation-automation-ai-tools',
    1,
    'Match the description to the tool: one investigates incidents for an operations team, the other is where code and commands are written.',
    [
      {
        key: 'incident-investigation',
        question:
          'A team wants an AI agent that starts looking into a production incident as soon as an alert arrives, correlates telemetry with recent deployments and code changes, and reports a likely root cause with a mitigation plan. Which AWS tool is described?',
        code: plain(`Trigger:  alarm or ticket from the alerting system
Inputs:   metrics, logs, traces, deployment and code history
Output:   root cause findings and a proposed mitigation plan`),
        correct: 'AWS DevOps Agent, since December 2026 named AWS Ops Agent',
        wrong: [
          'AWS Compute Optimizer, which rightsizes resources from their metrics',
          'AWS Trusted Advisor, which checks accounts against best practices',
          'AWS CloudTrail Insights, which flags unusual API call rates',
        ],
        why: 'AWS DevOps Agent (renamed AWS Ops Agent) is an AI agent for operations: it begins an investigation when an alert or ticket comes in, works within an Agent Space that defines what it may access, correlates telemetry with code and deployment data, and proposes a mitigation plan whose steps people approve. Compute Optimizer and Trusted Advisor give standing recommendations, and CloudTrail Insights only detects anomalies in API activity.',
      },
    ],
  ),
  ...selectFamily(
    'awso-remediation-automation-ai-tools-recognition',
    2,
    'For each tool, ask what it produces and who stays in control of changes to production.',
    [
      {
        key: 'kiro-and-agent',
        question:
          'An operations lead summarizes the AI-assisted tools named in the exam guide for the team. Which statements are accurate?',
        right: [
          'Kiro is an AI-powered development environment with an IDE and a CLI, and the Kiro CLI is available in AWS CloudShell',
          'AWS DevOps Agent investigates incidents and proposes mitigations, and people approve the steps of a plan',
        ],
        wrong: [
          'Kiro is the successor of Systems Manager Automation and runs runbooks as a managed service',
          'AWS DevOps Agent is a CloudWatch agent plugin that must be installed on every instance',
          'Kiro CLI commands run with full administrator rights regardless of who is signed in',
        ],
        why: 'Kiro is an agentic development environment (IDE, CLI and more) for turning prompts and specs into code and commands; its CLI, the successor of the Amazon Q Developer CLI, is preinstalled in CloudShell and can only do what the permissions of the signed-in user allow. AWS DevOps Agent (now AWS Ops Agent) is a managed agent that investigates incidents and recommends mitigations for approval. Neither replaces runbooks or is installed on instances.',
      },
    ],
  ),
];

// SOA-C03 1.3.1, 1.3.6
const computePerformance: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-compute-performance-status-checks',
    1,
    'Ask which side of the hypervisor the problem is on: the AWS host underneath, or the software inside the instance.',
    [
      {
        key: 'system-check',
        question:
          'The physical host of an EC2 instance loses power. Which status check reports this, as shown below?',
        code: plain(`aws ec2 describe-instance-status --instance-ids i-0e1d2c3b4a5968778

SystemStatus:    impaired
InstanceStatus:  impaired`),
        correct:
          'The system status check, which watches the AWS infrastructure the instance runs on',
        wrong: [
          'The application status check, which watches the processes inside the instance',
          'The attached EBS status check, which watches the free space on the volumes',
          'The scheduled event check, which watches for planned maintenance by AWS',
        ],
        why: 'The system status check detects problems with the AWS systems under the instance: loss of power or network connectivity and hardware or software faults on the physical host. These need AWS to repair them, or a stop and start that moves an EBS-backed instance to another host. The instance check then usually fails as a consequence. The attached EBS check is about whether volumes can complete I/O, not about free space.',
      },
    ],
  ),
  ...selectFamily(
    'awso-compute-performance-instance-check-causes',
    2,
    'The instance status check tests whether the operating system answers. What inside an instance can stop that?',
    [
      {
        key: 'inside-the-instance',
        question:
          'An instance shows the status below. Which of the following are typical causes of this combination, which the owner of the instance has to fix?',
        code: plain(`SystemStatus:    ok
InstanceStatus:  impaired   (reachability: failed)`),
        right: [
          'Exhausted memory in the operating system',
          'A corrupted file system on the root volume',
        ],
        wrong: [
          'Loss of system power on the physical host',
          'A hardware fault on the physical host',
          'Loss of network connectivity in the data center',
        ],
        why: 'A passing system check says the host and the AWS network are healthy. A failing instance check then points inside the instance: exhausted memory, a corrupted file system, an incompatible kernel, or wrong network or startup configuration. Those are fixed by the owner, typically with a reboot or a configuration change. Power, host hardware and data center connectivity would fail the system check.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-burstable-credits',
    3,
    'A burstable instance earns credits at a fixed rate and spends them above its baseline. Read the balance, then the mode.',
    [
      {
        key: 'zero-balance-standard',
        difficulty: 2,
        question:
          'A `t3.large` instance was switched to standard mode to cap costs. Users report that a nightly job, which used to take one hour, now takes far longer. The metrics during the job are below. What is happening?',
        code: plain(`Credit specification:  standard          Baseline of t3.large: 30% per vCPU

01:00  CPUUtilization 98%   CPUCreditBalance 310
01:40  CPUUtilization 97%   CPUCreditBalance  12
02:00  CPUUtilization 30%   CPUCreditBalance   0
03:00  CPUUtilization 30%   CPUCreditBalance   0`),
        correct:
          'The credits ran out, so the instance is held at its baseline CPU until it earns more',
        wrong: [
          'The job finished at 02:00, and 30 percent is the idle load of the operating system',
          'The hypervisor moved the instance to a slower host when the balance reached zero',
          'The CPU metric is capped at 30 percent in standard mode, while real use is higher',
        ],
        why: 'A burstable instance spends CPU credits whenever it runs above its baseline. In standard mode, an instance with no credits left comes down to the baseline, here 30 percent per vCPU, and cannot burst until credits accrue again. The flat 30 percent with a zero balance is that limit, not an idle machine. Unlimited mode, a larger size or a fixed-performance type removes the limit; the host does not change.',
      },
      {
        key: 'surplus-charges',
        difficulty: 4,
        question:
          'The bill for a `t3.large` web server shows a line for CPU credits that the team did not expect. The instance metrics for a typical day are below. What explains the charge?',
        code: plain(`Credit specification:  unlimited         Baseline of t3.large: 30% per vCPU

CPUUtilization (24-hour average)   61%
CPUCreditBalance                   0
CPUSurplusCreditBalance            rising through the day
CPUSurplusCreditsCharged           above zero every hour`),
        correct:
          'In unlimited mode the instance bursts on surplus credits, which are billed when average CPU stays above baseline',
        wrong: [
          'In unlimited mode every credit is billed, including those the instance earns below baseline',
          'The instance was given launch credits, which are billed when they are not used within a day',
          'Detailed monitoring is enabled, and credit metrics are billed as custom metrics',
        ],
        why: 'An unlimited instance never gets throttled: with a zero balance it spends surplus credits. If its average CPU over a rolling 24 hours stays at or below baseline, earned credits pay those back and nothing extra is charged. At a 61 percent average against a 30 percent baseline they cannot, so surplus credits are charged per vCPU-hour, as `CPUSurplusCreditsCharged` shows. Earned credits are free, T3 has no launch credits, and the metrics are standard ones.',
      },
      {
        key: 'break-even',
        difficulty: 5,
        question:
          'A service runs on one `t3.large` (2 vCPUs, 8 GiB) in unlimited mode. Its profile is below. AWS documents the break-even point of `t3.large` against `m5.large` (2 vCPUs, 8 GiB) as 42.5 percent average CPU. The service must not get slower. Which change gives the lowest cost?',
        code: plain(`CPUUtilization      steady 55 to 60 percent, day and night, no idle periods
mem_used_percent    70 percent of 8 GiB
Network             far below the instance limits`),
        correct:
          'Move to `m5.large`, which is cheaper than paying for surplus credits above the break-even point',
        wrong: [
          'Switch the `t3.large` to standard mode, which removes the charges for surplus credits',
          'Stay on `t3.large` unlimited, since burstable types always cost less than fixed ones',
          'Move to a compute optimized type with 2 vCPUs and 4 GiB, which has the lowest hourly rate',
        ],
        why: 'Burstable types are economical when average CPU is below the break-even point. This service sits well above 42.5 percent around the clock, so the surplus-credit charges make the T3 more expensive than a fixed-performance `m5.large` of the same size. Standard mode would remove the charge by throttling the service to 30 percent, which makes it slower, and 4 GiB cannot hold a workload that uses about 5.6 GiB of memory.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-right-family',
    3,
    'Find the one resource that is exhausted while the others have room. The instance family should add that resource.',
    [
      {
        key: 'memory-bound',
        difficulty: 2,
        question:
          'An in-memory cache runs on an `m7i.xlarge` (4 vCPUs, 16 GiB). Evictions are constant and latency is rising. Two weeks of metrics are summarized below. Which change addresses the bottleneck?',
        code: plain(`CPUUtilization       average 22%, maximum 41%
mem_used_percent     average 94%, maximum 99%     (CloudWatch agent)
NetworkOut           far below the instance limit`),
        correct:
          'Move to a memory optimized type such as an R family instance with the same vCPU count',
        wrong: [
          'Move to a compute optimized type such as a C family instance with more vCPUs',
          'Move to a burstable type such as a T family instance with the same memory',
          'Move to a storage optimized type such as an I family instance with local disks',
        ],
        why: 'CPU and network have plenty of room while memory is nearly full, so the workload is memory-bound. Memory optimized families (R, and X for extreme ratios) provide more memory per vCPU, which adds the scarce resource without paying for unneeded cores. Compute optimized types have less memory per vCPU, a burstable type with the same memory changes nothing, and local disks do not help a cache held in RAM.',
      },
      {
        key: 'cpu-bound',
        question:
          'A video transcoding fleet runs on `m6i.2xlarge` instances (8 vCPUs, 32 GiB). Jobs queue up. The metrics are below. The team wants more throughput per dollar without changing the software. Which instance choice fits the evidence?',
        code: plain(`CPUUtilization       average 96%, sustained for hours
mem_used_percent     average 18%
EBS and network      far below the instance limits`),
        correct: 'A compute optimized C family type, which trades unused memory for cheaper vCPUs',
        wrong: [
          'A memory optimized R family type, which doubles the memory behind each vCPU',
          'A burstable T family type in standard mode, which is cheapest per vCPU',
          'A storage optimized D family type, which adds dense local disk capacity',
        ],
        why: 'The fleet is CPU-bound: processors are saturated while more than 80 percent of memory is idle. Compute optimized families offer a higher ratio of CPU to memory, so the same budget buys more of the resource the jobs need. Adding memory or disks leaves the queue as it is, and a burstable type in standard mode would be throttled to its baseline under sustained load.',
      },
      {
        key: 'unknown-memory',
        question:
          'An application on an `m5.xlarge` is slow under load. An engineer proposes doubling the instance size. The only data available is below. What should the operator do first?',
        code: plain(`Namespace AWS/EC2, last 7 days
  CPUUtilization   average 31%, maximum 58%
  NetworkIn/Out    low
  EBSReadOps       low

Namespace CWAgent:  (no metrics for this instance)`),
        correct:
          'Install the CloudWatch agent to collect memory use, since EC2 does not publish it',
        wrong: [
          'Enable detailed monitoring, which adds memory utilization to the EC2 metrics',
          'Double the instance size now, since low CPU proves that memory is exhausted',
          'Switch the instance to a C family type, since the CPU maximum is above 50 percent',
        ],
        why: 'The metrics EC2 publishes show CPU, network and disk activity, none of which is exhausted, and say nothing about memory, which is only visible inside the operating system. Before paying for a bigger instance, collect `mem_used_percent` with the CloudWatch agent and see what is scarce. Detailed monitoring only shortens the period of the same metrics, low CPU proves nothing about memory, and the CPU is not the constraint.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-network-allowances',
    4,
    'Each counter names one allowance of the instance. Find the counter that moves and read what it limits.',
    [
      {
        key: 'bandwidth',
        question:
          'A reporting server on a `c5.large` sends large exports to clients in the same Region. Transfers stall under load while CPU stays around 40 percent. The driver statistics, taken ten minutes apart, are below. What do they show?',
        code: plain(`$ ethtool -S eth0 | grep allowance
                                   10:00        10:10
bw_in_allowance_exceeded:              0            0
bw_out_allowance_exceeded:        81,204      236,930
pps_allowance_exceeded:                0            0
conntrack_allowance_exceeded:          0            0
linklocal_allowance_exceeded:          0            0`),
        correct:
          'Outbound traffic exceeds the bandwidth of the instance type, so packets are queued or dropped',
        wrong: [
          'The security group tracks too many connections, so new connections are refused',
          'The instance sends too many packets per second, although bandwidth is available',
          'The clients acknowledge too slowly, so the instance reduces its sending window',
        ],
        why: '`bw_out_allowance_exceeded` counts packets queued or dropped because aggregate outbound bandwidth went over the maximum for the instance. It is the only counter that grows, so the limit is outbound bandwidth, not packet rate or connection tracking. Small instance types have a low baseline and burst on network credits; a larger or network-optimized type raises the allowance. Client behavior would not move these counters.',
      },
      {
        key: 'link-local',
        difficulty: 5,
        question:
          'A crawler on an EC2 instance resolves thousands of host names per second through the Amazon-provided DNS server. Lookups time out intermittently; fetching pages works whenever a name does resolve. The evidence is below. What is the cause?',
        code: plain(`$ ethtool -S eth0 | grep allowance      (counters since boot, still rising)
bw_in_allowance_exceeded:              0
bw_out_allowance_exceeded:             0
pps_allowance_exceeded:                0
conntrack_allowance_exceeded:          0
linklocal_allowance_exceeded:     58,611

Security group: all outbound allowed      Network ACL: default`),
        correct:
          'The instance exceeds the packet rate allowed to local services such as DNS, and the excess is dropped',
        wrong: [
          'The instance exceeds its total packets per second allowance, and DNS packets are dropped first',
          'The security group has reached its tracked-connection limit, and UDP flows are refused',
          'The network ACL drops the replies, because DNS responses arrive on ephemeral ports',
        ],
        why: '`linklocal_allowance_exceeded` counts packets dropped because traffic to the local proxy services of the instance (the DNS resolver, the instance metadata service, the time service) went over a per-interface packet rate. It is the only counter that moves, which fits lookups failing while other traffic is fine. The general packet-rate and connection-tracking counters are zero, and a blocking rule would fail every lookup without touching these counters.',
      },
    ],
  ),
  ...selectFamily(
    'awso-compute-performance-single-flow',
    4,
    'Aggregate bandwidth and the speed of one connection are different limits. What raises the second?',
    [
      {
        key: 'flow-limit',
        question:
          'Two instances with 50 Gbps network performance in the same Availability Zone replicate a database over one TCP connection. The connection never exceeds 5 Gbps although CPU and disks are idle. Which changes each raise the limit of a single flow between them?',
        code: plain(`iperf3, 1 stream:    4.9 Gbit/s
iperf3, 16 streams:  47.2 Gbit/s`),
        right: [
          'Launch both instances into the same cluster placement group',
          'Enable ENA Express on the network interfaces of both instances',
        ],
        wrong: [
          'Enable detailed monitoring on both instances',
          'Associate an Elastic IP address with each instance',
          'Attach both instances to a spread placement group',
        ],
        why: 'Sixteen streams reach nearly the full bandwidth, so the instances are fine; the cap is on one flow. A single flow is limited to 5 Gbps between instances that are not in a cluster placement group. Inside one, a flow can use up to 10 Gbps, and with ENA Express on both ends up to 25 Gbps within the Region. Monitoring, Elastic IP addresses and a spread group, which separates hardware, do not affect it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-enhanced-networking',
    1,
    'Think about how packets reach the instance: through an emulated device, or through a driver made for the hardware.',
    [
      {
        key: 'ena',
        question:
          'An operator reads that current-generation instances use the driver shown below. What does this feature provide?',
        code: plain(`$ ethtool -i eth0
driver: ena
version: 2.13.0g`),
        correct:
          'Enhanced networking: higher packet rates and lower latency, at no additional charge',
        wrong: [
          'An encrypted tunnel to other Regions, charged per gigabyte that is transferred',
          'A dedicated connection to Amazon EBS, which reserves bandwidth for volume I/O',
          'A second network interface that takes over when the first interface fails',
        ],
        why: 'The Elastic Network Adapter (ENA) is how Nitro-based instances get enhanced networking: higher bandwidth (up to 100 Gbps on suitable types), higher packets per second and lower latency than emulated devices, without extra cost. Dedicated bandwidth for volumes is what EBS optimization provides, and ENA is neither a tunnel nor a failover mechanism.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-placement-choice',
    2,
    'Decide what matters more for this workload: being close together, or not sharing hardware that can fail.',
    [
      {
        key: 'cluster',
        question:
          'A simulation runs on 32 instances that exchange messages constantly; job time depends on network latency between nodes. All nodes may be in one Availability Zone. Which placement strategy fits?',
        code: plain(`Nodes:        32 x c7i.8xlarge, same instance type
Traffic:      node to node, small messages, very frequent
Priority:     lowest latency between nodes; a failed run is simply restarted`),
        correct: 'A cluster placement group, which packs the instances close together in one zone',
        wrong: [
          'A spread placement group, which puts every instance on separate hardware',
          'A partition placement group, which divides the instances over isolated racks',
          'No placement group, with the instances divided evenly over three zones',
        ],
        why: 'A cluster placement group places instances close together inside one Availability Zone, in a part of the network with high bandwidth between them, which gives the lowest latency and highest packet rates for node-to-node traffic. Spread and partition groups do the opposite on purpose: they separate instances to limit correlated failures. Spreading over zones adds latency the job cannot afford.',
      },
      {
        key: 'partition',
        difficulty: 3,
        question:
          'A team runs a 180-node distributed database that keeps three replicas of each record and can be told where each node is located. One rack failure must never take out all replicas of a record. Which placement strategy fits?',
        code: plain(`Nodes:          180, growing
Replication:    3 copies, topology-aware
Requirement:    copies of a record on hardware that does not fail together`),
        correct: 'A partition placement group, with replicas placed in different partitions',
        wrong: [
          'A spread placement group, with one node on each distinct rack',
          'A cluster placement group, with all nodes close to each other',
          'A cluster placement group per replica, all in the same zone',
        ],
        why: 'A partition placement group divides the group into partitions that do not share racks, and it shows which partition each instance is in, so a topology-aware system can keep its three copies in three partitions; the number of instances is limited only by account limits. A spread group allows at most seven running instances per Availability Zone, far too few here, and cluster groups concentrate nodes instead of isolating them.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-placement-limits',
    3,
    'Each strategy has a rule about counts or capacity. Which rule does the failing request run into?',
    [
      {
        key: 'spread-limit',
        question:
          'A spread placement group in one Availability Zone holds seven running instances. Launching an eighth into the group in the same zone fails, although the account has plenty of instance quota. Why?',
        code: plain(`Placement group:  quorum-nodes   Strategy: spread (rack level)
us-west-2a:       7 running instances
Request:          run-instances --placement GroupName=quorum-nodes,AvailabilityZone=us-west-2a`),
        correct:
          'A spread placement group supports at most seven running instances per Availability Zone',
        wrong: [
          'A spread placement group supports only one instance type, and the eighth one differs',
          'A spread placement group must be deleted and recreated whenever it is resized',
          'A spread placement group supports at most seven instances in the whole Region',
        ],
        why: 'A rack-level spread placement group puts each instance on distinct hardware and is limited to seven running instances per Availability Zone. It can span zones, so the eighth instance fits in another zone of the Region, or in a second spread group. Mixing instance types is fine in a spread group, and groups are not resized by recreating them.',
      },
    ],
  ),
  ...selectFamily(
    'awso-compute-performance-cluster-capacity',
    4,
    'A cluster group needs room for all its instances in one tight spot. How do you ask for that room in a way that is likely to succeed?',
    [
      {
        key: 'insufficient-capacity',
        question:
          'An operator adds four instances of a second instance type to a running cluster placement group and receives an insufficient capacity error. Which practices does AWS recommend to make launches into a cluster placement group succeed?',
        code: plain(`Placement group:  solver-core   Strategy: cluster
Running:          12 x c6in.4xlarge   (launched last month)
Request:          4 x r6in.4xlarge    -> insufficient capacity`),
        right: [
          'Launch all the instances the group needs in a single launch request',
          'Use the same instance type for all instances in the group',
        ],
        wrong: [
          'Launch the instances one at a time, some minutes apart',
          'Spread the group over two Availability Zones of the Region',
          'Convert the group to burstable instance types first',
        ],
        why: 'A cluster placement group needs capacity for all members in one closely connected location. AWS recommends launching the required number in one request and using a single instance type; adding instances later or mixing types raises the chance of an insufficient capacity error. If it happens, stopping and starting all instances in the group may move them to hardware with room for everyone. A cluster group cannot span zones, and burstable types are not supported in it.',
      },
    ],
  ),
  ...selectFamily(
    'awso-compute-performance-optimizer-requirements',
    2,
    'A recommendation engine needs permission to look and enough history to look at.',
    [
      {
        key: 'opt-in-and-data',
        question:
          'A team launched a fleet yesterday and opens AWS Compute Optimizer for the first time, expecting rightsizing advice. No recommendations are shown. Which conditions must be met before EC2 recommendations appear?',
        right: [
          'The account has opted in to Compute Optimizer',
          'The instances have at least 30 hours of CloudWatch metric data in the past 14 days',
        ],
        wrong: [
          'The instances have detailed monitoring enabled for at least 14 days',
          'The instances carry an activated cost allocation tag named `optimize`',
          'The account has a CloudTrail trail that records data events for EC2',
        ],
        why: 'Compute Optimizer analyzes nothing until the account (or the organization, through the management account) opts in, and it needs enough history: at least 30 hours of CloudWatch metrics from the past 14 days for an instance. A fleet launched yesterday is too young. Basic monitoring is sufficient, and neither tags nor CloudTrail are prerequisites.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-optimizer-findings',
    4,
    'A finding is only as good as its inputs. Check which metrics it had and how far back it looked.',
    [
      {
        key: 'memory-blind',
        question:
          'Compute Optimizer reports the finding below for a Linux application server. The team knows the JVM on it uses most of the RAM and fears that the recommended type would run out of memory. How do they get a recommendation that takes memory into account?',
        code: plain(`Instance:         i-0f0e0d0c0b0a09080   m6i.2xlarge (8 vCPUs, 32 GiB)
Finding:          Over-provisioned
Finding reason:   CPU over-provisioned
Recommendation:   m6i.large (2 vCPUs, 8 GiB)
Memory data:      none available`),
        correct:
          'Install the CloudWatch agent and publish `mem_used_percent` in the `CWAgent` namespace with the `InstanceId` dimension',
        wrong: [
          'Enable detailed monitoring on the instance so that memory is added to the `AWS/EC2` namespace',
          'Activate enhanced infrastructure metrics so that memory is estimated from 93 days of CPU data',
          'Tag the instance with `MemoryOptimized=true` so that only R family types are recommended',
        ],
        why: 'Compute Optimizer analyzes memory only for instances that report it, because EC2 itself does not. On Linux it reads the CloudWatch agent metric `mem_used_percent` from the `CWAgent` namespace with the `InstanceId` dimension (or memory data ingested from a supported external monitoring product). Detailed monitoring adds no memory metric, enhanced infrastructure metrics only lengthen the lookback period, and tags do not steer the recommendation.',
      },
      {
        key: 'lookback',
        question:
          'A billing system idles for most of the month and runs at full load for three days at month end. Compute Optimizer, checked in the middle of the month, calls its instances over-provisioned. Which paid setting lets the analysis include the month-end peak?',
        code: plain(`Days 1-27:    CPUUtilization average 9%
Days 28-30:   CPUUtilization average 88%
Lookback:     14 days (default)`),
        correct:
          'Enhanced infrastructure metrics, which extend the lookback period to up to 93 days',
        wrong: [
          'Detailed monitoring, which extends the retention of one-minute data to 93 days',
          'An activated cost allocation tag, which marks the instances as seasonal',
          'A Savings Plan, which fixes the instance size for the length of the term',
        ],
        why: 'By default Compute Optimizer looks at the last 14 days, a window that can miss a monthly peak entirely. Enhanced infrastructure metrics is a paid feature that extends the lookback to as much as 93 days, so periodic peaks are part of the picture. Detailed monitoring changes the period of metrics, not their retention, tags do not inform the analysis this way, and a Savings Plan is a pricing commitment.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-trusted-advisor',
    2,
    'One tool gives per-resource sizing advice from metrics; another runs account-wide checks in several categories.',
    [
      {
        key: 'cost-checks',
        question:
          'Before a budget review an operator wants an account-wide list of obvious waste: Elastic IP addresses that are not associated with anything, load balancers without traffic, and instances that barely do anything. Which AWS tool reports these as checks?',
        code: plain(`Wanted:  unassociated Elastic IP addresses
         idle load balancers
         low-utilization EC2 instances`),
        correct: 'AWS Trusted Advisor, in its cost optimization category',
        wrong: [
          'AWS CloudTrail, in the event history of each Region',
          'AWS Systems Manager, in the Parameter Store tool',
          'Amazon EventBridge, in the archive of the default bus',
        ],
        why: 'Trusted Advisor inspects an account against best practices in categories such as cost optimization, performance, security, fault tolerance and service limits. Its cost checks flag idle and unused resources, for example unassociated Elastic IP addresses, idle load balancers and low-utilization instances; the full set of checks depends on the Support plan. CloudTrail records API calls, Parameter Store holds configuration, and an archive stores events.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-tags',
    2,
    'Tags are labels on resources. Different tools read them for different purposes: grouping, and cost reporting.',
    [
      {
        key: 'resource-groups',
        question:
          'Instances of three applications share one account. The operator wants to act on and look at "everything of the application ledger in production" as one unit in Systems Manager and the console, without keeping a list of IDs. The tagging is below. What should be created?',
        code: plain(`i-0a...  App=ledger   Env=prod
i-0b...  App=ledger   Env=prod
i-0c...  App=portal   Env=prod
i-0d...  App=ledger   Env=test`),
        correct: 'A tag-based resource group whose query is `App=ledger` and `Env=prod`',
        wrong: [
          'A cluster placement group that contains the two production instances',
          'A cost allocation tag named `ledger-prod` that is activated in billing',
          'A CloudWatch namespace named `ledger/prod` for the two instances',
        ],
        why: 'AWS Resource Groups can define a group by a tag query: every resource with all the given tags is a member, and membership follows the tags as instances come and go. Such a group can be the target of Systems Manager operations and a scope for views. A placement group controls hardware placement, activating a cost allocation tag only affects billing reports, and a namespace is a container for metrics.',
      },
    ],
  ),
  ...selectFamily(
    'awso-compute-performance-cost-allocation-tags',
    3,
    'A tag on a resource does not reach the bill by itself. Who switches it on, and from when does it count?',
    [
      {
        key: 'activation',
        question:
          'A team tagged all instances with `CostCenter` last week, but Cost Explorer offers no way to group compute cost by that tag. The account is a member of an organization. Which statements explain what is needed?',
        right: [
          'The tag key must be activated as a cost allocation tag by the management account',
          'After activation the tag appears on cost data going forward, and it can take up to 24 hours to show',
        ],
        wrong: [
          'Each member account activates its own tag keys in its billing preferences',
          'Activation relabels every past month automatically, back to the creation of the account',
          'Tag keys that were created by users cannot be used in cost reports at all',
        ],
        why: 'Tags must be activated as cost allocation tags before billing tools can use them, and in an organization only the management account can do that. Activation is not immediate (allow up to 24 hours), and it applies from then on: untagged or not-yet-activated usage of the past is not relabeled by itself. User-defined tags are exactly what cost allocation tags are for, next to the AWS-generated ones.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-ebs-limits',
    4,
    'A volume and the instance it is attached to each have a limit. The smaller one decides.',
    [
      {
        key: 'instance-cap',
        question:
          'A database volume was upgraded to 16,000 provisioned IOPS, but benchmarks still level off as shown. The volume reports no problem. What limits the result?',
        code: plain(`Volume:    gp3, 16,000 IOPS, 1,000 MiB/s        (modification state: completed)
Instance:  maximum EBS performance of this type: 6,000 IOPS, 150 MiB/s

fio, 16 KiB random read:   5,950 IOPS`),
        correct: 'The EBS limit of the instance type, which caps all attached volumes together',
        wrong: [
          'The burst balance of the volume, which is empty after the modification',
          'The snapshot of the volume, which must finish before new IOPS apply',
          'The file system block size, which divides the provisioned IOPS by four',
        ],
        why: 'EBS performance of an instance is bounded by the limits of its instance type or by the combined performance of its volumes, whichever is smaller. Here the instance tops out at 6,000 IOPS, so paying for 16,000 on the volume cannot be used. A larger instance type raises the cap. A gp3 volume has no burst balance, the modification is complete, and block size does not divide IOPS in that way.',
      },
      {
        key: 'instance-burst',
        difficulty: 5,
        question:
          'Every morning a batch import on a small instance starts fast and after about half an hour drops to a fraction of its I/O rate, although the gp3 volume is provisioned well above what the import needs. The evidence is below. What explains the drop?',
        code: plain(`AWS/EC2  EBSIOBalance%     100 at 06:00, falling to 0 by 06:31, recovering after the import ends
AWS/EBS  VolumeQueueLength rising from 06:31
Volume:  gp3, 12,000 IOPS provisioned; import needs about 8,000 IOPS
Instance type documentation: baseline EBS IOPS far below its maximum EBS IOPS`),
        correct:
          'The instance type can sustain its maximum EBS performance only for a limited burst and then returns to its baseline',
        wrong: [
          'The gp3 volume has used up its I/O credits and is throttled to 3,000 IOPS',
          'The volume is still being initialized from a snapshot during the first half hour',
          'The CPU credits of the instance are spent, which slows the storage driver',
        ],
        why: '`EBSIOBalance%` is an instance metric: the percentage of I/O credits left in the burst bucket of an instance type that can reach its maximum EBS performance for about 30 minutes at least once every 24 hours and then falls back to a lower baseline. The balance hitting zero at the moment of the slowdown identifies it. gp3 volumes have no credits, initialization would be slow at the start rather than later, and no CPU credit data points to that.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-compute-performance-instance-store',
    1,
    'Instance store disks belong to the physical host. What happens to them when the instance leaves that host?',
    [
      {
        key: 'stop-loses-data',
        question:
          'A developer kept build caches on the instance store volume below and stopped the instance over the weekend to save money. What is on the volume after the instance is started again?',
        code: plain(`$ lsblk
NAME          SIZE  MOUNTPOINT
nvme0n1        50G  /            (EBS root volume)
nvme1n1       475G  /mnt/cache   (instance store)`),
        correct: 'Nothing: instance store data does not survive a stop and start',
        wrong: [
          'Everything: instance store data is kept until the instance is terminated',
          'Everything: instance store data is copied to the root volume on stop',
          'Only files older than one day: newer blocks are not yet replicated',
        ],
        why: 'Instance store is temporary block storage on disks attached to the host. It survives a reboot, but when the instance is stopped, hibernated or terminated, or the underlying disk fails, the data is gone; after a start the instance typically runs on another host with empty volumes. Nothing is copied to EBS. It suits caches, buffers and scratch data that can be rebuilt.',
      },
    ],
  ),
  ...selectFamily(
    'awso-compute-performance-instance-store-lifetime',
    2,
    'List the events that move or end an instance, and separate them from the one that keeps it on its host.',
    [
      {
        key: 'which-events',
        question:
          'A team stores scratch data for a rendering job on NVMe instance store volumes. Which events cause that data to be lost?',
        right: [
          'Stopping the instance and starting it again',
          'Changing the instance to a different instance type',
        ],
        wrong: [
          'Rebooting the instance from the operating system',
          'Rebooting the instance with the EC2 reboot action',
          'Attaching an additional EBS volume to the instance',
        ],
        why: 'Instance store data persists across reboots, however they are triggered, because the instance stays on its host. It is lost when the instance is stopped, hibernated or terminated, and a change of instance type requires a stop, so the data does not carry over either. Attaching an EBS volume does not touch the instance store.',
      },
    ],
  ),
  ...selectFamily(
    'awso-compute-performance-resize',
    3,
    'A new instance type must be able to boot the same disk. What does the AMI assume about the hardware?',
    [
      {
        key: 'compatibility',
        question:
          'Following a rightsizing recommendation, an operator tries to change a running EBS-backed instance from `m6i.large` to the Graviton type `m7g.large` and the change is refused. The details are below. Which statements explain what applies to this change?',
        code: plain(`Instance state:   running
AMI architecture: x86_64
Current type:     m6i.large  (x86_64)
Target type:      m7g.large  (arm64)`),
        right: [
          'The instance must be stopped before its instance type can be changed',
          'The target type must match the architecture of the AMI, and an x86_64 image cannot boot on arm64',
        ],
        wrong: [
          'The instance type can be changed while running if the instance is EBS-optimized',
          'A type change between architectures works after the root volume is converted to gp3',
          'The public IPv4 address of the instance must first be released by the operator',
        ],
        why: 'An instance type can be changed only while the instance is stopped, and the new type must be compatible with what is on the disk: the processor architecture of the AMI (x86 or arm64), the virtualization type, and drivers for ENA and NVMe. An x86_64 image cannot run on Graviton; moving there means launching from an arm64 image. The volume type is irrelevant, and a non-elastic public IPv4 address simply changes on stop and start.',
      },
    ],
  ),
];

// SOA-C03 1.3.2, 1.3.3, 1.3.4, 1.3.5
const storageDbPerformance: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-storage-db-performance-ebs-types',
    1,
    'Start from what the workload needs most: many small random operations, or a steady stream of large sequential ones.',
    [
      {
        key: 'gp3-baseline',
        question:
          'An operator creates the volume below without specifying any performance settings. Which performance does it deliver?',
        code: plain(
          `aws ec2 create-volume --volume-type gp3 --size 20 --availability-zone eu-west-3a`,
        ),
        correct: '3,000 IOPS and 125 MiB/s, independent of the size of the volume',
        wrong: [
          '60 IOPS, three for each GiB, with bursts while credits last',
          '100 IOPS as a minimum, with bursts to 3,000 while credits last',
          '16,000 IOPS and 250 MiB/s, the maximum of the volume type',
        ],
        why: 'A General Purpose SSD `gp3` volume includes a baseline of 3,000 IOPS and 125 MiB/s whatever its size, sustained indefinitely without burst credits; more IOPS and throughput can be provisioned separately. Performance that depends on size at 3 IOPS per GiB, with a 100 IOPS minimum and bursting on credits, describes the older `gp2` type.',
      },
      {
        key: 'provisioned-iops',
        difficulty: 3,
        question:
          'A transactional database needs the storage profile below on one volume. Which volume type meets it?',
        code: plain(`IOPS:        150,000 sustained, small random I/O
Latency:     consistently under one millisecond
Durability:  99.999 percent
Boot volume: no`),
        correct:
          'Provisioned IOPS SSD `io2`, which reaches 256,000 IOPS with the highest durability',
        wrong: [
          'General Purpose SSD `gp3`, which reaches 150,000 IOPS when the volume is large enough',
          'Throughput Optimized HDD `st1`, which reaches the rate through large sequential I/O',
          'General Purpose SSD `gp2`, which reaches the rate while burst credits are available',
        ],
        why: '`io2` volumes (all on Block Express) provide up to 256,000 IOPS, sub-millisecond latency and 99.999 percent durability, which is what this database asks for. `gp3` tops out at 80,000 IOPS with lower durability, `gp2` at 16,000, and `st1` is a hard disk type for sequential throughput with at most a few hundred IOPS.',
      },
    ],
  ),
  ...selectFamily(
    'awso-storage-db-performance-hdd-volumes',
    2,
    'HDD volume types are priced for throughput, not for operations per second. What follows from that?',
    [
      {
        key: 'st1',
        question:
          'A log-processing job reads multi-gigabyte files front to back on a 2 TiB data volume. An operator suggests `st1` to cut the storage cost. Which statements about `st1` are correct?',
        right: [
          'It is a low-cost HDD type meant for large, sequential, throughput-heavy workloads',
          'It cannot be used as the boot volume of an instance',
        ],
        wrong: [
          'It delivers more random IOPS per GiB than `gp3` at a lower price',
          'It has no burst model, so its throughput never depends on credits',
          'It is the only volume type that supports sizes above 1 TiB',
        ],
        why: 'Throughput Optimized HDD (`st1`) is inexpensive storage for sequential work such as log processing and data warehousing; its performance is defined in MiB/s, with a baseline per TiB and a burst bucket, and it tops out at a few hundred IOPS. It cannot be a boot volume. For random I/O an SSD type is required, and SSD types go well beyond 1 TiB.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-gp2-burst',
    3,
    'On this volume type, size sets the baseline and credits pay for anything above it. Read the balance.',
    [
      {
        key: 'credits-exhausted',
        question:
          'A nightly reindexing job on the volume below runs fast for about half an hour and then crawls until morning. The metrics are shown. Which change removes the slowdown at the lowest cost?',
        code: plain(`Volume: gp2, 100 GiB   (baseline 300 IOPS, burst to 3,000 IOPS)

Time    Avg IOPS   BurstBalance
01:00   2,950      100%
01:20   2,980       34%
01:33   2,940        2%
01:40     300        0%
04:00     300        0%`),
        correct: 'Modify the volume to `gp3`, whose 3,000 IOPS baseline does not depend on credits',
        wrong: [
          'Modify the volume to `st1`, whose burst bucket is measured in throughput',
          'Create a snapshot before the job, which refills the burst balance',
          'Attach the volume to a larger instance, which raises its baseline',
        ],
        why: 'A `gp2` volume earns 3 IOPS per GiB, here 300, and bursts to 3,000 only while `BurstBalance` lasts. The job empties the bucket in about half an hour and is then held at 300 IOPS. `gp3` delivers 3,000 IOPS continuously at any size and costs less per GiB than `gp2`; the change is made in place with Elastic Volumes. A hard disk type is far slower for this, snapshots do not refill credits, and the instance does not set a volume baseline.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-ebs-metrics',
    3,
    'IOPS and throughput are separate limits. Work out the average operation size and see which limit the workload reaches first.',
    [
      {
        key: 'queue-length',
        question:
          'An application on the volume below reports slow writes at peak. Which reading of the metrics is correct?',
        code: plain(`Volume: gp3, 4,000 IOPS provisioned, 250 MiB/s provisioned

Peak hour (per-minute values)
  VolumeAvgIOPS                  3,990 to 4,000
  VolumeAvgThroughput            about 60 MiB/s
  VolumeQueueLength              climbing from 2 to 85
  VolumeIOPSExceededCheck        1
  VolumeThroughputExceededCheck  0`),
        correct:
          'The workload asks for more IOPS than are provisioned, so requests wait in the queue',
        wrong: [
          'The workload asks for more throughput than is provisioned, so requests wait in the queue',
          'The volume is impaired, and the status check metric reports stalled I/O',
          'The instance is throttled by CPU credits, which shows up as a long queue',
        ],
        why: 'The volume runs at its 4,000 provisioned IOPS, `VolumeIOPSExceededCheck` reports that demand keeps exceeding them, and `VolumeQueueLength`, the number of requests waiting, grows: latency rises because operations queue. Throughput is at a quarter of its limit and its check is 0. Provisioning more IOPS on the volume is the fix. Nothing indicates stalled I/O or CPU credits.',
      },
      {
        key: 'latency-math',
        difficulty: 4,
        question:
          'An older monitoring dashboard shows only the two sums below for a volume over a five-minute period. What was the average read latency in that period?',
        code: plain(`Period: 300 seconds
  VolumeTotalReadTime (Sum)   120 seconds
  VolumeReadOps       (Sum)   40,000`),
        correct: 'About 3 milliseconds per read operation',
        wrong: [
          'About 133 milliseconds per read operation',
          'About 0.3 milliseconds per read operation',
          'About 400 milliseconds per read operation',
        ],
        why: '`VolumeTotalReadTime` is the total time spent by all read operations that completed in the period, and `VolumeReadOps` is how many completed. Dividing 120 seconds by 40,000 operations gives 0.003 seconds, 3 ms, per read. Dividing the operations by the 300-second period gives the average IOPS (about 133), which is a rate, not a latency. Newer metrics such as `VolumeAvgReadLatency` report this directly.',
      },
      {
        key: 'throughput-bound',
        difficulty: 5,
        question:
          'A backup verification job on a `gp3` volume with default performance is slower than expected. The instance type allows far more than the volume. Which change fixes the bottleneck at the lowest cost?',
        code: plain(`Volume: gp3, 3,000 IOPS, 125 MiB/s

During the job (per-minute values)
  VolumeAvgIOPS                  about 900
  VolumeAvgThroughput            about 125 MiB/s
  VolumeIOPSExceededCheck        0
  VolumeThroughputExceededCheck  1
  Average operation size         about 140 KiB`),
        correct:
          'Provision more throughput on the volume, for example 500 MiB/s, and keep 3,000 IOPS',
        wrong: [
          'Provision more IOPS on the volume, for example 12,000, and keep 125 MiB/s',
          'Change the volume to `io2` with 3,000 provisioned IOPS',
          'Change the volume to `st1`, which is built for sequential reads',
        ],
        why: 'With large operations the volume reaches its throughput limit long before its IOPS limit: 900 operations of about 140 KiB are already 125 MiB/s, and the throughput check reports the excess while the IOPS check is quiet. `gp3` lets throughput be raised on its own (0.25 MiB/s per provisioned IOPS, so 3,000 IOPS allow up to 750 MiB/s). More IOPS leaves the limit untouched, `io2` costs more for no gain here, and `st1` cannot serve 900 IOPS.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-elastic-volumes',
    3,
    'A bigger block device is not yet a bigger file system. Follow the size through each layer.',
    [
      {
        key: 'extend-file-system',
        question:
          'An operator doubled a data volume with Elastic Volumes. The modification is complete, but the application still reports a full disk. The instance shows the output below. What remains to be done?',
        code: plain(`$ lsblk
NAME          SIZE  MOUNTPOINT
nvme1n1       400G
└─nvme1n1p1   200G  /data

$ df -hT /data
Filesystem      Type  Size  Used Avail Use%
/dev/nvme1n1p1  xfs   200G  200G   20K 100%`),
        correct: 'Grow the partition with `growpart` and then the file system with `xfs_growfs`',
        wrong: [
          'Detach and reattach the volume so that the instance sees the new size',
          'Wait for the modification to leave the `optimizing` state, then remount',
          'Create a snapshot and restore it to a new volume of the larger size',
        ],
        why: 'The instance already sees a 400 GiB device; the partition and the XFS file system on it are still 200 GiB. Elastic Volumes changes the block device only: afterwards the partition is extended (`growpart /dev/nvme1n1 1`) and then the file system (`xfs_growfs` for XFS, `resize2fs` for ext4), all online. No detach, wait or restore is needed, since the new size is usable as soon as the modification starts optimizing.',
      },
    ],
  ),
  ...selectFamily(
    'awso-storage-db-performance-elastic-volumes-rules',
    4,
    'Elastic Volumes changes a volume in place. Which directions of change exist, and how often may they be requested?',
    [
      {
        key: 'modification-limits',
        question:
          'A team plans to tune a production volume in several steps during one day: type, then IOPS, then size, and possibly back down again. Which rules of Elastic Volumes must the plan respect?',
        right: [
          'The size of a volume can be increased but never decreased',
          'A volume can be modified up to four times within a rolling 24-hour period',
        ],
        wrong: [
          'The volume must be detached from its instance for a change of type',
          'A requested modification can be cancelled while it is in the `modifying` state',
          'IOPS can be changed only together with a change of the volume size',
        ],
        why: 'Elastic Volumes changes size, type, IOPS and throughput while the volume stays attached and in use. Size goes up only; shrinking means copying data to a new, smaller volume. A volume accepts up to four modifications in a rolling 24 hours, each after the previous one has completed, and a submitted modification cannot be cancelled. IOPS, throughput and size are independent settings on `gp3`.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-volume-initialization',
    4,
    'Blocks of a restored volume are fetched when they are first touched. What does that do to the first pass over the data?',
    [
      {
        key: 'first-read-slow',
        question:
          'A reporting database was restored onto a new `io2` volume created from a snapshot. The first full scan of each table is many times slower than on the original, and the second scan is fast. The volume metrics show no limit being hit. What explains this, and what avoids it next time?',
        code: plain(`Volume:      io2, 20,000 IOPS, created from snap-0a1b2c3d4e5f67890 forty minutes ago
First scan:  41 minutes        Second scan of the same table: 3 minutes`),
        correct:
          'Blocks are loaded from the snapshot on first access; enable fast snapshot restore or read all blocks once beforehand',
        wrong: [
          'The volume is still earning burst credits; wait until its burst balance reaches 100 percent',
          'The file system journal is replayed on every first scan; mount the volume without a journal',
          'The snapshot is encrypted; decrypting each block is slow until the key has been cached',
        ],
        why: 'A volume created from a snapshot is usable at once, but its blocks are pulled from Amazon S3 the first time each is read, which adds latency until every block has been touched (volume initialization). Fast snapshot restore delivers a fully initialized volume, a provisioned initialization rate can be chosen at creation, or all blocks can be read once with a tool such as `fio`. `io2` has no burst credits, and journals and encryption do not behave this way.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-s3-multipart',
    2,
    'Think about what happens to the bytes already sent when a long upload breaks, and where unfinished pieces stay.',
    [
      {
        key: 'large-upload',
        question:
          'A nightly job uploads one 60 GiB archive to Amazon S3 over a link that drops occasionally. When that happens, the upload starts again from the first byte. Which S3 capability addresses this?',
        code: plain(`Object:   backups/2026-11-14/full.tar   (60 GiB)
Attempt:  failed at 71 percent, restarted from 0 percent`),
        correct:
          'Multipart upload, where parts are sent in parallel and only a failed part is sent again',
        wrong: [
          'S3 Versioning, where the failed attempt is kept as a noncurrent version',
          'Byte-range fetches, where the client asks for ranges of the remote object',
          'S3 Lifecycle, where the upload is transitioned to a cheaper storage class',
        ],
        why: 'Multipart upload splits an object into parts (up to 10,000, each between 5 MiB and 5 GiB except the last) that are uploaded independently and in parallel; if one fails, only that part is retried, and S3 assembles the object at the end. AWS suggests it for objects of about 100 MB and more. Versioning and Lifecycle manage stored objects, and byte-range fetches are for downloads.',
      },
      {
        key: 'abort-incomplete',
        difficulty: 3,
        question:
          'S3 Storage Lens shows that a bucket used by an upload service holds many gigabytes that belong to no visible object. The service uses multipart upload and its clients often disconnect. Which lifecycle rule stops this storage from accumulating?',
        code: plain(`Bucket: client-uploads-123456789012
  Objects listed:              1.9 TiB
  Incomplete multipart bytes:  640 GiB   (oldest upload started 14 months ago)`),
        correct:
          'A rule with `AbortIncompleteMultipartUpload` and a number of days after initiation',
        wrong: [
          'A rule with `Expiration` in days for the prefix that the clients upload to',
          'A rule with `NoncurrentVersionExpiration` for the versions of each object',
          'A rule with `Transition` to S3 Glacier Deep Archive for the parts',
        ],
        why: 'Parts of a multipart upload are stored, and billed, until the upload is completed or aborted; abandoned uploads therefore stay invisibly in the bucket. The lifecycle action `AbortIncompleteMultipartUpload` with `DaysAfterInitiation` removes the parts of uploads that did not finish in time and does not touch completed objects. Expiration and noncurrent-version rules act on objects, and parts cannot be transitioned.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-s3-transfer',
    2,
    'Locate the slow stretch: the long public path to the Region, or a single stream on a fast path.',
    [
      {
        key: 'transfer-acceleration',
        question:
          'Field offices on three continents upload survey videos to one bucket in us-east-1. Uploads from far-away offices are slow, and the data must stay in that single bucket. Which S3 feature is designed for this?',
        code: plain(`Bucket:   survey-video-ingest   (us-east-1)
Clients:  Nairobi, Jakarta, Lima, over the public internet
Uploads:  2 to 8 GiB per file`),
        correct:
          'S3 Transfer Acceleration, with clients using the accelerate endpoint of the bucket',
        wrong: [
          'S3 Cross-Region Replication, with clients uploading to the replica buckets',
          'S3 Intelligent-Tiering, with objects placed in the frequent access tier',
          'S3 Select, with clients sending only the parts of each file that changed',
        ],
        why: 'Transfer Acceleration takes uploads in at the nearest edge location and carries them to the bucket over an optimized network path; the farther the client is from the Region, the larger the gain. It is enabled on the bucket (whose name must not contain periods) and used through the endpoint `bucketname.s3-accelerate.amazonaws.com`. Replication would need several buckets, and storage classes and S3 Select do not speed up uploads.',
      },
      {
        key: 'byte-range',
        difficulty: 3,
        question:
          'An analytics instance in the same Region as the bucket downloads a 90 GiB object with a single GET and gets a small fraction of the bandwidth the instance has. Which technique raises the download speed?',
        code: plain(`Instance network:   25 Gbps, mostly idle
Download:           1 connection, about 90 MiB/s
Object:             s3://genomics-reference-123456789012/panel/hg-full.bam`),
        correct:
          'Parallel byte-range fetches: several GET requests with `Range` headers at the same time',
        wrong: [
          'S3 Transfer Acceleration, so the request enters at an edge location',
          'A lifecycle transition of the object to S3 Standard-IA before the download',
          'A higher provisioned throughput setting on the bucket for this prefix',
        ],
        why: 'A single connection is the limit here, not the network. With the `Range` header a client fetches different byte ranges of one object over many connections concurrently and reassembles them, which scales throughput and lets a failed range be retried alone. Transfer Acceleration helps distant clients, not one in the same Region; a storage class does not make reads faster, and buckets have no provisioned throughput.',
      },
    ],
  ),
  ...selectFamily(
    'awso-storage-db-performance-datasync',
    2,
    'Consider what a managed transfer service adds over a copy script: where its software runs and what it checks.',
    [
      {
        key: 'nfs-migration',
        question:
          'A company moves 30 TB of project files from an on-premises NFS server to Amazon S3, and afterwards wants changes copied every night until the cutover. Which statements about using AWS DataSync for this are correct?',
        right: [
          'A DataSync agent is deployed on premises to read from the NFS server',
          'Scheduled task runs transfer only data that changed and verify its integrity',
        ],
        wrong: [
          'The NFS server must first be exposed to the internet over port 2049',
          'Each task run copies all 30 TB again, since DataSync keeps no state',
          'DataSync mounts the bucket on the NFS server as a file system',
        ],
        why: 'DataSync is a managed transfer service. For on-premises storage an agent (a virtual machine) runs near the source, reads over NFS or SMB and sends the data to AWS encrypted; between AWS storage services no agent is needed. Tasks can be scheduled, copy incrementally, validate data integrity and preserve metadata. The file server is not exposed to the internet, and nothing is mounted on it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-s3-lifecycle',
    2,
    'Apply each rule to the age of the object, in order of days, and check which objects the rule covers at all.',
    [
      {
        key: 'read-rule',
        question:
          'A bucket has the lifecycle configuration below. In which storage class is the object `reports/2026/q1-summary.pdf`, uploaded 200 days ago to S3 Standard and never changed?',
        code: json(`{
  "Rules": [
    {
      "ID": "age-out-reports",
      "Status": "Enabled",
      "Filter": { "Prefix": "reports/" },
      "Transitions": [
        { "Days": 30, "StorageClass": "STANDARD_IA" },
        { "Days": 120, "StorageClass": "GLACIER" }
      ],
      "Expiration": { "Days": 730 }
    }
  ]
}`),
        correct: 'S3 Glacier Flexible Retrieval, reached by the transition at 120 days',
        wrong: [
          'S3 Standard-IA, reached by the transition at 30 days',
          'S3 Standard, because lifecycle rules apply only to new objects',
          'No storage class, because the object expired and was deleted',
        ],
        why: 'The object matches the prefix. At 30 days it moved to S3 Standard-IA and at 120 days to the class named `GLACIER`, which is S3 Glacier Flexible Retrieval; at 200 days it is still there, and it will be deleted at 730 days. Lifecycle rules apply to existing objects as well as new ones. Reading it now requires a restore that takes minutes to hours.',
      },
      {
        key: 'small-objects',
        difficulty: 4,
        question:
          'To save money, an operator adds a rule that moves everything under `thumbs/` to S3 Standard-IA after 30 days. Two months later the inventory below shows that almost nothing moved. Why?',
        code: plain(`Prefix thumbs/   (objects older than 60 days)
  Objects:               41,200,000
  Typical object size:   18 KB
  In STANDARD:           99.8%
  In STANDARD_IA:         0.2%   (objects larger than 128 KB)`),
        correct:
          'By default, lifecycle rules do not transition objects that are smaller than 128 KB',
        wrong: [
          'Lifecycle transitions run once a year, at the anniversary of the rule',
          'Objects under a prefix must be tagged before a transition can select them',
          'S3 Standard-IA accepts at most one million objects in each bucket',
        ],
        why: 'S3 Lifecycle does not, by default, move objects smaller than 128 KB to another storage class: the per-object cost of a transition and the minimum billable size of infrequent access classes would outweigh the saving. Only the few larger objects moved. A size filter can override the default, but for tiny objects it rarely pays. Transitions are evaluated daily, a prefix filter needs no tags, and there is no such object limit.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-shared-storage',
    2,
    'List the clients and the protocol they speak, then the special feature the workload names.',
    [
      {
        key: 'windows',
        difficulty: 1,
        question:
          'Windows application servers need a shared drive with the requirements below. Which managed AWS service provides it?',
        code: plain(`Protocol:     SMB
Identity:     Microsoft Active Directory users and groups
Permissions:  Windows ACLs on files and folders`),
        correct: 'Amazon FSx for Windows File Server',
        wrong: ['Amazon FSx for Lustre', 'Amazon EFS', 'Amazon EBS Multi-Attach'],
        why: 'FSx for Windows File Server is a managed Windows file server on a native Windows file system: it speaks SMB, joins Active Directory and enforces Windows ACLs. Amazon EFS is an NFS file system for Linux clients, FSx for Lustre is a high-performance file system for compute-intensive Linux workloads, and Multi-Attach shares a block device, not a file system with permissions.',
      },
      {
        key: 'lustre',
        difficulty: 3,
        question:
          'A research group trains models on a Linux cluster. Hundreds of nodes read the same training set, which lives in an S3 bucket, and need a POSIX file system with very high parallel throughput for the duration of a job. Which service fits?',
        code: plain(`Clients:    400 Linux nodes, parallel reads
Dataset:    s3://training-sets-123456789012/vision/   (must stay the source)
Lifetime:   file system needed for days, results written back to S3`),
        correct: 'Amazon FSx for Lustre, linked to the bucket as a data repository',
        wrong: [
          'Amazon FSx for Windows File Server, shared over SMB',
          'Amazon EFS with the Bursting throughput mode',
          'Amazon EBS `io2` volumes, one attached to each node',
        ],
        why: 'FSx for Lustre provides the Lustre parallel file system, built for machine learning and high-performance computing, and it can be linked to an S3 bucket so that objects appear as files and results are written back. FSx for Windows serves SMB clients, EFS in Bursting mode ties throughput to stored size and credits, and separate block volumes do not give the nodes one shared file system.',
      },
      {
        key: 'ontap',
        difficulty: 4,
        question:
          'A media company moves a shared storage system to AWS. The requirements are below, and the same files must be reachable by all clients. Which service meets them without running storage software on instances?',
        code: plain(`Linux render nodes:      NFS
Windows workstations:    SMB
A legacy database host:  iSCSI block volume
Operations:              snapshots, clones, replication to a second site`),
        correct: 'Amazon FSx for NetApp ONTAP',
        wrong: ['Amazon FSx for Windows File Server', 'Amazon EFS', 'Amazon FSx for Lustre'],
        why: 'FSx for NetApp ONTAP is the multi-protocol member of the family: it serves NFS and SMB on the same data, offers iSCSI block storage, and brings ONTAP features such as snapshots, clones and replication. FSx for Windows speaks SMB only, EFS speaks NFS only, and Lustre needs its own client on Linux and offers neither SMB nor iSCSI.',
      },
    ],
  ),
  ...selectFamily(
    'awso-storage-db-performance-s3-files',
    3,
    'The data stays in the bucket; the file system is a way to reach it. What must the bucket have, and how do clients connect?',
    [
      {
        key: 's3-files',
        question:
          'A team has file-based tools that must work on data kept in a general purpose S3 bucket, without copying the data set into a separate file system. They evaluate Amazon S3 Files. Which statements about it are correct?',
        right: [
          'The bucket must have S3 Versioning enabled before a file system can be linked to it',
          'Compute such as EC2 instances and Lambda functions mounts it over NFS while the data stays in S3',
        ],
        wrong: [
          'Windows clients map it as a network drive over SMB with Active Directory',
          'The whole bucket is copied onto the file system before the first mount succeeds',
          'Objects archived in S3 Glacier Deep Archive can be read through it without a restore',
        ],
        why: 'S3 Files presents a general purpose bucket (or a prefix) as a shared file system, built on Amazon EFS technology: supported compute (EC2, Lambda, ECS, EKS) mounts it with NFS 4.1 or 4.2, only actively used data is placed on fast storage, and changes are synchronized with the bucket in both directions. The bucket needs versioning. It is not an SMB service, nothing is copied up front, and archived objects must be restored first.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-efs-tuning',
    3,
    'Check which setting governs the symptom: how much throughput the file system may use, or where a file is stored.',
    [
      {
        key: 'burst-credits',
        question:
          'A content management system on Amazon EFS becomes very slow during the daily publishing run. The file system holds little data. The metrics are below. Which change fixes it without anyone having to predict the load?',
        code: plain(`File system:        22 GiB in Standard storage, throughput mode: Bursting
BurstCreditBalance: falls to zero within 40 minutes of the run
PermittedThroughput: drops to the baseline when the balance is zero
PercentIOLimit:     12%`),
        correct: 'Switch the throughput mode to Elastic, which scales with the workload',
        wrong: [
          'Switch the performance mode to Max I/O, which raises the operation limit',
          'Add a lifecycle policy that moves files to Infrequent Access after 7 days',
          'Mount the file system from more instances to spread the same writes',
        ],
        why: 'In Bursting mode, throughput is proportional to the amount of data in Standard storage, and anything above that baseline spends burst credits. A small file system has a tiny baseline, so a heavy run drains the credits and is then throttled. Elastic throughput scales up and down automatically and uses no credits. `PercentIOLimit` is low, so the operation limit is not the issue; moving files to Infrequent Access would lower the baseline further.',
      },
      {
        key: 'first-access',
        difficulty: 4,
        question:
          'To cut costs, an EFS lifecycle policy moves files that were not read for 30 days to Infrequent Access. A monthly closing process then reads the same old files thousands of times in a day and is much slower than before the policy. Which setting keeps the saving and restores the speed of repeated reads?',
        code: yaml(`LifecyclePolicies:
  - TransitionToIA: AFTER_30_DAYS`),
        correct:
          'Add a transition back to Standard on first access, so files that are read again move to fast storage',
        wrong: [
          'Change the transition to Infrequent Access to seven days, so files move sooner',
          'Switch the file system to Provisioned throughput with a higher value',
          'Add a transition to Archive after 90 days, so the oldest files cost even less',
        ],
        why: 'Files in the Infrequent Access and Archive classes cost less to store but have higher first-byte latency, and by default they stay there even when read. The lifecycle setting that moves a file back to the primary (Standard) class on first access makes the first read slow and the following thousands fast, while untouched files stay cheap. Moving files sooner or deeper makes reads slower, and throughput is not the limit here.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-db-load',
    4,
    'DB load says how many sessions are busy. The breakdown says what they are busy with: computing, or waiting for something.',
    [
      {
        key: 'average-active-sessions',
        difficulty: 1,
        question:
          'The database load chart of an RDS instance, in CloudWatch Database Insights (which presents what was called Performance Insights), shows the value below. What does it measure?',
        code: plain(`DB load:   6.4 AAS      Max vCPU: 8`),
        correct:
          'The average number of sessions that are active at the same time, running or waiting',
        wrong: [
          'The average number of client connections that are open, active or idle',
          'The percentage of the 8 vCPUs that the database engine is using',
          'The average number of SQL statements completed in each second',
        ],
        why: 'DB load is measured in average active sessions (AAS): how many sessions, sampled every second, were busy with a request, either running on CPU or waiting for a resource such as I/O or a lock. Idle connections do not count. It is compared with the Max vCPU line, the number of vCPUs of the instance, and can be sliced by wait event, SQL statement, host or user.',
      },
      {
        key: 'lock-waits',
        question:
          'Order processing on an RDS for PostgreSQL instance stalls every afternoon. The evidence is below. Which response addresses the cause?',
        code: plain(`CloudWatch:        CPUUtilization 24%   ReadIOPS and WriteIOPS low   FreeableMemory ample
DB load:           19 AAS   (Max vCPU: 8)
Sliced by waits:   about 90% in a lock wait event, about 5% CPU
Top SQL:           UPDATE inventory SET ... WHERE sku = ?   (most of the load)
                   one long-running transaction from a reporting tool holds locks on inventory`),
        correct:
          'Find and shorten the transaction that holds the locks; the sessions are queued behind it',
        wrong: [
          'Move to an instance class with more vCPUs; the load is above the Max vCPU line',
          'Provision more storage IOPS; sessions that wait are waiting for the disk',
          'Add a read replica; the updates can then be spread over two instances',
        ],
        why: 'The load is high, but the breakdown shows sessions waiting for locks, not using CPU or I/O: CPU is at 24 percent and the disk is quiet. More vCPUs or IOPS add resources nobody is waiting for. The fix is in the workload: end or shorten the blocking transaction and keep the reporting tool from holding locks on the table. A read replica cannot take writes, so updates cannot be spread to it.',
      },
      {
        key: 'io-and-top-sql',
        difficulty: 5,
        question:
          'An RDS for MySQL instance slowed down after a release. The team proposes larger storage IOPS. The evidence is below. Which action addresses the root cause at the lowest cost?',
        code: plain(`CloudWatch:        ReadIOPS at the provisioned limit   DiskQueueDepth high   CPUUtilization 35%
DB load:           14 AAS   (Max vCPU: 4)
Sliced by waits:   about 85% in an I/O wait for reading table data
Top SQL:           SELECT * FROM shipments WHERE customer_ref = ?   (about 80% of the load)
                   new in this release; the execution plan shows a full table scan`),
        correct:
          'Tune the statement, for example with an index on `customer_ref`, so it stops scanning the table',
        wrong: [
          'Provision more IOPS for the instance, so the table scans complete faster',
          'Move to a larger instance class, so that DB load falls below the Max vCPU line',
          'Put RDS Proxy in front of the instance, so fewer sessions reach the database',
        ],
        why: 'The wait breakdown says sessions wait on reading table data, and top SQL says one new statement causes about 80 percent of that by scanning a whole table. Fixing the statement removes the I/O demand itself and costs nothing to run. More IOPS or a larger class would pay permanently to serve a wasteful query, and the CPU is not the constraint. RDS Proxy manages connections; it does not make a query read fewer blocks.',
      },
    ],
  ),
  ...selectFamily(
    'awso-storage-db-performance-cpu-saturation',
    2,
    'When active sessions outnumber the processors and they are all computing, there are two directions to go: less work or more processors.',
    [
      {
        key: 'above-max-vcpu',
        question:
          'The DB load chart of an RDS instance looks as described below during business hours. Which actions are appropriate responses to this picture?',
        code: plain(`DB load:           11 AAS for hours   (Max vCPU: 4)
Sliced by waits:   almost entirely CPU
Top SQL:           three statements account for most of the load`),
        right: [
          'Tune the statements at the top of the SQL list that consume the CPU',
          'Change to a DB instance class with more vCPUs',
        ],
        wrong: [
          'Provision more storage IOPS for the instance',
          'Lengthen the retention period of the monitoring data',
          'Enable Multi-AZ so that the standby shares the load',
        ],
        why: 'When DB load stays above the Max vCPU line and the dominant state is CPU, more sessions want a processor than there are vCPUs: the CPU is overloaded. The remedies are to reduce the work (tune the heaviest statements, or limit connections) or to add processors with a larger class. Storage is not what sessions wait for, retention changes nothing about load, and a Multi-AZ standby of an instance deployment serves no traffic.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-enhanced-monitoring',
    3,
    'One source sees the database from the hypervisor, one from inside the operating system, one from inside the engine.',
    [
      {
        key: 'os-processes',
        question:
          'CloudWatch shows `CPUUtilization` near 90 percent on an RDS instance while DB load from SQL is low. The operator wants to see which operating system processes use the CPU and memory, at a granularity of a few seconds. Which feature provides that?',
        code: plain(`CloudWatch (AWS/RDS):  CPUUtilization 91%    FreeableMemory falling
DB load:               1.2 AAS (Max vCPU: 8)`),
        correct:
          'Enhanced Monitoring, which collects operating system metrics from an agent on the instance',
        wrong: [
          'A longer retention period for the DB load data, which adds operating system processes',
          'Detailed monitoring, which is enabled on the EC2 host of the database',
          'An RDS event subscription, which reports process activity to an SNS topic',
        ],
        why: 'Enhanced Monitoring runs an agent on the DB instance and reports operating system metrics, including a process list, at intervals from 60 seconds down to 1 second; the data is stored in the CloudWatch Logs group `RDSOSMetrics`. Standard RDS metrics come from the hypervisor and have no per-process view, DB load covers database sessions only, customers cannot reach the host of an RDS instance, and event subscriptions report events such as failovers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-storage-db-performance-parameter-groups',
    3,
    'A changed parameter has to reach the running engine. Which kind of parameter is it, and what does its status say?',
    [
      {
        key: 'pending-reboot',
        question:
          'An operator changed a static parameter in the custom parameter group of an RDS instance a week ago. The engine still reports the old value, and a maintenance window has passed in between. The console shows the status below. What is needed?',
        code: plain(`DB instance:      orders-db
Parameter group:  orders-mysql-custom   (pending-reboot)`),
        correct: 'A manual reboot of the DB instance, since static parameters apply only then',
        wrong: [
          'Another maintenance window, since RDS reboots for parameters in the second one',
          'A new parameter group, since a custom group can be changed only once',
          'A snapshot restore, since static parameters are read at instance creation',
        ],
        why: 'Dynamic parameters take effect immediately; static parameters take effect only after the DB instance is rebooted by hand. Until then the parameter group shows `pending-reboot`, and that status does not cause an automatic reboot in a maintenance window. Custom groups can be edited as often as needed (it is the default groups that cannot be modified), and no restore is required.',
      },
    ],
  ),
  ...selectFamily(
    'awso-storage-db-performance-rds-proxy',
    3,
    'Opening a database connection is expensive and their number is limited. What does a pool in the middle change?',
    [
      {
        key: 'connection-exhaustion',
        question:
          'During traffic spikes, hundreds of concurrent Lambda executions each open a connection to an RDS for MySQL instance, and requests fail with too many connections. The team puts RDS Proxy between the functions and the database. Which effects does the proxy have?',
        code: plain(`AWS/RDS  DatabaseConnections   at the engine limit during spikes
Lambda   ConcurrentExecutions  600 at peak`),
        right: [
          'It pools database connections and shares them among many client connections',
          'During a failover it keeps client connections open and routes them to the new instance',
        ],
        wrong: [
          'It caches query results so that repeated reads do not reach the database',
          'It creates read replicas automatically when the connection count rises',
          'It must be publicly accessible so that Lambda functions can reach it',
        ],
        why: 'RDS Proxy keeps a pool of connections to the database and multiplexes many client connections over them, so a burst of short-lived clients no longer exhausts the connection limit of the engine. It also makes failovers gentler by holding client connections and directing them to the new primary. It is not a query cache, it does not scale the database, and it lives inside the VPC and is not publicly accessible.',
      },
    ],
  ),
  ...selectFamily(
    'awso-storage-db-performance-read-replicas',
    2,
    'A replica is a second database that follows the first with a delay. Who decides which queries go there?',
    [
      {
        key: 'offload-reads',
        question:
          'Heavy reporting queries slow down the order-entry workload on an RDS for PostgreSQL instance. The operator creates a read replica for the reports. Which statements about the result are correct?',
        right: [
          'Replication is asynchronous, so the replica can lag behind; `ReplicaLag` shows by how much',
          'The reporting tool must connect to the endpoint of the replica to use it',
        ],
        wrong: [
          'RDS splits reads and writes between the two instances behind one endpoint',
          'The replica can be created while automated backups are disabled on the source',
          'The standby of a Multi-AZ DB instance deployment could have served the reports',
        ],
        why: 'A read replica receives changes asynchronously, so its data can be seconds behind, visible in the `ReplicaLag` metric. It has its own endpoint, and RDS does not route queries for you: the application or tool must be pointed at it. Creating a replica requires automated backups on the source, and the standby of a Multi-AZ DB instance deployment cannot serve read traffic.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const monitoringQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awso-monitoring-logging': monitoringLogging,
  'awso-alarms-dashboards': alarmsDashboards,
  'awso-remediation-automation': remediationAutomation,
  'awso-compute-performance': computePerformance,
  'awso-storage-db-performance': storageDbPerformance,
};
