import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text } from '../helpers';

/*
 * Lessons for SAA-C03 task statements 1.1 (secure access to AWS resources) and
 * 1.3 (data security controls). Facts were checked against the AWS
 * documentation in December 2026.
 */

const VERSIONS = 'AWS services and exam guide SAA-C03 (version 1.1) as of December 2026';

const accessDesign: LessonSource = {
  skillId: 'awsa-access-design',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to design who can do what in an AWS account: identities, policies and the rules AWS uses to decide every request, so that each person and workload has exactly the access it needs.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Every call to AWS, from the console, a script or an application, is a request that AWS first authenticates (who is asking?) and then authorizes (is this allowed?). AWS Identity and Access Management (IAM) is where you design the answers. Under the shared responsibility model AWS secures the cloud itself: buildings, hardware, networks and the software that runs the services. You are responsible for security in the cloud, and the identity and access configuration is always on your side of that line, even for fully managed services.',
    },
    {
      kind: 'paragraph',
      text: 'The design goal is least privilege: every identity can perform the actions its task needs, on the resources it needs, and nothing more. You get there with four building blocks and a small set of policy types.',
    },
    {
      kind: 'list',
      items: [
        'Root user: the identity created with the account. It has complete access and cannot be limited by IAM policies in its own account, so it is protected with MFA and used only for the few tasks that require it.',
        'IAM user: an identity with long-term credentials (a password, access keys) for one person or, where nothing better is possible, one application.',
        'IAM group: a collection of IAM users. Policies attached to the group apply to its members. A group is not an identity: it cannot sign in and cannot be named as a principal in a policy.',
        'IAM role: an identity without long-term credentials. A person, a workload or an AWS service assumes it and receives temporary credentials. Roles are the default choice for workloads and for access between accounts.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Permissions are written in policies. An identity-based policy is attached to a user, group or role and says what that identity may do. A resource-based policy is attached to a resource, such as an S3 bucket, an SQS queue, a KMS key or a Lambda function, and says who may do what with that resource; it has a `Principal` element, so it can name identities from other accounts and AWS services. A permissions boundary is a managed policy set on a user or role as a ceiling: it grants nothing, and the identity can do only what its identity-based policies allow and the boundary also allows.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  req([Request from a principal]) --> deny{"Explicit Deny in any applicable policy?"}
  deny -- yes --> denied[Denied]
  deny -- no --> org{"Allowed by the organization's guardrails, if any?"}
  org -- no --> denied
  org -- yes --> res{"Same account: allowed by a resource-based policy?"}
  res -- yes --> allowed[Allowed]
  res -- no --> idp{"Allowed by an identity-based policy?"}
  idp -- no --> denied
  idp -- yes --> pb{"Within the permissions boundary, if one is set?"}
  pb -- no --> denied
  pb -- yes --> allowed`,
      caption:
        'A simplified view of how AWS decides a request inside one account. An explicit deny in any policy ends the evaluation with a denial. Otherwise the request must pass the guardrails of the organization, if the account has any. A resource-based policy that allows the principal is then enough; if there is none, an identity-based policy must allow the request, and a permissions boundary, when set, must allow it too. Anything not allowed is denied.',
    },
    {
      kind: 'paragraph',
      text: 'Three rules follow from the picture. Everything is denied by default. An explicit deny always wins over any allow. And inside one account an allow from either side, the identity policy or the resource policy, is sufficient, whereas across accounts both accounts must agree: the resource policy in the owning account and an identity-based policy in the caller’s account.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'IAM is a global service: users, groups, roles and policies exist once per account and work in every Region and Availability Zone. Where the location matters, you put it into the permission, for example with the condition key `aws:RequestedRegion` or with resource ARNs that contain a Region. Regions introduced in recent years are opt-in and stay disabled for an account until someone enables them.',
    },
  ],
  concepts: [
    {
      term: 'Least privilege',
      text: 'Grant only the actions, on only the resources, under only the conditions a task needs. In practice you start from what is known, measure what is used, and narrow. IAM Access Analyzer can generate a policy from the activity recorded in CloudTrail, and last accessed information shows which permissions were never used.',
    },
    {
      term: 'Protecting the root user',
      text: 'Register MFA for the root user, do not create root access keys, use a mailbox that several people can reach for the account email, and do daily work with another identity. In an organization, root credentials can be removed from member accounts altogether and root-only tasks performed centrally.',
    },
    {
      term: 'Users and groups for people',
      text: 'When IAM users are needed, give each person their own user, require MFA, and attach permissions to groups by job function, not to individuals. Moving someone to another team is then a change of membership. AWS recommends federation with temporary credentials for people wherever possible; IAM users are the fallback.',
    },
    {
      term: 'Roles for workloads',
      text: 'A workload on AWS gets a role: an EC2 instance through an instance profile, a Lambda function through its execution role, a container task through a task role. AWS delivers and rotates the temporary credentials. Workloads outside AWS can obtain role credentials too, for instance with IAM Roles Anywhere and a certificate. Long-lived access keys are the last resort.',
    },
    {
      term: 'Resource-based policy',
      text: 'The right tool when the resource must admit a caller that is not one of the account’s own identities: another account, an AWS service acting by itself (named as a service principal), or the whole organization (with the condition key `aws:PrincipalOrgID`). The caller keeps its own permissions while using the resource, which differs from assuming a role.',
    },
    {
      term: 'Condition keys',
      text: 'Conditions narrow a statement to circumstances: `aws:MultiFactorAuthPresent` (was MFA used?), `aws:SecureTransport` (was TLS used?), `aws:SourceVpce` (which VPC endpoint?), `aws:SourceArn` and `aws:SourceAccount` (which resource is a service acting for?), `aws:RequestedRegion` (which Region is addressed?).',
    },
    {
      term: 'Permissions boundary',
      text: 'A ceiling for a user or role, used to delegate safely. A team may be allowed to create roles only if a given boundary is attached to each of them; whatever policies the team writes, the roles cannot exceed the boundary. Boundaries cannot be attached to groups.',
    },
    {
      term: 'Attribute-based access control (ABAC)',
      text: 'Instead of one policy per team or project, one policy compares tags: the tag on the principal (`aws:PrincipalTag/...`) with the tag on the resource (`aws:ResourceTag/...`). New teams and resources only need the right tags. Because tags now decide access, the design must also control who can set and change them (`aws:RequestTag/...`, `aws:TagKeys`).',
    },
  ],
  examples: [
    {
      title: 'From job functions to an authorization model',
      goal: 'A company with one account has support staff who look at orders, engineers who deploy the order service, and a nightly export that runs on EC2. Design identities and permissions.',
      code: text(`Who / what            Identity                    Permissions
--------------------  --------------------------  ---------------------------------
Support staff (12)    IAM users in group Support  read-only on the Orders table
Engineers (7)         IAM users in group Deploy   deploy the order service
                      + role ProdChange           change production data
                        (assumed with MFA)
Nightly export        role ExportJob via an       read Orders table,
                      instance profile            write to bucket acme-exports
Root user             MFA, no access keys         used for root-only tasks`),
      steps: [
        'Start with the people. Two job functions give two groups; the permissions are attached to the groups, so a new colleague only needs to be added to one.',
        'Changing production data is rarer and riskier than deploying. Putting it into a separate role that engineers assume with MFA keeps it out of their everyday permissions and shows up in CloudTrail as a deliberate step.',
        'The export is a workload on EC2, so it gets a role through an instance profile. The rejected alternative, an IAM user whose access key sits on the instance, would be a long-lived secret to protect and rotate.',
        'The role’s policy names one table and one bucket. A wildcard resource would work, but would let a bug or an intruder reach everything else.',
      ],
    },
    {
      title: 'Letting a service write to your resource',
      goal: 'A bucket named `acme-invoices` in account 123456789012 should send an event to an SQS queue whenever an invoice is uploaded. Only that bucket may send to the queue.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Service": "s3.amazonaws.com" },
    "Action": "sqs:SendMessage",
    "Resource": "arn:aws:sqs:eu-west-1:123456789012:invoice-events",
    "Condition": {
      "ArnEquals": { "aws:SourceArn": "arn:aws:s3:::acme-invoices" },
      "StringEquals": { "aws:SourceAccount": "123456789012" }
    }
  }]
}`),
      steps: [
        'Amazon S3 sends the message by itself; no role of yours is involved. An identity-based policy has nothing to attach to, so the permission goes on the queue as a resource-based policy.',
        'The principal is the S3 service. Without a condition, the statement would let S3 deliver on behalf of any bucket of any customer.',
        'The conditions `aws:SourceArn` and `aws:SourceAccount` tie the permission to your bucket in your account. This is the standard guard against the confused deputy problem, where a service is tricked into using its access for someone else.',
      ],
    },
    {
      title: 'One policy for every squad with tags',
      goal: 'Forty squads store their secrets in AWS Secrets Manager. Each squad may read only its own secrets, and new squads appear every month.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": "secretsmanager:GetSecretValue",
    "Resource": "*",
    "Condition": {
      "StringEquals": {
        "aws:ResourceTag/squad": "\${aws:PrincipalTag/squad}"
      }
    }
  }]
}`),
      steps: [
        'A policy per squad would mean forty policies today and a new one each month. The requirement has a pattern, "your own", which a tag comparison can express once.',
        'Each role carries a `squad` tag and each secret carries a `squad` tag. The condition allows the read only when the two values are equal.',
        'A new squad needs a tagged role and tagged secrets, and no policy change.',
        'The design is complete only when ordinary users cannot change the `squad` tag on a secret or on their own role; otherwise they could retag their way into another squad’s data.',
      ],
    },
    {
      title: 'Working out the result of a request',
      goal: 'The role `Reporting` asks to delete an object in the bucket `acme-archive` in its own account. Decide the outcome from the policies involved.',
      code: text(`Identity policy of Reporting   Allow  s3:*            on acme-archive and its objects
