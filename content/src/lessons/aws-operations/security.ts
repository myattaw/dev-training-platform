import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../helpers';

const VERSIONS = 'AWS services and exam guide SOA-C03 as of December 2026';

const iamAccessLesson: LessonSource = {
  skillId: 'awso-iam-access',
  version: 1,
  versions: VERSIONS,
  summary:
    'How access is granted and refused in a running AWS account: credentials and MFA, roles and federation, the policy types and the order in which they are evaluated, and the tools that show why a request was denied, who did what, and what is shared or unused.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Every call to AWS is a request made by a principal (an IAM user, a role session, a federated identity, an AWS service or the root user) for an action on a resource. AWS authenticates the request, collects every policy that applies to it, and decides. An operator rarely designs this from scratch. The daily work is to implement a stated requirement with the right mechanism, and to explain, from a policy and an error message, why something was refused or why it was possible at all.',
    },
    {
      kind: 'paragraph',
      text: 'Start with credentials. An IAM user can have a console password and up to two access keys; both are long-term secrets. The account password policy sets rules for the console passwords of IAM users: minimum length, required character types, an expiration period, reuse prevention, whether users may change their own password, and hard expiry (which stops users from choosing a new password once theirs has expired). Complexity rules are checked when a password is set, so a stricter rule does not invalidate existing passwords, while an expiration period counts from the day each password was set and therefore takes effect at once. The policy does not cover the root user or access keys. Multi-factor authentication (MFA) adds a second factor to a user or to the root user: a passkey or security key, an authenticator app, or a hardware token.',
    },
    {
      kind: 'paragraph',
      text: 'Roles replace long-term secrets. A role is an identity with no password or keys. It has a trust policy, which names the principals that may assume it, and permissions policies, which say what a session of the role may do. Assuming a role is a call to AWS Security Token Service (AWS STS) that returns temporary credentials: an access key ID beginning with `ASIA`, a secret key and a session token, valid for a limited time. Long-term keys of users begin with `AKIA`. An EC2 instance receives a role through an instance profile, a separate IAM resource that holds one role; the console creates it silently together with the role, while the CLI and API make you create it and add the role yourself.',
    },
    {
      kind: 'paragraph',
      text: 'The decision itself follows a fixed order. Several policy types can apply to one request, and they do not have equal weight: some grant, some only limit.',
    },
    {
      kind: 'list',
      items: [
        'Identity-based policies are attached to a user, group or role and grant permissions to it.',
        'Resource-based policies are attached to a resource (a bucket, queue, key, secret, or a role in the form of its trust policy) and name the principals they grant to, including principals of other accounts.',
        'Permissions boundaries are set on a user or role and cap what its identity-based policies can grant. They grant nothing.',
        'Session policies are passed when a role is assumed and cap that one session.',
        'Service control policies (SCPs) and resource control policies (RCPs) come from AWS Organizations and cap what principals, or resources, of member accounts can be allowed.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  R[Request arrives] --> D{Explicit deny in any policy}
  D -->|yes| X[Denied]
  D -->|no| O{Organization policies allow}
  O -->|no| X
  O -->|yes| P{Resource policy allows a same-account principal}
  P -->|yes| A[Allowed]
  P -->|no| I{Identity policy allows}
  I -->|no| X
  I -->|yes| B{Boundary allows}
  B -->|no| X
  B -->|yes| S{Session policy allows}
  S -->|no| X
  S -->|yes| A`,
      caption:
        'Policy evaluation for a request inside one account: an explicit deny anywhere ends it; otherwise the organization policies must allow the action, and then either a resource-based policy grants it directly or the identity-based policy grants it within the limits of any permissions boundary and session policy.',
    },
    {
      kind: 'paragraph',
      text: 'Two rules from this picture decide most cases. First, an explicit deny always wins, and anything not allowed is implicitly denied. Second, the account matters. Inside one account an allow in either the identity-based policy or the resource-based policy is enough. Across accounts both sides must allow: the resource owner in a resource-based policy, and the account of the caller in an identity-based policy. Assuming a role in another account is the same rule applied to a trust policy.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'When access fails, do not start by adding permissions. Read the error to its last words: most messages name the policy type that decided, and whether a deny statement exists or an allow is missing.',
    },
  ],
  concepts: [
    {
      term: 'MFA conditions',
      text: 'A policy can require MFA with the condition key `aws:MultiFactorAuthPresent`. The key exists only in requests made with temporary credentials. A request signed with a long-term access key does not contain it, and a condition on an absent key is false. A deny written with `Bool` and the value `false` therefore lets long-term keys through; `BoolIfExists` treats the missing key as a match and closes that gap. On the command line a user proves MFA by calling `aws sts get-session-token` or `aws sts assume-role` with `--serial-number` and `--token-code`; signing in to the console with MFA does nothing for the CLI.',
    },
    {
      term: 'Federation',
      text: 'Federation lets identities that live elsewhere assume roles, so no IAM users are created. For a workforce, AWS IAM Identity Center connects a directory or an external identity provider (through SAML 2.0) to all accounts of an organization. For a system outside AWS, such as a CI service or a Kubernetes cluster, an IAM OIDC identity provider lets its signed tokens be exchanged through `sts:AssumeRoleWithWebIdentity`; the trust policy should test the audience (`aud`) and the subject (`sub`) claims, because the subject says which repository or workload is asking. A direct SAML provider with `sts:AssumeRoleWithSAML` exists for single accounts.',
    },
    {
      term: 'Condition keys',
      text: 'Conditions narrow a statement to certain requests. `aws:SourceIp` is the public address of the caller and is absent for requests that arrive through a VPC endpoint, where `aws:SourceVpce` and `aws:VpcSourceIp` are used. `aws:PrincipalOrgID` is the organization of the caller, which lets a resource policy admit every account of an organization without listing them. `aws:RequestedRegion` is the Region the request is addressed to. `aws:SecureTransport` is false for plain HTTP. `aws:PrincipalTag/<key>` and `aws:ResourceTag/<key>` compare tags, the basis of attribute-based access control. Negated operators such as `StringNotEquals` and `NotIpAddress` are true when the key is absent.',
    },
    {
      term: 'Permissions boundaries',
      text: 'A boundary is a managed policy set on a user or role as a ceiling. The effective permissions are what the identity-based policies and the boundary both allow. Boundaries make delegation safe: developers are allowed `iam:CreateRole` only under a condition on `iam:PermissionsBoundary`, so every role they create carries the ceiling and cannot exceed it.',
    },
    {
      term: 'Access denied messages',
      text: 'Most services end the message with the reason. The wording `with an explicit deny in a <type> policy` means a deny statement in a policy of that type, sometimes followed by its ARN. The wording `because no <type> policy allows the <action> action` means an implicit deny: nothing forbids, but that type does not allow. The types named are service control policy, resource control policy, VPC endpoint policy, permissions boundary, session policy, resource-based policy and identity-based policy. Amazon EC2 and a few others return an encoded message instead, which `aws sts decode-authorization-message` turns into readable JSON for a caller allowed `sts:DecodeAuthorizationMessage`.',
    },
    {
      term: 'AWS CloudTrail for access questions',
      text: 'CloudTrail records API calls. Event history holds 90 days of management events (control plane calls such as creating, changing or deleting resources) in every account with nothing to set up, searchable by event name, user name, resource name and other attributes. Data events (operations on the contents of a resource, such as S3 object reads and writes) are recorded only by a trail or a CloudTrail Lake event data store that was configured for them in advance. In a record, `userIdentity` says who called: the type (`IAMUser`, `AssumedRole`, `Root`, `AWSService`), the ARN, and for a role session the issuing role and the session name.',
    },
    {
      term: 'IAM Access Analyzer',
      text: 'One service with several jobs. External access analyzers examine resource-based policies and report resources shared with principals outside a zone of trust, which is the account or the organization; they are Regional, so each Region in use needs one. Unused access analyzers report roles, access keys and passwords that are not used, and permissions that active identities never exercise. Policy validation checks a policy document and returns errors, security warnings and suggestions. Custom policy checks compare a policy with your own standard. Policy generation drafts a policy from the CloudTrail activity of an identity. All of it reports; none of it blocks or deletes.',
    },
    {
      term: 'Simulator, credential report and last accessed information',
      text: 'The IAM policy simulator evaluates the policies of a user or role for chosen actions and resources without making a request, and shows which statement decides. The credential report is a CSV file with one row per IAM user and one for the root user: password and MFA state, and the age and last use of each access key. Last accessed information shows which services, and for many services which actions, an identity was allowed and when it last used them.',
    },
  ],
  examples: [
    {
      title: 'A cross-account role that demands MFA',
      goal: 'Let auditors of account 444455556666 read billing data in account 123456789012, but only with MFA.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::444455556666:root" },
      "Action": "sts:AssumeRole",
      "Condition": {
        "Bool": { "aws:MultiFactorAuthPresent": "true" }
      }
    }
  ]
}`),
      steps: [
        'This is the trust policy of the role `BillingViewer` in account 123456789012. Naming the other account as principal delegates the choice of people to that account.',
        'In account 444455556666 an administrator gives the auditors an identity-based policy that allows `sts:AssumeRole` on the ARN of `BillingViewer`. Without it the trust policy alone achieves nothing, because the request crosses accounts.',
        'The condition is written with `Bool` and `true`: a request without MFA information does not satisfy it, so there is no gap here. The gap appears only when a deny is written with `Bool` and `false`.',
        'An auditor runs `aws sts assume-role` with `--serial-number` and `--token-code`. The returned credentials carry the permissions policies of `BillingViewer`, not those of the auditor.',
      ],
    },
    {
      title: 'Reading a denial',
      goal: 'Find what to change when a deployment role cannot write a parameter.',
      code: text(`User: arn:aws:sts::123456789012:assumed-role/ReleaseBot/run-5521 is not authorized to perform:
ssm:PutParameter on resource: arn:aws:ssm:eu-north-1:123456789012:parameter/shop/flags/beta
because no session policy allows the ssm:PutParameter action`),
      steps: [
        'The principal is a session named `run-5521` of the role `ReleaseBot`. The action and the resource are spelled out, so there is no doubt what was attempted.',
        'The ending names the policy type: a session policy. The word "because no ... allows" means that nothing denies the action; the session policy simply does not include it.',
        'A session policy is passed by whoever assumes the role. The pipeline step that calls `assume-role` has a `--policy` argument that is too narrow.',
        'The fix is in the pipeline, not in IAM: widen the session policy or drop it. Attaching more policies to `ReleaseBot` would change nothing, because the session can never exceed its session policy.',
      ],
    },
    {
      title: 'Who changed it?',
      goal: 'Identify who removed the bucket policy of a log bucket last week.',
      code: text(`$ aws cloudtrail lookup-events \\
    --lookup-attributes AttributeKey=EventName,AttributeValue=DeleteBucketPolicy \\
    --start-time 2026-10-20T00:00:00Z --max-results 5

"eventTime": "2026-10-22T16:03:51Z",
"userIdentity": {
  "type": "AssumedRole",
  "arn": "arn:aws:sts::123456789012:assumed-role/StorageAdmin/hana",
  "sessionContext": { "sessionIssuer": { "arn": "arn:aws:iam::123456789012:role/StorageAdmin" } }
},
"sourceIPAddress": "192.0.2.61",
"requestParameters": { "bucketName": "plum-access-logs" }`),
      steps: [
        'Deleting a bucket policy is a management event, so event history has it for 90 days and no trail is needed for the lookup.',
        'The identity is a role session. The role is `StorageAdmin`; the session name `hana` is what the identity provider or the script supplied, usually the person.',
        'The source address places the call, and the request parameters name the bucket.',
        'Had the question been who deleted an object from the bucket, event history would be empty: that is a data event, available only if a trail was already logging data events for the bucket.',
      ],
    },
    {
      title: 'One statement for every team',
      goal: 'Let each team restart only its own databases without writing a policy per team.',
      code: json(`{
  "Effect": "Allow",
  "Action": ["rds:StartDBInstance", "rds:StopDBInstance", "rds:RebootDBInstance"],
  "Resource": "arn:aws:rds:*:123456789012:db:*",
  "Condition": {
    "StringEquals": {
      "aws:ResourceTag/owner": "\${aws:PrincipalTag/owner}"
    }
  }
}`),
      steps: [
        'The variable is filled in with the `owner` tag of the calling principal, for example a session tag passed by the identity provider.',
        'The condition holds only when the database carries the same `owner` value, so a session tagged `search` can restart `search` databases and no others.',
        'A new team needs tags on its people and its databases, not a new policy. This is attribute-based access control.',
        'A database without the tag matches nobody, which is the safe direction for a missing value.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Adding an allow to beat a deny',
      text: 'When a message says "with an explicit deny", no additional allow in any policy can help. The deny statement itself has to be found and changed, in the policy type the message names. Extra permissions only widen what the principal can do elsewhere.',
    },
    {
      title: 'Treating a permissions boundary as a grant',
      text: 'A boundary that lists an action does not give it to the principal. The identity-based policy must allow the action too. The same holds for SCPs and session policies: all three are ceilings.',
    },
    {
      title: 'Restricting by source IP when traffic uses a VPC endpoint',
      text: 'Requests through a VPC endpoint carry no `aws:SourceIp`. A deny written with `NotIpAddress` then matches them, because a negated operator is true for an absent key, and workloads in private subnets are locked out. Recognize the endpoint with `aws:SourceVpce`, or test private addresses with `aws:VpcSourceIp`.',
    },
    {
      title: 'Expecting event history to answer every question',
      text: 'Event history contains management events of the last 90 days only. Object-level activity, events older than that, and anything you want delivered to Amazon S3 or CloudWatch Logs require a trail or an event data store, and they record only from the moment they are configured.',
    },
    {
      title: 'Giving an instance access keys',
      text: 'Storing a user key on an instance creates a long-term secret that must be rotated and can be copied. An instance profile gives the instance temporary credentials that rotate by themselves. If an application on an instance reports that it has no credentials, check first whether a profile is associated.',
    },
  ],
  docs: [
    doc(
      'IAM: Policy evaluation logic',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html',
    ),
    doc(
      'IAM: Troubleshoot access denied error messages',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/troubleshoot_access-denied.html',
    ),
    doc(
      'IAM: Permissions boundaries for IAM entities',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html',
    ),
    doc(
      'IAM: Set an account password policy for IAM users',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_credentials_passwords_account-policy.html',
    ),
    doc(
      'IAM: Using IAM Access Analyzer',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/what-is-access-analyzer.html',
    ),
    doc(
      'AWS CloudTrail: Working with event history',
      'https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html',
    ),
  ],
};

