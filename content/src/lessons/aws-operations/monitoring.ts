import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../helpers';

const VERSIONS = 'AWS services and exam guide SOA-C03 as of December 2026';

const monitoringLoggingLesson: LessonSource = {
  skillId: 'awso-monitoring-logging',
  version: 1,
  versions: VERSIONS,
  summary:
    'How an operator makes a workload observable: CloudWatch metrics with their namespaces, dimensions, resolution and retention, CloudWatch Logs with metric filters, subscriptions and Logs Insights, AWS CloudTrail for API activity, Amazon Managed Service for Prometheus and Container Insights for containers, logging for Lambda and AI workloads, and the CloudWatch agent for everything the hypervisor cannot see.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Monitoring answers three different questions, and AWS keeps the answers in three places. How is it behaving? That is a metric: a number measured over time, stored in Amazon CloudWatch. What did it say? That is a log: text written by software, stored in CloudWatch Logs. Who changed it? That is an API call, recorded by AWS CloudTrail. Most confusion in operations comes from looking for one kind of answer in the wrong store.',
    },
    {
      kind: 'paragraph',
      text: 'A CloudWatch metric is identified by three things: a namespace (a container such as `AWS/EC2` or one you choose), a metric name, and a set of dimensions (name-value pairs such as `InstanceId=i-...`). Change any of the three and you have a different metric. For metrics that AWS services publish, CloudWatch can aggregate over dimensions; for custom metrics it does not. If you publish a value with the dimensions `Service` and `Host`, no metric with only `Service` exists unless you publish that as well or combine the series with metric math.',
    },
    {
      kind: 'paragraph',
      text: 'Amazon EC2 publishes what the hypervisor can see from outside an instance: CPU utilization, network bytes and packets, EBS operations and status checks. With basic monitoring these arrive every five minutes (status checks every minute) at no charge; detailed monitoring, which is charged, sends them every minute. What happens inside the operating system is invisible from outside: memory in use, free space of a file system, per-process figures. Those require the CloudWatch agent.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  HV[Hypervisor view] -->|CPU, network, EBS, status checks| EC2NS[AWS/EC2 namespace]
  AG[CloudWatch agent in the OS] -->|memory, disk space, processes| CWA[CWAgent namespace]
  AG -->|log files| LG[CloudWatch Logs log group]
  API[API calls to AWS] --> CT[CloudTrail]
  CT -->|optional| LG
  LG -->|metric filter| CM[Custom metric]`,
      caption:
        'Where data comes from: the hypervisor fills the AWS/EC2 namespace, the agent inside the operating system publishes memory and disk metrics and ships log files, CloudTrail records API calls and can deliver them to a log group, and a metric filter turns matching log events into a metric.',
    },
    {
      kind: 'paragraph',
      text: 'Custom metrics are published with `PutMetricData`, at standard resolution (one-minute granularity) or high resolution (down to one second). CloudWatch keeps data according to its period: under a minute for 3 hours, one minute for 15 days, five minutes for 63 days and one hour for 455 days. Old data is not deleted early; it is only available at the coarser period. Metric retention cannot be configured.',
    },
    {
      kind: 'paragraph',
      text: 'CloudWatch Logs organizes log events into log streams (one source, such as one instance or one container) inside log groups (which share retention and access settings). A new log group keeps its events forever until you set a retention period. Three tools work on a log group. A metric filter counts or extracts numbers from events as they arrive and publishes a metric. A subscription filter forwards matching events in near real time to a Kinesis data stream, an Amazon Data Firehose stream or a Lambda function. CloudWatch Logs Insights runs ad hoc queries over what is already stored.',
    },
    {
      kind: 'list',
      items: [
        'CloudTrail management events: control-plane calls such as creating, changing and deleting resources, and sign-ins. Recorded for every account and searchable for 90 days in the event history, per Region, without any setup.',
        'CloudTrail data events: high-volume operations on the data inside a resource, such as S3 object reads and Lambda invocations. Not logged unless selected on a trail.',
        'CloudTrail Insights events: unusual rates of API calls or errors. Not logged unless enabled.',
        'A trail delivers events to an S3 bucket for long-term keeping and, optionally, to a CloudWatch Logs log group, where metric filters and alarms can react to them.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'When data is missing, check in this order: is the sender running, does its role allow the call, can it reach the endpoint, and are you looking in the right Region, namespace or log group?',
    },
  ],
  concepts: [
    {
      term: 'The CloudWatch agent',
      text: 'A process that runs inside an instance, server or container host and sends operating system metrics and log files to CloudWatch. Its metrics land in the `CWAgent` namespace unless the configuration names another; typical Linux measurements are `mem_used_percent` and `disk_used_percent`. `append_dimensions` adds dimensions such as the instance ID or the Auto Scaling group name, and `aggregation_dimensions` makes the agent publish rolled-up metrics for the dimension sets you list. The agent makes outbound HTTPS calls only.',
    },
    {
      term: 'Agent prerequisites',
      text: 'The agent signs requests with the instance role, so the role needs the managed policy `CloudWatchAgentServerPolicy`. It must reach the `monitoring` and `logs` endpoints of the Region, through a NAT gateway or through interface VPC endpoints in a private subnet. A missing permission shows in the agent log as an access-denied error; a missing network path shows as timeouts.',
    },
    {
      term: 'Installing the agent at scale',
      text: 'With AWS Systems Manager, the Run Command document `AWS-ConfigureAWSPackage` installs the package `AmazonCloudWatchAgent`, and the document `AmazonCloudWatch-ManageAgent` loads a configuration and starts the agent. The configuration is a JSON document best kept in Parameter Store. The standard agent policy can read only parameters whose names begin with `AmazonCloudWatch-`, so name the parameter accordingly.',
    },
    {
      term: 'Metric filters',
      text: 'A filter pattern, a metric name and namespace, and a value to publish for each match. Filters are not retroactive: events ingested before the filter existed are never counted. Without a default value, a filter publishes nothing in periods without a match, which leaves gaps; a default value of 0 is reported when events arrive but none match.',
    },
    {
      term: 'Organization and multi-Region trails',
      text: 'A multi-Region trail records events from all enabled Regions into one bucket. An organization trail, created from the management account or by a delegated administrator, applies to every account of the organization, including future ones; member accounts can see it but cannot stop or delete it.',
    },
    {
      term: 'Container Insights',
      text: 'Collects metrics and logs from Amazon ECS and Amazon EKS at cluster, service, task or pod, and container level; the enhanced observability variant adds detail. On ECS it is a cluster or account setting (`containerInsights`). On EKS the add-on `amazon-cloudwatch-observability` installs the CloudWatch agent on every node and Fluent Bit for container logs; the agent needs an identity with `CloudWatchAgentServerPolicy`, through the node role or EKS Pod Identity.',
    },
    {
      term: 'Amazon Managed Service for Prometheus',
      text: 'A managed store for metrics in the Prometheus format, queried with PromQL. It suits teams whose applications and dashboards (often Amazon Managed Grafana) already speak Prometheus and who do not want to run and scale Prometheus servers. CloudWatch and Prometheus can coexist: the choice follows the format the workload emits.',
    },
    {
      term: 'Serverless and container logs',
      text: 'AWS Lambda writes function output to the log group `/aws/lambda/<function name>` using the execution role, which needs the permissions in `AWSLambdaBasicExecutionRole`. An ECS container sends standard output to CloudWatch Logs only when its container definition has a `logConfiguration` with the `awslogs` driver; the task execution role does the writing.',
    },
    {
      term: 'Monitoring AI workloads',
      text: 'Amazon Bedrock publishes runtime metrics to the `AWS/Bedrock` namespace with a `ModelId` dimension: `Invocations`, `InvocationLatency`, `InvocationThrottles`, `InputTokenCount`, `OutputTokenCount` and error counts. The content of prompts and responses is recorded only if model invocation logging is turned on (it is off by default), to CloudWatch Logs, Amazon S3 or both. CloudTrail records the API calls. CloudWatch generative AI observability offers prebuilt views of model invocations and agents.',
    },
  ],
  examples: [
    {
      title: 'An agent configuration for a fleet',
      goal: 'Collect memory and disk use and one application log from every instance of an Auto Scaling group, with a per-group roll-up.',
      code: json(`{
  "agent": { "metrics_collection_interval": 60 },
  "metrics": {
    "namespace": "Fleet/Library",
    "append_dimensions": {
      "AutoScalingGroupName": "\${aws:AutoScalingGroupName}",
      "InstanceId": "\${aws:InstanceId}"
    },
    "aggregation_dimensions": [["AutoScalingGroupName"]],
    "metrics_collected": {
      "mem": { "measurement": ["mem_used_percent"] },
      "disk": { "measurement": ["disk_used_percent"], "resources": ["/", "/var"] }
    }
  },
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          { "file_path": "/var/log/library/app.log", "log_group_name": "/library/app", "retention_in_days": 30 }
        ]
      }
    }
  }
}`),
      steps: [
        'The `namespace` replaces the default `CWAgent`, so the metrics must be looked for under `Fleet/Library`.',
        'Every metric carries the group name and the instance ID. Because of `aggregation_dimensions`, the agent also publishes one series per Auto Scaling group, which is what a fleet-wide alarm needs.',
        'The log file is shipped to a log group with 30 days of retention set at creation, so it does not grow without bound.',
        'Stored in Parameter Store under a name such as `AmazonCloudWatch-library-fleet`, this configuration can be pushed to all instances with `AmazonCloudWatch-ManageAgent`.',
      ],
    },
    {
      title: 'From a log line to a metric',
      goal: 'Count failed logins in a JSON application log and make the count usable by an alarm at all times.',
      code: text(`Log event:
{"ts":"2026-10-02T07:41:12Z","event":"login","outcome":"denied","user":"k.osei"}