Permissions boundary           Allow  s3:Get*, s3:List*, s3:PutObject
Bucket policy of acme-archive  Deny   s3:DeleteObject  when aws:MultiFactorAuthPresent is false

Request: s3:DeleteObject, no MFA`),
      steps: [
        'Look for an explicit deny first. The bucket policy denies deletes without MFA, and this session has no MFA, so the request is denied at once.',
        'Suppose the session had used MFA. The deny no longer matches, so the allows are examined.',
        'The identity policy allows every S3 action, but the boundary does not include `s3:DeleteObject`. The effective permissions are the overlap of the two, so the request would still be denied, this time implicitly.',
        'To permit the delete you would have to widen the boundary and use MFA. Adding more allows to the identity policy would change nothing.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Thinking an allow can outvote a deny',
      text: 'Administrator permissions are only an allow. An explicit deny in any policy that applies to the request, including a bucket policy or an organization guardrail, ends the evaluation. Use this deliberately: a deny with a condition is the reliable way to forbid something for everyone.',
    },
    {
      title: 'Putting access keys on servers',
      text: 'An access key in an image, in user data or in a configuration file is a long-lived secret that every person and process on the machine can read. On AWS compute a role delivers temporary credentials with no secret to store.',
    },
    {
      title: 'Expecting a permissions boundary to grant access',
      text: 'A boundary only limits. An identity with a generous boundary and no identity-based policy can do nothing. The boundary and the policy must both allow an action.',
    },
    {
      title: 'Assuming a resource policy is enough across accounts',
      text: 'Inside one account a bucket policy that allows a role is sufficient. When the role lives in another account, that account must allow the action in an identity-based policy as well. Forgetting the second half is a common reason for access denied errors between accounts.',
    },
    {
      title: 'Naming a group as a principal',
      text: 'A resource-based policy or a trust policy can name accounts, users, roles and services, but not IAM groups. To admit a set of people, name a role they can assume, or the account together with identity policies on the group’s members.',
    },
  ],
  docs: [
    doc(
      'Security best practices in IAM',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html',
    ),
    doc(
      'Root user best practices',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/root-user-best-practices.html',
    ),
    doc(
      'Policy evaluation logic',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_policies_evaluation-logic.html',
    ),
    doc(
      'Permissions boundaries for IAM entities',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies_boundaries.html',
    ),
    doc(
      'The confused deputy problem',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/confused-deputy.html',
    ),
  ],
};

const multiAccountSecurity: LessonSource = {
  skillId: 'awsa-multi-account-security',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to secure many AWS accounts as one environment: an organization with guardrails, roles instead of shared credentials between accounts, and one place where the workforce signs in.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'An AWS account is the strongest boundary AWS offers: resources, permissions and limits in one account are separate from every other account. Companies therefore give workloads, environments and teams their own accounts, and quickly have dozens. The design problem moves up a level: how do you apply the same rules to all accounts, let people and workloads cross account boundaries safely, and avoid a separate set of credentials per account?',
    },
    {
      kind: 'paragraph',
      text: 'AWS Organizations groups accounts into an organization. The account that creates it is the management account; all others are member accounts. Member accounts are arranged in organizational units (OUs), a tree under the organization root. Policies attached to the root or to an OU apply to everything beneath it.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  mgmt["Management account: organization, billing, IAM Identity Center"]
  root["Organization root (SCP: FullAWSAccess)"]
  mgmt --- root
  root --> sec["OU Security"]
  root --> wl["OU Workloads (SCP: deny leaving approved Regions)"]
  root --> sbx["OU Sandbox (SCP: allow a short list of services)"]
  sec --> log["Log archive account"]
  sec --> tool["Security tooling account"]
  wl --> prod["OU Production"]
  wl --> dev["OU Development"]
  prod --> a1["shop-prod account"]
  dev --> a2["shop-dev account"]
  sbx --> a3["sandbox accounts"]
  idc(["Workforce signs in once"]) -. permission sets become roles .-> a1
  idc -.-> a2
  idc -.-> a3`,
      caption:
        'An organization as a tree. The management account owns the organization. Under the root, a Security OU holds a log archive account and a security tooling account; a Workloads OU holds Production and Development OUs with their accounts; a Sandbox OU holds sandbox accounts. Service control policies attached to an OU apply to all accounts below it. The workforce signs in once through IAM Identity Center and receives roles in the accounts assigned to them.',
    },
    {
      kind: 'paragraph',
      text: 'A service control policy (SCP) is the guardrail of an organization. It sets the maximum permissions for the IAM users and roles of the member accounts it applies to, including each member account’s root user. An SCP never grants anything: identities still need identity-based or resource-based policies inside their account, and the effective permissions are what those policies allow and every applicable SCP also allows.',
    },
    {
      kind: 'list',
      items: [
        'Inheritance: an action must be allowed at every level from the root through each OU down to the account. New organizations start with the `FullAWSAccess` SCP at every level, so nothing is restricted until you add policies.',
        'Deny list: keep `FullAWSAccess` and add SCPs with `Deny` statements for what must never happen. This is the common style, and a deny cannot be undone further down the tree.',
        'Allow list: replace `FullAWSAccess` with an SCP that allows only chosen services; everything else is implicitly denied for those accounts.',
        'Limits of SCPs: they do not affect the management account at all, they do not restrict service-linked roles, and they do not apply to principals outside the organization.',
      ],
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Because no SCP reaches the management account, treat it as special: no workloads, very few people with access, and organization-wide services run from member accounts registered as delegated administrators.',
    },
    {
      kind: 'paragraph',
      text: 'People and workloads cross account boundaries with roles. A role in the target account has a trust policy that names who may assume it; the caller asks AWS Security Token Service (AWS STS) for temporary credentials and then acts as that role, with the role’s permissions instead of its own. For the workforce, AWS IAM Identity Center builds on this: people sign in once, and permission sets that you assign per account are provisioned there as roles.',
    },
  ],
  concepts: [
    {
      term: 'Organizational units by control needs',
      text: 'Group accounts by the guardrails they need, typically by function and environment (security, infrastructure, production, development, sandbox), not by the company’s reporting lines. An account sits in one OU, and placing a new account in the right OU gives it the right policies.',
    },
    {
      term: 'Service control policy (SCP)',
      text: 'A ceiling on what identities in member accounts can do, attached to the root, an OU or an account. It is preventive, cannot be removed by an account’s own administrators, and applies to accounts added later. A related policy type, the resource control policy (RCP), sets a ceiling on what can be done to resources in member accounts, including by callers from outside the organization.',
    },
    {
      term: 'AWS Control Tower',
      text: 'A service that sets up and governs a multi-account environment, called a landing zone, on top of AWS Organizations and IAM Identity Center. It offers a library of controls (also called guardrails) and Account Factory, which provisions new accounts in a standard, pre-approved configuration.',
    },
    {
      term: 'Kinds of controls',
      text: 'Preventive controls stop an action and are implemented with organization policies such as SCPs. Detective controls report resources that break a rule and are implemented with AWS Config rules. Proactive controls check resources before they are provisioned, using AWS CloudFormation hooks.',
    },
    {
      term: 'Cross-account role and trust policy',
      text: 'The trust policy of a role names the principals that may assume it: an account, a specific role or user, a service, or an identity provider. Naming an account delegates the choice to that account, whose administrators allow `sts:AssumeRole` for selected identities. For a third party, add a condition on `sts:ExternalId` so that the vendor can use your role only when acting for you.',
    },
    {
      term: 'IAM Identity Center',
      text: 'The recommended way to give a workforce access to many accounts. It has one identity source: its own directory, Active Directory, or an external identity provider connected with SAML 2.0 and SCIM provisioning. A permission set describes a level of access; assigning it to a user or group for an account creates a role there. The organization instance lives in the management account, and its administration can be delegated to a member account.',
    },
    {
      term: 'Federating directly with IAM',
      text: 'An account can also trust an identity provider itself: a SAML provider for people, or an OpenID Connect (OIDC) provider for workloads such as an external build system. The caller exchanges its assertion or token at AWS STS for the credentials of a role. This suits a single account or a machine identity; for a workforce across many accounts it means repeating the setup in each account.',
    },
    {
      term: 'AWS Directory Service',
      text: 'AWS Managed Microsoft AD is a real Microsoft Active Directory run by AWS, which can have trust relationships with an on-premises forest. AD Connector is a proxy that forwards requests to your existing on-premises directory and stores no directory data in AWS. Simple AD is a basic standalone directory without trusts; it is no longer offered to new customers, but you should recognize the name.',
    },
    {
      term: 'AWS Resource Access Manager (AWS RAM)',
      text: 'Shares a resource that one account owns with other accounts, OUs or the whole organization: subnets of a VPC, a transit gateway, Route 53 Resolver rules and more. The owner keeps control of the resource. With sharing inside the organization enabled, no invitations are needed and accounts that join an OU are included automatically.',
    },
  ],
  examples: [
    {
      title: 'A guardrail that account administrators cannot remove',
      goal: 'In every workload account, AWS Config must keep recording and nobody may delete the security team’s role, whatever permissions local administrators hold.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "KeepConfigRecording",
      "Effect": "Deny",
      "Action": ["config:StopConfigurationRecorder", "config:DeleteConfigurationRecorder"],
      "Resource": "*"
    },
    {
      "Sid": "ProtectSecurityRole",
      "Effect": "Deny",
      "Action": ["iam:DeleteRole", "iam:DetachRolePolicy", "iam:UpdateAssumeRolePolicy"],
      "Resource": "arn:aws:iam::*:role/security-audit",
      "Condition": {
        "ArnNotLike": { "aws:PrincipalArn": "arn:aws:iam::*:role/org-pipeline" }
      }
    }
  ]
}`),
      steps: [
        'The requirement must hold against administrators of the accounts, so a control inside the accounts (an IAM policy, a boundary) is not enough: they could detach it. An SCP is applied from the organization.',
        'Attach the SCP to the Workloads OU, not to individual accounts, so that new accounts inherit it. `FullAWSAccess` stays in place; this policy only subtracts.',
        'The second statement needs an exception for the pipeline that maintains the role. An SCP cannot grant, so the exception is written into the deny itself: the statement does not match when the caller is the pipeline role.',
        'Rejected: an AWS Config rule that reports a stopped recorder. It would notice the problem after the fact; the requirement asks that it cannot happen.',
      ],
    },
    {
      title: 'A role for an outside auditor',
      goal: 'An audit firm, working from its own AWS account 210987654321, needs read-only access to one of your accounts for six weeks.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::210987654321:root" },
    "Action": "sts:AssumeRole",
    "Condition": {
      "StringEquals": { "sts:ExternalId": "acme-audit-7Q4" }
    }
  }]
}`),
      steps: [
        'Create a role with read-only permissions in your account. This document is its trust policy: it answers who may assume the role.',
        'The principal is the firm’s account. Which of the firm’s staff may use the role is then decided by the firm with its own identity policies.',
        'The firm audits many clients from the same account. The external ID is a value the firm uses only for you; requiring it prevents another of its clients from steering the firm’s access toward your role.',
        'Rejected: an IAM user in your account whose access key you send to the firm. That is a long-lived secret outside your control. With the role you remove access by deleting the role, and the credentials in use expire by themselves.',
      ],
    },
    {
      title: 'Choosing how the workforce signs in',
      goal: 'A company with 38 accounts keeps its 900 employees in a cloud identity provider that supports SAML 2.0 and SCIM. Access to AWS should follow the provider’s groups.',
      code: text(`Option                               Sign-ins  Setup per account   Offboarding
-----------------------------------  --------  ------------------  ---------------------
IAM users in each account            many      users, passwords    in every account
SAML provider + roles per account    one       provider and roles  at the provider
IAM Identity Center, external IdP    one       none (assignments   at the provider
as identity source                             made centrally)

Chosen: IAM Identity Center with the provider as identity source,
        permission sets assigned to synchronized groups.`),
      steps: [
        'IAM users fail the basic requirement: the identities already exist elsewhere, and a second set of passwords would have to be created and removed by hand.',
        'Federating the provider with IAM in each account meets the sign-in requirement, and it is a valid design for a single account. With 38 accounts it means 38 configurations and role sets to keep aligned.',
        'IAM Identity Center is federated once. Groups arrive through SCIM, permission sets are assigned to groups per account, and the matching roles are created in the accounts automatically.',
        'When someone leaves, disabling them at the provider ends their access everywhere, because AWS holds no separate credential for them.',
      ],
    },
    {
      title: 'One network, many accounts',
      goal: 'A platform team wants a single VPC and a single set of DNS forwarding rules, used by workloads in 15 accounts of the same organization.',
      code: text(`Owner account (network)                Shared through AWS RAM with
-------------------------------------  ---------------------------------
Subnets app-a, app-b, app-c            OU Workloads (accounts launch
                                       their own instances into them)
Route 53 Resolver rule corp.example    the whole organization

Stays with the owner: the VPC, route tables, network ACLs, the rules`),
      steps: [
        'Without sharing, each account would build its own VPC and rules, and the platform team would have 15 copies to keep consistent.',
        'AWS RAM shares the subnets and the Resolver rule. Workload accounts create their resources in the shared subnets but cannot alter the subnets, the VPC or its routing.',
        'The share names an OU and the organization, not a list of accounts. With organization sharing enabled, accounts that are added later get access with no further step and no invitation.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting an SCP to give access',
      text: 'An SCP only limits. A user in an account whose SCPs allow everything still needs an IAM policy to do anything, and an `Allow` statement in an SCP cannot create an exception to a deny elsewhere.',
    },
    {
      title: 'Relying on SCPs in the management account',
      text: 'SCPs never restrict the management account, even when attached to the root. Guardrails therefore protect only what runs in member accounts, which is why workloads and day-to-day administration do not belong in the management account.',
    },
    {
      title: 'Copying IAM users into every account',
      text: 'One IAM user per person per account multiplies passwords, keys and offboarding work, and old users are easily forgotten. Use roles between accounts and IAM Identity Center for people.',
    },
    {
      title: 'Treating AD Connector as a directory',
      text: 'AD Connector holds no users. It relays requests to the on-premises directory, so it depends on the network link to it and cannot stand in for a domain when that link is down. When a directory must exist in AWS, the choice is AWS Managed Microsoft AD.',
    },
    {
      title: 'Giving a vendor a role without an external ID',
      text: 'A trust policy that names only the vendor’s account lets the vendor’s systems assume your role on behalf of any of its customers who learn your role’s ARN. The external ID condition closes that gap.',
    },
  ],
  docs: [
    doc(
      'Service control policies (SCPs)',
      'https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html',
    ),
    doc(
      'What is AWS Control Tower?',
      'https://docs.aws.amazon.com/controltower/latest/userguide/what-is-control-tower.html',
    ),
    doc(
      'What is IAM Identity Center?',
      'https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html',
    ),
    doc(
      'Identity providers and federation',
      'https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers.html',
    ),
    doc(
      'What is AWS Directory Service?',
      'https://docs.aws.amazon.com/directoryservice/latest/admin-guide/what_is.html',
    ),
    doc(
      'Shareable AWS resources (AWS RAM)',
      'https://docs.aws.amazon.com/ram/latest/userguide/shareable.html',
    ),
  ],
};