const governanceComplianceLesson: LessonSource = {
  skillId: 'awso-governance-compliance',
  version: 1,
  versions: VERSIONS,
  summary:
    'How many accounts are governed as one: AWS Organizations and service control policies, AWS Control Tower and IAM Identity Center, acting on Trusted Advisor security checks, and proving compliance continuously with AWS Config rules, remediation, aggregators and conformance packs.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Companies split workloads over many AWS accounts because an account is the strongest boundary AWS offers: for permissions, for quotas and for cost. The price is that every rule now has to hold in every account. Governance tooling answers three questions. How do we stop what must never happen (prevention)? How do we notice what happened anyway (detection)? And how do we put it right without a person (remediation)?',
    },
    {
      kind: 'paragraph',
      text: 'AWS Organizations is the base. The account that creates the organization is the management account: it pays the consolidated bill, creates or invites member accounts and manages organization policies. Accounts are arranged in a tree with a root at the top and organizational units (OUs) below it. A policy attached to the root or to an OU is inherited by everything beneath. Many services integrate with the organization, and for those a member account can be registered as delegated administrator, so that daily security work does not happen in the management account.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  Root[Root: FullAWSAccess] --> Sec[OU Security]
  Root --> Wl[OU Workloads: RegionGuard SCP]
  Wl --> Prod[OU Prod: DenyLeaveOrg SCP]
  Wl --> Dev[OU Dev]
  Prod --> A1[Account shop-prod]
  Dev --> A2[Account shop-dev]
  Sec --> A3[Account audit]
  M[Management account] -.->|exempt from SCPs| Root`,
      caption:
        'An organization tree. The account shop-prod is subject to the SCPs on the root, on Workloads and on Prod; shop-dev to those on the root and on Workloads; the management account is not restricted by any SCP.',
    },
    {
      kind: 'paragraph',
      text: 'A service control policy (SCP) is the main preventive tool. It defines the maximum that identity-based and resource-based policies in member accounts can allow. It never grants: a user still needs a policy in the account. It applies to every IAM user and role of a member account and to its root user, but not to the management account and not to service-linked roles. Evaluation walks the path from the root to the account: a deny at any level applies to everything below and cannot be reversed lower down, and an action must be allowed by an SCP at every level of the path. That gives two strategies. A deny list keeps the default `FullAWSAccess` policy everywhere and adds deny statements. An allow list replaces `FullAWSAccess` with a policy that lists the permitted services, and then every level needs an allow for them.',
    },
    {
      kind: 'paragraph',
      text: 'Other organization policy types exist beside SCPs, and you should recognize them. Resource control policies (RCPs) cap what can be done to resources of member accounts whoever the caller is, including callers from outside the organization. Declarative policies fix the configuration of a service across accounts. Tag policies standardize tag keys and values, backup policies distribute AWS Backup plans, and AI services opt-out policies control whether AWS AI services may use your content.',
    },
    {
      kind: 'paragraph',
      text: 'Detection is the work of AWS Config. Its configuration recorder writes a configuration item whenever a recorded resource is created, changed or deleted, which gives each resource a history. Rules evaluate those configurations and mark resources compliant or noncompliant. AWS Config answers what a resource looked like and whether it conforms; CloudTrail answers who made which call. They complement each other, and neither replaces the other.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'An AWS Config rule reports. It does not stop the change. If something must be impossible, use a preventive mechanism such as an SCP, and keep the rule as evidence that prevention works.',
    },
  ],
  concepts: [
    {
      term: 'Restricting Regions and services',
      text: 'The usual Region restriction is an SCP that denies everything when `aws:RequestedRegion` is not in an approved list. Global services (IAM, AWS Organizations, Amazon Route 53, Amazon CloudFront, AWS Support and others) are served from us-east-1, so the statement uses `NotAction` to exempt them; otherwise administrators lose IAM the moment the policy is attached. Services are restricted by denying their actions, or with the allow-list strategy.',
    },
    {
      term: 'AWS Control Tower',
      text: 'Control Tower builds and maintains a landing zone: an organization with baseline accounts for logging and audit, central CloudTrail and AWS Config, IAM Identity Center, and a library of controls that are enabled per OU. Controls have three behaviors. Preventive controls are Organizations policies (SCPs, RCPs or declarative policies) and refuse the action. Detective controls are AWS Config rules and report violations. Proactive controls are CloudFormation hooks and fail a stack operation before a noncompliant resource is created. Account Factory provisions new accounts that are enrolled and configured from the start.',
    },
    {
      term: 'IAM Identity Center',
      text: 'The workforce entry point to an organization. Users and groups come from its own directory or from an external identity provider. A permission set is a bundle of policies; assigning a permission set to a user or group for an account creates a role in that account whose name starts with `AWSReservedSSO_`. People sign in to the access portal, pick an account and a role, and receive temporary credentials. Those roles belong to Identity Center: change the permission set, not the role.',
    },
    {
      term: 'Trusted Advisor security checks',
      text: 'Trusted Advisor inspects an account and flags risks, among them security groups that leave sensitive ports open to everyone, S3 buckets with public permissions, a root user without MFA, publicly shared snapshots and exposed access keys. With Basic Support only the service limit checks and a few security and fault tolerance checks are available and must be refreshed by hand. All checks, the API and EventBridge integration come with the Business Support+, Enterprise Support and Unified Operations plans; the Developer, Business and Enterprise On-Ramp plans are being retired. Remediation always means changing the resource: narrowing the rule, blocking public access, enabling MFA, deactivating and replacing the key.',
    },
    {
      term: 'Rules and their triggers',
      text: 'Managed rules are written by AWS (for example `restricted-ssh`, `encrypted-volumes`, `required-tags`); custom rules run your logic in a Lambda function or as a Guard policy. A rule is triggered by configuration changes of the resources in its scope, periodically (every 1, 3, 6, 12 or 24 hours), or both. Change-triggered rules depend on the recorder: if it is stopped, or does not record the resource type, nothing is evaluated and the last result stays on display.',
    },
    {
      term: 'Remediation',
      text: 'A rule can have a remediation action: a Systems Manager Automation runbook, started by hand or automatically for each noncompliant resource. The configuration passes parameters to the runbook, typically the resource ID and `AutomationAssumeRole`, the role under which Systems Manager executes the steps. That role must trust `ssm.amazonaws.com` and hold the permissions the runbook needs. Automatic remediation also takes a maximum number of attempts and a retry window.',
    },
    {
      term: 'Aggregators and conformance packs',
      text: 'An aggregator collects configuration and compliance data from many accounts and Regions into one account for viewing and querying. It is read-only: it shows what AWS Config produced in each source and deploys nothing. A conformance pack is a template that bundles rules, optionally with remediation, and is deployed and scored as one unit. An organization conformance pack, like an organization rule, is deployed from the management account or a delegated administrator into the member accounts, which cannot alter it.',
    },
  ],
  examples: [
    {
      title: 'A deny-list guardrail with an exception',
      goal: 'Stop anyone in the workload accounts from disabling GuardDuty, except the central security automation.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ProtectThreatDetection",
      "Effect": "Deny",
      "Action": [
        "guardduty:DeleteDetector",
        "guardduty:DisassociateFromAdministratorAccount",
        "guardduty:UpdateDetector"
      ],
      "Resource": "*",
      "Condition": {
        "ArnNotLike": {
          "aws:PrincipalArn": "arn:aws:iam::*:role/SecurityAutomation"
        }
      }
    }
  ]
}`),
      steps: [
        'The policy is attached to the Workloads OU next to `FullAWSAccess`, so everything stays available except these three actions.',
        'It binds administrators and the root user of each member account alike. Nothing inside a member account can lift it.',
        'The condition leaves one role out. For a role session, `aws:PrincipalArn` is the ARN of the role, so sessions of `SecurityAutomation` are not denied and then rely on their own identity-based policy.',
        'The management account is untouched by the policy, which is a reason to keep people and workloads out of that account.',
      ],
    },
    {
      title: 'A rule with automatic remediation',
      goal: 'Close security groups that allow SSH from anywhere, without waiting for an operator.',
      code: yaml(`OpenSshRule:
  Type: AWS::Config::ConfigRule
  Properties:
    ConfigRuleName: restricted-ssh
    Source:
      Owner: AWS
      SourceIdentifier: INCOMING_SSH_DISABLED

OpenSshFix:
  Type: AWS::Config::RemediationConfiguration
  Properties:
    ConfigRuleName: !Ref OpenSshRule
    TargetType: SSM_DOCUMENT
    TargetId: AWS-DisablePublicAccessForSecurityGroup
    Automatic: true
    MaximumAutomaticAttempts: 3
    RetryAttemptSeconds: 120
    Parameters:
      GroupId:
        ResourceValue:
          Value: RESOURCE_ID
      AutomationAssumeRole:
        StaticValue:
          Values:
            - arn:aws:iam::123456789012:role/SgRemediation`),
      steps: [
        'The managed rule runs when the recorder captures a change to a security group, and periodically as well.',
        'The remediation points at an Automation runbook. `RESOURCE_ID` hands the runbook the ID of the group that failed the rule.',
        '`Automatic: true` with the two retry settings starts the runbook without a person. Left false, the action waits for someone to choose it in the console.',
        'Systems Manager assumes `SgRemediation` to do the work. If that role does not trust the Systems Manager service or lacks the Amazon EC2 permissions, every execution fails while the rule keeps reporting.',
      ],
    },
    {
      title: 'Compliance across the organization',
      goal: 'Give auditors one view of an encryption baseline for forty accounts.',
      code: text(`In the delegated administrator account for AWS Config:

$ aws configservice put-organization-conformance-pack \\
    --organization-conformance-pack-name storage-baseline \\
    --template-s3-uri s3://juniper-compliance/packs/storage-baseline.yaml

$ aws configservice put-configuration-aggregator \\
    --configuration-aggregator-name org-view \\
    --organization-aggregation-source RoleArn=arn:aws:iam::123456789012:role/ConfigAggregation,AllAwsRegions=true`),
      steps: [
        'The organization conformance pack installs the same rules in every member account. Local administrators can read the results but cannot edit or delete those rules.',
        'The aggregator then collects the results of all accounts and Regions into this account. It does not install anything itself.',
        'Both depend on the recorder running in each account and Region. An account without a recorder appears with no data, which is itself a finding.',
        'New accounts are picked up automatically by both, so the view does not decay as the organization grows.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting an SCP to give access',
      text: 'An SCP that allows a service does not let anyone use it. It only leaves room for IAM policies in the account to allow it. Access problems caused by a missing IAM permission are never solved in AWS Organizations.',
    },
    {
      title: 'Testing an SCP from the management account',
      text: 'The management account is exempt, so a test there always passes. Verify SCPs from a member account in the target OU, and try the root user and an administrator role as well.',
    },
    {
      title: 'Denying all Regions without exempting global services',
      text: 'A blanket Region deny also hits IAM, CloudFront, Route 53 and other services whose single endpoint is in us-east-1. List them under `NotAction` so that the deny covers Regional services only.',
    },
    {
      title: 'Assuming an aggregator makes accounts compliant or even monitored',
      text: 'An aggregator is a window. Recording and rules must exist in each source account, deployed for example with an organization conformance pack. A quiet aggregator can mean compliance, or it can mean that nothing is being recorded.',
    },
    {
      title: 'Editing roles that IAM Identity Center created',
      text: 'Roles named `AWSReservedSSO_...` are generated from permission sets. A policy attached by hand in one account is not part of the permission set and does not reach the other accounts. Edit the permission set and let Identity Center update every account.',
    },
  ],
  docs: [
    doc(
      'AWS Organizations: Service control policies (SCPs)',
      'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html',
    ),
    doc(
      'AWS Control Tower: How controls work',
      'https://docs.aws.amazon.com/controltower/latest/userguide/how-controls-work.html',
    ),
    doc(
      'AWS Support: AWS Trusted Advisor',
      'https://docs.aws.amazon.com/awssupport/latest/user/trusted-advisor.html',
    ),
    doc(
      'AWS Config: Components of an AWS Config rule',
      'https://docs.aws.amazon.com/config/latest/developerguide/evaluate-config-rules.html',
    ),
    doc(
      'AWS Config: Conformance packs',
      'https://docs.aws.amazon.com/config/latest/developerguide/conformance-packs.html',
    ),
    doc(
      'AWS Config: Multi-account multi-Region data aggregation',
      'https://docs.aws.amazon.com/config/latest/developerguide/aggregate-data.html',
    ),
  ],
};

