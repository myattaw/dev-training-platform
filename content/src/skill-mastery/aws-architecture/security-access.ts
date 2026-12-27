import type { QuestionSource } from '@pracstack/content-model';
import { json, plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * SAA-C03 Domain 1 (Design Secure Architectures), task statements 1.1 (secure
 * access to AWS resources) and 1.3 (data security controls): authorization
 * models with IAM, security across accounts and federation, encryption and key
 * management, and data governance, retention and protection.
 * Design scenarios: requirements and constraints in, a design decision out.
 * Nothing runs against AWS, so every key is reviewed by hand. Defaults, limits
 * and names were checked against the AWS documentation in December 2026.
 */

// ---------------------------------------------------------------------------
// awsa-access-design (1.1: least privilege, root and MFA, users, groups, roles,
// policies, resource policies)
// ---------------------------------------------------------------------------

const accessDesign: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-access-design-shared-responsibility',
    1,
    'AWS secures the infrastructure that runs the services. Ask which side decides who may call the service and with which permissions.',
    [
      {
        key: 'iam-configuration',
        question:
          'A company stores reports in Amazon S3. Under the AWS shared responsibility model, who is responsible for deciding which IAM principals may read those reports?',
        correct: 'The company, because it configures the access policies for its own data',
        wrong: [
          'AWS, because Amazon S3 is a managed service that AWS operates end to end',
          'AWS, because every bucket is reviewed by AWS before it can hold data',
          'Neither side, because access to S3 objects is fixed by the Region in use',
        ],
        why: 'AWS is responsible for the security of the cloud: the facilities, hardware, network and the software that runs the services. The customer is responsible for security in the cloud, which always includes its own data and the identity and access configuration that protects it. AWS does not review or choose bucket permissions, and a Region does not determine who may read an object.',
      },
      {
        key: 'managed-database',
        difficulty: 2,
        question:
          'A team moves a self-managed database on Amazon EC2 to Amazon RDS. Which responsibility stays with the team after the move?',
        correct: 'Granting database and IAM access only to the people and workloads that need it',
        wrong: [
          'Patching the operating system of the host that runs the database engine',
          'Replacing failed disks in the storage system underneath the database',
          'Securing the physical data centers in each Availability Zone that is used',
        ],
        why: 'A managed service moves work to AWS: with Amazon RDS, AWS maintains the host operating system, the hardware and the facilities. What never moves is the customer’s control of access: who can connect, which IAM principals can administer the instance, and how the data is classified and protected. Host patching was the team’s job on EC2, but it is not on RDS.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-access-design-root-user',
    1,
    'The root user cannot be limited by IAM policies in its own account, so the goal is to make it hard to misuse and rarely needed.',
    [
      {
        key: 'protect-root',
        question:
          'A company has just created a standalone AWS account. Which actions follow AWS best practices for the account’s root user?',
        right: [
          'Register multi-factor authentication (MFA) for the root user',
          'Create an administrative identity and use it instead of the root user for daily work',
        ],
        wrong: [
          'Create an access key for the root user so that automation can use it',
          'Share the root password with every administrator so that nobody is locked out',
          'Attach a least-privilege IAM policy to the root user to narrow what it can do',
        ],
        why: 'The root user has complete access, so it gets MFA and is kept for the few tasks that require it, while an administrative identity does the daily work. Root access keys are discouraged because a leaked key gives full control of the account. A shared password removes accountability, and an IAM policy cannot be attached to the root user of an account.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-root-daily-use',
    2,
    'Separate two problems: which identity does the work, and what kind of credential the script holds.',
    [
      {
        key: 'founder-script',
        question:
          'The founder of a startup signs in as the root user every day, and a nightly backup script on a laptop uses a root access key. The company wants the most secure design with little added effort. What should a solutions architect recommend?',
        correct:
          'Delete the root access key, enable MFA on the root user, and give the founder and the script their own least-privilege identities',
        wrong: [
          'Keep the root access key but rotate it every week and store it in an encrypted file',
          'Create a second root user for the script so that the two uses have separate passwords',
          'Add the root user to an IAM group whose policy allows only the backup actions',
        ],
        why: 'Root credentials should not exist as access keys and should not be used for daily work: delete the key, protect the sign-in with MFA, and use separate identities that hold only the permissions each task needs. Rotating a root key still leaves a credential with full control on a laptop. An account has exactly one root user, and the root user cannot be placed in an IAM group or limited by an IAM policy.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-workload-credentials',
    2,
    'Ask where the workload runs and whether AWS can hand it short-lived credentials there without anyone storing a secret.',
    [
      {
        key: 'ec2-reads-bucket',
        question:
          'An application on Amazon EC2 instances in an Auto Scaling group must read objects from one S3 bucket. The security team forbids long-lived credentials on instances. Which design meets the requirement with the least operational effort?',
        correct:
          'An IAM role with read access to the bucket, attached to the instances through an instance profile',
        wrong: [
          'An IAM user with read access to the bucket, with its access key baked into the machine image',
          'An IAM user with read access to the bucket, with its access key stored in instance user data',
          'A bucket policy that allows read access to anyone who knows the bucket name',
        ],
        why: 'A role attached through an instance profile gives every instance temporary credentials that AWS delivers and rotates automatically, so nothing long-lived is stored and new instances need no setup. An access key in an image or in user data is a long-lived credential that anyone with access to the instance can copy, and it must be rotated by hand. Opening the bucket to everyone removes access control altogether.',
      },
      {
        key: 'on-premises-server',
        difficulty: 3,
        question:
          'A batch server in a company data center must upload files to Amazon S3 every hour. The server already has an X.509 certificate from the company’s certificate authority. The security policy requires temporary AWS credentials and no stored access keys. Which design fits best?',
        correct:
          'IAM Roles Anywhere, so the server exchanges its certificate for temporary credentials of an IAM role',
        wrong: [
          'An IAM user for the server, with an access key that a scheduled job rotates every 90 days',
          'An EC2 instance profile, assigned to the on-premises server by its hostname',
          'The root user access key, restricted to the data center’s public IP address range',
        ],
        why: 'IAM Roles Anywhere lets a workload outside AWS present a certificate from a trusted certificate authority and receive temporary credentials for an IAM role, which satisfies both requirements. A rotated access key is still a stored long-lived key. Instance profiles deliver credentials only to EC2 instances, not to servers elsewhere, and a root access key is the most dangerous credential an account can have.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-access-design-human-users',
    2,
    'For each practice, ask whether it shortens the life of a credential, adds a second factor, or removes access nobody uses.',
    [
      {
        key: 'iam-user-hygiene',
        question:
          'A small company has one AWS account and, for now, must keep a handful of IAM users for its administrators. Which practices make those users more secure?',
        right: [
          'Require MFA for each IAM user that can sign in to the console',
          'Remove access keys and permissions that last accessed information shows are unused',
        ],
        wrong: [
          'Let the administrators share one IAM user so that fewer credentials exist',
          'Attach `AdministratorAccess` directly to every user to avoid permission errors',
          'Disable the account password policy so that users can keep memorable passwords',
        ],
        why: 'Where IAM users are unavoidable, MFA protects the sign-in and regular review removes keys and permissions that are not used, which shrinks what a stolen credential can do. A shared user hides who did what and cannot be revoked for one person. Granting full administrator access to everyone ignores least privilege, and weakening the password policy makes passwords easier to guess.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-authorization-model',
    3,
    'Permissions that follow a job function belong on something that many identities share, so a person changing teams is one membership change.',
    [
      {
        key: 'job-functions',
        question:
          'A company with one AWS account has 45 IAM users in three job functions: developers, database administrators and auditors. People change teams often. Which authorization model takes the least effort to keep correct?',
        correct:
          'One IAM group per job function with customer managed policies attached, and users added to groups',
        wrong: [
          'An inline policy on each IAM user, copied from a colleague in the same job function',
          'One IAM user per job function, with the password shared by the people in that function',
          'One IAM role per person, with each role trusted by that person’s IAM user only',
        ],
        why: 'A group per job function means permissions are written once in managed policies and a team change is a change of group membership. Inline policies copied per user drift apart and must be edited one by one. A shared user removes accountability and cannot be revoked for one person. A role per person multiplies the objects to maintain without making the permissions any easier to manage.',
      },
      {
        key: 'requirements-list',
        difficulty: 4,
        question:
          'A solutions architect receives the requirements below for a single AWS account. Which design satisfies all of them?',
        code: plain(`1. Analysts read objects in the reporting bucket; nothing else.
2. A nightly job on EC2 writes the reports to that bucket.
3. Twice a year an analyst must delete old reports; the action
   must be deliberate and must be traceable to the person.
4. No long-lived credentials for workloads.`),
        correct:
          'An analysts group with a read-only policy, an instance role that can write, and a cleanup role that named analysts may assume',
        wrong: [
          'An analysts group with read and delete permissions, and an IAM user with an access key for the nightly job',
          'An analysts group with a read-only policy, an instance role that can write, and a shared IAM user for cleanup',
          'A bucket policy that allows read, write and delete to the whole account, and an instance role for the job',
        ],
        why: 'Read-only access through a group covers the daily need, an instance role gives the job temporary credentials, and a separate role that analysts must assume makes deletion a deliberate step that CloudTrail records under the person’s session. Standing delete permission misses requirement 3 and an access key misses requirement 4. A shared cleanup user is not traceable to a person. Allowing everything to the account ignores least privilege.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-identity-or-resource-policy',
    3,
    'An identity policy travels with the caller; a resource policy stays with the resource and can name callers the account does not own, including AWS services.',
    [
      {
        key: 'service-invokes-function',
        question:
          'An S3 bucket must invoke an AWS Lambda function whenever an object is created. Both are in the same account. What grants Amazon S3 the permission to invoke the function?',
        correct:
          'A resource-based policy on the function that allows the S3 service principal to invoke it',
        wrong: [
          'An identity-based policy attached to the bucket that allows `lambda:InvokeFunction`',
          'The function’s execution role, with a policy that allows `s3:GetObject` on the bucket',
          'An IAM group that contains the bucket and has permission to invoke the function',
        ],
        why: 'An AWS service that calls a resource on its own is not an IAM identity in the account, so the permission is written on the resource: the function’s resource-based policy names the S3 service principal. A bucket is not an identity and cannot carry an identity-based policy or join a group. The execution role controls what the function may do after it starts, not who may start it.',
      },
      {
        key: 'copy-between-accounts',
        difficulty: 4,
        question:
          'A data pipeline role in account A must copy objects from a bucket in account B into a bucket in account A in a single operation. The pipeline team may not manage anything in account B, whose owner is willing to add one policy. Which design works?',
        correct:
          'A bucket policy in account B that allows the pipeline role to read, plus S3 permissions in the role’s own policy',
        wrong: [
          'A role in account B that the pipeline assumes for the copy, with read access to the bucket in account B only',
          'An IAM user in account B for the pipeline, with the user’s access key stored in the pipeline’s configuration',
          'A bucket policy in account A that allows the pipeline role to read the bucket that belongs to account B',
        ],
        why: 'With a resource-based policy the caller keeps its own identity, so the pipeline role can read from account B and write to account A in one operation. After assuming a role in account B the pipeline would hold only that role’s permissions and could not write to its own bucket. An IAM user in account B is a long-lived credential in another team’s account. A policy on a bucket in account A cannot grant access to a bucket it is not attached to.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-explicit-deny',
    3,
    'Collect every policy that applies to the request. One matching deny anywhere decides the result, whatever the allows say.',
    [
      {
        key: 'admin-and-bucket-deny',
        question:
          'An IAM user has the `AdministratorAccess` managed policy. The bucket policy below is attached to a bucket in the same account. The user requests an object from a laptop on the public internet. What is the result?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Deny",
    "Principal": "*",
    "Action": "s3:*",
    "Resource": [
      "arn:aws:s3:::ledger-archive",
      "arn:aws:s3:::ledger-archive/*"
    ],
    "Condition": {
      "StringNotEquals": { "aws:SourceVpce": "vpce-0a1b2c3d4e5f67890" }
    }
  }]
}`),
        correct: 'Denied, because an explicit deny overrides the allow in the identity policy',
        wrong: [
          'Allowed, because administrator permissions take precedence over a bucket policy',
          'Allowed, because the bucket policy contains no statement with an allow effect',
          'Denied, because a bucket policy must list each user that may read the bucket',
        ],
        why: 'The request does not arrive through the named VPC endpoint, so the deny statement matches, and an explicit deny in any applicable policy overrides every allow. Administrator permissions are only an allow and do not outrank a deny. The missing allow in the bucket policy would not matter by itself, because within one account an allow in the identity policy is enough when nothing denies the request.',
      },
      {
        key: 'two-policies-one-user',
        difficulty: 4,
        question:
          'A developer belongs to two IAM groups. The policies of the groups are summarized below. The developer tries to terminate an EC2 instance tagged `env=prod` and then one tagged `env=dev`. What happens?',
        code: plain(`Group "builders"
  Allow  ec2:*                      on all resources

Group "prod-safety"
  Deny   ec2:TerminateInstances     when aws:ResourceTag/env = "prod"`),
        correct: 'The first request is denied and the second request is allowed',
        wrong: [
          'Both requests are allowed, because the allow covers every EC2 action',
          'Both requests are denied, because a deny on an action removes it entirely',
          'The first request is allowed and the second request is denied',
        ],
        why: 'A user’s effective identity permissions are all policies from all of its groups evaluated together. The deny statement matches only when the instance carries the tag `env=prod`, so it overrides the allow for that instance and for nothing else. The dev instance does not match the condition, so only the allow applies. A deny with a condition does not remove the action for resources outside the condition.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-cross-account-evaluation',
    4,
    'Inside one account either side may grant the access. Across accounts, ask whether each account has agreed to it.',
    [
      {
        key: 'bucket-allows-role-without-policy',
        question:
          'A bucket in account 111122223333 has the policy below. The role `report-reader` in account 444455556666 has no policies attached. The role tries to read an object in the bucket. What is the result, and why?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::444455556666:role/report-reader" },
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::quarterly-figures/*"
  }]
}`),
        correct:
          'Denied: across accounts the role also needs an allow in a policy of its own account',
        wrong: [
          'Allowed: a resource-based policy that names the role is sufficient everywhere',
          'Denied: a bucket policy cannot name a principal from a different account',
          'Allowed: a role with no policies inherits the permissions of its account',
        ],
        why: 'When the caller and the resource are in different accounts, both sides must allow the request: the resource policy in the bucket’s account and an identity-based policy in the caller’s account. Within a single account the bucket policy alone would have been enough. Bucket policies can name principals from other accounts, and a role never inherits permissions from its account; with no policy it can do nothing.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-permissions-boundary',
    3,
    'A boundary is a ceiling, not a grant. What an identity can do is what its own policies allow and the ceiling also allows.',
    [
      {
        key: 'effective-permissions',
        question:
          'An IAM role has an identity-based policy that allows all Amazon S3 and all Amazon DynamoDB actions. Its permissions boundary allows all Amazon S3 and all Amazon SQS actions. Which actions can the role perform?',
        correct: 'Amazon S3 actions only, because both the policy and the boundary allow them',
        wrong: [
          'Amazon S3, DynamoDB and SQS actions, because the boundary adds its permissions',
          'Amazon S3 and SQS actions, because the boundary replaces the identity policy',
          'Amazon S3 and DynamoDB actions, because a boundary applies to IAM users only',
        ],
        why: 'A permissions boundary sets the maximum that identity-based policies can grant, and it grants nothing itself. The effective permissions are the intersection: S3 is in both, DynamoDB is outside the boundary, and SQS is in the boundary but was never granted. Boundaries can be set on IAM roles as well as on IAM users.',
      },
      {
        key: 'delegate-role-creation',
        difficulty: 5,
        question:
          'Developers must create IAM roles for their own Lambda functions without waiting for the security team. The roles must never be able to change IAM or read the `payroll-data` bucket, even if a developer attaches `AdministratorAccess` to a role. Everything is in one account. Which design meets the requirements with the least ongoing effort for the security team?',
        correct:
          'Allow developers to create roles only when a security-owned permissions boundary is attached to each role',
        wrong: [
          'Allow developers to create roles freely, and review the new roles each week with IAM Access Analyzer',
          'Allow developers to create roles only from a list of managed policies that the security team approves',
          'Allow developers to create roles freely, and add a deny for developers to the `payroll-data` bucket policy',
        ],
        why: 'A condition that requires a specific permissions boundary on every role the developers create caps what any of those roles can do, whatever policies are attached later, and the security team maintains one boundary policy. A weekly review detects a violation only after the role existed. An approved policy list needs constant upkeep and blocks legitimate needs. A bucket policy deny on the developers does not stop the roles they create, and it does nothing about IAM changes.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-abac-tags',
    4,
    'Compare what has to change when project number 21 starts: a new policy, or only tags on the people and the resources.',
    [
      {
        key: 'project-tag-policy',
        question:
          'A company runs 20 projects in one account and starts new ones every month. Engineers may start and stop only the EC2 instances of their own project. The policy below is attached to a single role that all engineers use, and each engineer’s session carries a `project` tag. Why does this design scale better than one policy per project?',
        code: json(`{
  "Effect": "Allow",
  "Action": ["ec2:StartInstances", "ec2:StopInstances"],
  "Resource": "arn:aws:ec2:*:123456789012:instance/*",
  "Condition": {
    "StringEquals": {
      "aws:ResourceTag/project": "\${aws:PrincipalTag/project}"
    }
  }
}`),
        correct:
          'A new project needs only tags on its instances and its engineers, not a new or edited policy',
        wrong: [
          'A tag condition is evaluated before explicit denies, so access checks are faster',
          'A policy with a tag condition is exempt from the size limits of managed policies',
          'A new project is picked up because AWS tags instances with the launching user’s project',
        ],
        why: 'The policy compares the tag on the resource with the tag on the principal, so the same statement serves every project, present and future: onboarding a project is a matter of tagging. Explicit denies are always evaluated and win. Policies with conditions have the same size limits. AWS does not add a project tag by itself, which is why such a design also controls who may set or change the tag.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-access-design-abac-safeguards',
    5,
    'If a tag decides access, then whoever can write that tag decides access. Look for the options that close that door and nothing else.',
    [
      {
        key: 'protect-the-tags',
        question:
          'A company grants access to Amazon RDS instances by comparing the `team` tag on the instance with the `team` tag on the caller’s role. An audit finds that an engineer could gain access to another team’s database. The design must stay tag-based and must not need a policy per team. Which changes close the gap?',
        right: [
          'Deny `rds:AddTagsToResource` and `rds:RemoveTagsFromResource` on the `team` tag key for the engineers',
          'Allow creating an instance only when the request tags it with the caller’s own `team` value',
        ],
        wrong: [
          'Replace the tag condition with one statement per team that lists the instance ARNs',
          'Add each engineer’s IAM user name to the `team` tag of the instances they may use',
          'Require MFA for every RDS action, so that tag changes are made by a signed-in person',
          'Move the `team` tag from the instances to the DB subnet group that the instances share',
        ],
        why: 'In attribute-based access control the tags are part of the permission, so engineers must not be able to change the deciding tag on existing instances, and new instances must be created with the caller’s own value. Listing ARNs per team abandons the tag-based design. User names in a tag do not match a team comparison. MFA proves who is acting but an authorized engineer could still retag. A tag on the subnet group is not evaluated for the instance.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-access-design-least-privilege-tools',
    3,
    'Least privilege needs evidence of what is actually used. Which features produce that evidence or turn it into a policy?',
    [
      {
        key: 'right-size-a-role',
        question:
          'An application role was created a year ago with broad permissions. A solutions architect must reduce it to what the application really uses, with the least guesswork. Which IAM features help?',
        right: [
          'IAM Access Analyzer policy generation, which drafts a policy from the role’s CloudTrail activity',
          'Last accessed information, which shows the services and actions the role has used and when',
        ],
        wrong: [
          'The IAM credential report, which lists the API actions each role has been denied',
          'An IAM password policy, which expires the permissions that a role has not used',
          'AWS Artifact, which publishes the recommended permissions for each AWS service',
        ],
        why: 'Policy generation in IAM Access Analyzer reads the role’s logged activity and proposes a fine-grained policy, and last accessed information shows which granted permissions were never exercised. The credential report covers the state of user credentials such as passwords, keys and MFA, not denied actions. A password policy governs passwords only. AWS Artifact provides compliance reports and agreements, not permission recommendations.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-access-design-resource-policy-conditions',
    4,
    'Two separate requirements: who the caller belongs to, and how the request travels. Each maps to one global condition key.',
    [
      {
        key: 'org-and-tls',
        question:
          'A central bucket holds build artifacts that roles in every account of the company’s AWS organization must read. Accounts are added weekly. The bucket must reject callers outside the organization and any request that is not encrypted in transit. Which elements belong in the bucket policy to meet this with the least maintenance?',
        right: [
          'An allow for any principal with a condition on `aws:PrincipalOrgID` equal to the organization ID',
          'A deny for all principals when `aws:SecureTransport` is `false`',
        ],
        wrong: [
          'An allow that lists the account ID of every member account as a principal',
          'A deny for all principals when `aws:MultiFactorAuthPresent` is `false`',
          'An allow for any principal with a condition on `aws:RequestedRegion` equal to the bucket’s Region',
          'A deny for all principals when `aws:SourceVpce` is not the build account’s VPC endpoint',
        ],
        why: 'The `aws:PrincipalOrgID` condition admits callers from every account in the organization, including accounts created later, without editing the policy, and denying requests where `aws:SecureTransport` is false rejects plain HTTP. A list of account IDs must be edited every week. Workload roles do not sign in with MFA, so that deny would block them. The requested Region says nothing about who is calling, and one VPC endpoint would shut out the other accounts.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-mfa-condition',
    3,
    'The requirement is about how the person authenticated, not about who the person is. Which policy element can express that?',
    [
      {
        key: 'sensitive-actions',
        question:
          'Operators in an IAM group may stop and terminate EC2 instances. The security team requires that these two actions succeed only when the operator signed in with MFA, while read-only actions stay available without it. Which change implements this?',
        correct:
          'Add a statement that denies the two actions when `aws:MultiFactorAuthPresent` is not true',
        wrong: [
          'Add a password policy that forces operators to change their password every 30 days',
          'Move the two actions to a second IAM group and add operators to both groups',
          'Add a permissions boundary to the group that allows only the read-only actions',
        ],
        why: 'A condition on `aws:MultiFactorAuthPresent` ties the sensitive actions to a session that was authenticated with MFA, and leaves the other actions untouched. A password policy changes how often passwords rotate, not how a session was authenticated. Splitting the actions into another group changes nothing while operators are members of both. Permissions boundaries cannot be attached to groups, and this one would block the actions even with MFA.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-regions',
    2,
    'Decide first whether the thing in question is a global object or one that lives in a Region.',
    [
      {
        key: 'iam-is-global',
        question:
          'A company runs a workload in one Region and adds a second Region for disaster recovery. The EC2 instances in both Regions need the same permissions. What must be done with the IAM role that the instances use?',
        correct: 'Nothing: IAM roles are global, so the same role can be used in both Regions',
        wrong: [
          'Copy the role to the second Region, because IAM roles are created per Region',
          'Create a second AWS account, because a role is bound to one Region per account',
          'Recreate the role in each Availability Zone that the instances will run in',
        ],
        why: 'IAM is a global service: users, groups, roles and policies exist once per account and are valid in every Region and Availability Zone. There is nothing to copy for the second Region. What can be made Region-specific is the permission itself, for example with a condition on the Region of the request or with resource ARNs that contain a Region.',
      },
      {
        key: 'limit-to-regions',
        difficulty: 4,
        question:
          'A regulation requires that a team’s roles create resources only in `eu-central-1` and `eu-west-1`. The roles must keep working with global services such as IAM and Amazon CloudFront. All roles are in one account and share a managed policy. Which statement, added to that policy, meets the requirement?',
        code: json(`{
  "Effect": "Deny",
  "NotAction": ["iam:*", "cloudfront:*", "route53:*", "support:*"],
  "Resource": "*",
  "Condition": {
    "StringNotEquals": {
      "aws:RequestedRegion": ["eu-central-1", "eu-west-1"]
    }
  }
}`),
        correct:
          'The statement shown: it denies Regional actions outside the two Regions and leaves the listed global services alone',
        wrong: [
          'The statement shown with `Action` in place of `NotAction`: it denies only the listed global services outside the two Regions',
          'An allow statement for all actions with the same condition on `aws:RequestedRegion`, with no deny statement at all',
          'The statement shown with `aws:SourceIp` in place of `aws:RequestedRegion`, listing the two Regions as values',
        ],
        why: 'The deny applies to every action except those of the listed global services whenever the request targets another Region, so Regional resources can be created only in the two Regions and global services keep working. With `Action` the deny would hit only the global services. An allow with a Region condition does not stop other allows in the roles’ policies from permitting other Regions. `aws:SourceIp` describes the caller’s network address, not the Region of the request.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-access-design-service-to-resource',
    4,
    'The sender is an AWS service, not one of your roles. Which policy can name a service, and how do you say which of its resources may send?',
    [
      {
        key: 'topic-to-queue',
        question:
          'An Amazon SQS queue must receive messages from one Amazon SNS topic in the same account and from nothing else. Which design grants exactly that?',
        correct:
          'A queue policy that allows the SNS service principal to send, with a condition that `aws:SourceArn` is the topic',
        wrong: [
          'A queue policy that allows the SNS service principal to send, with no condition on the source',
          'An identity-based policy on the topic that allows `sqs:SendMessage` to the queue',
          'A queue policy that allows every principal in the account to send to the queue',
        ],
        why: 'The queue’s resource policy is where a service principal receives permission, and the `aws:SourceArn` condition narrows it to the one topic. Without the condition, any SNS topic in any account could deliver to the queue through the service. A topic is not an identity and cannot hold an identity-based policy. Allowing the whole account lets every role and user send, which is far more than the requirement.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-access-design-contractor-access',
    5,
    'Check each option against all three constraints: how the access ends, what it can reach, and what happens if someone edits the policies later.',
    [
      {
        key: 'time-boxed-and-capped',
        question:
          'Three contractors need to work in one AWS account for two months. They may manage AWS Lambda functions and read one S3 bucket. The project lead, who is not a security specialist, will adjust their policies during the project, and nothing the lead does may ever let the contractors change IAM or reach other buckets. Access must be traceable to each person. Which design elements meet these constraints?',
        right: [
          'One IAM identity per contractor with MFA, placed in a group that carries the project policy',
          'A permissions boundary on each contractor identity that excludes IAM actions and all other buckets',
        ],
        wrong: [
          'One shared IAM user for the three contractors, with its password rotated at the end of the project',
          'An explicit allow for IAM read actions in the group policy, so that contractors can see their limits',
          'A bucket policy on the permitted bucket that allows the contractors, with no identity policy at all',
          'An inline policy per contractor that the project lead copies and edits whenever the work changes',
        ],
        why: 'Individual identities with MFA make every action traceable, and a group keeps the working permissions in one place for the lead to adjust. The permissions boundary caps what any identity policy can grant, so a later edit by the lead cannot open IAM or other buckets. A shared user is not traceable. An allow for IAM read actions adds access and caps nothing. A bucket policy alone gives no Lambda access, and copied inline policies drift and have no ceiling.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsa-multi-account-security (1.1: multiple accounts, SCPs, Control Tower,
// STS and cross-account roles, IAM Identity Center, directory federation)
// ---------------------------------------------------------------------------

const multiAccountSecurity: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-multi-account-security-scp-nature',
    1,
    'A guardrail marks the edge of the road; it does not drive the car. Ask what still has to exist inside the account.',
    [
      {
        key: 'what-an-scp-does',
        question:
          'What does a service control policy (SCP) in AWS Organizations do for the accounts it applies to?',
        correct:
          'It limits the maximum permissions that IAM users and roles in those accounts can have',
        wrong: [
          'It grants a baseline set of permissions to every IAM user and role in those accounts',
          'It encrypts the API calls that IAM users and roles in those accounts send to AWS',
          'It records every action that IAM users and roles in those accounts perform',
        ],
        why: 'An SCP is a guardrail: it defines the most that identities in the affected member accounts can be allowed to do, and it never grants anything. Permissions still come from identity-based and resource-based policies inside the accounts. SCPs have nothing to do with encryption in transit, and recording activity is the job of AWS CloudTrail.',
      },
      {
        key: 'allowed-by-scp-only',
        difficulty: 2,
        question:
          'A new member account has only the default `FullAWSAccess` SCP. An administrator creates an IAM user in the account and attaches no policies to it. What can the user do?',
        correct: 'Nothing, because an SCP allows actions without granting them to anyone',
        wrong: [
          'Everything, because `FullAWSAccess` gives full access to all identities in the account',
          'Read-only actions, because an SCP grants a safe default until a policy is attached',
          'Everything except IAM actions, because SCPs never apply to the IAM service',
        ],
        why: 'The `FullAWSAccess` SCP means that the organization does not restrict the account; it does not hand out permissions. A user needs an identity-based policy (or a resource-based policy that names it) to do anything, and the effective permissions are what those policies allow and the SCPs also allow. SCPs can restrict IAM actions like any others.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-scp-management-account',
    3,
    'Find the one account in an organization that the guardrails never reach, and ask what that means for where workloads should run.',
    [
      {
        key: 'workload-in-management',
        question:
          'A company attaches an SCP to the root of its organization that denies launching resources outside two approved Regions. An audit later finds EC2 instances in a third Region. They were launched by an administrator in the management account, where a legacy workload still runs. Which change makes the guardrail effective for that workload?',
        correct:
          'Move the workload to a member account, because SCPs do not restrict the management account',
        wrong: [
          'Attach the same SCP directly to the management account in addition to the root',
          'Replace the deny statement with an allow statement that lists the two Regions',
          'Detach `FullAWSAccess` from the root so that the deny statement takes effect',
        ],
        why: 'SCPs affect only member accounts; users and roles in the management account are never restricted by them, wherever the SCP is attached. That is one reason to keep workloads out of the management account. Attaching the SCP to the management account directly changes nothing, an allow list has the same blind spot, and removing `FullAWSAccess` would block the member accounts without touching the management account.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-scp-inheritance',
    4,
    'Walk from the root down to the account. The action must survive every level, and a deny at any level ends the walk.',
    [
      {
        key: 'deny-above-allow-below',
        question:
          'An organization has the structure below. A role with `AdministratorAccess` in account `orders-prod` tries to delete a VPC flow log. What is the result?',
        code: plain(`Root                      SCPs: FullAWSAccess
└─ OU Workloads           SCPs: FullAWSAccess,
   │                            DenyFlowLogChanges (Deny ec2:DeleteFlowLogs)
   └─ OU Production       SCPs: FullAWSAccess
      └─ account orders-prod   SCPs: FullAWSAccess`),
        correct:
          'Denied, because a deny in an SCP on a parent OU applies to every account below it',
        wrong: [
          'Allowed, because the SCP attached closest to the account takes precedence',
          'Allowed, because `AdministratorAccess` in the account overrides organization policies',
          'Denied, because `FullAWSAccess` may be attached at only one level of the hierarchy',
        ],
        why: 'An account is subject to the SCPs of every level above it. The deny on the Workloads OU is inherited by the Production OU and its accounts, and no policy lower down, whether an SCP or an IAM policy, can undo an explicit deny. There is no closest-wins rule, and attaching `FullAWSAccess` at every level is the normal starting point, not an error.',
      },
      {
        key: 'allow-list-ou',
        difficulty: 3,
        question:
          'A security team replaces `FullAWSAccess` on the Sandbox OU with an SCP that allows only Amazon S3 and Amazon EC2 actions. The root still has `FullAWSAccess`. An account administrator in a sandbox account tries to create an Amazon DynamoDB table. What happens?',
        correct: 'The request is denied, because the OU level no longer allows DynamoDB actions',
        wrong: [
          'The request is allowed, because the root of the organization allows all actions',
          'The request is allowed, because an account administrator is exempt from SCPs',
          'The request is denied, because DynamoDB cannot be used in member accounts',
        ],
        why: 'For an action to be available in an account it must be allowed by the SCPs at every level: the root, each OU on the path and the account. With an allow list on the Sandbox OU, anything not listed is implicitly denied there, whatever the root allows. Administrators in member accounts are bound by SCPs like every other identity in the account.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-multi-account-security-guardrail-design',
    4,
    'The people to be constrained are administrators of their own accounts. Which controls sit where an account administrator cannot remove them, and act before the damage?',
    [
      {
        key: 'protect-trail-and-membership',
        question:
          'A company has 70 member accounts whose teams hold administrator access. Two rules must hold in every member account, including future ones: nobody may stop or delete the CloudTrail trail, and no account may leave the organization. The rules must be preventive and need the least maintenance. Which design elements meet this?',
        right: [
          'An SCP attached to the OUs that denies `cloudtrail:StopLogging` and `cloudtrail:DeleteTrail`',
          'An SCP attached to the OUs that denies `organizations:LeaveOrganization`',
        ],
        wrong: [
          'An IAM policy with the same deny statements, attached to every administrator role in each account',
          'An AWS Config rule in each account that reports when the trail is no longer logging',
          'A permissions boundary on every role, deployed to each account by the account’s own team',
          'An SCP attached to the OUs that allows `cloudtrail:StartLogging` for every principal',
        ],
        why: 'SCPs are set from the organization, apply to every identity in the member accounts under the OU including accounts added later, and cannot be removed by an account administrator. IAM policies and permissions boundaries inside the accounts can be detached by those same administrators and must be rolled out per account. A Config rule detects the problem after it happened. An SCP allow statement grants nothing and prevents nothing.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-member-root',
    3,
    'IAM policies cannot be attached to a root user, so the control has to come from outside the member account.',
    [
      {
        key: 'remove-root-credentials',
        question:
          'An organization has 60 member accounts. Each has a root user with a password that somebody must store, and MFA devices that must be tracked. The security team wants to eliminate the risk of member-account root sign-in with the least ongoing effort. What should a solutions architect recommend?',
        correct:
          'Centralize root access in the organization and remove the root user credentials from the member accounts',
        wrong: [
          'Attach an IAM policy that denies all actions to the root user of each member account',
          'Rotate the 60 root passwords every month and keep them in a shared spreadsheet',
          'Create an access key for each root user so that the passwords can be deleted',
        ],
        why: 'With centralized root access management, the organization can remove root passwords, access keys and MFA devices from member accounts, so there is nothing left to steal or to track, and the rare root-only tasks are performed centrally through short privileged sessions. IAM policies cannot be attached to a root user. Rotating 60 passwords keeps the credentials and the effort. Root access keys are the credential to avoid above all.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-control-tower',
    2,
    'The company wants the multi-account baseline built for it according to best practices, not a list of services to assemble by hand.',
    [
      {
        key: 'landing-zone',
        question:
          'A company is starting on AWS and expects 30 accounts within a year. It wants a multi-account environment with a baseline of governance rules, standardized account creation and single sign-on, set up with the least operational effort. Which service should it use?',
        correct: 'AWS Control Tower, which sets up a landing zone on top of AWS Organizations',
        wrong: [
          'AWS Config, which creates accounts and applies preventive rules to them',
          'AWS Resource Access Manager, which builds a baseline account structure',
          'AWS Artifact, which deploys governance rules from compliance reports',
        ],
        why: 'AWS Control Tower orchestrates AWS Organizations, IAM Identity Center and other services to build a landing zone: a governed multi-account environment with a library of controls and a standard way to create accounts. AWS Config evaluates resource configurations but does not create accounts. AWS RAM shares resources between accounts. AWS Artifact offers compliance documents for download and deploys nothing.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-multi-account-security-control-types',
    3,
    'One kind of control stops the action, another reports what already exists. Match each to a mechanism that can do that job.',
    [
      {
        key: 'preventive-or-detective',
        question:
          'A governance team plans its AWS Control Tower controls. Which statements about the kinds of controls are correct?',
        right: [
          'A preventive control blocks a disallowed action, for example through a service control policy',
          'A detective control reports resources that violate a rule, through an AWS Config rule',
        ],
        wrong: [
          'A detective control blocks a disallowed action before the API call completes',
          'A preventive control scans existing resources once a day and lists the violations',
          'A preventive control grants the permissions that teams need to stay compliant',
        ],
        why: 'Preventive controls stop an action from happening and rest on organization policies such as service control policies; detective controls find resources that do not comply and rest on AWS Config rules. A detective control cannot block a call, it reports afterward. A preventive control does not scan what already exists, and because it is built on policies that only limit, it never grants permissions.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-account-vending',
    2,
    'The need is a repeatable way to create accounts that are already inside the governed environment when they are handed over.',
    [
      {
        key: 'standard-new-accounts',
        question:
          'A platform team that uses AWS Control Tower receives several requests a week for new AWS accounts. Each account must arrive enrolled in the landing zone with the standard controls already applied. Which feature provides this with the least manual work?',
        correct: 'Account Factory, which provisions new accounts from a standard template',
        wrong: [
          'IAM Access Analyzer, which generates new accounts from access activity',
          'AWS Resource Access Manager, which shares one account among the teams',
          'An organization trail, which records a template for every new account',
        ],
        why: 'Account Factory is the Control Tower feature for provisioning accounts in a standard, pre-approved configuration, so each new account is enrolled and governed from the start. IAM Access Analyzer reports on access and drafts policies. AWS RAM shares resources such as subnets, not accounts. An organization trail logs API activity across the organization and provisions nothing.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-cross-account-role',
    2,
    'Two questions decide a role assumption: does the role trust the caller’s account, and does the caller’s account allow the caller to ask?',
    [
      {
        key: 'operate-another-account',
        question:
          'Engineers who sign in to a tooling account must occasionally restart services in a production account. The company does not want a second set of credentials for them. Which design provides the access?',
        correct:
          'A role in the production account that trusts the tooling account, which the engineers assume when needed',
        wrong: [
          'An IAM user for each engineer in the production account, with a separate password and access key',
          'A copy of the engineers’ access keys, stored in a parameter in the production account',
          'An SCP on the production account that allows the engineers’ restart actions',
        ],
        why: 'A cross-account role gives the engineers temporary credentials from AWS STS for exactly the permissions of the role, with no additional long-lived credentials to manage. Separate IAM users in production are the second set of credentials the company wants to avoid. Copying access keys spreads long-lived secrets. An SCP can only limit permissions in an account; it cannot give access to anyone.',
      },
      {
        key: 'trust-policy-account-principal',
        difficulty: 4,
        question:
          'The role `prod-operator` in account 999988887777 has the trust policy below. In account 111122223333, the user `dana` has a policy that allows `sts:AssumeRole` on that role, and the user `eli` has no policies. Who can assume the role?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::111122223333:root" },
    "Action": "sts:AssumeRole",
    "Condition": { "Bool": { "aws:MultiFactorAuthPresent": "true" } }
  }]
}`),
        correct: 'Only `dana`, and only from a session that was authenticated with MFA',
        wrong: [
          'Both users, because the trust policy names their whole account as the principal',
          'Only the root user of account 111122223333, because the principal ends in `root`',
          'Neither user, because a trust policy must list each IAM user by its own ARN',
        ],
        why: 'An account principal in a trust policy delegates the decision to that account: the role can be assumed by identities there that their own account has allowed to call `sts:AssumeRole` on it. `dana` has that permission and `eli` does not. The condition adds that the caller must have signed in with MFA. The `:root` suffix denotes the account as a whole, not just its root user, and listing users one by one is possible but not required.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-third-party-access',
    4,
    'The vendor serves many customers from one AWS account. What stops another of its customers from pointing the vendor at your role?',
    [
      {
        key: 'external-id',
        question:
          'A company subscribes to a monitoring product that runs in the vendor’s AWS account and needs read access to the company’s CloudWatch metrics. The vendor serves thousands of customers from that account. Which design gives the vendor access most securely?',
        correct:
          'A role that trusts the vendor’s account and requires an external ID that is unique to the company',
        wrong: [
          'A role that trusts the vendor’s account, with no further condition in the trust policy',
          'An IAM user with read access, whose access key is entered in the vendor’s console',
          'A role that trusts every AWS account, restricted to read-only CloudWatch actions',
        ],
        why: 'A cross-account role gives the vendor temporary credentials, and the external ID condition makes sure the vendor assumes the role only when acting for this company, which prevents the confused deputy problem where another customer tricks the vendor into using the role. Without the condition that protection is missing. An access key is a long-lived secret held by a third party. A role that anyone can assume exposes the metrics to every AWS customer.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-identity-center',
    2,
    'Count how many places a person’s access would have to be created, changed and removed in each design.',
    [
      {
        key: 'workforce-many-accounts',
        question:
          'A company has 300 employees and 40 AWS accounts in one organization. Employees should sign in once and choose from the accounts and roles assigned to them. Which design needs the least administration?',
        correct: 'AWS IAM Identity Center with permission sets assigned to groups for each account',
        wrong: [
          'An IAM user for every employee in each of the accounts that the employee needs',
          'One IAM user per account, with the credentials shared by the team that owns the account',
          'An Amazon Cognito user pool per account, with a group for each kind of access',
        ],
        why: 'IAM Identity Center gives the workforce one sign-in and a portal of assigned accounts, and permission sets define the access once and are provisioned as roles in each account. IAM users per employee and account multiply credentials and offboarding work. Shared users remove accountability. Amazon Cognito user pools are for the users of applications, not for workforce access to AWS accounts.',
      },
      {
        key: 'existing-identity-provider',
        difficulty: 4,
        question:
          'A company manages its 2,000 employees and their groups in a third-party identity provider (IdP) that supports SAML 2.0 and SCIM. It has 55 AWS accounts in one organization. Access to AWS must follow group membership in the IdP, leavers must lose access without extra steps, and operational effort must be minimal. Which design fits best?',
        correct:
          'Connect the IdP to IAM Identity Center as its identity source and assign permission sets to the synchronized groups',
        wrong: [
          'Configure the IdP as a SAML provider in each of the 55 accounts and create matching roles in every account',
          'Recreate the users in the Identity Center directory and ask employees to keep both passwords in step',
          'Create IAM users in each account from a nightly export of the IdP’s user list',
        ],
        why: 'With the external IdP as the identity source, people authenticate where they already do, groups are provisioned automatically, and one set of permission sets covers all accounts; disabling a person in the IdP ends their access. Federating the IdP with IAM in every account also works but means 55 provider configurations and role sets to operate. A second directory duplicates identities and passwords, and exported IAM users are long-lived credentials that lag behind leavers.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-direct-federation',
    3,
    'IAM Identity Center earns its keep across many accounts. Check how many accounts there are and who or what is signing in.',
    [
      {
        key: 'pipeline-outside-aws',
        question:
          'A build pipeline runs on a hosted CI/CD platform outside AWS and deploys to one AWS account. The platform can issue a signed OpenID Connect (OIDC) token for each pipeline run. The security team forbids stored access keys. Which design gives the pipeline access?',
        correct:
          'An OIDC identity provider in IAM and a role that the pipeline assumes with its token through AWS STS',
        wrong: [
          'A user in IAM Identity Center for the pipeline, with a permission set for the deployment',
          'An IAM user for the pipeline, with its access key stored as an encrypted pipeline variable',
          'An Amazon Cognito user pool in which each pipeline run signs up as a new user',
        ],
        why: 'A workload with an OIDC token federates directly with IAM: the account trusts the platform as an identity provider, and each run exchanges its token for temporary credentials of a role. IAM Identity Center is for workforce users who sign in interactively, not for machine identities. A stored access key is exactly what the security team forbids, and a Cognito user pool is a directory for the users of an application.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-directory-federation',
    3,
    'The identities already exist in a directory. The design question is how AWS gets to use them without creating a second copy of the people.',
    [
      {
        key: 'active-directory-workforce',
        question:
          'A company keeps all employees in an on-premises Microsoft Active Directory and has 25 AWS accounts in one organization. Employees must reach the AWS accounts with their existing directory credentials, and no separate AWS passwords may be issued. Which design meets this with the least effort?',
        correct:
          'IAM Identity Center with Active Directory as the identity source, and permission sets assigned to directory groups',
        wrong: [
          'IAM users named after the directory accounts, with passwords the employees set themselves',
          'An Amazon Cognito identity pool that maps each employee to an IAM user in every account',
          'A cross-account role in each account that trusts the on-premises domain controllers by IP address',
        ],
        why: 'IAM Identity Center can use Active Directory, connected through AWS Directory Service, as its identity source, so employees sign in with the credentials they already have and receive roles in the accounts through permission sets. IAM users would be a second set of passwords. Cognito identity pools serve application users. A role trust policy names AWS principals or identity providers; it cannot trust servers by address.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-multi-account-security-directory-constraints',
    5,
    'Two constraints narrow the choice: where the directory data may live, and whether AWS access should hang on groups or on individuals.',
    [
      {
        key: 'no-directory-data-in-cloud',
        question:
          'A bank keeps its workforce in an on-premises Active Directory and connects to AWS over AWS Direct Connect. Compliance rules say that directory data may not be stored or replicated in the cloud. Employees must use their directory credentials to reach 30 AWS accounts, and access must follow directory group membership. Which design elements meet all of these requirements?',
        right: [
          'AD Connector as the link from IAM Identity Center to the on-premises directory',
          'Permission sets in IAM Identity Center that are assigned to the directory’s groups',
        ],
        wrong: [
          'AWS Managed Microsoft AD with a trust to the on-premises forest as the identity source',
          'Simple AD populated by a nightly import of the on-premises users and groups',
          'IAM users in each account that are created from the directory by a scheduled script',
          'Permission sets in IAM Identity Center that are assigned to each employee individually',
        ],
        why: 'AD Connector is a proxy that forwards sign-in requests to the on-premises directory and keeps no copy of it in AWS, which satisfies the residency rule, and assigning permission sets to directory groups makes access follow membership. AWS Managed Microsoft AD is a real directory running in AWS, so directory data would live in the cloud. Simple AD and scripted IAM users both create copies of the identities. Individual assignments ignore the group requirement.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-directory-service',
    1,
    'One option is a real Microsoft directory operated for you, one is a pass-through to the directory you already run, and one is a small standalone directory.',
    [
      {
        key: 'which-option-is-real-ad',
        question:
          'Which AWS Directory Service option runs an actual Microsoft Active Directory that AWS operates for the customer?',
        correct: 'AWS Managed Microsoft AD',
        wrong: ['AD Connector', 'Simple AD', 'Amazon Cognito user pools'],
        why: 'AWS Managed Microsoft AD is Microsoft Active Directory run as a managed service. AD Connector is a proxy that sends requests to an existing on-premises directory and holds no directory of its own. Simple AD is a standalone, Active Directory compatible directory for basic needs. Amazon Cognito user pools are a sign-in directory for application users and are not part of AWS Directory Service.',
      },
      {
        key: 'trust-with-on-premises',
        difficulty: 3,
        question:
          'A company moves Windows applications to Amazon EC2. The instances must join a domain in AWS that keeps working if the network link to the data center fails, and users from the on-premises forest must be able to sign in to the applications through a trust relationship. Which option should the architect choose?',
        correct: 'AWS Managed Microsoft AD, with a trust to the on-premises Active Directory',
        wrong: [
          'AD Connector, pointed at the on-premises domain controllers',
          'Simple AD, with a trust to the on-premises Active Directory',
          'IAM Identity Center, with its built-in directory as the domain',
        ],
        why: 'AWS Managed Microsoft AD is a full directory in AWS, so the domain keeps working without the data center, and it supports trust relationships with an on-premises forest. AD Connector only forwards requests, so it stops working when the link is down. Simple AD does not support trusts with other domains. The Identity Center directory holds workforce users for AWS access and is not a domain that Windows instances can join.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-resource-sharing',
    3,
    'The resource should exist once, in the account of the team that owns it, and still be usable from other accounts.',
    [
      {
        key: 'shared-subnets',
        question:
          'A network team owns one VPC in a central account. Application teams in 12 other accounts of the same organization must launch their instances into subnets of that VPC, while the network team alone keeps control of routing and the subnets themselves. Which design meets this with the least operational overhead?',
        correct:
          'Share the subnets with the application accounts through AWS Resource Access Manager',
        wrong: [
          'Create a VPC in every application account and peer each one with the central VPC',
          'Create IAM users for the application teams in the central account',
          'Copy the subnets to the application accounts with an AWS Config conformance pack',
        ],
        why: 'AWS RAM lets the owner account share subnets so that other accounts create their own resources in them, while the owner keeps control of the VPC, its subnets and route tables. A VPC per account with peering is 12 more networks to operate and is not the same VPC. IAM users in the central account would put the teams’ resources and credentials into the network account. AWS Config evaluates configurations and cannot copy subnets.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-multi-account-security-organization-sharing',
    4,
    'Look for the options that make a share follow the organization’s structure instead of a list that somebody has to keep up to date.',
    [
      {
        key: 'transit-gateway-for-all',
        question:
          'A central network account owns a transit gateway that every account in one OU must be able to attach its VPCs to. Accounts join the OU every week. The network team wants no per-account steps and no invitations to accept. Which actions achieve this?',
        right: [
          'Enable sharing with AWS Organizations in AWS Resource Access Manager',
          'Create a resource share for the transit gateway with the OU as its principal',
        ],
        wrong: [
          'Create a resource share that lists the account IDs that exist today',
          'Attach an SCP to the OU that allows the transit gateway actions',
          'Create a transit gateway in each account and peer it with the central one',
          'Add each new account’s root user to an IAM group in the network account',
        ],
        why: 'When sharing with AWS Organizations is enabled, a resource share can name an OU, accounts in the OU get access without accepting an invitation, and accounts that join later are covered automatically. A list of account IDs must be edited every week. An SCP does not share a resource or grant anything. A transit gateway per account is far more to operate, and a root user cannot be a member of an IAM group, least of all in another account.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-ou-design',
    3,
    'Accounts that need the same guardrails belong together, whoever their manager is.',
    [
      {
        key: 'group-by-controls',
        question:
          'A company has 50 accounts. Production accounts need strict guardrails, development accounts need lighter ones, and sandbox accounts must be limited to a few services. Departments reorganize often. How should the organizational units (OUs) be structured so that guardrails are easy to apply and stay stable?',
        correct: 'By function and environment, such as Production, Development and Sandbox OUs',
        wrong: [
          'By the company’s reporting lines, with one OU for each department head',
          'By AWS Region, with one OU for each Region in which an account has resources',
          'By cost center, with all accounts of a cost center under the management account',
        ],
        why: 'SCPs attach to OUs, so accounts should be grouped by the controls they need: an OU per environment or function gets one policy set and a new account inherits it by being placed there. Reporting lines change with every reorganization and do not match control needs. An account often spans Regions, and an account sits in exactly one OU. Cost centers are better expressed with tags, and accounts are not placed under the management account.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-multi-account-security-ou-exceptions',
    5,
    'Scope the guardrail to the accounts that need it, and carve the exception out of the deny itself, because nothing below a deny can add permissions back.',
    [
      {
        key: 'region-limit-with-responders',
        question:
          'The accounts in the Sandbox OU may use only two Regions. The security team’s `incident-response` role, which exists in every account, must stay able to act in any Region. Accounts in other OUs must not be affected, and no per-account policy maintenance is acceptable. Which design elements meet all of these constraints?',
        right: [
          'An SCP attached to the Sandbox OU that denies requests when `aws:RequestedRegion` is not one of the two Regions',
          'A condition in that deny statement that excludes principals whose `aws:PrincipalArn` matches the `incident-response` role',
        ],
        wrong: [
          'The same deny SCP attached to the root of the organization, so that new OUs inherit it',
          'A second SCP on the Sandbox OU that allows all actions in all Regions for the `incident-response` role',
          'An identity-based policy on the `incident-response` role in each account that allows every Region',
          'A permissions boundary with the Region condition on every role, managed by each sandbox account’s owner',
        ],
        why: 'A Region deny attached to the Sandbox OU limits exactly those accounts, and the exception must be part of the deny condition, so that the statement does not match the response role. Attaching the SCP to the root would restrict every OU. An allow in another SCP or in an identity policy cannot override an explicit deny. Boundaries managed by each account’s owner mean per-account maintenance and can be removed by those owners.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-multi-account-security-central-logging',
    4,
    'An audit record is trustworthy only if the people being audited cannot switch it off or edit it. Where must the trail and its storage be controlled from?',
    [
      {
        key: 'organization-trail',
        question:
          'Auditors require a complete record of API activity for all 80 accounts of an organization. Account administrators must not be able to stop the recording or alter the logs, and new accounts must be covered automatically. Which design elements meet these requirements with the least operational effort?',
        right: [
          'An organization trail in AWS CloudTrail that logs all accounts of the organization',
          'An S3 bucket in a dedicated log archive account, with access limited to the audit team',
        ],
        wrong: [
          'A separate trail created by each account’s administrator in that account',
          'An S3 bucket for the logs in each member account, owned by the account’s team',
          'An AWS Config aggregator that collects the API calls made in every account',
          'An IAM group in each account whose members promise not to change the trail',
        ],
        why: 'An organization trail is created once, covers every account including new ones, and cannot be changed or deleted by member accounts. Delivering to a bucket in a dedicated log archive account keeps the logs out of reach of the teams being audited. Per-account trails and buckets depend on 80 administrators and can be altered by them. A Config aggregator collects resource configuration and compliance data, not API activity, and a promise is not a control.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-delegated-administration',
    3,
    'The management account should be used as little as possible. Which mechanism lets another account run an organization-wide service?',
    [
      {
        key: 'security-tooling-account',
        question:
          'A security team must manage Amazon GuardDuty for all accounts of an organization. Company policy says that only a handful of people may ever sign in to the management account, and the security team is not among them. Which design follows AWS best practices?',
        correct:
          'Register a security tooling member account as the delegated administrator for the service',
        wrong: [
          'Give the security team IAM users in the management account that are limited to the service',
          'Move the security team’s workloads into the management account, next to the organization',
          'Enable the service separately in each account and let each team manage its own findings',
        ],
        why: 'A delegated administrator is a member account that manages a supported service for the whole organization, so the security team works from its own account and the management account stays closed. Adding users or workloads to the management account widens access to the one account that SCPs cannot restrict. Per-account management gives no central view and relies on every team doing the same thing.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-multi-account-security-effective-permissions',
    5,
    'A role session is governed by the account that owns the role, not by the account the person started in.',
    [
      {
        key: 'assumed-role-under-scp',
        question:
          'An administrator signs in to the management account of an organization and assumes the role `platform-admin` in the member account `analytics-dev`. The role has `AdministratorAccess`. The request to create an Amazon Redshift cluster fails with an access denied error. What explains the result?',
        code: plain(`Root                 SCPs: FullAWSAccess
└─ OU Development    SCPs: AllowListDev
   │                 (Allow: s3:*, ec2:*, lambda:*, iam:*, sts:*, cloudwatch:*)
   └─ account analytics-dev    SCPs: FullAWSAccess

Management account   (not in any OU; holds the administrator's identity)`),
        correct:
          'The session belongs to `analytics-dev`, and the SCPs on its OU do not allow Amazon Redshift',
        wrong: [
          'The session keeps the identity of the management account, which SCPs exempt, so the role’s own policy is the cause',
          'The `FullAWSAccess` SCP on the account overrides the OU, so a missing trust policy is the cause',
          'The SCP on the OU applies only to IAM users, so a permissions boundary on the administrator is the cause',
        ],
        why: 'After assuming the role, the caller acts as a role session of `analytics-dev`, and the SCPs that apply to that account decide the ceiling: the allow list on the Development OU has no Redshift actions, so the request is implicitly denied whatever the role’s policy says. The exemption of the management account covers only its own users and roles. An SCP on the account cannot widen what a parent OU allows, and SCPs apply to roles as well as users.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsa-data-encryption (1.3: encryption at rest with AWS KMS, in transit with
// TLS and ACM, key policies, rotation and renewal, AWS CloudHSM)
// ---------------------------------------------------------------------------

const dataEncryption: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-data-encryption-key-types',
    1,
    'Three kinds of KMS key differ in who owns them and what the customer can see and change. Match the requirement to the least control that still satisfies it.',
    [
      {
        key: 'full-control',
        question:
          'Which kind of AWS KMS key lets a company write the key policy, decide about rotation and schedule the key for deletion?',
        correct: 'A customer managed key',
        wrong: ['An AWS managed key', 'An AWS owned key', 'An S3 managed key (SSE-S3)'],
        why: 'A customer managed key is created, owned and administered by the customer: its key policy, rotation, state and deletion are all under the customer’s control. An AWS managed key lives in the account but is administered by the service that uses it. An AWS owned key is outside the account and invisible to the customer, and SSE-S3 keys are handled entirely by Amazon S3.',
      },
      {
        key: 'visibility-without-management',
        difficulty: 3,
        question:
          'A team must encrypt a new data store at rest. Auditors want to see each use of the key in AWS CloudTrail, but the team wants no key administration and no monthly charge for the key itself. The data is never shared with other accounts. Which key type fits best?',
        correct: 'An AWS managed key for the service',
        wrong: [
          'An AWS owned key of the service',
          'A customer managed key with automatic rotation',
          'A customer managed key with imported key material',
        ],
        why: 'An AWS managed key sits in the customer’s account, so its use appears in CloudTrail, while AWS administers and rotates it and charges no monthly key fee. An AWS owned key is not visible to the customer, so its use cannot be audited. Customer managed keys give the visibility but add a monthly fee and administration that the team does not want, and imported key material adds more work still.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-encryption-customer-managed-required',
    4,
    'For each requirement ask whether it needs the customer to change something about the key. If the service-run key already does it, a customer managed key is not forced.',
    [
      {
        key: 'which-requirements-force-it',
        question:
          'An architect reviews requirements for encrypted Amazon EBS snapshots and must decide where the default AWS managed key is not enough. Which requirements can only be met with a customer managed key?',
        right: [
          'The key policy must name exactly which roles may use the key',
          'The encrypted snapshots must be shared with a partner’s AWS account',
        ],
        wrong: [
          'The key material must be rotated every year without manual work',
          'Every use of the key must be recorded in AWS CloudTrail',
          'The key material must be protected by validated hardware security modules',
          'The snapshots must be encrypted without changes to the application',
        ],
        why: 'Only a customer managed key has a key policy that the customer can edit, which is needed both to restrict use to chosen roles and to let another account use the key for shared snapshots. An AWS managed key is already rotated every year, its use is logged in CloudTrail, its key material is protected by the same KMS hardware security modules, and encryption with it is transparent to applications.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-envelope',
    2,
    'Think about what travels to AWS KMS when a service encrypts a very large object: the data, or something much smaller.',
    [
      {
        key: 'why-data-keys',
        question:
          'A service encrypts multi-gigabyte files under a KMS key. Which description of envelope encryption explains how this works?',
        correct:
          'The file is encrypted with a data key, and the KMS key encrypts only that data key',
        wrong: [
          'The file is sent to AWS KMS in parts, and the KMS key encrypts every part',
          'The file is encrypted twice with the KMS key, once in each Availability Zone',
          'The file is encrypted with the KMS key after it is exported to the service',
        ],
        why: 'In envelope encryption a unique data key encrypts the data locally, and the KMS key encrypts the small data key, which is stored next to the data. To decrypt, the service asks AWS KMS to decrypt the data key. Large data is never sent to AWS KMS, whose own encrypt operation accepts only a few kilobytes, and the key material of a KMS key never leaves the service in plaintext.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-key-policy',
    3,
    'Read each statement for two things: who it names, and whether its actions manage the key or use the key.',
    [
      {
        key: 'administer-or-use',
        question:
          'A customer managed key has the key policy statements summarized below. The role `key-admins` has no other KMS permissions. What can a person using the role `key-admins` do?',
        code: plain(`Statement "Administration"
  Principal: role/key-admins
  Actions:   kms:Create*, kms:Describe*, kms:Enable*, kms:Disable*,
             kms:Put*, kms:Update*, kms:ScheduleKeyDeletion

Statement "Use"
  Principal: role/ledger-app
  Actions:   kms:Encrypt, kms:Decrypt, kms:GenerateDataKey*`),
        correct: 'Manage the key, such as disabling it, but not decrypt data with it',
        wrong: [
          'Manage the key and decrypt data, because administration includes use',
          'Decrypt data but not manage the key, because use is listed last',
          'Nothing, because a key policy cannot name a role as a principal',
        ],
        why: 'The policy separates duties: the administration statement contains management actions only, and the cryptographic actions are granted to the application role alone. So a key administrator can disable the key or schedule its deletion but cannot read the protected data. One caution belongs with this design: someone who may change the key policy could grant themselves use, so that permission is given to few people and watched.',
      },
      {
        key: 'iam-policy-without-key-policy',
        difficulty: 4,
        question:
          'A customer managed key in account 123456789012 has the complete key policy below. The role `report-job` in the same account has an IAM policy that allows `kms:Decrypt` on this key. The role’s decrypt request is denied. Which change fixes this while keeping access decisions in IAM policies?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "Admins",
    "Effect": "Allow",
    "Principal": { "AWS": "arn:aws:iam::123456789012:role/key-admins" },
    "Action": ["kms:Describe*", "kms:Put*", "kms:Enable*", "kms:Disable*"],
    "Resource": "*"
  }]
}`),
        correct:
          'Add a key policy statement that allows the account principal, which lets IAM policies grant access to the key',
        wrong: [
          'Attach the `AdministratorAccess` managed policy to the role in addition to its current policy',
          'Add the key’s ARN to the `Resource` element of the role’s trust policy',
          'Enable automatic rotation, so that the key policy is regenerated with default statements',
        ],
        why: 'A KMS key policy does not give the account any access automatically. IAM policies can allow use of a key only if the key policy contains the statement that allows the account principal; this policy lacks it, so the role’s IAM allow has no effect. More IAM permissions do not help for the same reason. A trust policy says who may assume a role, and rotation changes key material, never the key policy.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-cross-account-key',
    4,
    'Reading an encrypted object takes two permissions: one for the object and one for the key. List who has granted what, and look for the gap.',
    [
      {
        key: 'bucket-allows-key-does-not',
        question:
          'Objects in a bucket in account A are encrypted with a customer managed key in account A. An analytics role in account B must read them. The state is summarized below, and the role’s read requests fail with an access denied error. What is missing?',
        code: plain(`Account A
  Bucket policy : allows s3:GetObject to the analytics role (account B)
  Key policy    : allows the account A principal and the key-admins role

Account B
  Role policy   : allows s3:GetObject on the bucket
                  allows kms:Decrypt on the key in account A`),
        correct: 'A key policy statement in account A that allows account B or its role to decrypt',
        wrong: [
          'A bucket policy statement in account B that allows the role to read the bucket',
          'An AWS managed key in account B that has the same alias as the key in account A',
          'A second statement in the role policy that allows `kms:Encrypt` on the key',
        ],
        why: 'Cross-account use of a KMS key needs both sides: the key policy in the owning account must allow the external account or role, and an IAM policy in the external account must allow the action. Here the IAM side exists but the key policy names only account A. A bucket policy belongs to the bucket’s own account, keys with equal aliases are still different keys, and reading objects needs decrypt, not encrypt.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-encryption-key-policy-design',
    5,
    'Three constraints: who administers, who uses, and through which door the use must come. Choose the options that enforce them in the key policy itself.',
    [
      {
        key: 'separation-and-service-scope',
        question:
          'A customer managed key protects payroll objects in Amazon S3. Requirements: the security team administers the key but must not be able to read payroll data; the `payroll-app` role may use the key only through Amazon S3, never by calling AWS KMS directly; no other principal in the account may use the key, even with broad IAM permissions. Which key policy elements meet all of these requirements?',
        right: [
          'A statement that gives the security team’s role management actions only, with no cryptographic actions',
          'A statement that allows `payroll-app` the cryptographic actions with a `kms:ViaService` condition for Amazon S3',
        ],
        wrong: [
          'A statement that allows the account principal all KMS actions, so that IAM policies decide who uses the key',
          'A statement that allows `payroll-app` the cryptographic actions with a condition on `aws:SecureTransport`',
          'A statement that gives the security team’s role all KMS actions, limited by an MFA condition',
          'A statement that allows every principal the cryptographic actions when the request comes from the VPC',
        ],
        why: 'Management actions without cryptographic ones keep the security team from reading data, and the `kms:ViaService` condition limits the application role to requests that Amazon S3 makes on its behalf. Leaving out a statement for the account principal means IAM policies cannot open the key to anyone else. Allowing the account principal would do exactly that. `aws:SecureTransport` is about TLS, not the calling service. All KMS actions for the security team include decrypt, and a network condition admits every principal in the VPC.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-rotation',
    2,
    'First ask whether the schedule is the customer’s to choose for this kind of key, then whether the key type can rotate automatically at all.',
    [
      {
        key: 'yearly-least-effort',
        question:
          'A policy requires that the key material of a symmetric customer managed key changes every year. Applications must not be modified. Which approach needs the least effort?',
        correct: 'Enable automatic key rotation on the existing KMS key',
        wrong: [
          'Create a new KMS key each year and re-encrypt all data under it',
          'Delete the KMS key each year and restore it from an AWS Backup vault',
          'Import new key material each year into the AWS managed key',
        ],
        why: 'Automatic rotation gives a symmetric customer managed key new key material on a schedule while the key keeps its ID, ARN and policies, so applications notice nothing and older data stays readable. Creating new keys and re-encrypting is far more work. A deleted KMS key cannot be restored, and its data becomes unrecoverable. Customers cannot import material into, or otherwise manage, an AWS managed key.',
      },
      {
        key: 'custom-period',
        difficulty: 3,
        question:
          'A regulator requires that the key protecting a company’s Amazon RDS data is rotated every 180 days. The database currently uses the AWS managed key `aws/rds`. Operations must stay as automatic as possible. What should the architect recommend?',
        correct:
          'Use a customer managed key with automatic rotation and a rotation period of 180 days',
        wrong: [
          'Keep the AWS managed key and set its rotation period to 180 days',
          'Keep the AWS managed key and run on-demand rotation twice a year',
          'Use an AWS owned key and ask AWS Support for a 180-day schedule',
        ],
        why: 'Only customer managed keys let the customer choose a rotation period; automatic rotation then repeats without further work. An AWS managed key is rotated by AWS once a year and neither its schedule nor on-demand rotation is available to the customer. AWS owned keys are rotated as the owning service sees fit and offer no customer-specific schedule.',
      },
      {
        key: 'asymmetric-signing-key',
        difficulty: 4,
        question:
          'An application signs documents with an asymmetric KMS key that it refers to through the alias `alias/doc-signing`. Policy requires new key material every year, and the application’s configuration must not change. Which approach meets the requirement?',
        correct:
          'Create a new asymmetric key each year and point the alias at it, keeping the old key for verification',
        wrong: [
          'Enable automatic key rotation on the asymmetric key with a period of one year',
          'Run on-demand rotation on the asymmetric key once a year from a scheduled job',
          'Replicate the asymmetric key to a second Region each year and delete the original',
        ],
        why: 'Asymmetric KMS keys support neither automatic nor on-demand rotation, so rotation is manual: a new key replaces the old one, and because the application uses an alias, repointing the alias is the only change. The old key is kept so that existing signatures can still be verified. A multi-Region replica shares the same key material as its primary, so replicating a key rotates nothing.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-encryption-rotation-effect',
    3,
    'Rotation replaces the key material that is used for new encryption. Ask what happens to the key’s identity and to the older material.',
    [
      {
        key: 'after-automatic-rotation',
        question:
          'Automatic rotation has just given a symmetric customer managed key new key material. Which statements are correct?',
        right: [
          'Data that was encrypted before the rotation can still be decrypted with the same KMS key',
          'The key ID, the key ARN and the key policy are the same as before the rotation',
        ],
        wrong: [
          'All data that the key protects is re-encrypted with the new key material',
          'Applications must switch to a new key ARN before they can encrypt again',
          'The previous key material is deleted once the new material is in use',
        ],
        why: 'A rotated KMS key is the same resource with the same identifiers and policies; AWS KMS keeps the earlier key material and uses it automatically to decrypt older ciphertext, while new encryption uses the current material. Nothing is re-encrypted by rotation, applications need no change, and earlier material is retained for as long as the key exists.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-multi-region',
    4,
    'The ciphertext travels between Regions. Which design lets each Region decrypt it locally, with the Region’s own copy of the same key?',
    [
      {
        key: 'active-active-client-side',
        question:
          'An application runs active-active in two Regions and encrypts records in its own code before storing them in a database that replicates between the Regions. Each Region must decrypt records written in the other without calling AWS KMS in the other Region, including while that Region is unavailable. Which key design meets this?',
        correct: 'A multi-Region KMS key with the primary in one Region and a replica in the other',
        wrong: [
          'A single-Region KMS key that both Regions call through its Regional endpoint',
          'Two single-Region KMS keys, one per Region, that have the same alias name',
          'The AWS managed key of the database service, which exists in both Regions',
        ],
        why: 'Related multi-Region keys share key material and key ID, so ciphertext produced under one can be decrypted under the other locally, with no cross-Region call. A single-Region key makes one Region depend on the other. Two keys with the same alias still hold different key material and cannot read each other’s ciphertext. AWS managed keys are always single-Region keys and cannot be used directly by application code.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-cloudhsm',
    2,
    'Look for the words that describe the hardware: shared and operated by AWS, or dedicated to one customer who controls it.',
    [
      {
        key: 'dedicated-hardware',
        question:
          'A regulation requires that a company’s encryption keys are held in dedicated, single-tenant hardware security modules that the company controls, including the users on them. Which AWS service meets this requirement?',
        correct: 'AWS CloudHSM',
        wrong: ['AWS Key Management Service', 'AWS Certificate Manager', 'AWS Secrets Manager'],
        why: 'AWS CloudHSM provides single-tenant hardware security modules in the customer’s VPC, and the customer controls the keys and the users on the devices. AWS KMS is a managed, multi-tenant service whose hardware is operated by AWS. AWS Certificate Manager issues and renews TLS certificates, and AWS Secrets Manager stores and rotates secrets such as database passwords.',
      },
      {
        key: 'custom-key-store',
        difficulty: 5,
        question:
          'A company must keep the key material for its Amazon S3 and Amazon EBS encryption in single-tenant hardware security modules under its own control. The storage services must keep using their built-in server-side encryption, and applications must not perform any cryptography themselves. Which design meets all of these requirements?',
        correct:
          'A custom key store in AWS KMS backed by an AWS CloudHSM cluster, with KMS keys from that store used by the services',
        wrong: [
          'An AWS CloudHSM cluster that the applications call to encrypt data before writing it to the storage services',
          'Customer managed KMS keys with imported key material that was generated in the company’s data center',
          'Customer managed multi-Region KMS keys whose key policies allow only the company’s security team',
        ],
        why: 'A CloudHSM key store lets AWS KMS keys keep their key material in the company’s own single-tenant CloudHSM cluster, and because they are still KMS keys, S3 and EBS can use them for server-side encryption. Calling CloudHSM from applications meets the hardware rule but moves cryptography into the applications. Imported key material ends up in the shared KMS hardware. A strict key policy on standard keys controls access, not where the key material is held.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-imported-material',
    4,
    'Separate two properties: who generated the key material and can remove it, and which hardware holds it while it is in use.',
    [
      {
        key: 'own-material-with-expiry',
        question:
          'A contract requires that a company generates its encryption key material in its own facility, keeps a copy there, and can make the key unusable in AWS at any moment or on a fixed date. The key must still work with server-side encryption in AWS services, and dedicated hardware in AWS is not required. Which design meets this with the least to operate?',
        correct: 'A customer managed KMS key with imported key material and an expiration time',
        wrong: [
          'A customer managed KMS key with automatic rotation and a short rotation period',
          'An AWS CloudHSM cluster that holds the key material, used directly by applications',
          'An AWS managed key that is scheduled for deletion when the contract ends',
        ],
        why: 'With imported key material the company creates the material itself, keeps the original, can set an expiration and can delete the material from AWS KMS on demand, while the key still integrates with AWS services. Rotation changes material that AWS KMS generates and does not let the company hold or withdraw it. CloudHSM is more to operate than the contract demands and is not used by server-side encryption directly. AWS managed keys cannot be deleted or controlled by the customer.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-s3-default',
    2,
    'The uploading applications cannot be changed, so the setting has to live on the bucket.',
    [
      {
        key: 'kms-without-app-changes',
        question:
          'Applications upload objects to a bucket without specifying any encryption. The security team wants every new object encrypted with a specific customer managed KMS key, without changing the applications. What should the architect configure?',
        correct: 'Default encryption on the bucket, set to SSE-KMS with the customer managed key',
        wrong: [
          'S3 Versioning on the bucket, so that each new version is encrypted with the key',
          'A lifecycle rule on the bucket that transitions objects to an encrypted class',
          'S3 Block Public Access on the bucket, which encrypts objects with the key',
        ],
        why: 'A bucket’s default encryption setting is applied to every new object that arrives without its own encryption instruction; setting it to SSE-KMS with the chosen key needs no application change. Amazon S3 already encrypts every new object with S3 managed keys, but that is not the required key. Versioning keeps earlier versions, lifecycle rules move or expire objects, and Block Public Access controls public access; none of them chooses an encryption key.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-encryption-s3-enforce',
    4,
    'One setting decides what happens when the uploader says nothing; another must stop an uploader who says something else.',
    [
      {
        key: 'only-this-key',
        question:
          'A compliance rule states that every object in a bucket must be encrypted with one specific customer managed KMS key and must be uploaded over TLS. Many teams write to the bucket with their own tools, and some tools set encryption headers themselves. Which measures enforce the rule on the bucket?',
        right: [
          'Default bucket encryption set to SSE-KMS with the required key',
          'Bucket policy statements that deny uploads that name another key or method, and requests where `aws:SecureTransport` is false',
        ],
        wrong: [
          'A bucket policy statement that allows uploads only from principals that have signed in with MFA',
          'An S3 Lifecycle rule that re-encrypts objects with the required key one day after upload',
          'An S3 Bucket Key, which replaces any other key that an upload request names',
          'A key policy on the required key that denies `kms:Decrypt` to the teams’ roles',
        ],
        why: 'Default encryption covers uploads that carry no encryption header, and deny statements in the bucket policy reject uploads that ask for a different key or method and any request sent without TLS. MFA says who signed in, not how the object is encrypted. Lifecycle rules cannot re-encrypt objects. An S3 Bucket Key lowers the number of requests to AWS KMS and does not override a request’s choice of key. Denying decrypt would stop the teams from reading their own data.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-volumes-and-databases',
    2,
    'Check whether the setting acts on new resources only, and what that means for the ones that already exist.',
    [
      {
        key: 'ebs-by-default',
        question:
          'A company wants every new Amazon EBS volume and snapshot copy in its account to be encrypted, even when the person or tool creating it forgets to ask for encryption. The company works in three Regions. What should be configured?',
        correct: 'EBS encryption by default, enabled in each of the three Regions',
        wrong: [
          'EBS encryption by default, enabled once in the Region where IAM is hosted',
          'An S3 bucket policy that denies unencrypted snapshot uploads',
          'An AWS KMS multi-Region key attached to the account as its global default',
        ],
        why: 'Encryption by default is an account setting for a specific Region: once enabled there, new volumes and snapshot copies are encrypted without any request parameter. It must be turned on in every Region the company uses. Snapshots are not objects in a bucket that a customer’s bucket policy governs, and there is no account-wide global default key; multi-Region keys are still used Region by Region.',
      },
      {
        key: 'rds-existing-unencrypted',
        difficulty: 3,
        question:
          'A production Amazon RDS for MySQL instance was created without encryption at rest. A new policy requires encryption with a customer managed key. Which approach achieves this?',
        correct:
          'Copy a snapshot of the instance with encryption enabled, restore it to a new instance and switch the application',
        wrong: [
          'Modify the instance to enable encryption and apply the change in the next maintenance window',
          'Require TLS for all connections to the instance through its parameter group',
          'Attach the customer managed key to the instance’s option group and reboot the instance',
        ],
        why: 'Encryption at rest cannot be switched on for an existing unencrypted RDS instance; the encrypted database must be a new instance, for example one restored from an encrypted copy of a snapshot, to which the application is then pointed. Requiring TLS protects data in transit only. Option groups and parameter groups configure engine features and do not turn storage encryption on.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-encryption-snapshot-sharing',
    4,
    'The other account needs two things to use an encrypted snapshot: the snapshot, and permission to use the key that protects it.',
    [
      {
        key: 'share-with-partner-account',
        question:
          'A company must give a partner’s AWS account access to an encrypted Amazon EBS snapshot. The snapshot is currently encrypted with the default AWS managed key `aws/ebs`, and it must stay encrypted. Which steps make the sharing possible?',
        right: [
          'Have the snapshot protected by a customer managed key instead of the AWS managed key',
          'Allow the partner’s account to use that customer managed key in its key policy',
        ],
        wrong: [
          'Edit the key policy of `aws/ebs` so that it allows the partner’s account',
          'Make the snapshot public, so that the partner can copy it without the key',
          'Export the key material of `aws/ebs` and send it to the partner securely',
          'Remove the encryption from the snapshot before it is shared',
        ],
        why: 'A snapshot under the AWS managed key cannot be shared, because that key’s policy cannot be changed and the key cannot be used by other accounts. With a customer managed key, the key policy can allow the partner’s account, which then needs the shared snapshot and the key. Encrypted snapshots cannot be made public, key material never leaves AWS KMS in plaintext, and encryption cannot be removed from a snapshot.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-acm-purpose',
    1,
    'Encryption in transit rests on certificates. Which service takes over issuing them and keeping them from expiring?',
    [
      {
        key: 'what-acm-does',
        question:
          'What does AWS Certificate Manager (ACM) do in a design that encrypts data in transit?',
        correct:
          'It issues TLS certificates and renews them for the AWS services they are attached to',
        wrong: [
          'It creates the data keys that AWS services use to encrypt objects at rest',
          'It stores database passwords and rotates them on a schedule that you set',
          'It inspects HTTPS requests and blocks those that match attack patterns',
        ],
        why: 'ACM provisions and manages TLS certificates and handles their renewal when they are used with integrated services such as load balancers and Amazon CloudFront, which is what makes HTTPS possible without manual certificate work. Data keys for encryption at rest come from AWS KMS, passwords belong in AWS Secrets Manager, and request inspection is the job of AWS WAF.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-tls-termination',
    3,
    'Follow the connection hop by hop and ask, at each hop, which component holds a certificate and whether it sees the traffic decrypted.',
    [
      {
        key: 'certificates-for-edge-and-origin',
        question:
          'A website uses Amazon CloudFront in front of an Application Load Balancer in `eu-west-1`. Viewers reach it at `www.example.com`, and CloudFront connects to the load balancer at `origin.example.com` over HTTPS. Certificates come from ACM. Where must the certificates be requested?',
        correct:
          'The certificate for CloudFront in `us-east-1`, and the certificate for the load balancer in `eu-west-1`',
        wrong: [
          'One certificate in `eu-west-1` that both CloudFront and the load balancer use',
          'One certificate in `us-east-1` that both CloudFront and the load balancer use',
          'The certificate for CloudFront in `eu-west-1`, and the certificate for the load balancer in `us-east-1`',
        ],
        why: 'ACM certificates are Regional resources. CloudFront takes its viewer certificate from US East (N. Virginia), whatever Regions the rest of the system uses, and a load balancer uses a certificate from its own Region. So two certificates are requested, one in each place; a single certificate in one Region cannot serve both.',
      },
      {
        key: 'no-decryption-at-load-balancer',
        difficulty: 5,
        question:
          'A payments service on Amazon EC2 instances in several Availability Zones must be reachable from the internet over TLS. A compliance rule says that traffic may be decrypted only on the instances themselves, which hold the certificate and private key; no intermediate AWS component may see plaintext. The design must still spread connections across healthy instances. Which design meets the requirements?',
        correct:
          'A Network Load Balancer with a TCP listener on port 443 that passes connections through to the instances',
        wrong: [
          'An Application Load Balancer with an HTTPS listener that re-encrypts traffic to the instances over HTTPS',
          'A Network Load Balancer with a TLS listener and an ACM certificate, forwarding to the instances over TLS',
          'An Amazon CloudFront distribution with an HTTPS-only viewer policy in front of the instances’ public addresses',
        ],
        why: 'A TCP listener on a Network Load Balancer forwards the encrypted connection without decrypting it, so TLS ends on the instances while the load balancer still distributes connections and checks health. An HTTPS listener on an Application Load Balancer and a TLS listener on a Network Load Balancer both terminate TLS, so plaintext exists on the load balancer even if traffic is encrypted again afterward. CloudFront also terminates the viewer’s TLS connection at the edge.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-encryption-edge-to-origin',
    4,
    'There are two connections: viewer to edge, and edge to origin. Each has its own setting, and each must refuse plain HTTP.',
    [
      {
        key: 'both-hops-encrypted',
        question:
          'A company serves an application through Amazon CloudFront with an Application Load Balancer as the origin. An audit requires that data is encrypted in transit on the whole path from the viewer to the load balancer, and that viewers who type an `http://` address still reach the site. Which settings meet this?',
        right: [
          'Viewer protocol policy set to redirect HTTP to HTTPS',
          'Origin protocol policy set to HTTPS only, with an HTTPS listener on the load balancer',
        ],
        wrong: [
          'Viewer protocol policy set to allow both HTTP and HTTPS',
          'Origin protocol policy set to HTTP only, because traffic stays on the AWS network',
          'Origin protocol policy set to match viewer, with an HTTP listener on the load balancer',
          'Default encryption with SSE-KMS on the bucket that stores the CloudFront access logs',
        ],
        why: 'Redirecting HTTP to HTTPS keeps the site reachable for `http://` addresses while every viewer connection ends up encrypted, and HTTPS only toward an HTTPS listener encrypts the second hop. Allowing HTTP leaves viewer traffic unencrypted. HTTP to the origin is unencrypted regardless of whose network carries it. Match viewer needs an HTTPS listener to work for HTTPS viewers. Encrypting the log bucket is encryption at rest and does not affect the path.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-certificate-renewal',
    3,
    'Renewal is automatic only when ACM issued the certificate and can prove control of the domain again without a person.',
    [
      {
        key: 'hands-off-renewal',
        question:
          'A team must put HTTPS on a public Application Load Balancer and wants certificate renewal to need no human action, ever. The company’s DNS is in Amazon Route 53. Which choice achieves this?',
        correct: 'A public certificate requested from ACM and validated through DNS records',
        wrong: [
          'A certificate bought from another authority and imported into ACM',
          'A self-signed certificate created on a server and imported into ACM',
          'A public certificate requested from ACM in a Region other than the load balancer’s',
        ],
        why: 'ACM renews the certificates it issues, and with DNS validation it can confirm control of the domain again without anyone acting, as long as the certificate is in use and the validation record stays in place. Imported certificates, whether bought or self-signed, are never renewed by ACM; someone must import a new one before expiry. A certificate in another Region cannot be attached to the load balancer.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-encryption-certificate-expiry',
    4,
    'Fix the cause where you can, and where a certificate must stay outside managed renewal, make sure its expiry is announced early.',
    [
      {
        key: 'imported-certificate-outage',
        question:
          'An outage occurred because a certificate that had been imported into ACM expired on a load balancer. Some certificates can be replaced; others must remain imported because a partner issues them. Which measures prevent a repeat with the least ongoing effort?',
        right: [
          'Replace the certificates that can change with ACM-issued public certificates that use DNS validation',
          'Route ACM’s certificate expiration events through Amazon EventBridge to alert the owning team',
        ],
        wrong: [
          'Turn on managed renewal in ACM for the certificates that must stay imported',
          'Enable automatic key rotation in AWS KMS for the keys of the imported certificates',
          'Move the imported certificates to `us-east-1`, where ACM renews them centrally',
          'Request a longer validity period from ACM for the certificates that it issues',
        ],
        why: 'Certificates that ACM issues and validates through DNS renew without human action, which removes the cause wherever a replacement is possible. For certificates that must stay imported, ACM cannot renew them, so the design needs an early warning: ACM emits expiration events that EventBridge can turn into alerts. KMS rotation has nothing to do with certificates, no Region renews imported certificates, and the validity of ACM-issued certificates is not the customer’s choice.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-encryption-private-certificates',
    3,
    'Who has to trust the certificate: any browser on the internet, or only the company’s own systems?',
    [
      {
        key: 'internal-services',
        question:
          'Internal microservices call each other over TLS using names such as `billing.corp.internal`, which do not exist in public DNS. The company wants certificates issued and renewed as a managed service, trusted by its own systems only. Which design fits?',
        correct: 'Private certificates issued through ACM from an AWS Private CA',
        wrong: [
          'Public certificates from ACM, validated with DNS records for the internal names',
          'A customer managed KMS key per service, used as the service’s TLS certificate',
          'Public certificates from ACM, validated by email to the service owners',
        ],
        why: 'AWS Private CA is a managed private certificate authority; certificates issued from it identify internal resources and are trusted by the systems that trust the company’s private root. A public certificate requires proof of control over a publicly registered domain, which an internal-only name cannot provide by DNS or by email. A KMS key is not a certificate and cannot identify a server in a TLS handshake.',
      },
    ],
  ),
];

// ---------------------------------------------------------------------------
// awsa-data-protection (1.3: data access and governance, recovery, retention
// and classification, backups and replication, compliance evidence)
// ---------------------------------------------------------------------------

const dataProtection: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-data-protection-versioning',
    1,
    'With versioning on, a write or a delete adds something to the object’s history instead of replacing it.',
    [
      {
        key: 'what-it-protects',
        question: 'What does enabling S3 Versioning on a bucket protect against?',
        correct: 'Accidental overwrites and deletions, because earlier versions are kept',
        wrong: [
          'Public access to objects, because each version has a private address',
          'The loss of a Region, because versions are stored in a second Region',
          'Unencrypted uploads, because each version is encrypted with a new key',
        ],
        why: 'S3 Versioning keeps every version of an object: an overwrite adds a new version, and a delete adds a delete marker while the earlier versions remain and can be restored. It does not change who can reach the objects, it keeps all versions in the same bucket and Region, and encryption is a separate setting.',
      },
      {
        key: 'undo-a-delete',
        difficulty: 2,
        question:
          'An employee deletes an important report from a versioning-enabled bucket with an ordinary delete request. How can the report be made available again with the least effort?',
        correct: 'Remove the delete marker, which makes the previous version current again',
        wrong: [
          'Open a case with AWS Support to restore the object from an internal backup',
          'Suspend versioning on the bucket, which brings deleted objects back',
          'Restore the whole bucket from the most recent S3 Lifecycle snapshot',
        ],
        why: 'In a versioning-enabled bucket an ordinary delete only places a delete marker on top of the object’s versions. Deleting that marker makes the latest real version current again. AWS Support does not restore customer objects, suspending versioning changes how future writes behave and restores nothing, and S3 Lifecycle moves and expires objects; it does not take snapshots.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-mfa-delete',
    3,
    'The requirement adds a second factor to one specific, destructive operation; it does not set a retention period.',
    [
      {
        key: 'second-factor-for-purge',
        question:
          'A finance bucket has S3 Versioning enabled. Administrators must remain able to permanently delete object versions, but company policy requires an additional authentication factor from the bucket owner for each such deletion and for any change to the versioning state. No fixed retention period applies. Which feature meets this?',
        correct: 'MFA delete on the bucket',
        wrong: [
          'S3 Block Public Access on the bucket',
          'A bucket policy that denies requests without TLS',
          'Cross-Region Replication to a second bucket',
        ],
        why: 'MFA delete requires a valid MFA code to permanently delete an object version or to change the versioning state of the bucket, which is exactly the stated policy. Block Public Access is about public exposure, a TLS condition is about encryption in transit, and replication creates a copy elsewhere without making deletion in the source any harder.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-object-lock',
    3,
    'Three tools: a mode that nobody can override, a mode that a few privileged people can, and a hold with no end date. Which words in the requirement pick one?',
    [
      {
        key: 'nobody-can-delete',
        question:
          'A regulator requires that trade records in Amazon S3 cannot be overwritten or deleted by anyone, including the account’s root user, until seven years after they were written. Which configuration meets this?',
        correct: 'S3 Object Lock in compliance mode with a seven-year retention period',
        wrong: [
          'S3 Object Lock in governance mode with a seven-year retention period',
          'S3 Versioning with MFA delete enabled by the bucket owner',
          'A bucket policy that denies `s3:DeleteObject` to every principal',
        ],
        why: 'In compliance mode a protected object version cannot be overwritten or deleted by any user, including the root user, and its retention period cannot be shortened. Governance mode can be bypassed by principals with a special permission. MFA delete still allows deletion with the second factor. A bucket policy can be changed by an administrator, so it does not bind everyone.',
      },
      {
        key: 'privileged-exception',
        difficulty: 4,
        question:
          'A research organization must protect datasets in Amazon S3 from deletion for two years. Ordinary users and applications must be unable to delete them, but the data stewards, a small group with their own role, must be able to remove a dataset earlier when a participant withdraws consent. Which design meets both needs?',
        correct:
          'Object Lock in governance mode, with the permission to bypass governance retention granted only to the stewards’ role',
        wrong: [
          'Object Lock in compliance mode, with the retention period shortened by the stewards when consent is withdrawn',
          'Object Lock in compliance mode, with a legal hold that the stewards remove when consent is withdrawn',
          'S3 Versioning alone, with delete permissions removed from all roles other than the stewards’ role',
        ],
        why: 'Governance mode blocks deletion for everyone except principals that hold the bypass permission, so the stewards’ role can make the exception and nobody else can. In compliance mode nobody can shorten the retention or delete the version early, and removing a legal hold does not lift a compliance retention period. Versioning with IAM permissions alone is not a lock: an administrator can change the permissions at any time.',
      },
      {
        key: 'open-ended-hold',
        question:
          'A company is party to a lawsuit and must preserve a set of documents in Amazon S3 until the case is closed. Nobody knows when that will be. The documents sit in a bucket with S3 Object Lock enabled. What should be applied to them?',
        correct: 'A legal hold, which stays in place until it is explicitly removed',
        wrong: [
          'A governance-mode retention period of one year, renewed if the case continues',
          'A lifecycle rule that expires the documents on the day the case is closed',
          'A compliance-mode retention period set to the maximum, shortened when the case closes',
        ],
        why: 'A legal hold protects an object version from deletion without any end date and remains until someone with the right permission removes it, which suits an open-ended obligation. A fixed period must be guessed and renewed, with a gap if someone forgets. A lifecycle rule deletes; it does not protect. A compliance-mode period can never be shortened, so the documents would stay locked long after the case.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-protection-worm-design',
    5,
    'Split the requirement in two: what makes the records immutable, and what moves and finally removes them without a person. Check that the two can work on the same bucket.',
    [
      {
        key: 'immutable-then-expire',
        question:
          'Audit records in Amazon S3 must be immutable for seven years, even against the root user. They are rarely read after 90 days, so storage cost should fall after that, and they must be removed automatically once the seven years have passed. Which design elements meet all of these requirements?',
        right: [
          'Object Lock with a default retention of seven years in compliance mode on the bucket',
          'A lifecycle rule that moves objects to an archive storage class after 90 days and expires them after seven years',
        ],
        wrong: [
          'Object Lock with a default retention of seven years in governance mode, and the bypass permission denied in IAM',
          'MFA delete on the bucket, combined with a lifecycle rule that expires objects after seven years',
          'A bucket policy that denies all delete actions, removed by an administrator after seven years',
          'Cross-Region Replication to a second bucket, with the source objects deleted after 90 days',
        ],
        why: 'Compliance mode makes each version immutable for the period, even for the root user, and a lock stays with the object through storage class transitions, so a lifecycle rule can lower the cost and remove the objects when the retention has ended. Governance mode depends on IAM settings that an administrator can change. MFA delete cannot be combined with lifecycle configurations and still permits deletion. A bucket policy can be edited, and a replica does not make either copy immutable.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-block-public-access',
    2,
    'The goal is a setting above the individual bucket, so that one careless policy cannot expose data.',
    [
      {
        key: 'account-wide',
        question:
          'A company wants a guarantee that no S3 bucket in an account can be made public, whatever bucket policy or ACL a team applies later. Which setting provides this with the least effort?',
        correct: 'S3 Block Public Access, enabled at the account level',
        wrong: [
          'S3 Versioning, enabled on every bucket in the account',
          'Default encryption with SSE-KMS, enabled on every bucket',
          'S3 Object Lock in governance mode, enabled on every bucket',
        ],
        why: 'Block Public Access at the account level overrides any bucket policy or ACL that would grant public access, for all current and future buckets in the account, with one setting. Versioning keeps older versions, encryption protects data at rest, and Object Lock prevents deletion; none of them stops a bucket policy from allowing anonymous reads.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-protection-public-content',
    4,
    'Public readers need the content, not the bucket. Ask which design serves them while the bucket itself stays closed.',
    [
      {
        key: 'one-public-site-many-private-buckets',
        question:
          'An account holds 200 buckets with internal data and one bucket with images for a public website. The security team wants the strongest protection against accidental exposure of the internal buckets, and the images must remain readable by anyone on the internet. Which design elements achieve both?',
        right: [
          'Keep S3 Block Public Access enabled at the account level for all buckets',
          'Serve the images through Amazon CloudFront, which reads the bucket with origin access control',
        ],
        wrong: [
          'Disable Block Public Access for the account and enable it on each internal bucket',
          'Add a bucket policy to the image bucket that allows `s3:GetObject` to every principal',
          'Enable ACLs on the image bucket and set each image object to public-read',
          'Move the images to an internal bucket and share presigned URLs on the website',
        ],
        why: 'With CloudFront reading a private bucket through origin access control, the images are public at the distribution while no bucket is, so Block Public Access can stay on for the whole account. Turning the account setting off leaves protection to 200 separate settings, where one mistake exposes data. A public bucket policy or public ACLs are blocked by the account setting and are the exposure to avoid. Presigned URLs expire and are meant for individual, time-limited access.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-replication',
    3,
    'Replication rules look forward: ask what they copy from the moment they exist, and what they need on both buckets.',
    [
      {
        key: 'copy-in-second-region',
        question:
          'A compliance rule requires that every new object in a bucket is also stored automatically in a second AWS Region hundreds of kilometers away, without any custom code. Which configuration meets the requirement?',
        correct: 'Cross-Region Replication, with S3 Versioning enabled on both buckets',
        wrong: [
          'Same-Region Replication, with S3 Versioning enabled on both buckets',
          'Cross-Region Replication, with S3 Versioning enabled on the source only',
          'A lifecycle rule that transitions objects to a storage class in the second Region',
        ],
        why: 'Cross-Region Replication copies new objects asynchronously to a bucket in another Region, and replication requires versioning on both the source and the destination bucket. Same-Region Replication keeps the copy in the same Region. Lifecycle transitions change the storage class of an object within its bucket; storage classes do not belong to other Regions.',
      },
      {
        key: 'existing-objects',
        difficulty: 4,
        question:
          'A bucket already holds five million objects when a Cross-Region Replication rule is added. A week later an auditor finds that only objects written after the rule was created exist in the destination. The whole bucket must be present there, with the least custom work. What should the architect do?',
        correct: 'Run S3 Batch Replication to replicate the objects that existed before the rule',
        wrong: [
          'Disable and re-enable the replication rule, which restarts it from the first object',
          'Enable S3 Replication Time Control, which replicates the backlog within minutes',
          'Suspend and re-enable versioning on the source, which marks all objects as new',
        ],
        why: 'A replication rule applies to objects written after it exists; objects that were already in the bucket are replicated on demand with S3 Batch Replication. Toggling the rule does not reach back to older objects. Replication Time Control gives a predictable replication time for new objects, not for a backlog. Suspending versioning does not rewrite existing objects and would break the replication requirement.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-protection-replication-deletes',
    4,
    'Consider two kinds of delete in a versioned bucket: one that adds a marker, and one that names a version ID. What does replication do with each?',
    [
      {
        key: 'what-reaches-the-replica',
        question:
          'A team replicates a bucket to a second Region so that the replica can serve as protection against malicious deletion. The rule uses the current configuration format and delete marker replication is turned off. Which statements about this setup are correct?',
        right: [
          'A permanent delete of a specific object version in the source is not replicated to the destination',
          'A delete marker that an ordinary delete adds in the source is not copied to the destination',
        ],
        wrong: [
          'Replication keeps working if versioning is suspended on the destination bucket',
          'The bucket policy of the source bucket is replicated to the destination bucket',
          'Objects that existed before the rule was created are replicated in the background',
        ],
        why: 'Deletes that name a version ID are never replicated, and with delete marker replication off, ordinary deletes in the source leave the destination untouched, which is what makes the replica useful against malicious or accidental deletion. Replication requires versioning to be enabled on both buckets. Bucket policies are not replicated, and existing objects are copied only by S3 Batch Replication.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-replication-time',
    3,
    'Ordinary replication is asynchronous with no promised time. The requirement asks for a time that can be shown to an auditor.',
    [
      {
        key: 'predictable-replication',
        question:
          'A company replicates transaction files to another Region. A new compliance requirement says that the company must be able to demonstrate that objects are replicated within 15 minutes, and must be alerted when replication falls behind. Which feature meets this?',
        correct: 'S3 Replication Time Control, with its replication metrics and events',
        wrong: [
          'S3 Transfer Acceleration, with an alarm on upload latency',
          'S3 Batch Replication, scheduled to run every 15 minutes',
          'S3 Versioning, with an alarm on the number of versions',
        ],
        why: 'S3 Replication Time Control is designed to replicate nearly all objects within 15 minutes, backed by a service level agreement, and it comes with metrics and events that show replication progress and delays. Transfer Acceleration speeds uploads from clients to a bucket. Batch Replication is for objects that a live rule did not handle, and versioning says nothing about replication timing.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-lifecycle',
    2,
    'The objects must leave on a schedule without anyone running a job. Which S3 feature acts on the age of an object?',
    [
      {
        key: 'expire-after-a-year',
        question:
          'Application logs in an S3 bucket must be kept for 365 days and then deleted. Nobody should have to run or maintain a cleanup job. What should the architect configure?',
        correct: 'An S3 Lifecycle rule that expires objects 365 days after creation',
        wrong: [
          'An S3 Object Lock legal hold that ends 365 days after creation',
          'A replication rule that removes objects from the source after 365 days',
          'An S3 Versioning setting that keeps each object for 365 days',
        ],
        why: 'A lifecycle rule with an expiration action deletes objects once they reach the stated age, with nothing to operate. A legal hold has no end date and prevents deletion; it never deletes. Replication copies objects and does not remove them from the source, and versioning has no retention setting of its own.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-protection-lifecycle-versions',
    4,
    'Storage in a versioned bucket hides in two places that a listing of current objects does not show. Find the rules that clean up exactly those.',
    [
      {
        key: 'hidden-storage',
        question:
          'A versioning-enabled bucket receives frequent overwrites and large multipart uploads, some of which are abandoned. The team needs a 30-day window to recover an overwritten object, and wants to stop paying for data it will never need. Which lifecycle actions achieve this?',
        right: [
          'Expire noncurrent object versions 30 days after they become noncurrent',
          'Abort incomplete multipart uploads a few days after they were started',
        ],
        wrong: [
          'Expire current object versions 30 days after they were created',
          'Suspend versioning for 30 days each quarter to remove older versions',
          'Transition current object versions to an archive class after one day',
          'Enable MFA delete so that older versions are removed with a code',
        ],
        why: 'Older versions accumulate with every overwrite, and expiring them 30 days after they become noncurrent keeps exactly the recovery window that is needed. Parts of abandoned multipart uploads are stored and billed until they are aborted, which a lifecycle rule can do. Expiring current versions would delete live data. Suspending versioning removes nothing. Archiving current data makes it slow to read, and MFA delete makes removal harder, not automatic.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-aws-backup',
    2,
    'Several services, one policy, no scripts: look for the service whose purpose is to schedule and retain backups centrally.',
    [
      {
        key: 'central-policy',
        question:
          'A company runs Amazon EBS volumes, Amazon RDS databases, Amazon DynamoDB tables and Amazon EFS file systems. It wants one place to define backup schedules and retention, applied automatically to every resource tagged `backup=daily`. Which design needs the least operational effort?',
        correct: 'An AWS Backup plan with a resource assignment based on the tag',
        wrong: [
          'A scheduled AWS Lambda function per service that calls each snapshot API',
          'An S3 Lifecycle rule that copies each resource to a bucket once a day',
          'An AWS Config rule that takes a snapshot when a resource is noncompliant',
        ],
        why: 'AWS Backup centralizes backups across services: a backup plan holds the schedule and retention rules, and a tag-based assignment picks up matching resources, including new ones. Custom functions per service are code to write and maintain. Lifecycle rules act on S3 objects only. AWS Config evaluates configuration and does not perform backups.',
      },
      {
        key: 'second-region-copy',
        difficulty: 3,
        question:
          'A workload’s backups are created by an AWS Backup plan in one Region. The disaster recovery plan now requires that every backup also exists in a second Region. Which change meets the requirement with the least effort?',
        correct:
          'Add a copy action to the backup rule that copies each recovery point to a vault in the second Region',
        wrong: [
          'Create a second backup plan in the second Region that targets the resources in the first Region',
          'Enable S3 Cross-Region Replication on the backup vault that stores the recovery points',
          'Export every recovery point to Amazon S3 with a nightly script, then replicate the bucket',
        ],
        why: 'A backup rule can include a copy action, so each recovery point is copied automatically to a backup vault in another Region. A plan in the second Region cannot back up resources that live in the first. A backup vault is not an S3 bucket that the customer can put replication on, and exporting with scripts adds code and failure points that the built-in copy avoids.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-vault-lock',
    4,
    'Assume the attacker has administrator credentials. Which control still holds when the person deleting the backups is allowed to change IAM?',
    [
      {
        key: 'immutable-backups',
        question:
          'After a ransomware exercise, a company decides that its backups must be impossible to delete or shorten before the end of their 90-day retention, even for an administrator or the root user of the account. Which control meets this?',
        correct: 'AWS Backup Vault Lock in compliance mode on the backup vault',
        wrong: [
          'AWS Backup Vault Lock in governance mode on the backup vault',
          'An IAM policy that denies backup deletion to every role in the account',
          'A vault access policy that an administrator reviews every quarter',
        ],
        why: 'Once a vault lock in compliance mode has passed its grace time it cannot be changed or removed by anyone, so recovery points cannot be deleted before their retention ends, whoever holds the credentials. Governance mode can be removed by users with sufficient IAM permissions. IAM policies and vault access policies can be edited by an administrator, which is exactly the situation the company wants to survive.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-protection-backup-isolation',
    5,
    'Two different disasters: the Region is gone, or the account is in the wrong hands. Each needs the copy to be somewhere the disaster does not reach, and to stay there.',
    [
      {
        key: 'region-and-account',
        question:
          'A company in an AWS organization backs up a production account with AWS Backup. A risk review names two scenarios: the loss of the production Region, and an attacker with administrator access to the production account who deletes every backup there. Recovery must be possible in both. Which design elements address the scenarios?',
        right: [
          'Copy recovery points to a vault in a dedicated backup account, in a different Region',
          'Apply Vault Lock in compliance mode to the vault that receives the copies',
        ],
        wrong: [
          'Copy recovery points to a second vault in the production account, in the same Region',
          'Double the retention period of the recovery points in the production vault',
          'Share the production account’s snapshots with the development account',
          'Add a second backup rule that runs the same backup twice a day',
        ],
        why: 'A copy in another account is out of reach of an administrator of the production account, a different Region survives the loss of the production Region, and a compliance-mode lock on the destination vault keeps the copies from being deleted early there too. A second vault in the same account and Region shares both risks. Longer retention and more frequent backups do not help if the backups themselves are deleted, and sharing a snapshot gives access to it, not an independent copy.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-classification',
    2,
    'The task is to find out what kind of data is inside the objects, not who can reach the bucket or how it is configured.',
    [
      {
        key: 'find-personal-data',
        question:
          'A company has hundreds of S3 buckets and does not know which of them contain personal data such as names and passport numbers. It wants a managed service that discovers and reports this. Which service should it use?',
        correct: 'Amazon Macie',
        wrong: ['Amazon GuardDuty', 'AWS Config', 'AWS Artifact'],
        why: 'Amazon Macie uses machine learning and pattern matching to discover sensitive data, such as personal information, in Amazon S3 and reports where it found it. Amazon GuardDuty detects threats and suspicious activity. AWS Config records and evaluates resource configuration, not object contents. AWS Artifact supplies AWS compliance reports and agreements.',
      },
      {
        key: 'act-on-findings',
        difficulty: 5,
        question:
          'Customers upload documents to an intake bucket. Some contain personal data, and those objects must be moved to a restricted bucket within the hour, without staff reviewing reports. Other objects stay where they are. The solution should use managed services and as little custom code as possible. Which design meets the requirements?',
        correct:
          'Amazon Macie discovery on the intake bucket, with an Amazon EventBridge rule that sends findings to a small function that moves the objects',
        wrong: [
          'Amazon Macie discovery on the intake bucket, with findings exported weekly for the security team to move the objects',
          'An AWS Config rule on the intake bucket that marks the bucket noncompliant and remediates it by moving all objects',
          'A lifecycle rule on the intake bucket that transitions objects with personal data to the restricted bucket',
        ],
        why: 'Macie identifies the objects that contain personal data and publishes its findings as events, so an EventBridge rule can trigger a small function that moves exactly those objects, with no person involved. A weekly manual review misses the one-hour requirement. AWS Config looks at the bucket’s configuration, not at object contents, and would treat every object the same. Lifecycle rules cannot inspect contents and cannot move objects between buckets.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-compliance-evidence',
    1,
    'Decide whose compliance the evidence is about: the provider’s infrastructure, or the resources the company configured itself.',
    [
      {
        key: 'provider-reports',
        question:
          'An auditor asks a company for the SOC report that covers the AWS infrastructure its workloads run on. Where does the company get it?',
        correct: 'AWS Artifact',
        wrong: ['AWS Config', 'Amazon Macie', 'AWS CloudTrail'],
        why: 'AWS Artifact is the self-service portal for AWS compliance reports, such as SOC, PCI and ISO reports, and for agreements with AWS. AWS Config evaluates the company’s own resources, Amazon Macie finds sensitive data in Amazon S3, and AWS CloudTrail records API activity in the company’s accounts; none of them holds the auditor reports about AWS itself.',
      },
      {
        key: 'own-resources',
        difficulty: 3,
        question:
          'A company must show auditors, at any time, whether its own resources follow internal rules such as "every EBS volume is encrypted" across 40 accounts and three Regions, including a history of when a resource fell out of compliance. Which design provides this?',
        correct:
          'AWS Config rules in the accounts, with an aggregator for the organization-wide view',
        wrong: [
          'AWS Artifact reports, downloaded each quarter for every account and Region',
          'Amazon Macie findings, exported from each account to a central bucket',
          'An SCP on the organization root that denies creating unencrypted volumes',
        ],
        why: 'AWS Config records configuration changes, evaluates resources against rules and keeps the compliance history; an aggregator brings the results of all accounts and Regions into one view. AWS Artifact reports describe AWS’s controls, not the company’s resources. Macie classifies data in S3. An SCP can prevent new violations but produces no evidence and says nothing about resources that already exist.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-protection-detect-and-remediate',
    4,
    'Three jobs: notice the drift, fix it without a person, and show the state of the whole organization. Assign each job to something that can do it.',
    [
      {
        key: 'versioning-everywhere',
        question:
          'Company policy says that every S3 bucket must have versioning enabled. Buckets already exist in 25 accounts, and teams create new ones daily. The security team wants violations corrected automatically and one compliance view for all accounts. Which design elements provide this?',
        right: [
          'An AWS Config rule that checks bucket versioning, with automatic remediation through a Systems Manager Automation runbook',
          'An AWS Config aggregator that collects the compliance results of all accounts',
        ],
        wrong: [
          'An SCP that denies creating buckets, attached to the root of the organization',
          'Amazon Macie automated discovery, enabled for every bucket in every account',
          'AWS Artifact agreements, accepted for every account in the organization',
          'CloudTrail data events for all buckets, delivered to a central log bucket',
        ],
        why: 'An AWS Config rule evaluates existing and new buckets, and a remediation action can run a Systems Manager Automation runbook that turns versioning on; the aggregator gives the organization-wide view. Denying bucket creation stops the teams’ work and fixes nothing that exists. Macie classifies object contents. Artifact agreements are legal documents with AWS. CloudTrail data events record object-level API calls and neither evaluate nor correct a bucket setting.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-database-recovery',
    3,
    'Compare how far back the requirement reaches with how long the built-in mechanism keeps its data.',
    [
      {
        key: 'point-in-time',
        question:
          'A faulty deployment at 14:20 corrupted rows in a production Amazon RDS database. Automated backups are enabled with a seven-day retention period. The team wants the data as it was at 14:15, to compare and repair. What should it do?',
        correct: 'Restore the database to 14:15 as a new DB instance with point-in-time recovery',
        wrong: [
          'Roll the existing DB instance back to 14:15 in place with point-in-time recovery',
          'Restore the most recent manual snapshot, which was taken the previous month',
          'Promote a read replica, which holds the data as it was before the deployment',
        ],
        why: 'Automated backups allow a restore to any moment within the retention period, and the restore always creates a new DB instance, which the team can inspect next to the damaged one. There is no in-place rollback. A snapshot from last month loses weeks of data. A read replica applies changes from its source continuously, so the corruption has reached it as well.',
      },
      {
        key: 'seven-year-retention',
        difficulty: 4,
        question:
          'A regulation requires a monthly backup of an Amazon RDS database to be kept for seven years. Daily backups for operational recovery need to be kept for two weeks only. The solution must be automatic and must not keep more data than required. Which design fits best?',
        correct:
          'An AWS Backup plan with a daily rule retained for two weeks and a monthly rule retained for seven years',
        wrong: [
          'RDS automated backups with the retention period raised from two weeks to seven years',
          'RDS automated backups for two weeks, and a calendar reminder to take a manual snapshot each month',
          'A read replica in another Region that is kept running for seven years as the long-term copy',
        ],
        why: 'A backup plan can hold several rules with their own schedule and retention, so daily and monthly backups are created and expired automatically. The retention period of RDS automated backups cannot be set anywhere near seven years; its maximum is counted in days. Manual snapshots do persist until deleted, but a reminder is not automation and nothing would expire them. A replica is a live copy, not a series of monthly backups.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-snapshot-copies',
    3,
    'A snapshot lives in the Region where it was taken. Ask what has to exist in the other Region before the data can be used there.',
    [
      {
        key: 'ebs-policy',
        question:
          'A team needs daily snapshots of its Amazon EBS volumes, kept for 14 days, with a copy of each snapshot in a second Region. It wants no scripts to maintain and uses no other backup tooling. Which service feature provides this?',
        correct: 'An Amazon Data Lifecycle Manager policy with a cross-Region copy rule',
        wrong: [
          'An S3 Lifecycle rule on the bucket in which the snapshots are stored',
          'An EC2 Auto Scaling scheduled action that snapshots each volume',
          'A Recycle Bin retention rule for snapshots in both Regions',
        ],
        why: 'Amazon Data Lifecycle Manager automates the creation, retention and deletion of EBS snapshots on a schedule, and a policy can copy each snapshot to another Region. Snapshots are not kept in a bucket that the customer can attach lifecycle rules to. Scheduled scaling actions change group capacity. Recycle Bin keeps deleted snapshots recoverable for a while; it does not create or copy them.',
      },
      {
        key: 'encrypted-database-snapshot',
        difficulty: 4,
        question:
          'A disaster recovery plan requires copies of an Amazon RDS database’s snapshots in a second Region. The database is encrypted with a customer managed KMS key that exists only in the primary Region. The copy attempts fail. Which change makes the cross-Region copies work?',
        correct: 'Specify a KMS key in the destination Region when the snapshot is copied',
        wrong: [
          'Disable encryption on the snapshot before it is copied to the destination Region',
          'Grant the destination Region permission to call the key in the primary Region',
          'Share the snapshot with the same account so that it appears in the destination Region',
        ],
        why: 'KMS keys are Regional, so an encrypted snapshot that is copied to another Region must be encrypted there with a key of that Region, which is named in the copy request. Encryption cannot be removed from a snapshot. A Region is not a principal that can be given permissions on a key, and sharing is between accounts; it does not move a snapshot to another Region.',
      },
    ],
  ),

  ...selectFamily(
    'awsa-data-protection-access-audit',
    3,
    'Management activity and object activity are logged differently. Which sources record a read of a single object?',
    [
      {
        key: 'who-read-the-object',
        question:
          'A governance rule requires a record of who read or deleted individual objects in a bucket with customer contracts. Which options provide such a record?',
        right: [
          'AWS CloudTrail data events, enabled for the bucket',
          'Amazon S3 server access logging, enabled on the bucket',
        ],
        wrong: [
          'AWS CloudTrail management events, which are logged by default',
          'AWS Config configuration history for the bucket',
          'Amazon Macie sensitive data findings for the bucket',
        ],
        why: 'Object-level operations such as reading and deleting an object are data events, which CloudTrail records only when they are enabled; S3 server access logs also record requests made to the bucket. Management events cover operations on the bucket itself, such as changing its policy. AWS Config tracks configuration changes, and Macie reports what kind of data objects contain, not who accessed them.',
      },
    ],
  ),

  ...scenarioFamily(
    'awsa-data-protection-access-points',
    4,
    'One policy that describes twenty consumers grows without limit. Which feature gives each consumer its own door with its own policy?',
    [
      {
        key: 'shared-data-bucket',
        question:
          'Twenty applications read and write different prefixes of one shared data bucket. The bucket policy has grown so large that every change risks breaking another application, and two applications must only be reachable from inside a VPC. Which design simplifies access management the most?',
        correct:
          'An S3 access point per application, each with its own policy, and VPC-only access points for the two applications',
        wrong: [
          'One bucket per object, each with a bucket policy that names the applications that may read it',
          'A single IAM role shared by all applications, with the bucket policy reduced to that one role',
          'A public bucket with object names that are hard to guess, and prefixes documented per application',
        ],
        why: 'S3 access points give each application its own named entry to the bucket with a separate, small policy, and an access point can be restricted to requests from a VPC, so a change for one application cannot affect another. A bucket per object is unmanageable. A shared role gives every application the union of all permissions, which breaks least privilege. Obscure names are not access control.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const securityAccessQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsa-access-design': accessDesign,
  'awsa-multi-account-security': multiAccountSecurity,
  'awsa-data-encryption': dataEncryption,
  'awsa-data-protection': dataProtection,
};