aws logs put-metric-filter --log-group-name /library/auth \\
  --filter-name denied-logins \\
  --filter-pattern '{ $.event = "login" && $.outcome = "denied" }' \\
  --metric-transformations \\
    metricName=DeniedLogins,metricNamespace=Library/Auth,metricValue=1,defaultValue=0`),
      steps: [
        'The pattern uses the JSON syntax: both conditions must hold for an event to match.',
        'Each match publishes the value 1, so the `Sum` statistic of a period is the number of denied logins.',
        'With `defaultValue=0` a period with log traffic but no denied login reports zero instead of nothing, so an alarm on the metric stays in a definite state.',
        'The metric starts with events ingested from now on. Last week has to be examined with a Logs Insights query.',
      ],
    },
    {
      title: 'A Logs Insights query',
      goal: 'Find which API paths produced the most server errors in the selected time range.',
      code: text(`fields @timestamp, path, status
| filter status >= 500
| stats count(*) as failures by path
| sort failures desc
| limit 10`),
      steps: [
        'Commands are separated by pipes, and each works on the output of the previous one.',
        '`filter` keeps the matching events; `stats ... by path` replaces them with one row per path.',
        '`sort` and `limit` then leave the ten paths with the most failures.',
        'The time range is chosen outside the query. Nothing is stored: run it again, or save it, when needed.',
      ],
    },
    {
      title: 'Why the agent sends nothing',
      goal: 'Diagnose an instance whose agent is installed but whose metrics never appear.',
      code: text(`$ sudo amazon-cloudwatch-agent-ctl -a status
  "status": "running"

$ tail /opt/aws/amazon-cloudwatch-agent/logs/amazon-cloudwatch-agent.log
  (repeated access-denied errors for cloudwatch:PutMetricData)