const dataProtectionLesson: LessonSource = {
  skillId: 'awso-data-protection',
  version: 1,
  versions: VERSIONS,
  summary:
    'How data is protected in operation: classifying it, encrypting it at rest with AWS KMS and fixing the access errors that follow, encrypting it in transit with certificates from AWS Certificate Manager, and keeping passwords and tokens in AWS Secrets Manager or Parameter Store.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Protecting data starts with knowing what it is. A classification scheme sorts data into a few classes (say public, internal and restricted) and attaches required controls to each class: who may read it, whether it must be encrypted with a key you control, where it may be stored. In AWS the class is usually recorded as a tag on the resource. Tag policies in AWS Organizations standardize the key and its allowed values, AWS Config rules such as `required-tags` report resources without the tag, and IAM conditions on resource tags can make access depend on the class. Labels can be wrong, so the scheme is verified with Amazon Macie, which inspects objects in Amazon S3 with managed and custom data identifiers. Macie produces sensitive data findings (what a discovery job or automated discovery found inside objects) and policy findings (changes that make a bucket less secure, such as public access or disabled encryption).',
    },
    {
      kind: 'paragraph',
      text: 'Encryption at rest in AWS is built on AWS Key Management Service (AWS KMS). A KMS key never leaves the service. Services do not send your data to KMS; they use envelope encryption. They ask KMS for a data key, receive it twice (in plaintext and encrypted under the KMS key), encrypt the data locally with the plaintext copy, throw that copy away and store the encrypted copy next to the data. Reading the data means asking KMS to decrypt the stored data key, and that request is made with the permissions of whoever reads. This is why a principal needs two permissions for encrypted data: one on the resource and one on the key.',
    },
    {
      kind: 'list',
      items: [
        'AWS owned keys belong to a service, are shared across customers and are invisible in your account. You cannot audit or control them.',
        'AWS managed keys are created in your account by a service, with aliases such as `aws/ebs` or `aws/secretsmanager`. You can see them and their use in CloudTrail, but you cannot edit their key policy, and they rotate every year.',
        'Customer managed keys are yours: you write the key policy, create grants, choose rotation, disable them and schedule their deletion. They are required whenever another account must use the key.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `sequenceDiagram
  participant App as Reader
  participant S3 as Amazon S3
  participant KMS as AWS KMS
  App->>S3: GetObject
  S3->>S3: check s3:GetObject for the reader
  S3->>KMS: Decrypt the stored data key, as the reader
  KMS->>KMS: check key policy and IAM for kms:Decrypt
  KMS-->>S3: plaintext data key
  S3-->>App: decrypted object`,
      caption:
        'Reading an object encrypted with SSE-KMS: Amazon S3 authorizes the read, then asks AWS KMS to decrypt the data key of the object on behalf of the reader, and KMS authorizes that separately against the key policy and IAM.',
    },
    {
      kind: 'paragraph',
      text: 'Encryption in transit is Transport Layer Security (TLS), and TLS needs certificates. AWS Certificate Manager (ACM) issues public certificates and deploys them to integrated services such as Elastic Load Balancing, Amazon CloudFront and Amazon API Gateway. ACM must verify that you control the domain: with DNS validation you publish a CNAME record that ACM gives you; with email validation someone answers a message sent to the contacts of the domain. A certificate is renewed automatically when ACM issued it, when it is in use by an integrated service (or was exported, for exportable certificates) and when validation can be repeated, which for DNS validation simply means that the CNAME record is still there. Certificates you import are stored and deployed by ACM but never renewed. AWS Private CA issues private certificates for internal names.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Deleting a KMS key is the one action in this lesson that cannot be undone: every piece of data encrypted under it becomes unreadable. That is why deletion has a waiting period of 7 to 30 days, and why disabling a key is the right first step when you are unsure.',
    },
  ],
  concepts: [
    {
      term: 'Key policies and grants',
      text: 'Every KMS key has a key policy, and it is the root of all access to the key. The default key policy contains a statement that allows the account (`arn:aws:iam::<account>:root`) all KMS actions. Its effect is to let IAM policies of that account grant access to the key; it does not give every principal access. Without that statement IAM policies are ignored and only principals named in the key policy can use or manage the key. A grant is a second way to give access: a narrow, revocable permission that services create on your behalf, for example when an encrypted volume is attached. The condition key `kms:ViaService` limits a permission to requests that arrive through a named service, such as `ec2.eu-west-1.amazonaws.com` (the name under which Amazon EBS calls KMS), so that a principal can use the key through that service but not directly.',
    },
    {
      term: 'Rotation, disabling and deletion',
      text: 'Automatic rotation of a symmetric customer managed key gives it new key material on a schedule: every 365 days by default, or a period between 90 and 2,560 days. The key ID, ARN and aliases do not change, all earlier material is kept for decryption, and nothing is re-encrypted. On-demand rotation does the same immediately. Asymmetric and HMAC keys and keys in custom key stores must be rotated manually by creating a new key and moving the alias. A disabled key refuses all cryptographic operations until it is enabled again. A key scheduled for deletion is in the pending deletion state for the waiting period; canceling the deletion leaves the key disabled, so it must also be enabled. Multi-Region keys are sets of keys in several Regions with the same key ID and material, so data encrypted in one Region can be decrypted in another.',
    },
    {
      term: 'Encrypting Amazon EBS',
      text: 'Encryption is a property fixed when a volume is created. Encryption by default is an account setting per Region that encrypts every new volume and snapshot copy there, with `aws/ebs` or a key you choose. An existing unencrypted volume is converted through a snapshot: snapshot it, copy the snapshot with encryption turned on, create a volume from the encrypted copy and swap it in. Volumes created from encrypted snapshots, and snapshots of encrypted volumes, are always encrypted.',
    },
    {
      term: 'Encrypting Amazon S3',
      text: 'Every new object is encrypted. The base level is SSE-S3, with keys that Amazon S3 manages. SSE-KMS uses a KMS key, which adds key policies and a CloudTrail record of each use of the key, and requires readers to hold `kms:Decrypt` and writers `kms:GenerateDataKey`. An S3 Bucket Key makes S3 derive data keys from a short-lived bucket-level key, which sharply reduces requests to KMS and their cost. A bucket default says what is applied when a request does not ask; a bucket policy can additionally deny uploads that do not name the required KMS key in the `s3:x-amz-server-side-encryption-aws-kms-key-id` header.',
    },
    {
      term: 'Encrypting Amazon RDS, and sharing encrypted resources',
      text: 'Storage encryption of an RDS instance is chosen at creation and covers its backups, snapshots and read replicas. An existing instance cannot be modified to turn encryption on; an encrypted copy is created instead, through a restore, an encrypted read replica or a blue/green deployment, and the application is switched to it. Sharing an encrypted snapshot or AMI with another account means sharing the key too, which is possible only with a customer managed key: its key policy allows the other account, and that account passes the permission to its users in IAM policies. A resource encrypted with an AWS managed key must first be copied under a customer managed key.',
    },
    {
      term: 'ACM scope and TLS on load balancers',
      text: 'An ACM certificate lives in one Region and attaches to resources of that Region. CloudFront is global and takes its certificates from us-east-1 only. On an Application Load Balancer an HTTPS listener holds the certificate and a security policy, which is the set of TLS versions and ciphers offered to clients; choose a policy that offers only TLS 1.2 and later to retire old protocols. A listener on port 80 with a redirect action sends plain HTTP visitors to HTTPS. On the service side, a resource policy that denies requests when `aws:SecureTransport` is false refuses plain HTTP for a bucket, queue or topic.',
    },
    {
      term: 'Secrets Manager and Parameter Store',
      text: 'AWS Secrets Manager stores secrets encrypted with KMS (by default under `aws/secretsmanager`), versions them with staging labels (`AWSCURRENT`, `AWSPENDING`, `AWSPREVIOUS`), accepts a resource policy for access from other accounts, replicates secrets to other Regions, and rotates them. Rotation is either managed by the owning service or performed by a Lambda function in four steps: create the new version, set it in the database, test it, and finish by moving `AWSCURRENT`. The function needs a network path to the database and to the Secrets Manager endpoint. Parameter Store, part of AWS Systems Manager, holds configuration values; a `SecureString` parameter is encrypted with a KMS key and is returned in plaintext only when decryption is requested by a caller who may use the key. It has no rotation of its own.',
    },
  ],
  examples: [
    {
      title: 'A key policy for one service and one role',
      goal: 'Let the role `InvoiceWriter` use a key for its EBS volumes only, while administrators manage the key through IAM.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DelegateToIam",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:root" },
      "Action": "kms:*",
      "Resource": "*"
    },
    {
      "Sid": "VolumesOnly",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:role/InvoiceWriter" },
      "Action": ["kms:Decrypt", "kms:GenerateDataKeyWithoutPlaintext", "kms:CreateGrant"],
      "Resource": "*",
      "Condition": {
        "StringEquals": { "kms:ViaService": "ec2.eu-north-1.amazonaws.com" }
      }
    }
  ]
}`),
      steps: [
        'The first statement is the one from the default key policy. It hands the decision to IAM in the account: administrators whose identity-based policies allow KMS actions can manage the key.',
        'The second statement names the role directly, so the role needs no IAM policy for the key, but only for requests that come through Amazon EC2 in that Region, which is how EBS uses keys.',
        'The same role calling the KMS API by itself is not covered by the second statement. Whether it succeeds then depends on its IAM policies, through the first statement.',
        'To let another account use the key, a third statement would name that account, and its administrators would grant the actions to their own principals.',
      ],
    },
    {
      title: 'A certificate that will renew by itself',
      goal: 'Check that a certificate meets the conditions for managed renewal.',
      code: text(`$ aws acm describe-certificate --certificate-arn arn:aws:acm:us-east-1:123456789012:certificate/9f2d... \\
    --query 'Certificate.[Type,InUseBy[0],RenewalEligibility,DomainValidationOptions[0].ValidationMethod]'
[
  "AMAZON_ISSUED",
  "arn:aws:cloudfront::123456789012:distribution/E3EXAMPLE7QK2",
  "ELIGIBLE",
  "DNS"
]`),
      steps: [
        'The type shows that ACM issued the certificate. An imported one would show `IMPORTED` and would never be renewed by ACM.',
        'It is in use by a CloudFront distribution, which is also why it lives in us-east-1.',
        'Validation is by DNS. As long as the CNAME record stays in the zone, ACM can validate again without anyone acting.',
        'All conditions hold, so the eligibility is `ELIGIBLE`. For imported certificates, watch the `DaysToExpiry` metric or the expiry events instead and import a replacement in time.',
      ],
    },
    {
      title: 'Turning on rotation for a database secret',
      goal: 'Rotate the password of an application database every 30 days.',
      code: text(`$ aws secretsmanager rotate-secret \\
    --secret-id prod/orders/db \\
    --rotation-lambda-arn arn:aws:lambda:eu-north-1:123456789012:function:orders-db-rotation \\
    --rotation-rules AutomaticallyAfterDays=30

Rotation function:   subnets subnet-0a1..., subnet-0b2...   security group sg-rotation
Database:            inbound 5432 from sg-app and sg-rotation
VPC:                 interface endpoint for com.amazonaws.eu-north-1.secretsmanager`),
      steps: [
        'The command attaches a rotation function and a schedule, and starts a first rotation at once.',
        'The function runs inside the VPC because the database is private. It must reach two things: the database, which the inbound rule for `sg-rotation` allows, and the Secrets Manager API, which the interface endpoint provides without internet access.',
        'During rotation the new password exists as the `AWSPENDING` version. Only after the test step succeeds does it become `AWSCURRENT`, and the old one `AWSPREVIOUS`.',
        'Applications that fetch the secret by name at connection time pick up the new password without a deployment. Applications that cache it forever will fail after the next rotation.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Granting the resource and forgetting the key',
      text: 'A role with `s3:GetObject` still cannot read an SSE-KMS object without `kms:Decrypt` on the key, and the error names the KMS action. The same pattern applies to encrypted volumes, secrets, queues and parameters. Across accounts the key policy itself must admit the caller.',
    },
    {
      title: 'Reading the root statement in a key policy as access for everyone',
      text: 'The statement for the account principal enables IAM policies; a user without an IAM policy for the key still has no access. The opposite mistake is removing the statement, which makes every IAM policy for the key ineffective and can leave the key unmanageable.',
    },
    {
      title: 'Trying to share something encrypted with an AWS managed key',
      text: 'The policy of `aws/ebs`, `aws/rds` or `aws/secretsmanager` cannot be edited, so no other account can ever use it. Copy the snapshot, or re-encrypt the secret, under a customer managed key and share that.',
    },
    {
      title: 'Expecting encryption to be switched on in place',
      text: 'An EBS volume or an RDS instance cannot be encrypted by modifying it. A volume goes through a snapshot, and a database through a restore, an encrypted read replica or a blue/green deployment; either way the result is a new resource and a planned cutover.',
    },
    {
      title: 'Removing the validation record after the certificate is issued',
      text: 'The CNAME record for DNS validation looks like leftover clutter in a hosted zone. ACM needs it again at every renewal; without it renewal stalls and the certificate eventually expires on a live endpoint.',
    },
  ],
  docs: [
    doc(
      'AWS KMS: Key policies in AWS KMS',
      'https://docs.aws.amazon.com/kms/latest/developerguide/key-policies.html',
    ),
    doc(
      'AWS KMS: Rotate AWS KMS keys',
      'https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html',
    ),
    doc(
      'Amazon EBS: Amazon EBS encryption',
      'https://docs.aws.amazon.com/ebs/latest/userguide/ebs-encryption.html',
    ),
    doc(
      'Amazon S3: Reducing the cost of SSE-KMS with Amazon S3 Bucket Keys',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucket-key.html',
    ),
    doc(
      'AWS Certificate Manager: Managed certificate renewal',
      'https://docs.aws.amazon.com/acm/latest/userguide/managed-renewal.html',
    ),
    doc(
      'AWS Secrets Manager: Rotation by Lambda function',
      'https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotate-secrets_lambda.html',
    ),
    doc(
      'Amazon Macie: What is Amazon Macie?',
      'https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html',
    ),
  ],
};