const dataEncryption: LessonSource = {
  skillId: 'awsa-data-encryption',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to keep data confidential on AWS: which key encrypts data at rest and who may use it, how TLS certificates protect data in transit, and how keys and certificates are rotated and renewed without outages.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Encryption turns readable data into ciphertext that is useless without a key. Data at rest is data stored somewhere: objects, volumes, snapshots, database files, backups. Data in transit is data moving over a network. The two are protected by different mechanisms, and a design usually needs both. On AWS, keys for data at rest are handled by AWS Key Management Service (AWS KMS), and certificates for data in transit by AWS Certificate Manager (ACM).',
    },
    {
      kind: 'paragraph',
      text: 'A KMS key is a logical key that never leaves AWS KMS unencrypted. Services do not send your data to AWS KMS. They use envelope encryption: the service asks AWS KMS for a data key, encrypts the data with it locally, and stores the data key, itself encrypted under the KMS key, next to the data. Reading the data means asking AWS KMS to decrypt the data key, which is the moment your key policy is checked. AWS KMS encrypts only very small payloads directly, so everything of real size works this way.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  svc["Service or application"] -- "1. request a data key" --> kms["AWS KMS: KMS key stays inside"]
  kms -- "2. plaintext data key + encrypted data key" --> svc
  svc -- "3. encrypt data locally, discard plaintext key" --> store[("Stored together: encrypted data + encrypted data key")]
  store -- "4. to read: send encrypted data key" --> kms
  kms -- "5. plaintext data key, if the key policy allows" --> svc`,
      caption:
        'Envelope encryption in five steps. A service requests a data key from AWS KMS and receives it twice: in plaintext and encrypted under the KMS key. It encrypts the data locally with the plaintext data key, discards that key, and stores the encrypted data together with the encrypted data key. To read the data it sends the encrypted data key to AWS KMS, which returns the plaintext data key only if the caller is allowed to use the KMS key.',
    },
    {
      kind: 'paragraph',
      text: 'Which KMS key a service uses decides how much you control. There are three kinds.',
    },
    {
      kind: 'list',
      items: [
        'AWS owned key: belongs to the service and is shared across its customers. You cannot see it, audit it or manage it, and it costs nothing. It is the default for many services.',
        'AWS managed key: created in your account for one service, with an alias such as `aws/ebs`. You can see it and its use is logged in CloudTrail, but you cannot change its key policy or its rotation, which AWS performs every year, and it cannot be used from other accounts. AWS treats it as a legacy type that newer services no longer create.',
        'Customer managed key: created and administered by you. You write the key policy, choose rotation, can disable or delete it, and can let other accounts use it. It has a monthly charge and requests are billed.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'A requirement forces a customer managed key when it needs something only you can configure: a key policy that names exactly who may use the key, access for another account (for example to share an encrypted snapshot), a rotation schedule of your choosing, the ability to disable the key at once, or key material that you supply. When the requirement is simply "encrypted at rest", a service-run key is less to operate.',
    },
    {
      kind: 'paragraph',
      text: 'In transit, Transport Layer Security (TLS) encrypts a connection, and a certificate proves the server’s identity. The design question is where each TLS connection ends, because the component that terminates TLS holds the certificate and sees the traffic decrypted. With Amazon CloudFront in front of a load balancer in front of instances there can be three separate connections, each with its own decision.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  v([Viewer]) -- "TLS 1: certificate at CloudFront (ACM, us-east-1)" --> cf[Amazon CloudFront]
  cf -- "TLS 2: certificate at the load balancer (ACM, its Region)" --> alb[Application Load Balancer]
  alb -- "TLS 3 (optional): certificate on the instance" --> ec2[EC2 instances]`,
      caption:
        'Three hops, three possible TLS connections. The viewer connects to Amazon CloudFront, which presents a certificate from ACM in the US East (N. Virginia) Region. CloudFront connects to the Application Load Balancer, which presents a certificate from ACM in its own Region. The load balancer may open a third encrypted connection to the instances, which then hold a certificate themselves.',
    },
  ],
  concepts: [
    {
      term: 'Key policy',
      text: 'Every KMS key has a key policy, a resource-based policy that is the root of all access to the key. Unlike other resources, a key gives the account nothing automatically: IAM policies can allow use of the key only if the key policy contains the statement that allows the account principal. A good key policy separates administrators (who manage the key but hold no cryptographic actions) from users (who encrypt and decrypt). The condition key `kms:ViaService` restricts use to requests that come through a named service.',
    },
    {
      term: 'Key use from another account',
      text: 'Two permissions are needed: the key policy must allow the other account or one of its roles, and an IAM policy in that account must allow the action on the key. Only customer managed keys can be opened to other accounts.',
    },
    {
      term: 'Key rotation',
      text: 'Rotation gives a KMS key new key material for future encryption. The key ID, ARN and policies stay the same, earlier material is kept, and older data remains readable; nothing is re-encrypted. For symmetric customer managed keys, automatic rotation is optional, runs every year unless you set another period, and can also be triggered on demand. AWS managed keys rotate every year with no setting. Asymmetric keys, HMAC keys and keys in custom key stores do not rotate automatically: you create a new key and repoint an alias.',
    },
    {
      term: 'Multi-Region keys',
      text: 'A primary key and replicas in other Regions that share the same key ID and key material, so data encrypted in one Region can be decrypted in another without a call across Regions. They are not global: each replica is managed in its Region with its own key policy, and an existing single-Region key cannot be converted. They suit client-side encryption in multi-Region applications and disaster recovery; a single-Region key is the default for everything else.',
    },
    {
      term: 'AWS CloudHSM and custom key stores',
      text: 'AWS CloudHSM gives you single-tenant hardware security modules in your VPC that you control, including the users on them, at the price of operating a cluster. Choose it when a rule demands dedicated hardware under your sole control or when software needs standard HSM interfaces. A custom key store connects AWS KMS to your CloudHSM cluster, so KMS keys keep their material there while services still use them like any KMS key. Importing your own key material into a standard KMS key is a lighter option when you must generate the material yourself and be able to withdraw it.',
    },
    {
      term: 'Encryption at rest in storage services',
      text: 'Amazon S3 encrypts every new object, by default with keys it manages (SSE-S3). A bucket’s default encryption can be set to SSE-KMS with a key you name, and S3 Bucket Keys reduce the number of requests to AWS KMS. Dual-layer encryption (DSSE-KMS) exists for rules that demand two layers; encryption with keys the client supplies on each request (SSE-C) is blocked by default on new buckets. Amazon EBS has an encryption-by-default setting per Region. An unencrypted EBS volume or RDS instance cannot be encrypted in place; you create an encrypted copy, for example from a snapshot, and switch to it.',
    },
    {
      term: 'ACM certificates',
      text: 'ACM issues public TLS certificates and renews them automatically when it can validate the domain without a person, which is the case with DNS validation while the certificate is in use. Certificates are Regional: CloudFront takes its certificate from US East (N. Virginia), a load balancer from its own Region. Standard ACM public certificates are used through integrated services such as Elastic Load Balancing, CloudFront and Amazon API Gateway and are not installed on servers; a certificate must be requested as exportable if its private key is needed elsewhere. Imported certificates work with the same services, but ACM never renews them.',
    },
    {
      term: 'Private certificates',
      text: 'AWS Private CA is a managed private certificate authority. Its certificates are trusted only by systems that trust your private root, which is what internal services with internal names need. ACM can issue and renew private certificates from it.',
    },
  ],
  examples: [
    {
      title: 'Choosing a key from the requirements',
      goal: 'Three data stores, three sets of requirements. Pick the least demanding key type that satisfies each.',
      code: text(`Data store            Requirement                               Key
--------------------  ----------------------------------------  ----------------------
Session cache table   "encrypted at rest", nothing more         AWS owned key
                                                                (service default)
HR documents bucket   only the HR role may decrypt;             customer managed key,
                      security must see every use               key policy names HR role
AMIs for a partner    partner's account launches from our       customer managed key,
                      encrypted images                          key policy allows partner`),
      steps: [
        'For the cache, the requirement is met by the service default. A customer managed key would add cost and a policy to maintain without satisfying anything more.',
        'For the HR bucket, the phrase "only the HR role" is a statement about the key policy. Only a customer managed key has a policy you can write, and its use is recorded in CloudTrail.',
        'For the images, another account must use the key. AWS managed keys cannot be used across accounts, so the snapshots behind the images are encrypted with a customer managed key whose policy admits the partner’s account.',
        'CloudHSM was considered for the HR data and rejected: nothing in the requirement asks for dedicated hardware, and a cluster is much more to run.',
      ],
    },
    {
      title: 'A key policy that separates duties',
      goal: 'For a key that protects medical scans, the platform team should manage the key without being able to read scans, and only the imaging application should decrypt, and only through Amazon S3.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ManageKey",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:role/platform-keys" },
      "Action": ["kms:Describe*", "kms:Enable*", "kms:Disable*", "kms:Put*",
                 "kms:ScheduleKeyDeletion", "kms:CancelKeyDeletion"],
      "Resource": "*"
    },
    {
      "Sid": "UseKeyThroughS3",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:role/imaging-app" },
      "Action": ["kms:Decrypt", "kms:GenerateDataKey*"],
      "Resource": "*",
      "Condition": {
        "StringEquals": { "kms:ViaService": "s3.eu-central-1.amazonaws.com" }
      }
    }
  ]
}`),
      steps: [
        'The first statement lists management actions only. The platform role can disable the key in an emergency but has no `kms:Decrypt`.',
        'The second statement gives the application the two actions S3 needs on its behalf, and the `kms:ViaService` condition rejects direct calls to AWS KMS with the same role.',
        'There is deliberately no statement for the account principal. Without it, IAM policies in the account cannot grant use of this key, so a role with broad IAM permissions still cannot decrypt.',
        'The trade-off of leaving that statement out: if both named roles were deleted, nobody could manage the key. Teams that choose this design protect those roles carefully.',
      ],
    },
    {
      title: 'Making a bucket refuse weak uploads',
      goal: 'Every object in `acme-claims` must arrive over TLS and be encrypted with the claims key, whatever tool uploads it.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "TlsOnly",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:*",
      "Resource": ["arn:aws:s3:::acme-claims", "arn:aws:s3:::acme-claims/*"],
      "Condition": { "Bool": { "aws:SecureTransport": "false" } }
    },
    {
      "Sid": "ClaimsKeyOnly",
      "Effect": "Deny",
      "Principal": "*",
      "Action": "s3:PutObject",
      "Resource": "arn:aws:s3:::acme-claims/*",
      "Condition": {
        "Null": { "s3:x-amz-server-side-encryption-aws-kms-key-id": "false" },
        "StringNotEquals": {
          "s3:x-amz-server-side-encryption-aws-kms-key-id":
            "arn:aws:kms:eu-central-1:123456789012:key/1a2b3c4d-1111-2222-3333-444455556666"
        }
      }
    }
  ]
}`),
      steps: [
        'Set the bucket’s default encryption to SSE-KMS with the claims key first. Uploads that say nothing about encryption then get the right key automatically.',
        'The first statement denies any request that did not use TLS, which enforces encryption in transit at the bucket.',
        'The second statement denies uploads that name a KMS key (the `Null` test) other than the claims key. Uploads that name no key pass and receive the default. A further statement of the same shape, on the key `s3:x-amz-server-side-encryption`, would reject uploads that ask for a method other than SSE-KMS.',
        'Both statements are denies, so no allow elsewhere, not even administrator permissions, can get around them.',
      ],
    },
    {
      title: 'Deciding where TLS ends',
      goal: 'A public web application runs on instances behind an Application Load Balancer, with CloudFront in front. Policy: no unencrypted hop outside the VPC, and certificates must never expire unnoticed.',
      code: text(`Hop                        Setting                              Certificate
-------------------------  -----------------------------------  -------------------------
Viewer -> CloudFront       redirect HTTP to HTTPS               ACM public, us-east-1,
                                                                DNS validation
CloudFront -> ALB          origin protocol policy: HTTPS only   ACM public, ALB's Region,
                           HTTPS listener on the ALB            DNS validation
ALB -> instances           HTTP inside private subnets          none

Rejected: importing a purchased wildcard certificate for both hops.`),
      steps: [
        'Viewer connections are redirected to HTTPS, so old `http://` links still work and nothing is served unencrypted.',
        'The connection from CloudFront to the load balancer crosses the internet, so it must use HTTPS as well; that needs an HTTPS listener and a second certificate in the load balancer’s Region.',
        'Both certificates are issued by ACM with DNS validation, so ACM renews them without anyone acting. An imported certificate would have met the encryption policy but would need a person to replace it before every expiry.',
        'The last hop stays inside the VPC, which this policy permits. If a rule said that only the instances may decrypt, the design would change to a Network Load Balancer that passes TCP through, with the certificate on the instances.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Believing rotation re-encrypts existing data',
      text: 'Rotation changes the material used for new encryption and keeps the old material for decryption. Existing ciphertext is untouched. If a rule truly requires data to be re-encrypted under new material, that is a separate job.',
    },
    {
      title: 'Deleting a key to tidy up',
      text: 'Deleting a KMS key makes everything encrypted under it unrecoverable. That is why deletion is only scheduled, with a waiting period of 7 to 30 days during which it can be canceled. When in doubt, disable the key instead; a disabled key can be enabled again.',
    },
    {
      title: 'Planning to share data encrypted with an AWS managed key',
      text: 'The key policy of an AWS managed key cannot be changed, so another account can never be allowed to use it. Decide on a customer managed key before the data has to cross an account boundary.',
    },
    {
      title: 'Treating a multi-Region key as one global key',
      text: 'Replicas share key material, but each is a separate key in its Region with its own policy, grants and state. Granting access on the primary grants nothing on a replica.',
    },
    {
      title: 'Assuming every certificate in ACM renews itself',
      text: 'Managed renewal applies to certificates that ACM issued. An imported certificate simply expires. Prefer ACM-issued certificates with DNS validation, and for those that must be imported, alert on ACM’s expiration events or its days-to-expiry metric.',
    },
  ],
  docs: [
    doc('AWS KMS keys', 'https://docs.aws.amazon.com/kms/latest/developerguide/concepts.html'),
    doc(
      'Default key policy',
      'https://docs.aws.amazon.com/kms/latest/developerguide/key-policy-default.html',
    ),
    doc(
      'Rotate AWS KMS keys',
      'https://docs.aws.amazon.com/kms/latest/developerguide/rotate-keys.html',
    ),
    doc(
      'Multi-Region keys in AWS KMS',
      'https://docs.aws.amazon.com/kms/latest/developerguide/multi-region-keys-overview.html',
    ),
    doc(
      'What is AWS CloudHSM?',
      'https://docs.aws.amazon.com/cloudhsm/latest/userguide/introduction.html',
    ),
    doc(
      'Managed certificate renewal in ACM',
      'https://docs.aws.amazon.com/acm/latest/userguide/managed-renewal.html',
    ),
  ],
};