Instance profile role policies:  AmazonSSMManagedInstanceCore`),
      steps: [
        'The agent runs, so the problem is not the process.',
        'The log shows a quick, explicit denial. That is an identity problem; a network problem would show timeouts.',
        'The role has the Systems Manager policy but not `CloudWatchAgentServerPolicy`. Attaching it fixes the calls without restarting anything else.',
        'Had the log shown timeouts in a subnet without NAT, the fix would have been interface VPC endpoints for `monitoring` and `logs`.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting memory or disk space in AWS/EC2',
      text: 'It seems natural that EC2 would report them, but the hypervisor cannot see inside the guest. Sizing or alarming on memory without the agent means deciding blind.',
    },
    {
      title: 'Turning on detailed monitoring to get new metrics',
      text: 'Detailed monitoring changes how often EC2 sends its existing metrics, from five minutes to one. It adds no memory metric and has no effect on custom metrics, whose resolution is chosen when they are published.',
    },
    {
      title: 'Creating a metric filter to study the past',
      text: 'A filter only sees events that arrive after it exists. For history, query the log group with Logs Insights; for a continuous copy elsewhere, use a subscription filter; an export to S3 is a batch job and not near real time.',
    },
    {
      title: 'Assuming a trail records everything',
      text: 'A default trail records management events. Object-level S3 activity, Lambda invocations and other data events, and Insights events, are separate selections with separate cost. Check what is selected before promising an audit record.',
    },
    {
      title: 'Leaving log groups without retention',
      text: 'Log groups created by services and applications never expire their events by default. Set a retention period on each group, or the storage bill grows quietly for years.',
    },
  ],
  docs: [
    doc(
      'Amazon CloudWatch concepts',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/cloudwatch_concepts.html',
    ),
    doc(
      'Collect metrics, logs, and traces using the CloudWatch agent',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/Install-CloudWatch-Agent.html',
    ),
    doc(
      'Creating metrics from log events using filters',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/MonitoringLogData.html',
    ),
    doc(
      'CloudWatch Logs Insights query syntax',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/logs/CWL_QuerySyntax.html',
    ),
    doc(
      'AWS CloudTrail concepts',
      'https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-concepts.html',
    ),
    doc(
      'Container Insights',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/ContainerInsights.html',
    ),
    doc(
      'What is Amazon Managed Service for Prometheus?',
      'https://docs.aws.amazon.com/prometheus/latest/userguide/what-is-Amazon-Managed-Service-Prometheus.html',
    ),
    doc(
      'Monitor Amazon Bedrock',
      'https://docs.aws.amazon.com/bedrock/latest/userguide/monitoring.html',
    ),
  ],
};

const alarmsDashboardsLesson: LessonSource = {
  skillId: 'awso-alarms-dashboards',
  version: 1,
  versions: VERSIONS,
  summary:
    'How CloudWatch alarms decide and act: period, evaluation periods and datapoints to alarm, statistics, missing data, metric math and anomaly detection, composite alarms, the actions an alarm can take directly or through Amazon EventBridge, notification through Amazon SNS with its policies and encryption, and dashboards that are shared across accounts and Regions.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'An alarm watches one time series and is always in one of three states: `OK`, `ALARM` or `INSUFFICIENT_DATA`. The last one means the alarm cannot decide: it was just created, or the metric has no data in the window it looks at. Everything an alarm does, it does at the moment its state changes. Understanding an alarm therefore means answering two questions: when does the state change, and what happens then?',
    },
    {
      kind: 'paragraph',
      text: 'Three settings control the decision. The period is the length of time, in seconds, that is condensed into one data point by a statistic such as `Average`, `Sum`, `Maximum` or a percentile like `p95`. Evaluation periods (N) is how many of the most recent data points the alarm looks at. Datapoints to alarm (M) is how many of those N must breach the threshold. With M equal to N the breach must be continuous; with M smaller than N, an "M out of N" alarm, breaching points need not be consecutive.',
    },
    {
      kind: 'paragraph',
      text: 'Missing data is treated according to one more setting. `missing` (the default) simply leaves gaps, and if every point in the window is absent the alarm goes to `INSUFFICIENT_DATA`. `notBreaching` counts an absent point as good, `breaching` counts it as bad, and `ignore` keeps the current state. The right choice depends on what silence means: for a metric that is emitted only when errors occur, silence is good news; for a heartbeat, silence is the failure.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  M[Metric or math expression] --> A[Metric alarm]
  A -->|state change| SNS[SNS topic]
  A -->|state change| L[Lambda function]
  A -->|state change| E[EC2 action or scaling policy]
  A -->|state change| O[OpsItem in OpsCenter]
  A --> C[Composite alarm]
  C -->|state change| SNS
  A -.->|event| EB[EventBridge default bus]
  C -.->|event| EB
  EB --> T[Any rule target]`,
      caption:
        'A metric alarm evaluates a metric or expression and, on a state change, can notify an SNS topic, invoke a Lambda function, perform an EC2 or scaling action or create an OpsItem. A composite alarm combines alarm states and has a smaller set of actions. Every state change is also sent to EventBridge as an event, where a rule can route it to any target.',
    },
    {
      kind: 'paragraph',
      text: 'An alarm does not have to watch a raw metric. A metric math alarm evaluates an expression over up to ten metrics, for example errors divided by requests, which stays meaningful when traffic changes. An anomaly detection alarm compares the metric with a band of expected values that CloudWatch learns from the history of the metric, including daily and weekly patterns, so "unusual for this hour" can be detected without a fixed number.',
    },
    {
      kind: 'list',
      items: [
        'Amazon SNS topic: notify people or systems. The most common action.',
        'Lambda function: run custom code. The function policy must allow the principal `lambda.alarms.cloudwatch.amazonaws.com`.',
        'EC2 action: stop, terminate, reboot or recover the instance named in the dimension of the metric.',
        'Scaling: step and simple scaling policies are attached to alarms; target tracking creates its own alarms.',
        'Systems Manager: create an OpsItem in OpsCenter (or an incident in Incident Manager, which no longer accepts new customers).',
        'Anything else: an EventBridge rule on the event `CloudWatch Alarm State Change`.',
      ],
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Except for scaling, actions run once per state transition. An alarm that stays in `ALARM` for three days has notified once. Check the alarm history, kept for 30 days, to see which transitions happened and whether each action succeeded.',
    },
  ],
  concepts: [
    {
      term: 'Composite alarms',
      text: 'An alarm whose input is the state of other alarms, combined by a rule such as `ALARM("a") AND (ALARM("b") OR ALARM("c"))`. It is used to page once for a real condition instead of once per symptom: put the notification on the composite and remove it from the underlying alarms. A composite alarm can notify SNS, invoke Lambda and create OpsItems, but it cannot perform EC2 or Auto Scaling actions, because it has no metric with a resource behind it. An actions suppressor is another alarm that, while in `ALARM`, keeps the composite from running its actions, which suits maintenance windows.',
    },
    {
      term: 'EC2 alarm actions and status checks',
      text: 'An alarm on `StatusCheckFailed_System` with the `recover` action moves an instance to healthy hardware and keeps its instance ID, private and Elastic IP addresses and metadata; memory contents are lost. An alarm on `StatusCheckFailed_Instance` fits the `reboot` action, since that check fails for problems inside the instance; `recover` cannot be used with it.',
    },
    {
      term: 'Percentiles',
      text: 'A statistic such as `p99` is the value below which 99 percent of the samples of a period fall. Averages hide slow outliers; percentiles expose them. Use them for latency.',
    },
    {
      term: 'SNS topics and subscriptions',
      text: 'An alarm publishes to a topic; the topic delivers to its subscriptions: email, SMS, HTTP or HTTPS endpoints, SQS queues, Lambda functions, Firehose streams and mobile push. Email and HTTP subscriptions, and resources in other accounts, must confirm first and show `PendingConfirmation` until they do. A subscription can carry a filter policy so that it receives only some messages.',
    },
    {
      term: 'Topic access policy',
      text: 'The resource-based policy of a topic decides who may publish and subscribe. For alarms the publisher is the service principal `cloudwatch.amazonaws.com`; for bucket notifications it is `s3.amazonaws.com`. A policy that names one service does not admit another. Conditions on `aws:SourceArn` and `aws:SourceAccount` limit a service principal to your own resources.',
    },
    {
      term: 'Encrypted topics',
      text: 'With server-side encryption, a publisher must also be able to use the AWS KMS key. For alarms, use a customer managed key whose key policy allows `cloudwatch.amazonaws.com` the actions `kms:GenerateDataKey*` and `kms:Decrypt`. The typical symptom of a missing key permission: people can publish by hand, alarms cannot.',
    },
    {
      term: 'Dashboards',
      text: 'A dashboard is a saved arrangement of widgets: graphs, numbers, alarm status, log query results and text. Dashboards are global, and each widget can read from any Region, so one dashboard can cover a multi-Region workload. A dashboard can be shared with people who have no AWS account: with up to five email addresses that each get a password, by a public link, or through a single sign-on provider. Sharing creates an IAM role with a small set of read permissions; some widget types (Logs Insights tables, composite alarms and others) need extra statements on that role to appear for shared viewers.',
    },
    {
      term: 'Cross-account observability',
      text: 'A monitoring account can see metrics, log groups, traces and more from source accounts within a Region. The monitoring account owns a sink (one per Region); each source account creates a link to it and chooses what to share. Nothing is copied. A source account can link to several monitoring accounts. For other Regions, repeat the setup there; a dashboard in the monitoring account can then combine widgets from all of them.',
    },
  ],
  examples: [
    {
      title: 'Working out when an alarm fires',
      goal: 'Predict the state of a 2-out-of-3 alarm with a five-minute period and a threshold of "greater than 70".',
      code: text(`Time    Value   Last three points     Breaching   State
10:00   64      -, -, 64              0           OK
10:05   75      -, 64, 75             1           OK
10:10   68      64, 75, 68            1           OK
10:15   72      75, 68, 72            2           ALARM
10:20   66      68, 72, 66            1           OK`),
      steps: [
        'For each new data point, take the three most recent points and count how many are above 70.',
        'At 10:15 two of the three (75 and 72) breach, although they are not next to each other, so the state changes to `ALARM` and the alarm actions run.',
        'At 10:20 the 75 has left the window; only one point breaches and the state returns to `OK`, which runs the OK actions if any are set.',
        'With 3 out of 3 instead, this series would never have fired.',
      ],
    },
    {
      title: 'An alarm on an error rate',
      goal: 'Alarm when more than 2 percent of the requests to a load balancer fail, whatever the traffic volume.',
      code: yaml(`ErrorRateAlarm:
  Type: AWS::CloudWatch::Alarm
  Properties:
    AlarmName: library-web-error-rate
    ComparisonOperator: GreaterThanThreshold
    Threshold: 2
    EvaluationPeriods: 5
    DatapointsToAlarm: 3
    TreatMissingData: notBreaching
    AlarmActions: [!Ref OnCallTopic]
    Metrics:
      - Id: failed
        ReturnData: false
        MetricStat:
          Period: 60
          Stat: Sum
          Metric: { Namespace: AWS/ApplicationELB, MetricName: HTTPCode_Target_5XX_Count, Dimensions: [{ Name: LoadBalancer, Value: !GetAtt Alb.LoadBalancerFullName }] }
      - Id: total
        ReturnData: false
        MetricStat:
          Period: 60
          Stat: Sum
          Metric: { Namespace: AWS/ApplicationELB, MetricName: RequestCount, Dimensions: [{ Name: LoadBalancer, Value: !GetAtt Alb.LoadBalancerFullName }] }
      - Id: pct
        Expression: 100 * failed / total
        ReturnData: true`),
      steps: [
        'Two metrics are inputs; only the expression `pct` returns data, and the threshold applies to it.',
        'The alarm needs three bad minutes out of five, which ignores a single noisy minute.',
        'The 5XX count is published only when errors happen. `notBreaching` keeps the alarm in `OK` when that input is absent.',
        'The action is an SNS topic. The topic policy must allow CloudWatch to publish, and subscribers must have confirmed.',
      ],
    },
    {
      title: 'A topic policy for alarms',
      goal: 'Let alarms of one account publish to a topic, and nothing else.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "alarms-may-publish",
      "Effect": "Allow",
      "Principal": { "Service": "cloudwatch.amazonaws.com" },
      "Action": "sns:Publish",
      "Resource": "arn:aws:sns:eu-west-1:444455556666:library-oncall",
      "Condition": {
        "StringEquals": { "aws:SourceAccount": "444455556666" },
        "ArnLike": { "aws:SourceArn": "arn:aws:cloudwatch:eu-west-1:444455556666:alarm:*" }
      }
    }
  ]
}`),
      steps: [
        'The principal is the CloudWatch service, not a user or role.',
        'The conditions restrict it to alarms of this account and Region, so another customer cannot use the service principal to reach the topic.',
        'If the topic were encrypted with a customer managed key, the key policy would need a matching statement for the same principal.',
        'A failed publish appears in the alarm history as a failed action, which is the first place to look.',
      ],
    },
    {
      title: 'Routing every alarm through EventBridge',
      goal: 'Open a ticket for any alarm that enters ALARM, without touching the alarms.',
      code: json(`{
  "source": ["aws.cloudwatch"],
  "detail-type": ["CloudWatch Alarm State Change"],
  "detail": {
    "state": { "value": ["ALARM"] },
    "previousState": { "value": ["OK"] }
  }
}`),
      steps: [
        'CloudWatch emits this event for each state change of metric and composite alarms.',
        'The pattern selects transitions from `OK` into `ALARM`; other transitions do not match.',
        'The rule target can be anything EventBridge supports, including targets that an alarm cannot call directly, such as an Automation runbook.',
        'New alarms are covered automatically, because the rule does not name them.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Leaving missing data at the default for sparse metrics',
      text: 'A metric that exists only when something goes wrong makes the alarm sit in `INSUFFICIENT_DATA`, which looks broken and hides real state. Decide what silence means and set `notBreaching` or `breaching` on purpose.',
    },
    {
      title: 'Expecting repeated notifications',
      text: 'People assume an alarm nags until it is fixed. It notifies on the transition only. If reminders matter, build them separately, and make sure the first notification reaches someone.',
    },
    {
      title: 'Keeping actions on the children of a composite alarm',
      text: 'Adding a composite alarm on top of alarms that still notify produces more messages, not fewer. Move the action to the composite and leave the underlying alarms silent.',
    },
    {
      title: 'Fixing the topic policy when the key is the problem',
      text: 'After a topic is encrypted, alarms may stop notifying although the topic policy is unchanged and correct. The publisher also needs permission on the KMS key. Read the failed action in the alarm history before changing policies.',
    },
    {
      title: 'Alarming on averages of latency',
      text: 'An average can look healthy while one request in a hundred takes seconds. Use a percentile for user-facing latency and keep the average for capacity trends.',
    },
  ],
  docs: [
    doc(
      'Alarm evaluation',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarm-evaluation.html',
    ),
    doc(
      'Configuring how CloudWatch alarms treat missing data',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarms-and-missing-data.html',
    ),
    doc(
      'Alarm actions',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarm-actions.html',
    ),
    doc(
      'Combining alarms',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/alarm-combining.html',
    ),
    doc(
      'Alarm events and EventBridge',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/cloudwatch-and-eventbridge.html',
    ),
    doc(
      'Example cases for Amazon SNS access control',
      'https://docs.aws.amazon.com/sns/latest/dg/sns-access-policy-use-cases.html',
    ),
    doc(
      'Sharing CloudWatch dashboards',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/cloudwatch-dashboard-sharing.html',
    ),
    doc(
      'CloudWatch cross-account observability',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch-Unified-Cross-Account.html',
    ),
  ],
};

const remediationAutomationLesson: LessonSource = {
  skillId: 'awso-remediation-automation',
  version: 1,
  versions: VERSIONS,
  summary:
    'How a detected problem becomes an automatic fix: Amazon EventBridge buses, rules, event patterns, targets and their permissions, input transformation, retries and dead-letter queues, cross-account delivery and troubleshooting, AWS Systems Manager Automation runbooks (predefined and custom) with roles, approvals and rate control, Lambda as a remediation target, and the AI-assisted operations tools the exam guide names.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Automated remediation is a chain with three links: something detects a condition, something routes that fact to the right place, and something acts. On AWS the detectors are CloudWatch alarms, service events (an instance changed state, a health event was posted), recorded API calls and AWS Config rules. The router is usually Amazon EventBridge. The actor is a Systems Manager Automation runbook for standard operational steps, or a Lambda function when custom logic is needed.',
    },
    {
      kind: 'paragraph',
      text: 'An event is a small JSON document that says what happened: a `source` (such as `aws.ec2`), a `detail-type`, the account, the Region, a time and a `detail` object with the specifics. Events arrive on an event bus. Every account has a default event bus in each Region, and events from AWS services always go there. A custom event bus receives only what your applications or other rules send to it; a partner event bus receives events from a software partner. A rule belongs to exactly one bus and can have up to five targets.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  S[AWS service event] --> B[Default event bus]
  CT[CloudTrail API call] --> B
  AL[Alarm state change] --> B
  B --> R{Rule: pattern matches?}
  R -->|no| X[Ignored by this rule]
  R -->|yes| IT[Optional input transformer]
  IT --> T[Target: Lambda, SNS, SQS, runbook, other bus]
  T -->|retryable failure| RT[Retries up to 24 hours]
  RT -->|still failing| DLQ[Dead-letter queue]
  T -->|no permission or no target| DLQ`,
      caption:
        'Events from services, CloudTrail and alarms reach the default event bus. Each rule tests its pattern; on a match the event, optionally reshaped by an input transformer, is sent to the targets. Failures that may succeed later are retried for up to 24 hours; events that cannot be delivered go to the dead-letter queue if one is configured.',
    },
    {
      kind: 'paragraph',
      text: 'An event pattern is JSON with the same shape as the events it selects. Every field in the pattern must match; fields that the pattern does not mention are ignored. Values are written in arrays, and an array means "any of these". Matching is exact and case-sensitive unless an operator says otherwise. Operators include `prefix`, `suffix`, `anything-but`, `numeric`, `exists`, `equals-ignore-case`, `wildcard` and `cidr`. A rule can instead run on a schedule with a `rate(...)` or six-field `cron(...)` expression in UTC, although EventBridge Scheduler is now the recommended tool for schedules.',
    },
    {
      kind: 'paragraph',
      text: 'A match is not yet a delivery: EventBridge must be allowed to invoke the target. There are two models. Lambda functions, SNS topics, SQS queues and CloudWatch Logs log groups have resource-based policies, where the principal `events.amazonaws.com` is allowed, ideally limited to the rule ARN. Other targets, such as Systems Manager Automation, Run Command and Kinesis streams, are invoked with an IAM role that EventBridge assumes, set as the role ARN of the target. The console creates these permissions for you; the CLI and infrastructure as code do not.',
    },
    {
      kind: 'list',
      items: [
        '`MatchedEvents` is zero: the pattern does not match, the rule is on the wrong bus, or the rule is in the wrong Region. Global services such as IAM report their events in US East (N. Virginia).',
        '`MatchedEvents` rises and `FailedInvocations` rises with it: the rule works, the target permission does not.',
        'API-call events never arrive: events with the detail type `AWS API Call via CloudTrail` need a trail with logging, and read-only calls reach only rules in the state `ENABLED_WITH_ALL_CLOUDTRAIL_MANAGEMENT_EVENTS`.',
        'The target runs again and again: the action of the target produces an event that matches the same rule. Narrow the pattern.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Test a pattern against a sample event before deploying it, with the `TestEventPattern` API or the sandbox in the EventBridge console. Most rules that never fire differ from the real event by one character.',
    },
  ],
  concepts: [
    {
      term: 'Input transformation',
      text: 'By default a target receives the whole event. A rule can instead pass part of the event (a JSON path), constant JSON, or the output of an input transformer: a paths map that extracts values into variables and a template in which `<variable>` placeholders are replaced. Use it when a target expects a specific payload or a readable message.',
    },
    {
      term: 'Retry policy and dead-letter queue',
      text: 'When a delivery fails with an error that might pass, such as throttling, EventBridge retries with exponential backoff, by default for up to 24 hours and 185 attempts; both limits can be lowered per target. Errors that cannot be cured by waiting, such as missing permission or a deleted target, are not retried. A dead-letter queue (a standard SQS queue in the Region of the rule, whose policy lets `events.amazonaws.com` send) keeps undeliverable events together with attributes such as `ERROR_CODE` and `RULE_ARN`.',
    },
    {
      term: 'Cross-account events',
      text: 'To centralize events, a rule in the sender account names the event bus of the receiver account as its target and uses a role. The receiving bus needs a resource-based policy that allows `events:PutEvents` from the sender account or from the whole organization, and the receiver needs its own rule on that bus. Events that were received from another account are not forwarded on to a third account, so each sender must send to each final destination itself.',
    },
    {
      term: 'Automation runbooks',
      text: 'A runbook is a Systems Manager document of type Automation: YAML or JSON with `schemaVersion: "0.3"`, optional `parameters` and `assumeRole`, and `mainSteps` that run in order. AWS provides predefined runbooks, named `AWS-...` (for example `AWS-RestartEC2Instance`, `AWS-StopEC2Instance`), and you can write your own. Runbooks are started from the console, the CLI or an SDK (`StartAutomationExecution`), by an EventBridge rule, by AWS Config remediation, or by a State Manager association.',
    },
    {
      term: 'Runbook actions',
      text: 'Each step has an action. `aws:executeAwsApi` calls any AWS API operation and can expose values as outputs. `aws:waitForAwsResourceProperty` polls until a property has a desired value. `aws:runCommand` runs a command document on managed instances. `aws:executeScript` runs Python or PowerShell. `aws:branch` chooses the next step, `aws:approve` waits for people, `aws:sleep` waits for time, and `aws:changeInstanceState` starts or stops instances. Step properties such as `onFailure` (`Abort` by default, `Continue`, or a jump to a step), `maxAttempts` and `timeoutSeconds` control what happens when things go wrong.',
    },
    {
      term: 'Who an automation runs as',
      text: 'Without an assume role, an automation uses the permissions of whoever started it. With `assumeRole`, it runs as a service role that trusts `ssm.amazonaws.com` and holds the permissions the steps need; the starter then needs only permission to start the automation and `iam:PassRole` for that role. A service role lets people run a fix without holding the underlying permissions, and it is required in some cases, for example for State Manager associations and for operations expected to run longer than 12 hours.',
    },
    {
      term: 'Rate control',
      text: 'An automation can run against many resources chosen by tags, resource groups or a list. Concurrency (a number or percentage) limits how many targets are processed at once, and the error threshold (a number or percentage) stops the automation from starting on further targets once that many have failed. Together they keep a bad change from reaching a whole fleet.',
    },
    {
      term: 'AWS Config remediation',
      text: 'An AWS Config rule marks resources as noncompliant; a remediation action attached to the rule runs an Automation runbook with the resource ID as a parameter, either when an operator chooses to or automatically with a retry limit.',
    },
    {
      term: 'AI-assisted operations tools',
      text: 'The exam guide names two tools at recognition level. AWS DevOps Agent, renamed AWS Ops Agent in December 2026, is a managed AI agent that starts investigating when an alert or ticket arrives, correlates telemetry, code and deployment data inside an Agent Space, and proposes a root cause and a mitigation plan whose stages a person approves. Kiro is an AI-powered development environment with an IDE and a CLI (the successor of the Amazon Q Developer CLI, preinstalled in AWS CloudShell); it helps write code, scripts and commands and acts only within the permissions of the signed-in user. CloudWatch investigations is a related assistant inside CloudWatch.',
    },
  ],
  examples: [
    {
      title: 'A pattern for failed Auto Scaling launches',
      goal: 'Select only launch failures of two specific Auto Scaling groups.',
      code: json(`{
  "source": ["aws.autoscaling"],
  "detail-type": ["EC2 Instance Launch Unsuccessful"],
  "detail": {
    "AutoScalingGroupName": [{ "prefix": "library-web-" }, "library-batch"]
  }
}`),
      steps: [
        'Three fields are named, so all three must match: the source, the detail type and the group name.',
        'The array for the group name holds two alternatives: any name that starts with `library-web-`, or exactly `library-batch`.',
        'Other fields of the event, such as the Region or the cause text, are not mentioned and therefore do not matter.',
        'A group named `Library-Web-1` would not match: comparison is case-sensitive.',
      ],
    },
    {
      title: 'A rule, a function target and its permission',
      goal: 'Create the rule with the CLI, where nothing is added automatically.',
      code: text(`aws events put-rule --name library-launch-failed \\
  --event-pattern file://launch-failed.json

aws events put-targets --rule library-launch-failed \\
  --targets Id=notify,Arn=arn:aws:lambda:eu-west-1:444455556666:function:library-triage

aws lambda add-permission --function-name library-triage \\
  --statement-id events-launch-failed --action lambda:InvokeFunction \\
  --principal events.amazonaws.com \\
  --source-arn arn:aws:events:eu-west-1:444455556666:rule/library-launch-failed`),
      steps: [
        'No bus is named, so the rule is created on the default event bus, where Auto Scaling events arrive.',
        'The target is a Lambda function, which is authorized by its own resource-based policy.',
        'The third command adds that policy statement, limited to this rule. Without it the rule would match and every invocation would fail.',
        'For a runbook target there would be no third command; instead the target would carry a role ARN.',
      ],
    },
    {
      title: 'An input transformer for a readable message',
      goal: 'Send an SNS topic one sentence instead of raw JSON.',
      code: json(`{
  "InputPathsMap": {
    "group": "$.detail.AutoScalingGroupName",
    "cause": "$.detail.StatusMessage",
    "where": "$.region"
  },
  "InputTemplate": "\\"Launch failed in <group> (<where>): <cause>\\""
}`),
      steps: [
        'The paths map reads three values out of the matched event.',
        'The template is a JSON string, so it is wrapped in escaped quotes; each placeholder is replaced by its value.',
        'The topic receives only the sentence. The original event is not attached.',
        'If a path does not exist in an event, its placeholder has no value, so test with a real sample.',
      ],
    },
    {
      title: 'A custom runbook with a guard and an approval',
      goal: 'Restart a service on tagged instances, but only after a lead approves.',
      code: yaml(`schemaVersion: '0.3'
description: Restart the library indexer after approval.
assumeRole: '{{ AutomationAssumeRole }}'
parameters:
  InstanceId: { type: String }
  AutomationAssumeRole: { type: String }
mainSteps:
  - name: askLead
    action: aws:approve
    timeoutSeconds: 3600
    inputs:
      Approvers: ['arn:aws:iam::444455556666:role/OpsLead']
      MinRequiredApprovals: 1
      NotificationArn: arn:aws:sns:eu-west-1:444455556666:library-approvals
      Message: Restart the indexer on {{ InstanceId }}?
  - name: restartIndexer
    action: aws:runCommand
    maxAttempts: 2
    inputs:
      DocumentName: AWS-RunShellScript
      InstanceIds: ['{{ InstanceId }}']
      Parameters:
        commands: ['systemctl restart library-indexer']
  - name: verify
    action: aws:waitForAwsResourceProperty
    timeoutSeconds: 300
    onFailure: Continue
    inputs:
      Service: ec2
      Api: DescribeInstanceStatus
      InstanceIds: ['{{ InstanceId }}']
      PropertySelector: $.InstanceStatuses[0].InstanceStatus.Status
      DesiredValues: [ok]`),
      steps: [
        'The automation runs as the role passed in `AutomationAssumeRole`, not as the person who starts it.',
        'The first step pauses until someone in the lead role approves or rejects; here it gives up after an hour instead of the default seven days.',
        'The restart is retried once if it fails. If it still fails, the default `onFailure` of `Abort` ends the automation.',
        'The final check may fail without failing the automation, because its `onFailure` is `Continue`.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Creating the rule on a custom bus',
      text: 'It feels tidy to keep automation rules on their own bus, but AWS service events only ever arrive on the default bus. A rule elsewhere sees them only if another rule forwards them.',
    },
    {
      title: 'Treating a matched rule as a successful remediation',
      text: 'A rule can match thousands of events while every invocation fails for lack of permission. Watch `FailedInvocations`, and attach a dead-letter queue to targets that matter.',
    },
    {
      title: 'Writing pattern values as they look in the console',
      text: 'The console may show `Terminated`; the event contains `terminated`. Copy values from a real event, and remember that a pattern value must be inside an array.',
    },
    {
      title: 'Giving operators the permissions of the runbook',
      text: 'Granting every operator the rights to stop instances or modify databases, so that their runbooks work, defeats the point. Put those rights on a service role, name it in `assumeRole`, and grant operators the right to start the runbook and pass the role.',
    },
    {
      title: 'Running a new runbook on the whole fleet at once',
      text: 'An untested step repeated on every instance at the same moment is an outage. Use concurrency and an error threshold so that failures stop the rollout early.',
    },
  ],
  docs: [
    doc(
      'Event buses in Amazon EventBridge',
      'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-bus.html',
    ),
    doc(
      'Creating Amazon EventBridge event patterns',
      'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html',
    ),
    doc(
      'Amazon EventBridge input transformation',
      'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-transform-target-input.html',
    ),
    doc(
      'Using dead-letter queues to process undelivered events in EventBridge',
      'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-rule-dlq.html',
    ),
    doc(
      'Troubleshooting Amazon EventBridge',
      'https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-troubleshooting.html',
    ),
    doc(
      'AWS Systems Manager Automation',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/systems-manager-automation.html',
    ),
    doc(
      'Systems Manager Automation actions reference',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/automation-actions.html',
    ),
    doc(
      'Run automated operations at scale',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/running-automations-scale.html',
    ),
  ],
};