const securityFindingsLesson: LessonSource = {
  skillId: 'awso-security-findings',
  version: 1,
  versions: VERSIONS,
  summary:
    'What each AWS security service detects, how findings are gathered across accounts and Regions, how they are routed to people and to automation with Amazon EventBridge, and how to respond to the findings an operator meets most often.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A finding is a structured report that something about your environment deserves attention: an account, a resource, a description, a severity and a time. Several services produce findings, and each looks at a different kind of problem. Knowing which service sees what is half of this skill; the other half is making sure a finding reaches someone, or something, that acts on it.',
    },
    {
      kind: 'list',
      items: [
        'Amazon GuardDuty detects threats: suspicious activity that suggests compromised credentials, instances, containers, buckets or databases.',
        'Amazon Inspector finds vulnerabilities: known flaws (CVEs) in software on EC2 instances, in container images in Amazon ECR and in Lambda functions, and unintended network exposure.',
        'AWS Config judges configuration: whether resources conform to rules.',
        'Amazon Macie finds sensitive data in Amazon S3 and insecure bucket settings.',
        'AWS Security Hub CSPM checks resources against the controls of security standards and collects the findings of the other services in one format.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'GuardDuty needs no agents and no log configuration for its foundational sources: CloudTrail management events, VPC flow logs and DNS query logs, which it reads through its own channels as soon as it is enabled. Optional protection plans add sources: S3 Protection (S3 data events), EKS Protection (Kubernetes audit logs), Runtime Monitoring (operating system events through a GuardDuty security agent on Amazon EKS, Amazon ECS and Amazon EC2), Malware Protection for EC2, for S3 and for AWS Backup (scans of volumes, uploaded objects and backups), RDS Protection (database login activity) and Lambda Protection (network activity of functions). Extended Threat Detection correlates signals into attack sequence findings. A finding type has the form purpose, then resource type, then detail, as in `Backdoor:EC2/C&CActivity.B`. Severity is a number: low from 1.0 to 3.9 (an attempt that did not succeed), medium from 4.0 to 6.9 (suspicious, investigate), high from 7.0 to 8.9 (the resource is compromised and in use), critical from 9.0 to 10.0 (an attack sequence in progress).',
    },
    {
      kind: 'paragraph',
      text: 'Amazon Inspector discovers resources and scans them continually: again when a package changes and when a new CVE is published. For EC2 the standard method reads the software inventory through AWS Systems Manager, so an instance must be a managed node; instances that are not are listed as unmanaged and remain unscanned. A finding names the package, the installed version and the fixed version, and carries an Inspector score: the CVSS base score adjusted for your environment, lower for example when no network path reaches the instance. Findings close by themselves once the fix is detected. Suppression rules hide findings you have accepted, and reports can be exported as CSV or JSON.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  GD[GuardDuty] --> SH[Security Hub CSPM]
  IN[Inspector] --> SH
  MA[Macie] --> SH
  CF[AWS Config rules] --> SH
  GD --> EB[EventBridge default bus]
  IN --> EB
  SH --> EB
  CF --> EB
  EB --> R1[Rule: high severity]
  R1 --> SNS[SNS topic to on-call]
  EB --> R2[Rule: specific finding type]
  R2 --> AUTO[Lambda or Automation runbook]`,
      caption:
        'Findings flow two ways: into Security Hub CSPM for a combined view, and as events onto the EventBridge default event bus, where rules select them by source, type and severity and send them to an SNS topic, a Lambda function or a Systems Manager Automation runbook.',
    },
    {
      kind: 'paragraph',
      text: 'All of these services are Regional and integrate with AWS Organizations. The pattern is the same for each: the management account designates a security account as delegated administrator, and that account enables the service for existing members and turns on automatic enablement for new ones, in every Region in use. Security Hub CSPM adds cross-Region aggregation: one home Region (formerly called the aggregation Region) receives the findings of the linked Regions, so one console and one set of EventBridge rules cover them all.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Two services now share a name. Security Hub CSPM is the posture service long known as Security Hub: standards, controls, aggregated findings. The service now called AWS Security Hub sits above it and above GuardDuty and Inspector, and correlates their findings to rank the risks. You will meet both names in consoles and documentation.',
    },
  ],
  concepts: [
    {
      term: 'Security Hub CSPM standards and controls',
      text: 'A standard, such as AWS Foundational Security Best Practices or a CIS benchmark, is a list of controls. Each enabled control is checked continuously, mostly by AWS Config rules that Security Hub CSPM manages, so AWS Config must be recording in each account and Region or the controls have nothing to evaluate. Results are control findings and a security score. Findings from integrated services arrive automatically. Everything here detects and reports; nothing blocks or repairs by itself.',
    },
    {
      term: 'Routing with Amazon EventBridge',
      text: 'Each service publishes its findings as events on the default event bus of the account and Region. A rule matches on `source` (for example `aws.guardduty`, `aws.inspector2`, `aws.securityhub`, `aws.config`), on `detail-type` and on fields inside `detail`, including numeric comparisons on severity. Targets are an SNS topic for people, a Lambda function or a Systems Manager Automation runbook for remediation, or a queue or ticketing integration. The target must permit EventBridge: unless the target has an execution role, an SNS topic policy has to allow the service principal `events.amazonaws.com` to publish. The rule metrics tell the two failure modes apart: no matched events means the pattern is wrong; matched events with failed invocations means the target refused.',
    },
    {
      term: 'Timing of GuardDuty events',
      text: 'A new finding is published in near real time. Further occurrences of the same activity are folded into the existing finding, and the update is published at a frequency set in GuardDuty: every six hours by default, or every hour or fifteen minutes. The setting is made in the administrator account.',
    },
    {
      term: 'Responding to a compromised instance',
      text: 'Contain first, and keep the evidence. Replace the security groups of the instance with a restrictive isolation security group that admits only what the responders need. Security groups track connections, so a session that was open before the change can continue; a network ACL deny, which is stateless, cuts it. Then investigate (GuardDuty can scan the volumes for malware on demand), and replace the instance from a trusted image instead of trusting a cleaned one. Terminating at once destroys the evidence.',
    },
    {
      term: 'Responding to exposed credentials',
      text: 'Look at the access key ID. A key that begins with `AKIA` is a long-term key of an IAM user or the root user: deactivate it immediately (reversible), give the workload a replacement, delete the old key, and read CloudTrail for what the key did. A key that begins with `ASIA` is temporary and belongs to a role session: there is nothing to deactivate, so revoke the active sessions of the role, which denies every credential issued before that moment, and find out where the credentials were taken, usually an instance or a build system that now counts as compromised.',
    },
    {
      term: 'Responding to a public bucket',
      text: 'Turn on S3 Block Public Access for the bucket, and at account level when nothing is meant to be public; it overrides policies and ACLs that grant public access. Then establish who made the change (a management event in CloudTrail) and whether the data was read meanwhile (data events or server access logs), and treat any secrets in the bucket as exposed.',
    },
    {
      term: 'Suppression, archiving and workflow',
      text: 'Not every finding needs action. A GuardDuty suppression rule is a filter that archives matching new findings automatically; they are still generated and can be viewed as archived, but they are not forwarded to EventBridge or other integrations. In Security Hub CSPM a finding has a workflow status (`NEW`, `NOTIFIED`, `SUPPRESSED`, `RESOLVED`), and automation rules can update fields of matching findings. Inspector suppression rules hide matching findings from the default view. None of these changes the resource or stops detection.',
    },
    {
      term: 'AWS Security Agent',
      text: 'The exam guide also names AWS Security Agent, an AI-driven application security tool, at recognition level (its documentation now presents it as part of AWS Continuum). An administrator sets up agent spaces in the console, one per application; users then run penetration tests against verified targets, code reviews, threat models and design reviews, and receive findings with remediation guidance, and developers can receive review comments in their repository. It works on applications before and during release, which complements the services above that watch the running environment.',
    },
  ],
  examples: [
    {
      title: 'Paging on serious GuardDuty findings',
      goal: 'Send high and critical GuardDuty findings to the on-call topic, and nothing else.',
      code: yaml(`HighSeverityFindings:
  Type: AWS::Events::Rule
  Properties:
    EventPattern:
      source: [aws.guardduty]
      detail-type: [GuardDuty Finding]
      detail:
        severity:
          - numeric: ['>=', 7]
    Targets:
      - Id: oncall
        Arn: !Ref OnCallTopic

OnCallTopicPolicy:
  Type: AWS::SNS::TopicPolicy
  Properties:
    Topics: [!Ref OnCallTopic]
    PolicyDocument:
      Statement:
        - Effect: Allow
          Principal: { Service: events.amazonaws.com }
          Action: sns:Publish
          Resource: !Ref OnCallTopic`),
      steps: [
        'The pattern selects events that GuardDuty emits for findings and keeps those with a severity of 7 or more, the high and critical ranges.',
        'A finding of severity 4.5 never reaches the topic. It stays in the GuardDuty console and in Security Hub CSPM for review during working hours.',
        'The topic policy is half of the solution. Without the statement for `events.amazonaws.com`, the rule would match and every delivery would fail silently for the subscribers.',
        'In an organization this rule lives in the delegated administrator account, in each Region, because that account receives the findings of all members.',
      ],
    },
    {
      title: 'Triage of three findings',
      goal: 'Decide the order of work for a morning queue.',
      code: text(`Service     Type / title                                          Severity   Resource
GuardDuty   UnauthorizedAccess:EC2/SSHBruteForce                  2.0        i-0a41... (bastion)
GuardDuty   Trojan:EC2/DNSDataExfiltration                        8.0        i-0c77... (billing-api)
Inspector   CVE-2026-20455 - libxml2 (fix available)              Medium     31 instances`),
      steps: [
        'The second finding comes first. High severity means the instance is probably compromised now: isolate it with a restrictive security group, then investigate, for example with a malware scan of its volumes.',
        'The Inspector finding is planned work: patch the 31 instances in the next patch window with Patch Manager. Inspector closes the findings when it sees the fixed version.',
        'The brute force attempt is low severity: someone tried and did not get in. The useful action is to remove the exposure, for instance by closing port 22 to the internet and using Session Manager.',
        'If the bastion is deliberately exposed and the finding recurs every day, a suppression rule for that finding type and instance removes the noise without weakening detection elsewhere.',
      ],
    },
    {
      title: 'Containing a stolen role credential',
      goal: 'Stop the use of instance role credentials that were copied off an instance.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Deny",
      "Action": "*",
      "Resource": "*",
      "Condition": {
        "DateLessThan": { "aws:TokenIssueTime": "2026-12-02T08:15:00Z" }
      }
    }
  ]
}`),
      steps: [
        'This is the kind of inline policy that the Revoke active sessions action in the IAM console adds to a role. It denies everything to credentials issued before the stated time.',
        'The stolen credentials were issued earlier, so they stop working at once, wherever they are used.',
        'The instance asks the instance metadata service for new credentials, which are issued after that time and are unaffected, so the workload recovers by itself.',
        'This contains the leak but not its cause. The instance from which the credentials were taken is treated as compromised and investigated.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting one service to see everything',
      text: 'GuardDuty does not know which packages are installed, Inspector does not watch behavior, and AWS Config does neither. A vulnerability that is being exploited appears as an Inspector finding before the attack and a GuardDuty finding during it. Enable them together and read them together.',
    },
    {
      title: 'Enabling a service in one Region',
      text: 'An account that works in eu-west-1 can still be attacked in a Region nobody uses, and that is where an attacker with stolen keys starts instances. Enable threat detection in every Region, or deny the unused Regions with an SCP, preferably both.',
    },
    {
      title: 'Terminating a compromised instance straight away',
      text: 'It feels decisive, and it removes the disk and memory that would show how the attacker got in, so the replacement is compromised the same way. Isolate and investigate first.',
    },
    {
      title: 'Treating suppression as remediation',
      text: 'A suppressed or archived finding is hidden, not solved. Use suppression for findings that are expected or accepted, with a recorded reason, and fix the resource for everything else.',
    },
    {
      title: 'Blaming the rule when the target is refusing',
      text: 'When notifications do not arrive, check the rule metrics before rewriting the event pattern. Matches with failed invocations point at the permissions of the target, such as a topic policy or a missing role for an Automation target.',
    },
  ],
  docs: [
    doc(
      'Amazon GuardDuty: What is Amazon GuardDuty?',
      'https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html',
    ),
    doc(
      'Amazon GuardDuty: Severity levels of GuardDuty findings',
      'https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings-severity.html',
    ),
    doc(
      'Amazon GuardDuty: Remediating a potentially compromised Amazon EC2 instance',
      'https://docs.aws.amazon.com/guardduty/latest/ug/compromised-ec2.html',
    ),
    doc(
      'Amazon GuardDuty: Processing GuardDuty findings with Amazon EventBridge',
      'https://docs.aws.amazon.com/guardduty/latest/ug/guardduty_findings_eventbridge.html',
    ),
    doc(
      'Amazon Inspector: What is Amazon Inspector?',
      'https://docs.aws.amazon.com/inspector/latest/user/what-is-inspector.html',
    ),
    doc(
      'AWS Security Hub: What are Security Hub and Security Hub CSPM?',
      'https://docs.aws.amazon.com/securityhub/latest/userguide/what-are-securityhub-services.html',
    ),
    doc(
      'AWS Security Agent: How AWS Security Agent works',
      'https://docs.aws.amazon.com/securityagent/latest/userguide/how-it-works.html',
    ),
  ],
};

export const securityLessons: readonly LessonSource[] = [
  iamAccessLesson,
  governanceComplianceLesson,
  dataProtectionLesson,
  securityFindingsLesson,
];