const dataProtection: LessonSource = {
  skillId: 'awsa-data-protection',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to keep data governed and recoverable on AWS: who may reach it, how long it is kept, how it survives deletion and disasters, and how to prove all of that to an auditor.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Encryption keeps data confidential. Data protection in the wider sense answers four more questions. Governance: who can reach the data, and is it classified so that sensitive data gets stricter rules? Retention: how long must it be kept, and when must it go? Recovery: what happens after a mistaken delete, a corrupted database, a lost Region or a compromised account? Evidence: how do you show that the controls are in place? Each question maps to a small set of AWS features.',
    },
    {
      kind: 'paragraph',
      text: 'Amazon S3 holds most of the data in many designs, and its protections stack on each other.',
    },
    {
      kind: 'list',
      items: [
        'S3 Block Public Access overrides any bucket policy or ACL that would make data public. It can be set for an account, a bucket or an access point, and new buckets do not allow public access by default.',
        'S3 Versioning keeps every version of an object. An overwrite adds a version; an ordinary delete adds a delete marker and leaves the versions in place. Once enabled, versioning can be suspended but not removed.',
        'MFA delete adds a requirement for an MFA code to permanently delete a version or to change the versioning state. Only the bucket owner’s root user can turn it on, and it cannot be used together with lifecycle configurations.',
        'S3 Object Lock makes versions write-once-read-many (WORM) for a retention period or under a legal hold. It needs versioning.',
        'S3 Lifecycle rules move objects to cheaper storage classes and expire them by age, including older versions and unfinished multipart uploads.',
        'S3 Replication copies new objects to another bucket, in the same Region or in another one, in the same account or in another one.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Object Lock has two retention modes. In compliance mode nobody, not even the root user, can overwrite or delete a protected version or shorten its retention; the period can only be extended. In governance mode the same protection applies to everyone except principals who hold a specific bypass permission, which suits internal rules that need a controlled exception. A legal hold is independent of both: it has no end date and protects a version until someone with the permission removes it.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Replication is not a backup. A replica follows its source: a corrupted object that is written to the source is copied faithfully. What replication gives you is a second location. Backups give you earlier points in time. Most designs with a recovery requirement need both ideas.',
    },
    {
      kind: 'paragraph',
      text: 'For everything else, AWS Backup is the central service: one place for backup schedules and retention across Amazon EBS, Amazon RDS, Amazon DynamoDB, Amazon EFS, Amazon S3 and more. A backup plan holds rules; a rule says when to back up, how long to keep the recovery point and where to copy it. Recovery points live in backup vaults. Resources are assigned to a plan, most flexibly by tag.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  subgraph prod ["Production account, Region A"]
    res["Tagged resources: RDS, EBS, DynamoDB, EFS"] --> plan["AWS Backup plan: daily and monthly rules"]
    plan --> v1[("Backup vault")]
    b1[("S3 bucket, versioned")]
  end
  subgraph bak ["Backup account, Region B"]
    v2[("Backup vault with Vault Lock, compliance mode")]
    b2[("Replica bucket, versioned")]
  end
  v1 -- "copy action: cross-account, cross-Region" --> v2
  b1 -- "Cross-Region Replication" --> b2`,
      caption:
        'Protection against the loss of a Region and of an account. In the production account in Region A, tagged resources are backed up by an AWS Backup plan into a backup vault, and a versioned S3 bucket holds objects. A copy action sends each recovery point to a vault in a separate backup account in Region B that is protected by Vault Lock in compliance mode. Cross-Region Replication copies the bucket’s objects to a versioned replica bucket in Region B.',
    },
  ],
  concepts: [
    {
      term: 'Replication details that matter in a design',
      text: 'Both buckets need versioning. A rule copies objects written after it exists; S3 Batch Replication handles what was there before. Deletes that name a version ID are never replicated, and delete markers are replicated only if you turn that on, so a replica can outlive deletions in the source. S3 Replication Time Control adds a predictable replication time, with metrics and a service level agreement, for requirements that state a time limit.',
    },
    {
      term: 'Lifecycle and locks together',
      text: 'A lock protects a version, not its storage class: a locked object can still move to an archive class, and the lock stays with it. A lifecycle rule cannot permanently delete a locked version; expiration takes effect after the retention has ended. That combination gives low-cost, immutable, self-cleaning archives.',
    },
    {
      term: 'AWS Backup Vault Lock',
      text: 'A lock on a backup vault that prevents recovery points from being deleted or their retention from being changed. Governance mode can be removed by users with sufficient IAM permissions. Compliance mode becomes permanent after a grace time of at least three days: from then on nobody, including the root user, can alter or remove it.',
    },
    {
      term: 'Copies across Regions and accounts',
      text: 'A backup rule can copy each recovery point to a vault in another Region (for the loss of a Region) and in another account of the same organization (for a compromised or mistaken administrator). The strongest design sends copies to a dedicated backup account and locks the vault there.',
    },
    {
      term: 'Database backups and snapshots',
      text: 'Amazon RDS automated backups allow a restore to any point in time within the retention period, which can be set from 0 (off) to 35 days; a restore always creates a new DB instance. Manual snapshots stay until you delete them. Snapshots are Regional: they can be copied to another Region and shared with other accounts, and an encrypted snapshot copied across Regions is encrypted with a KMS key of the destination Region. Amazon EBS snapshots are incremental and behave the same way; Amazon Data Lifecycle Manager automates their creation, retention and cross-Region copies, and Recycle Bin can keep deleted snapshots recoverable for a time.',
    },
    {
      term: 'Amazon Macie',
      text: 'A classification service for Amazon S3. It uses machine learning and pattern matching to find sensitive data such as personal information, with managed and custom data identifiers, and it also reports buckets that are public or shared outside the organization. Findings are published as events, so they can drive automation. Macie looks inside objects in S3; it does not scan databases or volumes.',
    },
    {
      term: 'AWS Config',
      text: 'Records the configuration of your resources and how it changes, and evaluates it against rules such as "volumes are encrypted" or "buckets have versioning". Conformance packs bundle rules, and an aggregator shows many accounts and Regions together. Config detects and can trigger remediation through Systems Manager Automation; it does not block the change. It is your evidence about your own resources.',
    },
    {
      term: 'AWS Artifact',
      text: 'The self-service source for AWS’s own compliance documents, such as SOC, PCI and ISO reports, and for agreements with AWS that you can review and accept. It is evidence about AWS’s side of the shared responsibility model.',
    },
    {
      term: 'Access to data and its audit trail',
      text: 'Bucket policies, IAM policies and, for buckets shared by many applications, S3 access points (each a named entry with its own policy, optionally limited to a VPC) control who reaches data. Who actually did is recorded by CloudTrail data events, which are not logged by default and must be enabled, and by S3 server access logs.',
    },
  ],
  examples: [
    {
      title: 'An archive that cannot be altered',
      goal: 'A clinic must keep radiology reports for ten years. Nobody may change or delete them during that time, they are almost never read after the first months, and they must disappear once the ten years are over.',
      code: text(`Bucket clinic-radiology-archive
  Versioning          enabled (required by Object Lock)
  Object Lock         default retention: COMPLIANCE, 10 years
  Lifecycle rule      after 180 days   -> transition to an archive storage class
                      after 3650 days  -> expire current version
                      noncurrent versions: delete 1 day after becoming noncurrent
  Block Public Access on (account level)

Rejected: governance mode + an IAM deny on the bypass permission`),
      steps: [
        '"Nobody" includes administrators and the root user, which only compliance mode guarantees. A default retention on the bucket applies it to every new report without relying on the uploader.',
        'The rejected design looks similar, but its strength rests on an IAM policy that an administrator could edit. An auditor would not accept that as immutable.',
        'The lock follows the object into the archive storage class, so cost falls after 180 days without weakening the protection.',
        'Expiration at ten years places a delete marker when the retention has ended; the final rule then removes the old version once it is no longer locked, so nothing lingers.',
      ],
    },
    {
      title: 'A lifecycle configuration for a busy versioned bucket',
      goal: 'A bucket of design files is overwritten constantly. The team wants two weeks to undo an overwrite and no bill for anything older or abandoned.',
      code: json(`{
  "Rules": [
    {
      "ID": "trim-old-versions",
      "Status": "Enabled",
      "Filter": {},
      "NoncurrentVersionExpiration": { "NoncurrentDays": 14 },
      "AbortIncompleteMultipartUpload": { "DaysAfterInitiation": 3 }
    }
  ]
}`),
      steps: [
        'Versioning is what makes the undo possible, but every overwrite leaves a version behind that is stored and billed.',
        'The rule removes a version 14 days after it stopped being the current one. The current version of each file is never touched.',
        'Large uploads that were started and never finished leave parts in the bucket that no listing of objects shows. The second action clears them after three days.',
        'Rejected: expiring current versions by age. That would delete live design files, which nobody asked for.',
      ],
    },
    {
      title: 'Backups that survive a compromised account',
      goal: 'An insurer backs up its policy database. Requirements: daily backups kept 35 days, a monthly backup kept seven years, a copy outside the production Region, and no way for a production administrator to destroy the copies.',
      code: text(`Backup plan "policy-db" (production account, eu-west-1)
  Assignment : resources tagged backup=policy-db
  Rule daily   : every day 02:00, keep 35 days
                 copy -> vault "central" in backup account, eu-north-1
  Rule monthly : first day of month, keep 7 years
                 copy -> vault "central" in backup account, eu-north-1

Vault "central" (backup account, eu-north-1)
  Vault Lock : compliance mode, minimum retention 35 days`),
      steps: [
        'Two retention needs become two rules in one plan; AWS Backup creates and expires the recovery points for each.',
        'The copy action covers two risks at once: the destination is in another Region and in another account of the organization.',
        'A production administrator has no permissions in the backup account, and the compliance-mode lock means that even an administrator of the backup account cannot delete recovery points early.',
        'Rejected: raising the database’s own automated backup retention. It stops at 35 days, stays in the same account, and is deleted with the instance unless retained.',
      ],
    },
    {
      title: 'Which service answers the auditor',
      goal: 'An auditor sends four requests. Match each to the service that can produce the evidence.',
      code: text(`Request                                               Evidence from
----------------------------------------------------  --------------------------
"Show the ISO certificate for your cloud provider."   AWS Artifact
"Show that all buckets block public access, and       AWS Config rule + aggregator
 since when."                                         (compliance history)
"Which buckets contain customer identity documents?"  Amazon Macie findings
"Who downloaded contract-0147.pdf last month?"        CloudTrail data events`),
      steps: [
        'The first request is about AWS, not about you: Artifact holds the provider’s reports.',
        'The second is about how your resources are configured over time, which is what AWS Config records and evaluates.',
        'The third is about what is inside objects. Only a classification service reads content; Config and CloudTrail never look into an object.',
        'The fourth is about an action on one object. That is a data event, available only if data event logging was enabled before the download happened.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Calling a replica a backup',
      text: 'Replication copies the current state, including bad writes. To go back in time you need versions (in the source and the replica) or backups. Use replication for a second location and low recovery time, and versioning or AWS Backup for earlier states.',
    },
    {
      title: 'Using governance mode for a regulation that says "nobody"',
      text: 'Governance mode has a built-in exception for principals with the bypass permission. If the rule allows no exception, including for the root user, only compliance mode meets it. Choose governance mode when a controlled exception is required.',
    },
    {
      title: 'Turning on versioning and forgetting old versions',
      text: 'Every overwrite and every delete in a versioned bucket keeps data that you pay for. Pair versioning with a lifecycle rule for noncurrent versions unless a retention rule says to keep them.',
    },
    {
      title: 'Expecting AWS Config to stop a change',
      text: 'Config evaluates after a change and can start a remediation, so there is a window in which the resource is noncompliant. To prevent the action in the first place, use a preventive control such as a service control policy, and keep Config for detection and evidence.',
    },
    {
      title: 'Keeping all backups in the account they protect',
      text: 'An attacker or a mistake with administrator rights in that account reaches the backups too. A copy in a separate account, with a locked vault, is what turns backups into protection against that scenario.',
    },
  ],
  docs: [
    doc(
      'Locking objects with S3 Object Lock',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html',
    ),
    doc(
      'Blocking public access to your Amazon S3 storage',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html',
    ),
    doc(
      'What does Amazon S3 replicate?',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/replication-what-is-isnot-replicated.html',
    ),
    doc(
      'AWS Backup Vault Lock',
      'https://docs.aws.amazon.com/aws-backup/latest/devguide/vault-lock.html',
    ),
    doc(
      'What is Amazon Macie?',
      'https://docs.aws.amazon.com/macie/latest/user/what-is-macie.html',
    ),
    doc(
      'What is AWS Config?',
      'https://docs.aws.amazon.com/config/latest/developerguide/WhatIsConfig.html',
    ),
    doc(
      'What is AWS Artifact?',
      'https://docs.aws.amazon.com/artifact/latest/ug/what-is-aws-artifact.html',
    ),
  ],
};

export const securityAccessLessons: readonly LessonSource[] = [
  accessDesign,
  multiAccountSecurity,
  dataEncryption,
  dataProtection,
];