const computePerformanceLesson: LessonSource = {
  skillId: 'awso-compute-performance',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to tune Amazon EC2 from evidence: what the EC2 metrics show and hide, status checks and recovery, burstable instances and CPU credits, instance families, AWS Compute Optimizer and Trusted Advisor, tags for grouping and cost analysis, placement groups, enhanced networking and network allowances, EBS-optimized limits, and instance store.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Performance work on EC2 follows one loop: find the resource that is exhausted, change the instance so that it has more of that resource (or stop wasting the ones that are idle), and measure again. An instance offers four resources: CPU, memory, network and storage I/O. Each has its own metrics and its own limits, and the instance type sets all of them at once.',
    },
    {
      kind: 'paragraph',
      text: 'Start with what Amazon EC2 publishes in the `AWS/EC2` namespace: `CPUUtilization`, `NetworkIn` and `NetworkOut`, packet counts, EBS operations and bytes, and the status check metrics. Remember what is not there: memory and file system use, which need the CloudWatch agent. An instance at 20 percent CPU can be starved of memory, and nothing in `AWS/EC2` will say so.',
    },
    {
      kind: 'paragraph',
      text: 'Status checks run every minute. The system status check watches the AWS side: power, the physical host, the network that reaches the instance. The instance status check watches your side: whether the operating system answers, which fails for exhausted memory, a corrupted file system, a bad kernel or wrong network configuration. The attached EBS status check reports whether the volumes can complete I/O. A system failure is cured by moving to another host, through a stop and start or through automatic recovery; an instance failure is cured inside the instance, often starting with a reboot.',
    },
    {
      kind: 'list',
      items: [
        'General purpose (M, and burstable T): balanced CPU and memory. The default choice.',
        'Compute optimized (C): more CPU per unit of memory. Batch processing, encoding, busy web tiers.',
        'Memory optimized (R, X and others): more memory per vCPU. Caches, in-memory databases.',
        'Storage optimized (I, D): fast or dense local disks. Databases and analytics that need local I/O.',
        'Accelerated computing (P, G and others): GPUs and other accelerators.',
        'In a name such as `c7gn.2xlarge`, `c` is the family, `7` the generation, `g` means Graviton (arm64), `n` means network optimized, and `2xlarge` is the size. Other option letters include `a` (AMD), `i` (Intel) and `d` (instance store).',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Burstable T instances are priced for workloads that are mostly idle. Each type has a baseline CPU level and earns CPU credits at a fixed rate; one credit is one vCPU at 100 percent for one minute. Running above the baseline spends credits (`CPUCreditBalance` falls). In standard mode an instance with no credits is held at its baseline. In unlimited mode, the default for T3, T3a, T4g and newer families, it keeps bursting on surplus credits, which are charged if the average CPU over a rolling 24 hours stays above the baseline.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  A[Instance is slow or costly] --> B{Which resource is at its limit?}
  B -->|CPU high, credits zero| T[Burstable type throttled: unlimited mode or fixed-performance type]
  B -->|CPU high, sustained| C[More vCPUs or compute optimized family]
  B -->|Memory high, from the agent| R[Memory optimized family]
  B -->|Network allowance counters rising| N[Larger or network optimized type]
  B -->|EBS at the instance limit| E[Type with higher EBS limits]
  B -->|Nothing near a limit| D[Downsize: check Compute Optimizer]`,
      caption:
        'A decision path for rightsizing: identify the resource at its limit. Exhausted CPU credits point to the burstable model, sustained CPU to more or cheaper vCPUs, memory to a memory optimized family, network allowance counters to a type with more bandwidth, EBS at the instance limit to a type with higher EBS limits, and no limit at all to downsizing.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Changing the instance type requires stopping an EBS-backed instance. The new type must suit the image: same processor architecture (an x86 image cannot boot on Graviton), and drivers for ENA and NVMe on current types. A stop also discards instance store data and changes a non-elastic public IPv4 address.',
    },
  ],
  concepts: [
    {
      term: 'Automatic recovery',
      text: 'Supported instances are recovered automatically when the system status check fails (simplified automatic recovery, on by default). A CloudWatch alarm on `StatusCheckFailed_System` with the `recover` action does the same with a notification and to-the-minute control. Recovery keeps the instance ID, IP addresses, metadata and placement group; memory contents are lost. Instances in an Auto Scaling group are replaced by the group instead.',
    },
    {
      term: 'AWS Compute Optimizer',
      text: 'Analyzes CloudWatch metrics and classifies EC2 instances as under-provisioned, over-provisioned or optimized, with reasons per resource and recommended types. The account must opt in, and an instance needs at least 30 hours of metrics in the past 14 days. The default lookback is 14 days; the paid enhanced infrastructure metrics feature extends it to up to 93 days, which matters for monthly peaks. Memory is considered only when the instance reports it, for example `mem_used_percent` in the `CWAgent` namespace with the `InstanceId` dimension.',
    },
    {
      term: 'AWS Trusted Advisor',
      text: 'Runs account-wide checks in the categories cost optimization, performance, security, fault tolerance, service limits and operational excellence. Cost checks flag idle or unused resources such as low-utilization instances, idle load balancers and unassociated Elastic IP addresses. The full set of checks requires a higher Support plan; every account gets the service limit checks and a few others.',
    },
    {
      term: 'Tags for analysis',
      text: 'Tags are key-value labels on resources. A tag-based resource group collects every resource that carries given tags, as a target for Systems Manager and a scope for views. For cost analysis, a tag key must be activated as a cost allocation tag by the management account (or a standalone account); it then appears in Cost Explorer and cost reports from that point on, after up to 24 hours.',
    },
    {
      term: 'Placement groups',
      text: 'Cluster: instances packed close together in one Availability Zone for the lowest latency and highest throughput between them; launch all at once with one instance type to avoid insufficient capacity errors. Spread: each instance on distinct hardware, at most seven running instances per Availability Zone per group, for a few critical instances. Partition: groups of instances on separate sets of racks, up to seven partitions per Availability Zone and any number of instances, for large replicated systems that can use the partition information.',
    },
    {
      term: 'Enhanced networking and network allowances',
      text: 'Current instances use the Elastic Network Adapter (ENA), which gives higher bandwidth and packet rates and lower latency at no extra charge. Each instance type has allowances for bandwidth, packets per second, tracked connections and traffic to local services such as DNS. When one is exceeded, the ENA driver counts it: `bw_in_allowance_exceeded`, `bw_out_allowance_exceeded`, `pps_allowance_exceeded`, `conntrack_allowance_exceeded` and `linklocal_allowance_exceeded`, visible with `ethtool -S` and collectable by the CloudWatch agent. A single flow is limited to 5 Gbps, 10 Gbps inside a cluster placement group, and more with ENA Express.',
    },
    {
      term: 'EBS-optimized instances',
      text: 'Current instance types have dedicated bandwidth for EBS, and each type has maximum EBS IOPS and throughput. The EBS performance of an instance is the smaller of that limit and the combined performance of its volumes. Some smaller sizes reach their maximum only for about 30 minutes at least once every 24 hours and then return to a baseline; `EBSIOBalance%` and `EBSByteBalance%` in `AWS/EC2` show the remaining burst.',
    },
    {
      term: 'Instance store',
      text: 'Disks physically attached to the host: very fast and included in the instance price, but temporary. Data survives a reboot and is lost when the instance is stopped, hibernated or terminated, when its type is changed, or when the disk fails. Use it for caches, buffers and scratch data, and EBS for anything that must persist.',
    },
  ],
  examples: [
    {
      title: 'Reading a burstable instance',
      goal: 'Decide what to do with a t3.medium API server that is slow every afternoon.',
      code: text(`Type: t3.medium (2 vCPUs, baseline 20% per vCPU)   Credit specification: standard

Time    CPUUtilization   CPUCreditBalance
09:00   12%              560
13:00   74%              410
15:00   81%              35
15:30   20%              0
17:00   20%              0`),
      steps: [
        'In the morning the instance runs below its baseline and the balance is high.',
        'From 13:00 it runs far above 20 percent and spends credits faster than it earns them.',
        'At 15:30 the balance is zero and CPU is pinned at exactly the baseline: the instance is throttled, which is the slowness users feel.',
        'Options: unlimited mode (pay for surplus credits on busy afternoons), a larger T type with a higher baseline, or, if the load becomes sustained, a fixed-performance M or C type.',
      ],
    },
    {
      title: 'Rightsizing with memory in the picture',
      goal: 'Check a recommendation before acting on it.',
      code: text(`Instance: r6i.2xlarge (8 vCPUs, 64 GiB)       Lookback: 14 days

CPUUtilization      average 11%, p99.5 27%
mem_used_percent    average 31%, maximum 38%    (CWAgent, InstanceId dimension)
Finding:            Over-provisioned (CPU and memory)
Recommendation:     r6i.large (2 vCPUs, 16 GiB)`),
      steps: [
        'Both CPU and memory are reported, so the finding covers both. Without the agent metric, memory would not have been analyzed.',
        'The peak memory in use is 38 percent of 64 GiB, about 24 GiB, which is more than the 16 GiB of the recommended type would hold. Check peaks, not averages, before accepting a size.',
        'A safer step is `r6i.xlarge` (32 GiB), then measure again.',
        'If the workload has a monthly peak, 14 days may not include it; enhanced infrastructure metrics extends the lookback.',
      ],
    },
    {
      title: 'Choosing a placement group',
      goal: 'Place three workloads of one company.',
      code: text(`Workload                         Need                                   Strategy
5 ZooKeeper-style quorum nodes   never two on the same hardware         spread
60-node tightly coupled solver   lowest latency between nodes           cluster
300-node replicated data store   replicas on racks that fail apart      partition`),
      steps: [
        'Five critical nodes fit the limit of seven per Availability Zone of a spread group, and each lands on distinct hardware.',
        'The solver values proximity over isolation, so a cluster group in one zone is right; launch all 60 in one request with one instance type.',
        'The data store is too large for a spread group. A partition group keeps partitions on separate racks and tells the software which partition each node is in.',
        'None of the groups costs anything extra; the cost is the constraint they put on capacity.',
      ],
    },
    {
      title: 'Finding a network limit',
      goal: 'Explain packet loss on an instance whose CPU is idle.',
      code: text(`$ ethtool -S eth0 | grep allowance
     bw_in_allowance_exceeded: 0
     bw_out_allowance_exceeded: 0
     pps_allowance_exceeded: 412907
     conntrack_allowance_exceeded: 0
     linklocal_allowance_exceeded: 0`),
      steps: [
        'The counters are cumulative since the driver started; compare two readings to see which one is growing now.',
        'Only the packets-per-second counter is non-zero: the instance exceeds the packet rate of its type, although bandwidth is fine. Many small packets cause this.',
        'The fix is a type with a higher packet allowance (larger, or a network optimized variant), or fewer, larger packets.',
        'Publishing these counters through the CloudWatch agent makes the limit visible on a graph and alarmable.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Sizing on CPU alone',
      text: 'CPU is the metric that is always there, so it is tempting to resize on it. A recommendation that ignores memory can halve the RAM of a host that needs it. Install the agent first.',
    },
    {
      title: 'Running steady workloads on burstable types',
      text: 'A T instance that is busy all day either throttles (standard) or pays surplus charges (unlimited) that can exceed the price of a fixed-performance type of the same size. Burstable types are for low averages with occasional peaks.',
    },
    {
      title: 'Using recover or reboot for the wrong check',
      text: 'Recovering to new hardware does nothing for a broken kernel, and rebooting does nothing for a dead host. Read which status check fails before choosing the response.',
    },
    {
      title: 'Provisioning volume performance the instance cannot use',
      text: 'Paying for 20,000 IOPS on a volume attached to an instance type limited to a few thousand buys nothing. Compare the instance EBS limits with the sum of its volumes.',
    },
    {
      title: 'Expecting a spread group to hold a fleet',
      text: 'A spread placement group is for a handful of instances: seven running per Availability Zone. Larger fleets that need hardware isolation use partition groups or several spread groups.',
    },
  ],
  docs: [
    doc(
      'CloudWatch metrics that are available for your instances',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/viewing_metrics_with_cloudwatch.html',
    ),
    doc(
      'Status checks for Amazon EC2 instances',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/monitoring-system-instance-status-check.html',
    ),
    doc(
      'Burstable performance instances',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/burstable-performance-instances.html',
    ),
    doc(
      'Placement strategies for your placement groups',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/placement-strategies.html',
    ),
    doc(
      'Monitor network performance for ENA settings on your EC2 instance',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/monitoring-network-performance-ena.html',
    ),
    doc(
      'Amazon EBS-optimized instance types',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ebs-optimized.html',
    ),
    doc(
      'What is AWS Compute Optimizer?',
      'https://docs.aws.amazon.com/compute-optimizer/latest/ug/what-is-compute-optimizer.html',
    ),
    doc(
      'AWS Trusted Advisor',
      'https://docs.aws.amazon.com/awssupport/latest/user/trusted-advisor.html',
    ),
  ],
};

const storageDbPerformanceLesson: LessonSource = {
  skillId: 'awso-storage-db-performance',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to read and tune storage and database performance: Amazon EBS volume types, their metrics and Elastic Volumes, Amazon S3 transfer techniques and lifecycle policies, shared file storage with Amazon EFS, Amazon FSx and Amazon S3 Files, and Amazon RDS performance with database load analysis, Enhanced Monitoring, parameter groups, read replicas and RDS Proxy.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Storage performance has three measures. IOPS is the number of read and write operations per second; it matters for many small random operations, as in a transactional database. Throughput is the amount of data per second (MiB/s); it matters for large sequential reads and writes, as in backups and analytics. Latency is how long one operation takes. The three are linked: throughput equals IOPS times the size of an operation, so a workload hits whichever limit its operation size reaches first.',
    },
    {
      kind: 'list',
      items: [
        '`gp3` (General Purpose SSD): 3,000 IOPS and 125 MiB/s included at any size, more of either provisioned separately, up to 80,000 IOPS and 2,000 MiB/s. The default choice.',
        '`gp2` (older General Purpose SSD): 3 IOPS per GiB, minimum 100; volumes under 1 TiB burst to 3,000 IOPS on I/O credits, shown by `BurstBalance`.',
        '`io2` and `io1` (Provisioned IOPS SSD): for sustained high IOPS and low latency; `io2` reaches 256,000 IOPS with 99.999 percent durability.',
        '`st1` and `sc1` (HDD): low-cost throughput for large sequential data, with a burst bucket measured in MiB/s; not usable as boot volumes.',
        'The Adaptive variants `gp3a` and `io2a` bill for the storage actually used instead of the provisioned size.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Amazon EBS reports volume metrics every minute in the `AWS/EBS` namespace. `VolumeReadOps` and `VolumeWriteOps` count completed operations; `VolumeReadBytes` and `VolumeWriteBytes` count bytes; `VolumeTotalReadTime` and `VolumeTotalWriteTime` add up the time those operations took; `VolumeQueueLength` is the number of requests waiting. Newer metrics state results directly: `VolumeAvgIOPS`, `VolumeAvgThroughput`, average read and write latency, and the checks `VolumeIOPSExceededCheck` and `VolumeThroughputExceededCheck`, which are 1 when the workload keeps asking for more than is provisioned.',
    },
    {
      kind: 'paragraph',
      text: 'Amazon S3 scales by parallelism. A single connection is the slow way to move a large object; many connections are the fast way. Multipart upload sends an object as independent parts in parallel and retries only the part that failed. Byte-range fetches do the same for downloads with the `Range` header. S3 Transfer Acceleration shortens the public internet stretch for distant clients by taking data in at an edge location. Request rates scale per prefix (thousands of requests per second each), so spreading keys over prefixes raises the ceiling, and a `503 Slow Down` response means retry with backoff while S3 scales.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  Q{Who needs the shared files?} -->|Linux clients, NFS, elastic| EFS[Amazon EFS]
  Q -->|Windows clients, SMB, Active Directory| FSXW[FSx for Windows File Server]
  Q -->|HPC or ML, parallel throughput, S3-linked| FSXL[FSx for Lustre]
  Q -->|NFS and SMB and iSCSI on the same data| FSXN[FSx for NetApp ONTAP]
  Q -->|ZFS features over NFS| FSXZ[FSx for OpenZFS]
  Q -->|File access to data that stays in an S3 bucket| S3F[Amazon S3 Files]`,
      caption:
        'Choosing shared storage by client and protocol: Amazon EFS for Linux clients over NFS, FSx for Windows File Server for SMB with Active Directory, FSx for Lustre for high-performance computing linked to S3, FSx for NetApp ONTAP for mixed NFS, SMB and iSCSI, FSx for OpenZFS for ZFS features, and Amazon S3 Files for file access to data that remains in a bucket.',
    },
    {
      kind: 'paragraph',
      text: 'For Amazon RDS, the central measure is database load: the average number of sessions that are active at the same moment, called average active sessions (AAS). An active session is either running on a CPU or waiting for something: disk I/O, a lock, the network. Database load is shown against the number of vCPUs of the instance and can be sliced by wait event, SQL statement, host or user. This view was introduced as Performance Insights and is now presented as CloudWatch Database Insights, with a Standard and an Advanced mode; the exam guide still uses the older name.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Read database load in two steps. First the height: is it above the Max vCPU line? Then the color: what are the sessions doing? High load that is mostly CPU means too much work for the processors; high load that is mostly waiting means a bottleneck elsewhere, and more CPU will not help.',
    },
  ],
  concepts: [
    {
      term: 'Elastic Volumes',
      text: 'Size, type, IOPS and throughput of an attached volume can be changed in place, without detaching or stopping. Size can only grow; afterwards the partition and file system must be extended inside the operating system (`growpart`, then `xfs_growfs` or `resize2fs`). A volume can be modified up to four times in a rolling 24 hours, a submitted modification cannot be cancelled, and a change of performance can take hours to finish optimizing, during which the volume performs at least as well as before.',
    },
    {
      term: 'Volume initialization',
      text: 'A volume created from a snapshot is available immediately, but each block is fetched from Amazon S3 on first access, so first reads are slow. Fast snapshot restore, a provisioned initialization rate chosen when creating the volume, or reading every block once removes that effect before production use.',
    },
    {
      term: 'S3 Lifecycle',
      text: 'Rules that transition objects to cheaper storage classes as they age and expire them at the end: from S3 Standard to Standard-IA or One Zone-IA, to Glacier Instant Retrieval, Glacier Flexible Retrieval and Glacier Deep Archive. Infrequent access and archive classes have minimum storage durations (30, 90 or 180 days) and retrieval costs or delays, and objects under 128 KB are not transitioned by default. The action `AbortIncompleteMultipartUpload` removes parts of uploads that were never completed, which are otherwise billed indefinitely.',
    },
    {
      term: 'AWS DataSync',
      text: 'A managed service for moving file and object data to, from and between AWS storage services, on a schedule if needed. It transfers only what changed, verifies integrity, preserves metadata and encrypts in transit. An agent is deployed near on-premises storage (NFS, SMB, HDFS, object stores); transfers between AWS services need no agent.',
    },
    {
      term: 'Amazon EFS performance and cost',
      text: 'Throughput mode decides how much a file system may transfer: Elastic (the recommended default, scales automatically, pay for what is used), Provisioned (a fixed amount) or Bursting (proportional to the data stored in Standard, with burst credits shown by `BurstCreditBalance`). General Purpose is the performance mode to use; `PercentIOLimit` shows how close it is to its operation limit. Lifecycle management moves files that have not been read for a set time to the Infrequent Access and Archive classes, which cost less and respond more slowly, and can move a file back to Standard on first access.',
    },
    {
      term: 'Amazon S3 Files',
      text: 'A shared file system view of a general purpose S3 bucket, built on EFS technology. EC2 instances, Lambda functions and containers mount it over NFS; frequently used data is kept on fast storage, large reads stream from S3, and changes synchronize in both directions. The bucket must have versioning enabled. Choose it when file-based tools must work on data whose home is S3.',
    },
    {
      term: 'Enhanced Monitoring',
      text: 'An agent on the DB instance reports operating system metrics and the process list at intervals of 1 to 60 seconds, stored in the CloudWatch Logs group `RDSOSMetrics`. Standard `AWS/RDS` metrics (`CPUUtilization`, `FreeableMemory`, `DatabaseConnections`, `ReadIOPS`, `WriteLatency`, `DiskQueueDepth`, `ReplicaLag`) come from the hypervisor at one-minute periods, so the two can differ slightly.',
    },
    {
      term: 'Parameter groups',
      text: 'Engine settings live in a DB parameter group. Default groups cannot be modified: create a custom group, change it and associate it with the instance. Dynamic parameters apply immediately; static parameters apply after a manual reboot, and until then the group shows `pending-reboot`. Proactive recommendations, which need a paid retention period for the load data, point out settings and patterns worth changing.',
    },
    {
      term: 'Read replicas and RDS Proxy',
      text: 'A read replica is an asynchronously updated copy with its own endpoint, for reporting and read scaling; it requires automated backups on the source and can lag (`ReplicaLag`). RDS Proxy sits between applications and the database, pools connections and shares them among clients, which prevents connection exhaustion from many short-lived clients such as Lambda functions, and it holds client connections through a failover.',
    },
  ],
  examples: [
    {
      title: 'IOPS-bound or throughput-bound?',
      goal: 'Decide which setting of a gp3 volume to raise for an ETL job.',
      code: text(`Volume: gp3, 6,000 IOPS, 250 MiB/s

During the job
  VolumeWriteOps per minute     108,000      ->  1,800 IOPS
  VolumeWriteBytes per minute   15,000 MiB   ->  250 MiB/s
  Bytes per operation           about 142 KiB`),
      steps: [
        'Divide the per-minute sums by 60 to get rates: 1,800 operations and 250 MiB per second.',
        'The job uses less than a third of the provisioned IOPS but all of the provisioned throughput. Large operations reach the throughput limit first.',
        'Raising IOPS would change nothing. Raising throughput (and lowering IOPS back to the 3,000 baseline) is both faster and cheaper.',
        'A small-block database would show the opposite picture: IOPS at the limit and throughput far below it.',
      ],
    },
    {
      title: 'A lifecycle configuration that also cleans up',
      goal: 'Age out application logs and stop paying for abandoned uploads.',
      code: json(`{
  "Rules": [
    {
      "ID": "logs-tiering",
      "Status": "Enabled",
      "Filter": { "Prefix": "app-logs/" },
      "Transitions": [
        { "Days": 45, "StorageClass": "STANDARD_IA" },
        { "Days": 180, "StorageClass": "DEEP_ARCHIVE" }
      ],
      "Expiration": { "Days": 2555 }
    },
    {
      "ID": "abort-stale-uploads",
      "Status": "Enabled",
      "Filter": {},
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 3 }
    }
  ]
}`),
      steps: [
        'Objects under `app-logs/` move to Standard-IA at 45 days and to Glacier Deep Archive at 180 days, and are deleted after seven years.',
        'An object of 90 days is in Standard-IA; one of 400 days is in Deep Archive and needs a restore of hours before it can be read.',
        'The second rule applies to the whole bucket and removes the parts of multipart uploads that were not completed within three days.',
        'Very small log objects would stay in Standard, since objects below 128 KB are not transitioned by default.',
      ],
    },
    {
      title: 'Speeding up a large transfer with the CLI',
      goal: 'Upload a 200 GiB file from another continent and download it again inside the Region.',
      code: text(`aws s3api put-bucket-accelerate-configuration \\
  --bucket library-scans-444455556666 --accelerate-configuration Status=Enabled

aws configure set default.s3.use_accelerate_endpoint true
aws configure set default.s3.max_concurrent_requests 32
aws s3 cp scans-2026.tar s3://library-scans-444455556666/archive/

# later, on an instance in the same Region
aws s3api get-object --bucket library-scans-444455556666 --key archive/scans-2026.tar \\
  --range bytes=0-1073741823 part-000`),
      steps: [
        'Acceleration is enabled on the bucket and then used by sending requests to its accelerate endpoint; the bucket name contains no periods, as required.',
        '`aws s3 cp` switches to multipart upload for large files by itself; more concurrent requests means more parts in flight.',
        'Inside the Region acceleration brings nothing. There the gain comes from fetching byte ranges in parallel; the last command fetches the first gibibyte as one of many such requests.',
        'If the upload is interrupted for good, its parts stay in the bucket until a lifecycle rule aborts the upload.',
      ],
    },
    {
      title: 'Reading a database load chart',
      goal: 'Find the bottleneck of a PostgreSQL instance with 4 vCPUs.',
      code: text(`DB load: 9 AAS   (Max vCPU: 4)

Sliced by wait event          Top SQL (share of load)
  CPU             7.4         SELECT ... FROM loans JOIN members ...   61%
  I/O waits       1.1         UPDATE loans SET due = ...               14%
  Lock waits      0.5         (others)                                 25%`),
      steps: [
        'Nine sessions are active on average and only four can run at a time, so sessions queue for the CPU.',
        'The breakdown confirms it: most of the load is sessions on or waiting for CPU, not I/O or locks.',
        'One statement causes 61 percent of the load. Tuning it (an index, a better join) is the first move; a larger instance class is the second.',
        'Had the load been mostly lock waits at low CPU, a larger class would have changed nothing.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Buying IOPS for a throughput problem',
      text: 'The two limits are separate on `gp3`. Work out the operation size from the byte and operation counts before changing a setting, or the bill rises and the job stays slow.',
    },
    {
      title: 'Forgetting the file system after growing a volume',
      text: 'Elastic Volumes enlarges the block device. The operating system keeps reporting the old size until the partition and the file system are extended.',
    },
    {
      title: 'Leaving small gp2 volumes under bursty load',
      text: 'A small `gp2` volume looks fine until its credits run out and then drops to a few hundred IOPS. Watch `BurstBalance`, or move to `gp3`, which has no credits and a lower price per GiB.',
    },
    {
      title: 'Scaling the database before reading its load',
      text: 'A larger instance class fixes CPU saturation only. Lock waits need shorter transactions, I/O waits caused by a full table scan need an index, and connection exhaustion needs pooling with RDS Proxy.',
    },
    {
      title: 'Using Transfer Acceleration or archive classes as general speed and cost switches',
      text: 'Acceleration helps clients far from the Region, not those inside it. Archive and infrequent access classes save money only for objects that are large enough, kept long enough and rarely read.',
    },
  ],
  docs: [
    doc(
      'Amazon EBS volume types',
      'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-volume-types.html',
    ),
    doc(
      'Amazon CloudWatch metrics for Amazon EBS',
      'https://docs.aws.amazon.com/ebs/latest/userguide/using_cloudwatch_ebs.html',
    ),
    doc(
      'Modify an Amazon EBS volume using Elastic Volumes operations',
      'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-modify-volume.html',
    ),
    doc(
      'Best practices design patterns: optimizing Amazon S3 performance',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance.html',
    ),
    doc(
      'Working with Amazon S3 Files',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/s3-files.html',
    ),
    doc(
      'Amazon EFS performance specifications',
      'https://docs.aws.amazon.com/efs/latest/ug/performance.html',
    ),
    doc(
      'Database load',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_PerfInsights.Overview.ActiveSessions.html',
    ),
    doc(
      'Amazon RDS Proxy',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/rds-proxy.html',
    ),
  ],
};

/** Monitoring, logging, remediation and performance: one lesson per skill. */
export const monitoringLessons: readonly LessonSource[] = [
  monitoringLoggingLesson,
  alarmsDashboardsLesson,
  remediationAutomationLesson,
  computePerformanceLesson,
  storageDbPerformanceLesson,
];
