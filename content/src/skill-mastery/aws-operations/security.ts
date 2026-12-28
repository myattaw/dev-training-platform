import type { QuestionSource } from '@pracstack/content-model';
import { json, plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Security and compliance (SOA-C03 domain 4): IAM in operation and access
 * troubleshooting, multi-account governance and compliance monitoring,
 * encryption, certificates and secrets, and acting on security findings.
 * Artifacts are shown as text; nothing runs against AWS, so every key is
 * reviewed by hand.
 */

// SOA-C03 4.1.1, 4.1.2
const iamAccess: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-iam-access-password-policy',
    1,
    'Ask which credential the setting describes, and whether a rule is checked when a password is created or every time it is used.',
    [
      {
        key: 'applies-to',
        question:
          'An operator prints the account password policy shown below. Which credentials does it govern?',
        code: plain(`$ aws iam get-account-password-policy
{
  "PasswordPolicy": {
    "MinimumPasswordLength": 14,
    "RequireSymbols": true,
    "RequireNumbers": true,
    "ExpirePasswords": true,
    "MaxPasswordAge": 90,
    "PasswordReusePrevention": 12,
    "HardExpiry": false
  }
}`),
        correct: 'The console passwords of the IAM users in this account',
        wrong: [
          'The password of the account root user and of every IAM user',
          'The secret access keys that IAM users sign API requests with',
          'The passwords of workforce users kept in IAM Identity Center',
        ],
        why: 'An account password policy sets the rules for the console passwords of IAM users in that one account. It does not reach the root user password, it has nothing to say about access keys (those are rotated, not expired by this policy), and people who sign in through IAM Identity Center or an external identity provider follow the rules of that identity source.',
      },
      {
        key: 'expiry-now',
        difficulty: 3,
        question:
          'Until today the account had no custom password policy. An administrator applies the policy below. The IAM user `tomas` has a 9-character password that he set 200 days ago. What happens to him?',
        code: plain(`$ aws iam update-account-password-policy \\
    --minimum-password-length 14 \\
    --max-password-age 90 \\
    --allow-users-to-change-password \\
    --no-hard-expiry`),
        correct:
          'At his next console sign-in he must choose a new password, and it must have 14 characters',
        wrong: [
          'Nothing changes for him until he decides to change his password himself',
          'He is locked out of the console until an administrator resets the password',
          'His password and his access keys stop working until both have been replaced',
        ],
        why: 'Length and character rules are checked only when a password is set, so the old 9-character password is not rejected for being short. An expiration period, however, is enforced immediately: a password older than the limit is expired, and the user is asked for a new one at the next sign-in, where the new rules apply. Hard expiry, which would stop him from choosing a new password after expiry, is off here, and access keys are never touched by a password policy.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-mfa-condition',
    3,
    'Requests signed with a long-term access key carry no MFA information at all. Decide what the operator in the condition does when the key is missing.',
    [
      {
        key: 'if-exists',
        question:
          'The statement below is attached to every IAM user, next to policies that allow their daily work. The user `irene` runs `aws ec2 stop-instances` from her laptop with her long-term access key. What is the result?',
        code: json(`{
  "Effect": "Deny",
  "NotAction": [
    "iam:ChangePassword",
    "iam:CreateVirtualMFADevice",
    "iam:EnableMFADevice",
    "iam:ListMFADevices",
    "sts:GetSessionToken"
  ],
  "Resource": "*",
  "Condition": {
    "BoolIfExists": { "aws:MultiFactorAuthPresent": "false" }
  }
}`),
        correct:
          'Denied: the key is absent from her request, and `BoolIfExists` then treats the condition as met',
        wrong: [
          'Allowed: a request without MFA information can never match a condition about MFA',
          'Allowed: the statement only restricts the five listed actions, not Amazon EC2',
          'Denied: `NotAction` with `Deny` blocks every user from Amazon EC2 in all cases',
        ],
        why: '`aws:MultiFactorAuthPresent` exists only in requests made with temporary credentials. With a long-term access key it is missing, and the `...IfExists` form evaluates to true when the key is missing, so the deny applies to everything except the listed self-service actions. She has to call `sts:GetSessionToken` with her MFA code and use the temporary credentials. `NotAction` means "everything but these", and the deny lifts once MFA is present.',
      },
      {
        key: 'plain-bool',
        difficulty: 4,
        question:
          'A colleague simplifies the MFA guardrail to the statement below. A penetration test then shows that a stolen long-term access key can still terminate instances without any MFA code. Why?',
        code: json(`{
  "Effect": "Deny",
  "Action": "ec2:TerminateInstances",
  "Resource": "*",
  "Condition": {
    "Bool": { "aws:MultiFactorAuthPresent": "false" }
  }
}`),
        correct:
          'The key is missing in requests signed with long-term keys, so a plain `Bool` test does not match and the deny is skipped',
        wrong: [
          'A deny statement is ignored whenever another policy of the user allows the same action explicitly',
          'The condition value must be the boolean `false` without quotation marks before it can match a request',
          'MFA conditions are evaluated only for console sessions and are never applied to calls from the CLI',
        ],
        why: 'A condition on a key that is not in the request is false (unless the operator ends in `IfExists` or is a negated operator). Long-term credentials never carry `aws:MultiFactorAuthPresent`, so this deny matches only temporary credentials obtained without MFA. Writing `BoolIfExists` closes the gap. Explicit denies always beat allows, quoted values are normal in policy JSON, and conditions apply to every API request, not only the console.',
      },
    ],
  ),
  ...selectFamily(
    'awso-iam-access-assume-role-requirements',
    3,
    'Two accounts each own one half of the decision: the account of the role, and the account of the caller.',
    [
      {
        key: 'cross-account',
        question:
          'The user `dana` in account 123456789012 must assume the role `AuditReader` in account 111122223333. The first attempt ends with the message below. Which conditions must both hold before the call succeeds?',
        code: plain(`User: arn:aws:iam::123456789012:user/dana is not authorized to perform:
sts:AssumeRole on resource: arn:aws:iam::111122223333:role/AuditReader`),
        right: [
          'The trust policy of `AuditReader` names account 123456789012, or `dana`, as a principal',
          'An identity-based policy of `dana` allows `sts:AssumeRole` on the ARN of `AuditReader`',
        ],
        wrong: [
          'A service control policy in account 123456789012 grants `sts:AssumeRole` to `dana`',
          'The permissions policy of `AuditReader` lists `dana` in a `Principal` element',
          'An IAM user called `dana` with the same password exists in account 111122223333',
        ],
        why: 'Assuming a role in another account is a cross-account request, so both sides must agree: the role trusts the caller in its trust policy (a resource-based policy), and the caller is allowed the `sts:AssumeRole` call by an identity-based policy in its own account. SCPs never grant anything, a permissions policy has no `Principal` element, and no duplicate user is needed: that is exactly what roles avoid.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-assume-role-mfa',
    4,
    'Where would the MFA code reach AWS in this call? Signing in somewhere else does not change how this request is signed.',
    [
      {
        key: 'cli-token',
        question:
          'The trust policy below protects an administrative role. The user `felix` has a virtual MFA device and an identity-based policy that allows the call, yet the command fails with an access denied error. Which change makes it succeed while keeping the MFA requirement?',
        code: plain(`Trust policy of role BreakGlassAdmin:
{
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::123456789012:root" },
  "Action": "sts:AssumeRole",
  "Condition": { "Bool": { "aws:MultiFactorAuthPresent": "true" } }
}

$ aws sts assume-role \\
    --role-arn arn:aws:iam::123456789012:role/BreakGlassAdmin \\
    --role-session-name felix-incident-4411`),
        correct:
          'Add `--serial-number` with the ARN of his MFA device and `--token-code` with the current code',
        wrong: [
          'Sign in to the console with MFA first and then repeat the same command in the terminal',
          'Change the operator in the trust policy to `BoolIfExists` so that a missing key passes',
          'Raise the maximum session duration of the role so that the MFA check has time to finish',
        ],
        why: 'The CLI signs this request with the long-term access key, which carries no MFA information, so the trust policy condition is not met. Passing the device serial number and a token code to `assume-role` makes STS validate the code and mark the request as MFA-authenticated. A console sign-in is a separate session, `BoolIfExists` with `true` would let requests without any MFA through, and session duration is unrelated.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-instance-profile',
    2,
    'An instance never holds a role directly. Find the container that hands the role to the instance, and check whether it is there.',
    [
      {
        key: 'missing-profile',
        question:
          'A reporting script on an EC2 instance fails: the AWS CLI reports that it cannot find any credentials. The operator runs the command below. What is the right fix?',
        code: plain(`$ aws ec2 describe-instances --instance-ids i-0f3a9c21b7d44e810 \\
    --query 'Reservations[].Instances[].IamInstanceProfile'
[]`),
        correct: 'Attach an instance profile whose role allows the calls the script makes',
        wrong: [
          'Run `aws configure` on the instance and store the access key of an IAM user',
          'Name the instance ID as the principal in the policies of the target resources',
          'Open outbound HTTPS in the security group so the credentials can be fetched',
        ],
        why: 'The empty result shows that no instance profile is associated, so the instance metadata service has no role credentials to hand out. Associating a profile (possible on a running instance) gives the SDK and CLI temporary credentials that rotate automatically. Stored access keys are long-term secrets on disk, an instance ID is not a principal, and the error is about missing credentials, not about a blocked connection.',
      },
      {
        key: 'cli-created-role',
        difficulty: 3,
        question:
          'An operator creates a role from the command line as shown and then tries to associate it with a running instance. The second command fails because no instance profile with that name exists. What explains it?',
        code: plain(`$ aws iam create-role --role-name LedgerExport \\
    --assume-role-policy-document file://ec2-trust.json
$ aws iam attach-role-policy --role-name LedgerExport \\
    --policy-arn arn:aws:iam::123456789012:policy/LedgerExportAccess
$ aws ec2 associate-iam-instance-profile --instance-id i-0c41d2e9a07b35f66 \\
    --iam-instance-profile Name=LedgerExport`),
        correct:
          'Only the console creates a matching instance profile; with the CLI it must be created and the role added to it',
        wrong: [
          'A role becomes usable by Amazon EC2 only after the instance has been stopped and started again',
          'The trust policy must name the instance ID before a profile for the role is generated',
          'Customer managed policies cannot be used by a role that is meant for an instance profile',
        ],
        why: 'An instance profile is a separate IAM resource that contains one role. The console hides this by creating a profile with the same name when you create a role for Amazon EC2. Through the CLI or API you run `aws iam create-instance-profile` and `aws iam add-role-to-instance-profile` yourself. No restart is needed to associate a profile, a trust policy names the service and not an instance, and any policy type can be attached.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-federation',
    2,
    'Identify who the caller is (a person of the company, or a system outside AWS) and where that identity already lives.',
    [
      {
        key: 'workforce',
        question:
          'Forty engineers need console and CLI access to twelve accounts of one organization. The company already manages them in an identity provider that supports SAML 2.0 and wants no IAM users and the least effort to maintain. What should the operations team set up?',
        correct:
          'IAM Identity Center with the provider as identity source, and permission sets assigned per account',
        wrong: [
          'One IAM user per engineer in every account, with a shared account password policy',
          'An Amazon Cognito user pool that issues the engineers access keys for each account',
          'One IAM group per account in the management account, shared through AWS RAM',
        ],
        why: 'IAM Identity Center is the workforce single sign-on service for an organization: it connects to an external identity provider, and a permission set assigned to a group for an account becomes a role there that people assume with temporary credentials. IAM users multiply credentials to manage, Cognito user pools serve the customers of an application, and IAM groups cannot be shared across accounts.',
      },
      {
        key: 'oidc-subject',
        difficulty: 4,
        question:
          'A deployment role is assumed by workflows of an external CI service through OpenID Connect. A review finds that workflows of any repository hosted by that service could assume it. Which change limits the role to the repository `harborline/deploy-tools`?',
        code: json(`{
  "Effect": "Allow",
  "Principal": {
    "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com"
  },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {
    "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
    }
  }
}`),
        correct:
          'Add a condition on the `sub` claim of the token that matches `repo:harborline/deploy-tools:*`',
        wrong: [
          'Add a condition on `aws:PrincipalOrgID` holding the ID of the AWS organization',
          'Add a condition on `sts:ExternalId` whose value is the name of the repository',
          'Replace the action with `sts:AssumeRole` and list the repository under `Principal`',
        ],
        why: 'The trust policy accepts every token the provider issues for the audience. The token also has a subject (`sub`) claim that identifies the repository and branch, and a `StringLike` condition on it restricts who can assume the role. An external workflow belongs to no AWS organization, an external ID is a parameter of `sts:AssumeRole` only, and a repository is not an IAM principal.',
      },
    ],
  ),
  ...selectFamily(
    'awso-iam-access-roles-basics',
    2,
    'Compare what a user owns (a password, access keys) with what a role hands out when it is assumed.',
    [
      {
        key: 'role-facts',
        question:
          'A new operator asks how IAM roles differ from IAM users. Which statements are correct?',
        right: [
          'A role has no password or access keys of its own; assuming it returns temporary credentials',
          'A role has a trust policy saying who may assume it and permissions policies saying what it may do',
        ],
        wrong: [
          'A role can be assumed only by principals of the account in which the role was created',
          'Credentials from a role stay valid after their expiry time until the role is deleted',
          'An application on Amazon EC2 has to store an access key before it can use a role',
        ],
        why: 'A role is an identity without long-term credentials: principals named in its trust policy (users, services, other accounts, federated identities) call AWS STS and receive credentials that expire. Its permissions policies then apply to that session. Cross-account assumption is a main use of roles, expired credentials are rejected, and an instance gets role credentials through its instance profile without any stored key.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-resource-policy-accounts',
    3,
    'First settle whether the caller and the resource are in the same account. The number of policies that must say yes depends on it.',
    [
      {
        key: 'cross-account-bucket',
        question:
          'The bucket `tidewater-ingest` in account 123456789012 has the policy below. The role `Uploader` in account 111122223333 has an identity-based policy that allows only Amazon SQS actions. No SCP, boundary or key restricts the request. What happens when the role uploads an object?',
        code: json(`{
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::111122223333:role/Uploader" },
  "Action": "s3:PutObject",
  "Resource": "arn:aws:s3:::tidewater-ingest/*"
}`),
        correct:
          'Denied: across accounts the role also needs an identity-based policy that allows `s3:PutObject`',
        wrong: [
          'Allowed: a bucket policy that names the role is sufficient whichever account the role is in',
          'Denied: a bucket policy can name only principals of the account that owns the bucket',
          'Allowed: the role inherits the permissions of the bucket owner for the listed action',
        ],
        why: 'For a cross-account request the resource owner and the caller account must both allow it: the bucket policy does its half, but nothing in account 111122223333 allows the role to call Amazon S3. Adding an identity-based statement for `s3:PutObject` on the bucket completes it. Bucket policies can name external principals, and naming a principal never transfers the permissions of the owner.',
      },
      {
        key: 'same-account-queue',
        question:
          'The queue `label-jobs` and the IAM user `noor` are in the same account. The queue policy below is the only policy that mentions the queue; the identity-based policies of `noor` allow nothing for Amazon SQS, and no policy denies it. What happens when `noor` sends a message?',
        code: json(`{
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::123456789012:user/noor" },
  "Action": "sqs:SendMessage",
  "Resource": "arn:aws:sqs:eu-west-1:123456789012:label-jobs"
}`),
        correct: 'Allowed: within one account an allow in the resource-based policy is enough',
        wrong: [
          'Denied: an identity-based policy must always allow the action as well',
          'Denied: a queue policy applies only to principals of other accounts',
          'Allowed, but only for requests that are signed with temporary credentials',
        ],
        why: 'Inside one account, identity-based and resource-based policies are combined: an allow in either one is sufficient as long as nothing denies explicitly. The queue policy names the user and allows the action, so the call succeeds. The requirement that both sides allow is the cross-account rule, resource policies apply to same-account principals too, and the kind of credential makes no difference here.',
      },
    ],
  ),
  ...selectFamily(
    'awso-iam-access-secure-transport',
    2,
    'Read the effect first, then the condition. A deny narrows; it never hands out access.',
    [
      {
        key: 'bucket-statement',
        question:
          'A bucket policy consists of other statements plus the one below. Which statements about it are correct?',
        code: json(`{
  "Sid": "TlsOnly",
  "Effect": "Deny",
  "Principal": "*",
  "Action": "s3:*",
  "Resource": [
    "arn:aws:s3:::quarry-archive",
    "arn:aws:s3:::quarry-archive/*"
  ],
  "Condition": { "Bool": { "aws:SecureTransport": "false" } }
}`),
        right: [
          'A request sent over plain HTTP is refused even when another statement allows the caller',
          'The statement gives nobody access by itself; an allow is still needed somewhere else',
        ],
        wrong: [
          'Anonymous callers may read the bucket as long as their request uses HTTPS',
          'Objects uploaded to the bucket are encrypted at rest with a key from AWS KMS',
          'The statement applies only to callers from outside the account of the bucket',
        ],
        why: '`aws:SecureTransport` is false when a request did not use TLS, and an explicit deny overrides every allow, so HTTP is shut for all principals, including those of the bucket owner. A deny grants nothing: HTTPS requests are simply evaluated by the remaining policies. Encryption in transit is a different matter from encryption at rest, which is configured on the bucket and not by this condition.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-condition-keys',
    3,
    'Work out what value the condition key has in this particular request, or whether the request carries the key at all.',
    [
      {
        key: 'principal-org',
        question:
          'A shared bucket has only the statement below in its policy. Who can download objects from it?',
        code: json(`{
  "Effect": "Allow",
  "Principal": "*",
  "Action": "s3:GetObject",
  "Resource": "arn:aws:s3:::fennel-shared-assets/*",
  "Condition": {
    "StringEquals": { "aws:PrincipalOrgID": "o-a1b2c3d4e5" }
  }
}`),
        correct:
          'Principals of accounts in that organization, when their own identity-based policies allow the call too',
        wrong: [
          'Anyone on the internet, because a wildcard principal always makes the bucket contents public',
          'Only principals of the management account, since that is the account that owns the organization ID',
          'Only principals of the bucket account, because conditions cannot widen access beyond the account',
        ],
        why: '`aws:PrincipalOrgID` is the organization of the calling principal, so the wildcard is narrowed to every account that is a member of `o-a1b2c3d4e5`, present and future, without listing account IDs. Anonymous requests have no organization and do not match. Callers from other member accounts still need an allow in their own account, as for any cross-account request. The key is not limited to the management account.',
      },
      {
        key: 'tag-match',
        question:
          'The statement below is the only one about Amazon EC2 in the policy of a role. A session of that role carries the principal tag `team` = `payments`. Which instances can the session stop?',
        code: json(`{
  "Effect": "Allow",
  "Action": ["ec2:StartInstances", "ec2:StopInstances"],
  "Resource": "arn:aws:ec2:*:123456789012:instance/*",
  "Condition": {
    "StringEquals": {
      "aws:ResourceTag/team": "\${aws:PrincipalTag/team}"
    }
  }
}`),
        correct: 'Only instances that carry the tag `team` with the value `payments`',
        wrong: [
          'Every instance in the account that carries a `team` tag with any value',
          'Only instances that the same session launched earlier in this account',
          'No instance, because variables are not permitted in a condition value',
        ],
        why: 'The policy variable is replaced by the value of the tag on the calling principal, and `aws:ResourceTag/team` is the tag on the instance being acted on. The condition is true only when both are equal, so a `payments` session controls `payments` instances and nothing else. This is attribute-based access control: one statement serves every team, and a new team needs only tags, not a new policy.',
      },
      {
        key: 'source-ip-endpoint',
        difficulty: 5,
        question:
          'A bucket policy contains the deny below so that data is reachable only from the office network. Office staff work normally. A batch instance in a private subnet, whose route table sends Amazon S3 traffic to a gateway VPC endpoint `vpce-0b7e2a914cd3f8a65`, is denied, although its role allows the calls and the team added the public address of the NAT gateway to the list. Which change fixes it without opening the bucket further?',
        code: json(`{
  "Effect": "Deny",
  "Principal": "*",
  "Action": "s3:*",
  "Resource": ["arn:aws:s3:::osprey-ledgers", "arn:aws:s3:::osprey-ledgers/*"],
  "Condition": {
    "NotIpAddress": { "aws:SourceIp": ["203.0.113.0/24", "198.51.100.7/32"] }
  }
}`),
        correct:
          'Make the deny skip the endpoint as well, for example with a `StringNotEquals` test on `aws:SourceVpce`',
        wrong: [
          'Add the private CIDR block of the subnet to the list of `aws:SourceIp` addresses in the deny statement',
          'Give the instance an Elastic IP address and add that public address to the list in the deny statement',
          'Change the operator from `NotIpAddress` to `IpAddress` so that the listed networks are the ones matched',
        ],
        why: 'Requests that reach Amazon S3 through a VPC endpoint do not go through the NAT gateway and do not carry `aws:SourceIp` at all. A negated operator such as `NotIpAddress` is true when the key is missing, so the deny hits the instance. The policy has to recognize the endpoint with a VPC key such as `aws:SourceVpce` (or `aws:VpcSourceIp` for private addresses). Private ranges never appear in `aws:SourceIp`, an instance in a private subnet does not use a public address towards the endpoint, and `IpAddress` would deny the office instead.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-permissions-boundary',
    3,
    'A boundary is a ceiling, not a grant. Ask what the identity policy allows and what the boundary allows, then take what is in both.',
    [
      {
        key: 'intersection',
        question:
          'The IAM user `milan` has the two policies summarized below and is in an account without SCP restrictions. What happens when he calls `iam:CreateUser`?',
        code: plain(`Identity-based policy (attached):  AdministratorAccess   -> Allow *:* on *
Permissions boundary:              OpsBoundary           -> Allow s3:*, ec2:*, cloudwatch:* on *`),
        correct:
          'Denied: the boundary does not allow it, so the administrator policy cannot be used for it',
        wrong: [
          'Allowed: an administrator policy overrides a boundary that names fewer services',
          'Allowed: a boundary restricts only the policies that are attached after it was set',
          'Denied: a user with a boundary can no longer perform any action in the IAM service',
        ],
        why: 'The effective permissions of a principal with a boundary are the intersection of its identity-based policies and the boundary. `iam:CreateUser` is allowed by the first and missing from the second, which is an implicit deny. The boundary applies to all identity-based policies whenever they were attached, and it is not specific to IAM: any action outside `s3`, `ec2` and `cloudwatch` fails the same way.',
      },
      {
        key: 'delegated-creation',
        difficulty: 4,
        question:
          'Developers may create roles for their applications under the statement below. The command shown is denied. Which change to the command makes it succeed?',
        code: plain(`{
  "Effect": "Allow",
  "Action": ["iam:CreateRole", "iam:AttachRolePolicy"],
  "Resource": "arn:aws:iam::123456789012:role/app-*",
  "Condition": {
    "StringEquals": {
      "iam:PermissionsBoundary": "arn:aws:iam::123456789012:policy/AppBoundary"
    }
  }
}

$ aws iam create-role --role-name app-indexer \\
    --assume-role-policy-document file://lambda-trust.json`),
        correct:
          'Add `--permissions-boundary` with the ARN of `AppBoundary`, so the new role is created with that boundary',
        wrong: [
          'Choose a role name without the `app-` prefix, because the prefix is reserved for the administrators',
          'Add `--path /service-role/`, because roles for AWS Lambda must be created under that path',
          'Add `--tags Key=boundary,Value=AppBoundary`, so the condition finds the boundary name on the role',
        ],
        why: 'The condition key `iam:PermissionsBoundary` is the boundary named in the request. The allow matches only when the developer creates the role with exactly that boundary, which is how administrators delegate role creation without letting anyone mint a role more powerful than the boundary. Without the parameter the key is absent and the statement does not apply. The name already fits the resource pattern, and paths and tags play no part in this condition.',
      },
    ],
  ),
  ...selectFamily(
    'awso-iam-access-evaluation-layers',
    4,
    'Go through the layers one at a time: is there an explicit deny anywhere, and does every ceiling that applies also allow the action?',
    [
      {
        key: 'scp-boundary-identity',
        question:
          'A role in a member account of an organization is governed by the policies summarized below. Which statements about requests made with this role, to resources in its own account, are correct?',
        code: plain(`SCPs on the OU:           FullAWSAccess (Allow *)  +  Deny ec2:* on *
Identity-based policy:    Allow ec2:*, s3:* on *
Permissions boundary:     Allow s3:*, sqs:* on *
Resource-based policies:  none`),
        right: [
          '`s3:GetObject` is allowed: the SCPs, the boundary and the identity-based policy all allow it',
          '`ec2:DescribeInstances` is denied, and adding it to the boundary would not change that',
        ],
        wrong: [
          '`sqs:SendMessage` is allowed, because the permissions boundary lists Amazon SQS',
          '`ec2:DescribeInstances` is allowed, because the identity policy is closer to the role',
          '`s3:GetObject` is denied, because no SCP statement mentions Amazon S3 by name',
        ],
        why: 'An explicit deny in any policy ends the evaluation, so the SCP deny on `ec2:*` wins whatever else allows it. Otherwise the action must be allowed by the SCPs, by the boundary and by an identity-based policy together: Amazon S3 passes all three (`FullAWSAccess` covers it), while Amazon SQS is in the boundary but in no identity policy, and a boundary grants nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-session-policy',
    5,
    'Four ceilings apply to this session. Three of them allow the write; find the one that was chosen at the moment the session was created.',
    [
      {
        key: 'narrowed-session',
        question:
          'A script assumes a role as shown and then calls `dynamodb:PutItem` on a table in eu-west-1 in the same account. The call is denied. Which layer is responsible?',
        code: plain(`SCPs on the account:     FullAWSAccess; Deny * unless aws:RequestedRegion is eu-west-1
                         (global services exempted)
Role identity policy:    Allow dynamodb:* on *
Permissions boundary:    Allow dynamodb:*, s3:* on *

$ aws sts assume-role \\
    --role-arn arn:aws:iam::123456789012:role/CatalogWriter \\
    --role-session-name nightly-sync \\
    --policy '{"Version":"2012-10-17","Statement":[{"Effect":"Allow",
               "Action":"dynamodb:GetItem","Resource":"*"}]}'`),
        correct:
          'The session policy passed to `assume-role`, which allows nothing but `dynamodb:GetItem`',
        wrong: [
          'The SCP, because a Region restriction of that kind blocks every write action in the account',
          'The permissions boundary, because it has to list `dynamodb:PutItem` by its full name',
          'The role identity policy, because a wildcard action does not cover actions that modify data',
        ],
        why: 'A session policy given in the `--policy` parameter limits that one session to the intersection of the role policies and itself. Here it allows only `GetItem`, so `PutItem` is implicitly denied although the SCP (the Region is eu-west-1), the boundary (`dynamodb:*`) and the identity policy all allow it. Wildcards cover read and write actions alike. Removing or widening the parameter in the script is the fix.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-denied-message',
    2,
    'The end of the message names a policy type and says whether a deny statement exists or an allow is missing. Fix that policy and no other.',
    [
      {
        key: 'explicit-scp',
        question:
          'A developer with an administrator role in a member account reports the error below. Where does the fix have to be made?',
        code: plain(`User: arn:aws:sts::123456789012:assumed-role/Admin/priya is not authorized to perform:
ec2:RunInstances on resource: arn:aws:ec2:ap-south-1:123456789012:instance/*
with an explicit deny in a service control policy`),
        correct: 'In AWS Organizations: the SCP that denies the action must be changed or detached',
        wrong: [
          'In the role: an identity-based policy that allows `ec2:RunInstances` must be attached',
          'In the role: a permissions boundary that allows `ec2:RunInstances` must be set',
          'In Amazon EC2: a resource-based policy that names the role must be put on the AMI',
        ],
        why: 'The message states the policy type that decided the request: a deny statement in a service control policy. SCPs are managed from the management account (or a delegated administrator) of the organization, and no allow inside the member account can override an explicit deny. Here the likely cause is a Region restriction, since the request went to ap-south-1.',
      },
      {
        key: 'implicit-boundary',
        difficulty: 3,
        question:
          'The role `OrderWorker` has an identity-based policy that allows `sqs:*`. A send to a queue in the same account fails with the error below. Which change resolves it?',
        code: plain(`User: arn:aws:sts::123456789012:assumed-role/OrderWorker/i-08d1f6a2c94b70e35 is not authorized
to perform: sqs:SendMessage on resource: arn:aws:sqs:eu-west-1:123456789012:order-events
because no permissions boundary allows the sqs:SendMessage action`),
        correct:
          'Add `sqs:SendMessage` to the policy that is set as the permissions boundary of the role',
        wrong: [
          'Attach a second identity-based policy that allows `sqs:SendMessage` on the queue',
          'Remove the statement with `Effect: Deny` from the permissions boundary of the role',
          'Ask the organization administrators to add Amazon SQS to the service control policy',
        ],
        why: '"Because no ... allows" means an implicit deny: nothing forbids the action, but the named policy type does not allow it. The type here is the permissions boundary, so the boundary policy needs the action; the identity-based policy already allows it and more of the same would not help. There is no deny statement to remove (that would read "with an explicit deny"), and the message does not point at an SCP.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-decode-message',
    3,
    'The long string is not readable by design. Which service produced it, and which of its operations turns it back into text?',
    [
      {
        key: 'run-instances',
        question:
          'A launch from a pipeline role fails with the output below (shortened). The operator wants to see which statement denied the request. What is the next step?',
        code: plain(`An error occurred (UnauthorizedOperation) when calling the RunInstances operation:
You are not authorized to perform this operation. Encoded authorization failure message:
k7XbQ0uR3mVtYp2nL9sD-fH1wZ8cA4eJ6gT5oB_iN0xKqMvU7yCr...`),
        correct:
          'Run `aws sts decode-authorization-message` with a principal that is allowed that STS action',
        wrong: [
          'Decode the string with a Base64 tool on the workstation and read the JSON inside',
          'Search the CloudWatch Logs log group of the instance for the same request ID',
          'Paste the string into the IAM policy simulator as the context of a new simulation',
        ],
        why: 'Some services, Amazon EC2 among them, return the details of a denial in encoded form, because the details can reveal policy contents the caller may not be entitled to see. `sts:DecodeAuthorizationMessage` returns the decoded context: the action, the resource, the condition values and whether the deny was explicit. The message is not plain Base64, a failed launch has no instance logs, and the simulator does not take encoded messages.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-cloudtrail-who',
    2,
    'Decide what kind of event the action is: a change to a resource through the control plane, or an operation on the data inside it.',
    [
      {
        key: 'event-history',
        question:
          'A security group was deleted three days ago. The account has never had a trail configured. Can the command below still show who did it?',
        code: plain(`$ aws cloudtrail lookup-events \\
    --lookup-attributes AttributeKey=EventName,AttributeValue=DeleteSecurityGroup \\
    --start-time 2026-11-01T00:00:00Z`),
        correct:
          'Yes: event history keeps 90 days of management events in every account without a trail',
        wrong: [
          'No: API activity is recorded only from the moment a trail delivers events to a bucket',
          'No: lookups return events of the last 24 hours only, older events need Amazon Athena',
          'Yes, but only if the group was deleted by the root user and not by a role session',
        ],
        why: 'CloudTrail records management events (control plane calls such as `DeleteSecurityGroup`) by default and keeps them for 90 days in event history, which the console and `lookup-events` search by attributes such as event name, user name or resource name. A trail or an event data store is needed for longer retention, delivery to Amazon S3 and data events, not for this lookup. Every kind of principal is recorded.',
      },
      {
        key: 'read-record',
        difficulty: 3,
        question:
          'An alarm reports that SSH was opened to the internet on a security group. The event below is found. Who made the change?',
        code: json(`{
  "eventTime": "2026-11-03T09:14:27Z",
  "eventSource": "ec2.amazonaws.com",
  "eventName": "AuthorizeSecurityGroupIngress",
  "awsRegion": "eu-west-1",
  "sourceIPAddress": "198.51.100.24",
  "userIdentity": {
    "type": "AssumedRole",
    "arn": "arn:aws:sts::123456789012:assumed-role/NetworkOps/omar",
    "sessionContext": {
      "sessionIssuer": {
        "type": "Role",
        "arn": "arn:aws:iam::123456789012:role/NetworkOps"
      }
    }
  },
  "requestParameters": { "groupId": "sg-0a1b2c3d4e5f60718" }
}`),
        correct: 'A session named `omar` of the role `NetworkOps`, calling from 198.51.100.24',
        wrong: [
          'An IAM user named `NetworkOps` who had signed in to the console as `omar`',
          'The Amazon EC2 service, acting on its own through a service-linked role',
          'The root user of account 123456789012, as the ARN holds the account ID',
        ],
        why: '`userIdentity.type` is `AssumedRole`, the session issuer is the role `NetworkOps`, and the last part of the assumed-role ARN is the role session name, which federation and well-run scripts set to the name of the person. `sourceIPAddress` is where the call came from. A service acting by itself appears with an AWS service as the invoker, and the root user has the type `Root`.',
      },
      {
        key: 'data-event-gap',
        difficulty: 4,
        question:
          'An object was deleted from the bucket `marlin-contracts` five days ago. The account has one trail with default settings that logs management events to Amazon S3. A search of event history and of the trail for `DeleteObject` finds nothing. What explains this, and what should be changed for the future?',
        correct:
          'Object-level calls are data events, which are not logged by default; enable S3 data events for the bucket',
        wrong: [
          'Events of Amazon S3 are delivered after about a week; repeat the same search once that time has passed',
          'Deletes are logged only for versioned buckets; turn on versioning and the events will appear in the trail',
          'Event history must be enabled per bucket; turn it on in the properties of the bucket and search again',
        ],
        why: 'CloudTrail separates management events (creating or configuring resources) from data events (operations on the data in a resource, such as `GetObject`, `PutObject` and `DeleteObject`). Data events are high in volume, cost extra and are recorded only when a trail or event data store is configured for them; they never appear in event history. Nothing can recover the past event, so the change is for next time. S3 server access logs are the other source for object requests.',
      },
    ],
  ),
  ...selectFamily(
    'awso-iam-access-event-history-facts',
    3,
    'Separate what CloudTrail does in every account from the first day from what exists only after somebody configures a trail.',
    [
      {
        key: 'defaults',
        question:
          'An operator is asked what CloudTrail event history offers in an account where nothing has been configured. Which statements are correct?',
        right: [
          'It holds the management events of the last 90 days and needs no trail',
          'It can be searched with an attribute filter, such as the event name, and a time range',
        ],
        wrong: [
          'It includes object-level data events of Amazon S3 buckets by default',
          'It keeps events until an administrator deletes them from the history',
          'It delivers the events as log files to an Amazon S3 bucket of the account',
        ],
        why: 'Event history is the built-in, searchable record of management events for the past 90 days. It cannot be extended, edited or emptied by customers. Data events, retention beyond 90 days, delivery of log files to Amazon S3 or CloudWatch Logs and organization-wide collection all require a trail or a CloudTrail Lake event data store.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-analyzer',
    1,
    'Name the question being asked: who outside can get in, which granted access is never used, or is this policy document well written?',
    [
      {
        key: 'external-access',
        question:
          'An operator must find every S3 bucket, IAM role and KMS key in the account whose policy lets a principal outside the account use it. Which tool reports exactly this?',
        correct: 'An external access analyzer in IAM Access Analyzer',
        wrong: [
          'The credential report of the IAM service',
          'The event history of AWS CloudTrail',
          'The IAM policy simulator for the account',
        ],
        why: 'An external access analyzer reasons about the resource-based policies of supported resources and creates a finding for each resource that is shared with a principal outside the zone of trust (the account or the organization), including public access. The credential report lists users and their credentials, CloudTrail shows calls that were made and not what policies permit, and the simulator tests one principal and action at a time.',
      },
      {
        key: 'regional',
        difficulty: 4,
        question:
          'An external access analyzer with the account as zone of trust was created in us-east-1 and reports nothing. A bucket in eu-central-1 whose policy grants read access to another company account is then found by chance. Why did the analyzer miss it?',
        correct:
          'External access analysis covers only the Region of the analyzer; one is needed in every Region in use',
        wrong: [
          'Access by another AWS account is treated as trusted; only fully public access produces a finding',
          'Bucket policies are outside its scope; the analyzer reads the trust policies of IAM roles only',
          'Findings appear after 90 days, once enough CloudTrail activity has been collected for the bucket',
        ],
        why: 'For external access, IAM Access Analyzer analyzes the policies of resources in the Region where the analyzer exists, so each Region with supported resources needs its own analyzer. Another account outside the zone of trust is precisely what a finding is about, buckets are a supported resource type, and the analysis is of policies, not of past activity.',
      },
      {
        key: 'unused-access',
        difficulty: 2,
        question:
          'A cleanup project needs a continuously updated list of roles nobody assumes any more, access keys and passwords that are no longer used, and permissions that active roles never exercise. What should be created?',
        correct: 'An unused access analyzer in IAM Access Analyzer',
        wrong: [
          'An external access analyzer in IAM Access Analyzer',
          'An AWS Config aggregator for the IAM resource types',
          'A CloudTrail trail that also logs read-only events',
        ],
        why: 'Unused access analyzers use last-accessed information to produce findings for unused roles, unused access keys and passwords of IAM users, and unused services and actions of identities that are still active. External access analyzers answer a different question (sharing outside the zone of trust), an aggregator collects configuration data, and a trail records calls without telling you what was never used.',
      },
    ],
  ),
  ...selectFamily(
    'awso-iam-access-analyzer-policies',
    4,
    'For each feature ask: does it report, check a document, or write one? None of them enforces anything.',
    [
      {
        key: 'least-privilege-tools',
        question:
          'A team wants to replace a broad policy on a role with a narrow one and to stop bad policies before they are deployed. Which statements about IAM Access Analyzer are correct?',
        right: [
          'Policy generation drafts a policy from the actions the role used according to CloudTrail',
          'Policy validation reports errors, security warnings and suggestions for a policy document',
        ],
        wrong: [
          'An external access analyzer rejects a bucket policy that would make the bucket public',
          'An unused access analyzer deletes the roles that were not used in its tracking period',
          'Custom policy checks attach the reference policy to every account in the organization',
        ],
        why: 'Policy generation reads CloudTrail activity for an identity over a chosen period and proposes a policy with the services and actions that were used. Policy validation checks grammar and best practices and is easy to run in a pipeline, as are custom policy checks, which compare a policy with your own standard. All analyzers only report: blocking public buckets is the job of S3 Block Public Access, and nothing is deleted or attached for you.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-policy-simulator',
    2,
    'The goal is an answer about permissions without performing the action. Which tool evaluates policies instead of recording or reporting?',
    [
      {
        key: 'test-before',
        question:
          'Before a maintenance window an operator wants to confirm, without launching or changing anything, whether the role `PatchRunner` is allowed `ec2:CreateSnapshot` by its current policies. Which tool answers this?',
        correct: 'The IAM policy simulator, with the role and the action selected',
        wrong: [
          'CloudTrail event history, filtered by the name of the role',
          'An external access analyzer with the account as zone of trust',
          'The credential report, downloaded after the policies changed',
        ],
        why: 'The policy simulator evaluates the policies attached to a user, group or role against chosen actions and resources and reports allowed, explicitly denied or implicitly denied, together with the statement responsible. No real request is made. Event history only shows calls that already happened, an external access analyzer is about sharing outside the account, and the credential report covers passwords, keys and MFA.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-iam-access-credential-audit',
    1,
    'One report is about credentials (passwords, keys, MFA devices); another is about which services a principal really used.',
    [
      {
        key: 'report-contents',
        question:
          'Which IAM feature produces a downloadable file that lists every IAM user of the account with the state of the password, the access keys and the MFA device?',
        correct: 'The credential report',
        wrong: [
          'Last accessed information',
          'The IAM policy simulator',
          'The account password policy',
        ],
        why: 'The credential report is a CSV file with one row per IAM user plus the root user: whether a password exists and when it was last used and changed, the state, age and last use of each access key, and whether MFA is active. Last accessed information is about services and actions, the simulator evaluates policies, and the password policy sets rules without reporting on anyone.',
      },
      {
        key: 'last-accessed',
        difficulty: 2,
        question:
          'A role has had `PowerUserAccess` for two years. The operator wants to know which services it actually called, and when, in order to write a narrower policy. Where is that shown?',
        correct: 'In the last accessed information of the role in IAM',
        wrong: [
          'In the credential report of the account',
          'In the trust policy document of the role',
          'In the account password policy settings',
        ],
        why: 'Last accessed information lists, for a user, group, role or policy, the services (and for many services the actions) that were allowed and when each was last used, which is the evidence for removing what is never used. The credential report is about passwords and keys, and a trust policy says who may assume the role, not what the role did.',
      },
    ],
  ),
  ...selectFamily(
    'awso-iam-access-credential-report-reading',
    3,
    'Read one row at a time and one column at a time. A value of false or N/A can be good news or bad news depending on the column.',
    [
      {
        key: 'three-rows',
        question:
          'An auditor hands over the excerpt of a credential report below, generated on 2026-11-04; its first row is the account root user. Which findings call for action?',
        code: plain(`user,password_enabled,mfa_active,access_key_1_active,access_key_1_last_rotated,access_key_1_last_used_date
<root_account>,true,false,true,2023-02-01T10:02:11+00:00,2026-11-02T06:40:00+00:00
ines,true,true,false,N/A,N/A
build-bot,false,false,true,2024-01-15T13:25:40+00:00,2026-11-03T22:10:05+00:00`),
        right: [
          'The root user has an active access key and no MFA device',
          'The access key of `build-bot` has not been rotated for more than two years',
        ],
        wrong: [
          'The user `ines` signs in to the console without an MFA device',
          'The user `build-bot` has a console password that is not protected by MFA',
          'The user `ines` has an active access key that has never been used',
        ],
        why: 'The root row shows `mfa_active` false and an active access key that is even in use: root access keys should be deleted and root MFA turned on. The key of `build-bot` dates from January 2024 and is used daily, so it needs rotating, or better a role. `ines` has a password with MFA and no active key, and `build-bot` has no password at all, so MFA has nothing to protect there.',
      },
    ],
  ),
];

// SOA-C03 4.1.3, 4.1.4, 4.1.5
const governanceCompliance: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-governance-compliance-organization-basics',
    1,
    'One account creates the organization and stays special. What can it do that no other account can, and what is it exempt from?',
    [
      {
        key: 'management-account',
        question:
          'In AWS Organizations, which account creates the organization, pays the consolidated bill and can attach organization policies to OUs and accounts?',
        correct: 'The management account',
        wrong: [
          'The log archive account',
          'The delegated administrator',
          'The first member account',
        ],
        why: 'The account that creates an organization becomes its management account: it invites or creates member accounts, arranges them in organizational units, pays for all of them through consolidated billing and manages policies. A delegated administrator is a member account trusted to administer one integrated service, and a log archive account is a convention of landing zones, not a role defined by Organizations.',
      },
    ],
  ),
  ...selectFamily(
    'awso-governance-compliance-organization-features',
    2,
    'Separate what an organization gives you (structure, billing, policies, service integration) from what still has to be configured inside each account.',
    [
      {
        key: 'what-you-get',
        question:
          'A company moves fifteen standalone accounts into one organization with all features enabled. Which statements describe what this provides?',
        right: [
          'One bill for all accounts, with usage combined for volume pricing tiers',
          'Policies such as SCPs that can be attached to the root, to an OU or to one account',
        ],
        wrong: [
          'IAM users of one account can sign in to every other account of the organization',
          'Resources of all member accounts become readable by the management account',
          'Every member account is automatically restricted to the Region of the management account',
        ],
        why: 'An organization consolidates billing and gives a hierarchy (root, OUs, accounts) to which policies are attached and through which services such as AWS Config, CloudTrail or GuardDuty can be managed centrally. Accounts stay isolated: identities do not cross accounts without roles or IAM Identity Center, the management account gains no access to resources by itself, and nothing is restricted until a policy says so.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-scp-not-a-grant',
    2,
    'An SCP draws the outer fence. Check whether anything inside the account actually hands the permission to this principal.',
    [
      {
        key: 'allow-without-identity',
        question:
          'The OU of a member account has the SCP below attached next to `FullAWSAccess`. The IAM user `kofi` in that account has no identity-based policies and belongs to no group. What happens when he lists the S3 buckets?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": "s3:*", "Resource": "*" }
  ]
}`),
        correct:
          'Denied: an SCP only sets the maximum, and nothing in the account grants him the action',
        wrong: [
          'Allowed: an allow in an SCP applies to every user and role of the accounts below it',
          'Allowed: users without their own policies fall back to the policies of the OU',
          'Denied: an SCP with an allow statement cancels the `FullAWSAccess` policy next to it',
        ],
        why: 'Service control policies never grant permissions. They define what the identity-based and resource-based policies of an account are able to allow. `kofi` has no policy that allows `s3:ListAllMyBuckets`, so the request is implicitly denied inside the account. Several SCPs at the same level are combined, so the extra allow changes nothing while `FullAWSAccess` is attached.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-scp-scope',
    3,
    'List who the policy can reach: which accounts, and which kinds of principal inside them. Two well-known exemptions exist.',
    [
      {
        key: 'management-exempt',
        question:
          'An SCP that denies `ec2:RunInstances` outside eu-west-1 is attached to the root of the organization. An administrator signed in to the management account can still launch an instance in us-west-2. Why?',
        correct: 'SCPs do not apply to users and roles of the management account',
        wrong: [
          'SCPs attached to the root reach only accounts that are placed in an OU',
          'SCPs need up to a day before they take effect on existing roles',
          'SCPs cannot contain conditions on the Region of a request',
        ],
        why: 'Service control policies affect member accounts only. Whatever is attached to the root, the management account is exempt, which is one reason to keep workloads out of it and to use it only for organization tasks. A policy on the root is inherited by every OU and member account below, SCP changes apply within moments, and `aws:RequestedRegion` conditions are the normal way to restrict Regions.',
      },
      {
        key: 'member-root-user',
        question:
          'The SCP below is attached to the OU of a member account. Someone signs in as the root user of that account and tries to stop the organization trail from logging. What happens?',
        code: json(`{
  "Effect": "Deny",
  "Action": ["cloudtrail:StopLogging", "cloudtrail:DeleteTrail"],
  "Resource": "*"
}`),
        correct:
          'Denied: an SCP restricts every user and role of a member account, including its root user',
        wrong: [
          'Allowed: the root user of an account stands above all policies of every kind',
          'Allowed: an SCP applies to IAM roles only and not to people who sign in',
          'Denied, but only until the root user detaches the SCP from the account',
        ],
        why: 'In a member account an SCP limits IAM users, roles and the root user alike; this is the main way to constrain a root user. Only the management account and service-linked roles are outside its reach. A member account cannot detach or edit SCPs: that takes Organizations permissions in the management account or a delegated administrator.',
      },
      {
        key: 'exception-by-principal',
        difficulty: 5,
        question:
          'The SCP below is attached to an OU. In a member account of that OU three principals try to delete the role `SecurityAudit`: the root user, a session of the role `Admin` with `AdministratorAccess`, and a session of the role `OrgBreakGlass`, whose identity-based policy allows `iam:*`. Who succeeds?',
        code: json(`{
  "Effect": "Deny",
  "Action": ["iam:DeleteRole", "iam:DetachRolePolicy", "iam:PutRolePolicy"],
  "Resource": "arn:aws:iam::*:role/SecurityAudit",
  "Condition": {
    "ArnNotLike": {
      "aws:PrincipalArn": "arn:aws:iam::*:role/OrgBreakGlass"
    }
  }
}`),
        correct:
          'Only the `OrgBreakGlass` session: the deny skips that role, and its own policy allows the call',
        wrong: [
          'The root user and `OrgBreakGlass`, because an SCP cannot restrict the root user of an account',
          'All three, because each has an allow for the action that is more specific than the SCP',
          'No principal at all, because a deny statement in an SCP always applies without exception',
        ],
        why: 'The deny applies to every principal whose ARN is not like the break-glass role. For a role session `aws:PrincipalArn` is the ARN of the role, so `OrgBreakGlass` is exempt and then needs, and has, an identity-based allow. The root user of a member account and the `Admin` role match the deny, and an explicit deny beats any allow. Conditions like this are the standard way to carve an exception into an SCP.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-scp-inheritance',
    3,
    'Walk from the root down to the account. A deny anywhere on the path counts, and an action must be allowed at every level on the path.',
    [
      {
        key: 'deny-from-parent',
        question:
          'Policies are attached as shown. An administrator of the account under `Team-A` tries to create an IAM user. What is the result?',
        code: plain(`Root                      FullAWSAccess
└─ OU Sandbox             FullAWSAccess, DenyIamUsers (Deny iam:CreateUser, iam:CreateAccessKey)
   └─ OU Team-A           FullAWSAccess
      └─ Account 123456789012   FullAWSAccess`),
        correct: 'Denied: the deny on `Sandbox` is inherited by every OU and account below it',
        wrong: [
          'Allowed: a policy on an OU affects only the accounts placed directly in that OU',
          'Allowed: `FullAWSAccess` on `Team-A` and on the account overrides the parent',
          'Denied for IAM users, while sessions of IAM roles are not affected by it',
        ],
        why: 'An account is subject to every SCP on the path from the root to itself. A deny statement at any level applies to everything underneath and cannot be undone by an allow lower down. `FullAWSAccess` merely keeps actions available; it does not override a deny. SCPs make no difference between users and roles.',
      },
      {
        key: 'allow-list-gap',
        difficulty: 4,
        question:
          'To limit production to a few services, an operator detaches `FullAWSAccess` from the OU `Prod` and attaches `AllowCoreOnly` instead, as shown. An administrator role in the account then calls `dynamodb:CreateTable`. What happens?',
        code: plain(`Root                      FullAWSAccess
└─ OU Workloads           FullAWSAccess
   └─ OU Prod             AllowCoreOnly (Allow ec2:*, s3:*, cloudwatch:*)
      └─ Account 123456789012   FullAWSAccess`),
        correct:
          'Denied: an action must be allowed by an SCP at every level, and `Prod` does not allow it',
        wrong: [
          'Allowed: the `FullAWSAccess` policy attached directly to the account is the closest one',
          'Allowed: allow statements of all levels are added together into one large allow list',
          'Denied: an account stops working when its parent OU has no `FullAWSAccess` policy',
        ],
        why: 'Allow statements in SCPs work as a filter at each level: the root, every OU on the path and the account itself must each have an SCP that allows the action. `Prod` allows only three services, so Amazon DynamoDB is implicitly denied below it whatever the account has attached. The account keeps working for the three allowed services. This is the allow-list strategy; a deny list keeps `FullAWSAccess` and adds denies.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-region-restriction',
    2,
    'Compare the Region of each request with the list in the condition, and remember where the endpoints of global services live.',
    [
      {
        key: 'which-request',
        question:
          'The SCP below is attached to an OU. Which request from a member account does it deny?',
        code: json(`{
  "Sid": "RegionGuard",
  "Effect": "Deny",
  "NotAction": [
    "iam:*", "organizations:*", "route53:*", "cloudfront:*", "support:*", "sts:*"
  ],
  "Resource": "*",
  "Condition": {
    "StringNotEquals": {
      "aws:RequestedRegion": ["eu-west-1", "eu-central-1"]
    }
  }
}`),
        correct: '`ec2:RunInstances` sent to us-east-1',
        wrong: [
          '`iam:CreateRole` sent to the global endpoint',
          '`ec2:RunInstances` sent to eu-central-1',
          '`s3:PutObject` to a bucket in eu-west-1',
        ],
        why: 'The statement denies every action except the listed ones when the request is addressed to a Region other than the two approved ones. A launch in us-east-1 matches. Requests to eu-west-1 or eu-central-1 do not satisfy the condition, and IAM is in the `NotAction` list, so it is left alone wherever its endpoint is.',
      },
      {
        key: 'global-services',
        difficulty: 4,
        question:
          'An operator attaches the SCP below to the OU of the development accounts. Developers, who work only in eu-west-1, can no longer create IAM roles or update CloudFront distributions. What is the cause?',
        code: json(`{
  "Effect": "Deny",
  "Action": "*",
  "Resource": "*",
  "Condition": {
    "StringNotEquals": { "aws:RequestedRegion": "eu-west-1" }
  }
}`),
        correct:
          'Global services are served from us-east-1, so their requests match the deny; they must be exempted with `NotAction`',
        wrong: [
          'An SCP with `Action: *` removes the `FullAWSAccess` policy of the OU, so every service in the account is blocked',
          'The condition operator compares in a case-sensitive way, and the consoles send the Region name in capital letters',
          'IAM and CloudFront require the Region opt-in status of eu-west-1 to be refreshed after an SCP has been attached',
        ],
        why: 'Services such as IAM, CloudFront, Route 53 and AWS Organizations have a single global endpoint that is physically in us-east-1, and `aws:RequestedRegion` reports that Region for their calls. A blanket Region deny therefore blocks them. The usual pattern denies with `NotAction` listing the global services. Regional services in eu-west-1 still work, which shows that the policy did not block the account as a whole.',
      },
    ],
  ),
  ...selectFamily(
    'awso-governance-compliance-scp-facts',
    3,
    'For each statement ask: does it describe a ceiling on principals of member accounts, or something an SCP was never able to do?',
    [
      {
        key: 'true-statements',
        question: 'Which statements about service control policies are correct?',
        right: [
          'They do not restrict service-linked roles, which AWS services use to work with the organization',
          'They limit what identity-based policies in a member account can allow, without granting anything',
        ],
        wrong: [
          'They apply to the management account as soon as they are attached to the organization root',
          'They restrict principals of other organizations that access resources in a member account',
          'They replace the need for permissions boundaries, since both are evaluated in the same step',
        ],
        why: 'An SCP is a ceiling on the principals of member accounts: it grants nothing, exempts the management account and service-linked roles, and says nothing about callers from outside, which is what resource control policies (RCPs) and resource-based policies are for. Permissions boundaries are a separate ceiling inside an account, set per user or role, and both must allow an action.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-policy-types',
    2,
    'Ask what the rule is about: what principals of your accounts may do, or what may be done to your resources by anyone.',
    [
      {
        key: 'resource-control',
        question:
          'A security team must guarantee that no S3 bucket or SQS queue in the organization can be used by principals from outside the organization, whatever resource-based policies individual teams write. Which type of AWS Organizations policy is made for this?',
        correct: 'A resource control policy (RCP)',
        wrong: ['A service control policy (SCP)', 'A tag policy', 'A backup policy'],
        why: 'A resource control policy sets the maximum permissions available on resources of member accounts, whoever the caller is, so it can deny access by principals outside the organization centrally. An SCP limits only the principals of your own member accounts and never external callers. Tag policies standardize tag keys and values, and backup policies distribute AWS Backup plans.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-control-tower',
    1,
    'Controls differ by the moment they act: before a resource exists, when an API call is made, or after the resource is there.',
    [
      {
        key: 'landing-zone',
        question:
          'Which service sets up and maintains a landing zone: a multi-account environment built on AWS Organizations with baseline accounts, centralized logging and a library of governance controls?',
        correct: 'AWS Control Tower',
        wrong: ['AWS Trusted Advisor', 'AWS Systems Manager', 'AWS Resource Access Manager'],
        why: 'AWS Control Tower orchestrates AWS Organizations, IAM Identity Center, AWS Config, CloudTrail and other services into a landing zone and keeps it consistent as accounts are added. Trusted Advisor inspects accounts and recommends, Systems Manager operates fleets of nodes, and AWS RAM shares resources between accounts.',
      },
      {
        key: 'detective',
        difficulty: 2,
        question:
          'A Control Tower control is described as follows: it does not stop anyone, but it marks EBS volumes that are not encrypted as noncompliant on the dashboard. Which kind of control is this?',
        correct: 'A detective control, implemented with an AWS Config rule',
        wrong: [
          'A preventive control, implemented with a service control policy',
          'A proactive control, implemented with a CloudFormation hook',
          'A corrective control, implemented with an Automation runbook',
        ],
        why: 'Detective controls find resources that already violate a rule and report them; Control Tower implements them with AWS Config rules. Preventive controls stop the API call through Organizations policies such as SCPs, and proactive controls check a resource before CloudFormation provisions it. "Corrective" is not one of the Control Tower control behaviors.',
      },
      {
        key: 'proactive',
        difficulty: 3,
        question:
          'Teams deploy only through CloudFormation. The platform team wants a stack operation to fail before an unencrypted RDS instance is created, instead of finding the instance afterwards. Which Control Tower control behavior fits?',
        correct: 'Proactive: a CloudFormation hook checks the resource before it is provisioned',
        wrong: [
          'Detective: an AWS Config rule evaluates the instance once it is recorded',
          'Preventive: an SCP reads the template and removes the invalid resource',
          'Detective: a Trusted Advisor check refreshes after each stack operation',
        ],
        why: 'Proactive controls are implemented with CloudFormation hooks, which inspect the resource configuration during a stack operation and fail it when the resource would be noncompliant, so nothing is created. A detective control reports after the fact. An SCP allows or denies API actions and cannot read or rewrite a template, and Trusted Advisor is not a Control Tower control mechanism.',
      },
      {
        key: 'account-factory',
        difficulty: 2,
        question:
          'New project teams should receive AWS accounts that are already enrolled in the landing zone, placed in the right OU and given the baseline configuration, without a platform engineer building each one by hand. Which Control Tower feature provides this?',
        correct: 'Account Factory',
        wrong: ['Organization trails', 'Permission sets', 'Conformance packs'],
        why: 'Account Factory is the Control Tower mechanism for provisioning new accounts from a standard blueprint: the account is created, enrolled, placed in an OU and receives the controls of that OU. An organization trail logs API activity, permission sets define access in IAM Identity Center, and conformance packs bundle AWS Config rules.',
      },
    ],
  ),
  ...selectFamily(
    'awso-governance-compliance-control-behaviors',
    4,
    'Match each behavior with its mechanism: an Organizations policy, an AWS Config rule, or a CloudFormation hook.',
    [
      {
        key: 'mechanisms',
        question:
          'An operator explains to auditors how AWS Control Tower controls work. Which statements are correct?',
        right: [
          'A preventive control uses an Organizations policy such as an SCP, so the forbidden call is refused',
          'A detective control uses an AWS Config rule, so a violating resource is reported after it exists',
        ],
        wrong: [
          'A proactive control scans running resources once a day and deletes those that violate it',
          'A detective control stops the API call, so a violating resource can never be created',
          'A preventive control affects only resources that are deployed through CloudFormation',
        ],
        why: 'Preventive controls are enforced by AWS Organizations policies and therefore apply to every API call in the accounts of the OU, however the call is made. Detective controls rely on AWS Config and show compliance status without blocking. Proactive controls are CloudFormation hooks that act before provisioning: they neither scan on a schedule nor delete anything.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-identity-center',
    2,
    'Follow the chain: a person or group, a permission set, an account. What appears inside the account as a result, and who owns it?',
    [
      {
        key: 'assignment',
        question:
          'In IAM Identity Center an operator assigns the group `DataOps` the permission set `ReadOnly` for the account `analytics-prod`. What does this create?',
        correct:
          'An IAM role in that account, built from the permission set, that group members can assume',
        wrong: [
          'An IAM user in that account for each member of the group, with a console password',
          'An IAM group in that account that mirrors the group and holds the managed policy',
          'A service control policy on that account that allows the read-only actions',
        ],
        why: 'A permission set is a template of policies. When it is assigned to a user or group for an account, Identity Center provisions a role in that account (its name starts with `AWSReservedSSO_`), and the members choose the account and role in the access portal and receive temporary credentials. No IAM users or groups are created, and an assignment is not an SCP.',
      },
      {
        key: 'reserved-role',
        difficulty: 3,
        question:
          'People who use the role `AWSReservedSSO_OpsDeploy_3f1c9a2b7d5e4c60` in a member account need one more permission. How should an administrator provide it so that it stays in place?',
        correct:
          'Add it to the permission set `OpsDeploy` in IAM Identity Center, which updates the role',
        wrong: [
          'Attach a new managed policy to the role in the IAM console of the member account',
          'Attach an SCP that allows the action to the member account in AWS Organizations',
          'Create an IAM user with the permission and share its access key with the group',
        ],
        why: 'Roles whose names begin with `AWSReservedSSO_` are provisioned and owned by IAM Identity Center. Their permissions come from the permission set, and changing the permission set reprovisions the role in every account where it is assigned. A policy attached by hand in one account would not be part of the permission set or reach its other accounts, SCPs grant nothing, and shared access keys are exactly what Identity Center replaces.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-trusted-advisor',
    2,
    'A check names a resource and a risk. Remove the risk at its source instead of hiding the symptom.',
    [
      {
        key: 'open-port',
        question:
          'The Trusted Advisor security check for unrestricted ports is red for the resource shown. The instances behind the group are administered by three engineers from the office network 203.0.113.0/24. Which remediation is appropriate?',
        code: plain(`Check:   Security Groups - Specific Ports Unrestricted
Status:  Red
Region   Security group          Protocol  Port   Source
eu-west-1 sg-04c7b1e99a2d3f586   tcp       3389   0.0.0.0/0`),
        correct:
          'Replace the source of the rule with the office range, or remove the rule and use Session Manager',
        wrong: [
          'Move the remote desktop service to another port and keep the rule open to all addresses',
          'Exclude the security group from the check so that the status of the check turns green',
          'Add a network ACL rule that allows port 3389 from every address in the subnet of the group',
        ],
        why: 'The risk is that an administrative port accepts connections from the whole internet. Limiting the source to known addresses, or closing the port and administering through Systems Manager Session Manager, removes it. Changing the port leaves it open to scanners, excluding the resource hides the finding without changing the exposure, and an allow in a network ACL adds nothing protective.',
      },
      {
        key: 'support-plan',
        difficulty: 3,
        question:
          'An account on the Basic Support plan shows only a few security checks in Trusted Advisor, and they must be refreshed by hand. The operations team needs the full set of checks, automatic refresh and access through the Trusted Advisor API. What is required?',
        correct:
          'A Business Support+, Enterprise Support or Unified Operations plan for the account',
        wrong: [
          'An active AWS Config recorder in every Region in which the account has resources',
          'Membership of the account in an organization that has all features turned on',
          'An AWS Security Hub CSPM standard that is enabled in the home Region of the account',
        ],
        why: 'With Basic Support, Trusted Advisor offers the service limit checks and a selected few security and fault tolerance checks, without automatic refresh. All checks, the API and monitoring through EventBridge come with the Business Support+, Enterprise Support and Unified Operations plans. (The older Developer, Business and Enterprise On-Ramp plans are being retired.) Config, Organizations or Security Hub CSPM add integrations but do not unlock the checks.',
      },
    ],
  ),
  ...selectFamily(
    'awso-governance-compliance-trusted-advisor-remediation',
    3,
    'Take the checks one by one and name the change that removes the exposure itself.',
    [
      {
        key: 'three-checks',
        question:
          'Trusted Advisor shows the security results below for an account. The database is used only by application instances in the security group `sg-0e5a71c3d9b248f60`. Which actions remediate these findings?',
        code: plain(`MFA on Root Account ............................ Red     no MFA device
Security Groups - Specific Ports Unrestricted .. Red     sg-0b93d6f1a27c4e815  tcp/3306  0.0.0.0/0
Amazon S3 Bucket Permissions ................... Yellow  lumen-exports: list access for everyone`),
        right: [
          'Register an MFA device for the root user of the account',
          'Change the 3306 rule so that its source is `sg-0e5a71c3d9b248f60`',
        ],
        wrong: [
          'Delete the root user and manage the account with IAM users only',
          'Move the database to another port and keep the rule open',
          'Turn on versioning for `lumen-exports` to end the public listing',
          'Upgrade the support plan so that the three checks are hidden',
        ],
        why: 'A root user without MFA is fixed by adding MFA (the root user cannot be deleted). The database port should accept only the application tier, which a security group reference expresses exactly. The third finding, about the bucket, is fixed with S3 Block Public Access or by correcting the bucket policy or ACL; versioning protects against overwrites and deletes, not against public listing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-config-basics',
    1,
    'One service keeps the state of resources over time; another keeps the calls that were made. Which does the task need?',
    [
      {
        key: 'what-config-records',
        question:
          'What does the AWS Config configuration recorder store for the resource types it records?',
        correct: 'A configuration item each time a resource is created, changed or deleted',
        wrong: [
          'A log entry for every API call that a principal makes in the account',
          'A metric data point for the utilization of each resource every minute',
          'A network flow record for each connection a resource accepts or rejects',
        ],
        why: 'AWS Config records the configuration of supported resources as configuration items and keeps a history, so you can see what a resource looked like at a point in time, how it changed and what it is related to. API calls are the business of CloudTrail, metrics of CloudWatch, and network flows of VPC Flow Logs.',
      },
      {
        key: 'recorder-stopped',
        difficulty: 3,
        question:
          'A security group was opened to the internet on port 22 yesterday, yet the custom rule `no-open-ssh`, which has only a configuration change trigger, still reports every group as compliant. The operator runs the command below. What is the cause?',
        code: plain(`$ aws configservice describe-configuration-recorder-status
{
  "ConfigurationRecordersStatus": [
    {
      "name": "default",
      "recording": false,
      "lastStatus": "SUCCESS",
      "lastStopTime": "2026-09-18T07:12:44+00:00"
    }
  ]
}`),
        correct:
          'The recorder is stopped, so no change was recorded and the rule was never triggered again',
        wrong: [
          'Custom rules are evaluated once a week, so the result for yesterday is not due yet',
          'The rule needs a CloudTrail trail in the account before it can see any change',
          'The rule must be deleted and created again after each change to a security group',
        ],
        why: 'A rule with a configuration change trigger runs when the recorder captures a change to a resource in scope. `recording` is false since September, so AWS Config has seen nothing since then and shows stale results. Starting the recorder (and checking that it records security groups) fixes it. AWS Config does not depend on a customer trail, and rules are not on a weekly timer.',
      },
      {
        key: 'custom-rule',
        difficulty: 2,
        question:
          'A company rule says that every EC2 instance must carry a `cost-center` tag whose value appears in an internal list that changes monthly. No managed rule can check values against that list. What should the operator create?',
        correct: 'A custom AWS Config rule whose logic runs in a Lambda function',
        wrong: [
          'A service control policy with the list of values in a condition',
          'A CloudWatch alarm on the number of instances without the tag',
          'A Trusted Advisor check that is filtered by the name of the tag',
        ],
        why: 'When the managed rules do not cover a requirement, a custom rule does: AWS Config invokes your Lambda function (or evaluates a policy written in Guard) with the configuration of the resource, and the function returns compliant or noncompliant, here after looking up the list. An SCP could deny untagged launches but cannot consult an external list, and neither alarms nor Trusted Advisor evaluate custom logic per resource.',
      },
    ],
  ),
  ...selectFamily(
    'awso-governance-compliance-config-vs-cloudtrail',
    2,
    'A question about what something looked like is about state; a question about who did something is about a call.',
    [
      {
        key: 'which-service',
        question:
          'After an incident an operator has several questions. Which of them are answered by AWS Config and not by CloudTrail?',
        right: [
          'What were the rules of this security group last Tuesday at noon?',
          'Which resources in the account currently violate the encryption rule?',
        ],
        wrong: [
          'Which principal called `AuthorizeSecurityGroupIngress`, and from which address?',
          'Which role session was used to delete the snapshot yesterday evening?',
          'How many failed console sign-in attempts were there during the weekend?',
        ],
        why: 'AWS Config holds the configuration history of resources and evaluates them against rules, so it answers questions about state and compliance. CloudTrail holds API activity, so it answers who called what, when and from where, including console sign-in events. The two are complementary: a configuration item in AWS Config links to the related CloudTrail events.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-config-remediation',
    3,
    'Detection and correction are configured separately. Check whether the correction is set to start by itself, and under whose permissions it runs.',
    [
      {
        key: 'manual-only',
        question:
          'With the template fragment below, buckets that allow public reads are marked noncompliant, but nothing changes until an operator chooses Remediate in the console. Which change makes the correction start without a person?',
        code: yaml(`PublicReadRemediation:
  Type: AWS::Config::RemediationConfiguration
  Properties:
    ConfigRuleName: s3-bucket-public-read-prohibited
    TargetType: SSM_DOCUMENT
    TargetId: AWS-DisableS3BucketPublicReadWrite
    Automatic: false
    Parameters:
      AutomationAssumeRole:
        StaticValue:
          Values:
            - arn:aws:iam::123456789012:role/ConfigRemediation
      S3BucketName:
        ResourceValue:
          Value: RESOURCE_ID`),
        correct:
          'Set `Automatic` to true and add `MaximumAutomaticAttempts` and `RetryAttemptSeconds`',
        wrong: [
          'Change `TargetType` to a Lambda function that calls the same runbook by its name',
          'Replace the `ResourceValue` entry with a static list of the bucket names to correct',
          'Change the trigger of the rule from configuration changes to a periodic evaluation',
        ],
        why: 'A remediation action is a Systems Manager Automation runbook that AWS Config starts for a noncompliant resource. With `Automatic: false` it waits for a person. Automatic remediation needs the flag plus the retry settings, and the role in `AutomationAssumeRole`. `RESOURCE_ID` is what passes the offending bucket to the runbook, the target type stays an SSM document, and the trigger of the rule affects detection only.',
      },
      {
        key: 'automation-role',
        difficulty: 4,
        question:
          'Automatic remediation is on, but every run fails. The Automation execution reports that the role given in `AutomationAssumeRole` could not be assumed. The trust policy of that role is shown. What should be changed?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "config.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  ]
}`),
        correct:
          'Trust `ssm.amazonaws.com` in the role, because Systems Manager Automation runs the runbook',
        wrong: [
          'Add the Amazon S3 permissions of the runbook to the service-linked role of AWS Config',
          'Pass the ARN of the IAM user who created the rule in place of the ARN of the role',
          'Remove the trust policy, because roles used for remediation are assumed without one',
        ],
        why: 'AWS Config only starts the automation; the steps of the runbook are executed by Systems Manager, which assumes the role named in `AutomationAssumeRole`. That role must therefore trust the Systems Manager service principal and carry the permissions the runbook needs, for example to change the public access settings of a bucket. A user ARN is not valid there, and every role needs a trust policy to be assumable.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-config-aggregator',
    3,
    'An aggregator collects. Ask where the data it shows is produced, and whether the aggregator can cause it to be produced.',
    [
      {
        key: 'single-view',
        question:
          'Auditors want one place that shows the AWS Config compliance of all 30 accounts of the organization across four Regions. The rules already exist in every account. What should the operator create in the audit account?',
        correct: 'An AWS Config aggregator for the organization that covers the four Regions',
        wrong: [
          'An organization trail in CloudTrail that delivers to the audit account',
          'An IAM Access Analyzer with the organization as its zone of trust',
          'A Trusted Advisor organizational view scheduled as a weekly report',
        ],
        why: 'A configuration aggregator collects configuration and compliance data from many accounts and Regions into one account for viewing and querying; with an organization as source, new accounts are included automatically. A trail gathers API activity, Access Analyzer reports external access, and Trusted Advisor reports its own checks, not AWS Config rule results.',
      },
      {
        key: 'missing-accounts',
        difficulty: 4,
        question:
          'An organization aggregator in the audit account shows compliance data for 28 of 30 accounts. The two missing accounts were created last month by hand, outside the usual account pipeline. What is the most likely cause, and the fix?',
        correct:
          'AWS Config is not recording in those accounts; turn on the recorder and deploy the rules there',
        wrong: [
          'Aggregators list an account only after 90 days; wait until both accounts are old enough',
          'The aggregator must be deleted and created again each time the organization gains an account',
          'The two accounts need a trail of their own before an aggregator is able to read their data',
        ],
        why: 'An aggregator is a read-only view: it gathers what AWS Config has recorded and evaluated in each source account and Region, and it neither turns on recording nor deploys rules. Accounts built outside the pipeline have no recorder, so there is nothing to collect. An organization aggregator picks up new accounts by itself, and CloudTrail trails are not a prerequisite.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-governance-compliance-conformance-pack',
    2,
    'Think of a package: what is inside it, who installed it, and therefore who may take it apart.',
    [
      {
        key: 'what-it-is',
        question:
          'An auditor asks what an AWS Config conformance pack is. Which description is correct?',
        correct:
          'A set of AWS Config rules and remediation actions deployed and reported on as one unit',
        wrong: [
          'A set of service control policies that AWS Organizations attaches to an OU as one unit',
          'A set of IAM policies that IAM Identity Center provisions to accounts as one unit',
          'A set of CloudWatch alarms that AWS Config creates for every recorded resource',
        ],
        why: 'A conformance pack is a YAML template that bundles AWS Config rules, optionally with their remediation actions, so a whole compliance baseline (for example a sample pack for a framework) is deployed, updated and deleted together and shows one compliance score. It contains no SCPs, IAM policies or alarms.',
      },
      {
        key: 'organization-pack',
        difficulty: 4,
        question:
          'The security team deploys a conformance pack to all accounts with the command below, run in the delegated administrator account for AWS Config. Later an administrator of a member account, who has `AdministratorAccess`, fails to delete one of the rules the pack created. Why?',
        code: plain(`$ aws configservice put-organization-conformance-pack \\
    --organization-conformance-pack-name baseline-encryption \\
    --template-s3-uri s3://plover-governance-templates/baseline-encryption.yaml`),
        correct:
          'Rules of an organization conformance pack are managed from the deploying account and cannot be changed by members',
        wrong: [
          'Rules of any conformance pack become permanent once the first evaluation of the pack has been completed',
          'Rules can be deleted only in the Region us-east-1, where AWS Config stores the definitions of all packs',
          'Rules need the configuration recorder to be stopped first, which the member administrator has not done',
        ],
        why: 'An organization conformance pack is created from the management account or a delegated administrator and is deployed into member accounts through a service-linked role. The resulting rules are owned by that deployment: member accounts can see the results but cannot edit or delete them, which is what makes the baseline dependable. Changes are made by updating or deleting the organization conformance pack in the account that deployed it.',
      },
    ],
  ),
  ...selectFamily(
    'awso-governance-compliance-prevent-and-detect',
    5,
    'One requirement is about stopping an action, the other about proving the state of many accounts. Pick one mechanism for each and check that it really does that job.',
    [
      {
        key: 'region-evidence',
        question:
          'A regulator requires that workloads of the 30 member accounts run only in eu-west-1 and eu-central-1, and that the compliance team can show, in one place and at any time, which accounts break the encryption baseline. The team wants the least ongoing effort. Which actions meet these requirements?',
        right: [
          'Attach an SCP to the workload OUs that denies requests to other Regions, exempting global services',
          'Deploy an organization conformance pack and view its results through an organization aggregator',
        ],
        wrong: [
          'Create an organization aggregator, which then installs the encryption rules in each source account',
          'Rely on Trusted Advisor, which refuses API calls that are sent to Regions outside an approved list',
          'Attach a permissions boundary with the two Regions to the root user of every member account',
        ],
        why: 'Stopping activity in other Regions is prevention, which an SCP with an `aws:RequestedRegion` condition does for all principals of the member accounts at once. Continuous evidence is detection: an organization conformance pack installs the same rules everywhere, and an aggregator shows the results centrally. An aggregator installs nothing, Trusted Advisor only recommends, and a boundary can be set on IAM users and roles but not on a root user.',
      },
    ],
  ),
];

// SOA-C03 4.2.1, 4.2.2, 4.2.3, 4.2.4
const dataProtection: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-data-protection-classification',
    1,
    'Classifying data has two halves: a label that says how sensitive something is meant to be, and a scan that shows what is really stored.',
    [
      {
        key: 'macie',
        question:
          'Which service inspects the objects in S3 buckets and reports where personal data, financial data or credentials are stored?',
        correct: 'Amazon Macie',
        wrong: ['Amazon GuardDuty', 'Amazon Inspector', 'AWS Trusted Advisor'],
        why: 'Amazon Macie is the data discovery service for Amazon S3: it uses managed and custom data identifiers to find sensitive data in objects and also evaluates how buckets are secured. GuardDuty detects threats from activity, Inspector finds software vulnerabilities and network exposure of workloads, and Trusted Advisor checks accounts against best practices without reading object contents.',
      },
      {
        key: 'finding-categories',
        difficulty: 3,
        question:
          'Macie shows the two findings below for a bucket that is tagged `data-class` = `public`. Which reading is correct?',
        code: plain(`Type                                        Resource                      Severity
Policy:IAMUser/S3BlockPublicAccessDisabled  bucket brindle-site-assets    High
SensitiveData:S3Object/Financial            brindle-site-assets/tmp/q3-payouts.xlsx   High`),
        correct:
          'The first reports a change to the security settings of the bucket; the second reports data found inside an object',
        wrong: [
          'Both report that someone downloaded financial data from the bucket over a public internet connection',
          'The first reports data found inside an object; the second reports a missing tag on the spreadsheet object',
          'Both are raised by a scan of CloudTrail data events and say nothing about the contents of the bucket',
        ],
        why: 'Macie has two categories of finding. Policy findings report changes that weaken the security or privacy of a bucket, here the removal of Block Public Access. Sensitive data findings report what a discovery job or automated discovery found in an object, here financial data. Together they say that a bucket classified as public holds a file that is not, which is the point of checking the scheme against reality. Neither is evidence of a download.',
      },
    ],
  ),
  ...selectFamily(
    'awso-data-protection-classification-scheme',
    2,
    'One action should make the labels consistent; another should verify what the labels claim. Which services read data, and which read activity or software?',
    [
      {
        key: 'implement',
        question:
          'A company introduces the classes `public`, `internal` and `confidential` for its data in AWS. Which actions help to implement and verify the scheme?',
        right: [
          'Define a tag policy in AWS Organizations that standardizes the key `data-class` and its values',
          'Run Amazon Macie on the S3 buckets to find objects that hold personal or financial data',
        ],
        wrong: [
          'Enable S3 Protection in Amazon GuardDuty so that objects are labeled by sensitivity',
          'Turn on S3 Versioning so that each object version records its classification',
          'Use Amazon Inspector to search the contents of buckets for card numbers',
        ],
        why: 'A scheme needs consistent labels, which tag policies standardize across accounts (AWS Config rules such as `required-tags` can report resources without them), and it needs discovery, which Macie provides for Amazon S3. Controls such as encryption and access policies then follow the class. GuardDuty looks at activity, versioning keeps object versions, and Inspector scans software, not data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-key-types',
    1,
    'Ask who creates the key, who can see it in the account, and who is allowed to change its policy and lifecycle.',
    [
      {
        key: 'customer-managed',
        question:
          'With which type of KMS key can the customer edit the key policy, choose the rotation period, disable the key and schedule its deletion?',
        correct: 'A customer managed key',
        wrong: ['An AWS managed key', 'An AWS owned key', 'A data key'],
        why: 'Customer managed keys are created, owned and controlled by the account: policy, grants, rotation, enabling and deletion are all yours. AWS managed keys (aliases such as `aws/s3`) are visible in the account but their policies and yearly rotation are fixed. AWS owned keys belong to a service and are not visible at all. A data key is not a KMS key; it is generated by one to encrypt data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-key-policy',
    3,
    'Access to a KMS key starts in the key policy. Check what the key policy itself says before reading any IAM policy.',
    [
      {
        key: 'root-statement',
        question:
          'A customer managed key has the statement below in its key policy. What does it do?',
        code: json(`{
  "Sid": "EnableIamPolicies",
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::123456789012:root" },
  "Action": "kms:*",
  "Resource": "*"
}`),
        correct: 'It lets identity-based policies in account 123456789012 grant access to the key',
        wrong: [
          'It gives every user and role of account 123456789012 full use of the key',
          'It restricts the key to the root user of the account, signed in with MFA',
          'It makes the key usable by any AWS account that knows the ARN of the key',
        ],
        why: 'Naming the account as principal delegates the decision to IAM in that account: a user or role then needs an identity-based policy that allows the KMS actions. It does not grant those actions to everyone in the account. This statement is in the default key policy; without it, IAM policies have no effect on the key and only principals named in the key policy can use or manage it.',
      },
      {
        key: 'missing-root',
        difficulty: 4,
        question:
          'The user `rafa` has an identity-based policy that allows `kms:Decrypt` on the key below, and no boundary or SCP restricts him. His decrypt call is denied. The complete key policy is shown. What must change?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "KeyAdministration",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::123456789012:role/KeyAdmin" },
      "Action": "kms:*",
      "Resource": "*"
    }
  ]
}`),
        correct:
          'The key policy: it must name `rafa`, or contain the statement that enables IAM policies',
        wrong: [
          'The identity-based policy: it must allow `kms:*` and not only the decrypt action',
          'The key state: the key must be disabled and enabled again to reload its policy',
          'The user: `rafa` must first create a grant for himself with his own credentials',
        ],
        why: 'Unlike most resources, a KMS key ignores IAM policies unless its key policy allows them through a statement for the account principal. This policy names only `KeyAdmin`, so the identity-based policy of `rafa` counts for nothing. Either the key policy names him for the actions he needs, or the account statement is added. More IAM permissions do not help, key state is unrelated, and creating a grant needs `kms:CreateGrant`, which he also lacks.',
      },
      {
        key: 'via-service',
        difficulty: 4,
        question:
          'The key policy contains the statement below. The role `LedgerApp` reads and writes objects in a bucket that uses this key without problems, but a maintenance script that runs under the same role and calls `aws kms decrypt` directly is denied. Why?',
        code: json(`{
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::123456789012:role/LedgerApp" },
  "Action": ["kms:Decrypt", "kms:GenerateDataKey"],
  "Resource": "*",
  "Condition": {
    "StringEquals": { "kms:ViaService": "s3.eu-west-1.amazonaws.com" }
  }
}`),
        correct:
          'The condition allows the key only for requests that Amazon S3 in eu-west-1 makes on behalf of the role',
        wrong: [
          'The condition requires the role session to be created with an MFA code before a direct call is accepted',
          'The statement lacks `kms:Encrypt`, which every direct call to the key needs alongside `kms:Decrypt`',
          'The key is an AWS managed key, and those can be used by integrated services but never by a role',
        ],
        why: '`kms:ViaService` limits a permission to requests that arrive through the named service. When the application uses Amazon S3, S3 calls AWS KMS for it and the condition is true. A direct call from the CLI does not come through S3, so the statement does not apply and nothing else allows it. This is a deliberate pattern to keep a key usable for one service only. A key with an editable policy is a customer managed key.',
      },
    ],
  ),
  ...selectFamily(
    'awso-data-protection-key-rotation',
    3,
    'Rotation changes the secret material inside a key. Consider what stays the same for applications and what happens to data that was encrypted earlier.',
    [
      {
        key: 'automatic-rotation',
        question:
          'An operator enables automatic rotation on a symmetric customer managed key as shown. Which statements are correct?',
        code: plain(`$ aws kms enable-key-rotation \\
    --key-id 5b0c7e2a-93d1-4f68-a1c4-0e7d2b9f3a56 \\
    --rotation-period-in-days 180`),
        right: [
          'The key ID, ARN and aliases stay the same, so applications need no change',
          'Earlier key material is kept, so data encrypted before a rotation still decrypts',
        ],
        wrong: [
          'All data encrypted under the key is re-encrypted with the new material',
          'The previous key material is deleted 180 days after each rotation',
          'The same setting can be applied to the AWS managed key `aws/s3`',
        ],
        why: 'Rotation gives the key new material for future encryption while AWS KMS keeps every earlier version and picks the right one when decrypting, so nothing breaks and nothing is re-encrypted. The key is the same resource with the same identifiers. A custom period (between 90 and 2,560 days; 365 by default) is available for customer managed keys only: AWS managed keys rotate every year and cannot be configured.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-key-deletion',
    4,
    'Read the state the key is in now. Each state has one command that leaves it.',
    [
      {
        key: 'cancel-then-enable',
        question:
          'A key was scheduled for deletion by mistake and a billing job began to fail. The operator runs the commands below, yet the job still fails with an error saying that the key is in an invalid state. What is the next step?',
        code: plain(`$ aws kms cancel-key-deletion --key-id 0a6f4d1c-7e2b-4b95-8c3a-51d9e0f7b264
$ aws kms describe-key --key-id 0a6f4d1c-7e2b-4b95-8c3a-51d9e0f7b264 \\
    --query 'KeyMetadata.KeyState'
"Disabled"`),
        correct:
          'Run `aws kms enable-key` for the key, because canceling a deletion leaves it disabled',
        wrong: [
          'Wait for the remaining days of the waiting period, after which the key is usable again',
          'Run `aws kms rotate-key-on-demand`, so that the key receives fresh material to work with',
          'Restore the key from the latest AWS Backup recovery point taken in the same Region',
        ],
        why: 'A key that is pending deletion cannot be used. Canceling the deletion moves it to the `Disabled` state, not back to `Enabled`, so it must be enabled explicitly before cryptographic operations work again. The waiting period (7 to 30 days) ended with the cancellation, rotation is not possible on a disabled key, and KMS keys are not backed up or restored: once deleted, the data under them is unrecoverable.',
      },
      {
        key: 'retire-safely',
        difficulty: 2,
        question:
          'An operator believes that a customer managed key is no longer needed, but is not sure that nothing still depends on it. What is the safest first step?',
        correct: 'Disable the key and watch for failures and for denied KMS calls in CloudTrail',
        wrong: [
          'Schedule the deletion with the shortest waiting period to find out quickly',
          'Delete the alias of the key, which stops applications from using the key',
          'Turn off automatic rotation, which makes the key read-only for callers',
        ],
        why: 'Disabling is fully reversible: anything that still needs the key fails visibly, CloudTrail shows who called it, and enabling the key restores service at once. Deletion is final after the waiting period and makes all data under the key unreadable. An alias is only a name (callers may use the key ID), and rotation settings do not block use of the key.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-envelope-encryption',
    2,
    'Two keys are involved: one that encrypts the data, and one that never leaves AWS KMS and protects the first.',
    [
      {
        key: 'data-key',
        question:
          'An application encrypts large files itself and calls AWS KMS as shown (output shortened). How should the two returned values be used?',
        code: plain(`$ aws kms generate-data-key --key-id alias/ledger-files --key-spec AES_256
{
  "CiphertextBlob": "AQIDAHh3...",
  "Plaintext": "q8Jm2Zr...",
  "KeyId": "arn:aws:kms:eu-west-1:123456789012:key/5b0c7e2a-93d1-4f68-a1c4-0e7d2b9f3a56"
}`),
        correct:
          'Encrypt the file with `Plaintext`, erase it from memory, and store `CiphertextBlob` with the file',
        wrong: [
          'Send the file to AWS KMS together with `CiphertextBlob`, and store the `Plaintext` value with the file',
          'Encrypt the file with `CiphertextBlob`, and keep `Plaintext` in a configuration file for decryption',
          'Store both values with the file, so that either of them can be used later to decrypt the file',
        ],
        why: 'This is envelope encryption. `Plaintext` is a data key used locally to encrypt the data and then discarded; `CiphertextBlob` is the same data key encrypted under the KMS key, and it is safe to store beside the data. To decrypt, the application sends the blob to `kms:Decrypt` and gets the data key back. Large data never travels to AWS KMS, and a plaintext key is never stored.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-ebs-encryption',
    2,
    'Encryption of a volume is fixed when the volume is created. Look for the step at which a new, encrypted copy can come into being.',
    [
      {
        key: 'default-setting',
        question: 'An operator runs the command below. What changes?',
        code: plain(`$ aws ec2 enable-ebs-encryption-by-default --region eu-west-1
{
  "EbsEncryptionByDefault": true
}`),
        correct:
          'New volumes and snapshot copies created in eu-west-1 are encrypted; existing volumes stay as they are',
        wrong: [
          'Every existing volume of the account in eu-west-1 is encrypted in place during the next 24 hours',
          'New volumes are encrypted in every Region of the account, while existing volumes stay as they are',
          'Only volumes restored from encrypted snapshots are encrypted; empty new volumes stay unencrypted',
        ],
        why: 'Encryption by default is an account setting per Region: from then on every new EBS volume and snapshot copy in that Region is encrypted, with the AWS managed key `aws/ebs` unless another default key is chosen. It does not touch existing volumes or snapshots and has no effect in other Regions, each of which has its own setting.',
      },
      {
        key: 'existing-volume',
        difficulty: 3,
        question:
          'An audit finds an unencrypted data volume attached to a production instance. How is it brought under encryption?',
        correct:
          'Snapshot the volume, copy the snapshot with encryption on, create a volume from the copy and swap it in',
        wrong: [
          'Modify the volume while it is attached and switch on its `Encrypted` attribute with the chosen KMS key',
          'Enable encryption by default in the Region, which converts the volume at the next stop and start',
          'Detach the volume and attach it again, giving the KMS key in the block device mapping of the instance',
        ],
        why: 'An existing EBS volume cannot be encrypted in place. Encryption is introduced when a snapshot is copied (or when a volume is created from an unencrypted snapshot with encryption requested), and the resulting encrypted volume replaces the old one. Modifying a volume changes size, type and performance only, the default setting covers new volumes only, and attaching does not transform a volume.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-s3-encryption',
    2,
    'Separate three questions: how the object is encrypted, which headers the request carried, and which principal must be allowed to use the key.',
    [
      {
        key: 'default',
        question:
          'A bucket was created this year and its encryption settings were never touched. An object is uploaded without any encryption headers. How is it stored?',
        correct: 'Encrypted with keys managed by Amazon S3 (SSE-S3)',
        wrong: [
          'Unencrypted, until default encryption is configured',
          'Encrypted with the customer managed key of the account',
          'Encrypted only if the upload was made over HTTPS',
        ],
        why: 'Amazon S3 applies server-side encryption with S3 managed keys (SSE-S3) as the base level for every bucket, so new objects are encrypted at rest even when nothing is configured. SSE-KMS is used only when the bucket default or the request asks for it. HTTPS protects the request in transit and says nothing about storage.',
      },
      {
        key: 'bucket-key',
        difficulty: 3,
        question:
          'An ingest job writes millions of small objects per hour to a bucket whose default encryption is SSE-KMS with a customer managed key. AWS KMS request volume has become very high and the job sometimes receives throttling errors from KMS. The encryption type and key must stay. Which change addresses this with the least effort?',
        correct: 'Enable an S3 Bucket Key for the bucket, so that S3 calls AWS KMS far less often',
        wrong: [
          'Enable automatic rotation for the key, so that the load is spread over several key versions',
          'Convert the key to a multi-Region key, so that requests are served by more than one Region',
          'Enable S3 Versioning for the bucket, so that S3 reuses the data key of the earlier version',
        ],
        why: 'With an S3 Bucket Key, Amazon S3 obtains a short-lived bucket-level key from AWS KMS and uses it to create the data keys for new objects, instead of calling KMS for every object. That cuts KMS requests and their cost sharply while objects remain SSE-KMS encrypted under the same key. Rotation and multi-Region keys do not change the number of requests, and versioning has no part in key handling.',
      },
      {
        key: 'kms-decrypt-missing',
        difficulty: 3,
        question:
          'The role `ReportReader` has `s3:GetObject` on a bucket in its own account. The key policy of the bucket key enables IAM policies. A download fails with the error below. Which change resolves it?',
        code: plain(`User: arn:aws:sts::123456789012:assumed-role/ReportReader/i-02b6e1d47a9c8f350 is not authorized
to perform: kms:Decrypt on resource:
arn:aws:kms:eu-west-1:123456789012:key/7d1e4c92-0b3a-4f57-9e68-2a5c1d0f8b34
because no identity-based policy allows the kms:Decrypt action`),
        correct: 'Allow `kms:Decrypt` on that key in an identity-based policy of the role',
        wrong: [
          'Allow `s3:GetObjectVersion` on the bucket in the policy of the role',
          'Add the role to the access control list of the object as a reader',
          'Remove default encryption from the bucket and repeat the download',
        ],
        why: 'Reading an SSE-KMS object needs two permissions: `s3:GetObject` on the object and `kms:Decrypt` on the key, because Amazon S3 asks AWS KMS to decrypt the data key with the credentials of the caller. The message names the missing one and the policy type. Since the key policy delegates to IAM, an identity-based allow is enough. Changing bucket defaults does not re-encrypt existing objects.',
      },
      {
        key: 'cross-account-key',
        difficulty: 5,
        question:
          'The role `Reconciler` in account 111122223333 must read objects from a bucket in account 123456789012. The objects are encrypted with a customer managed key of account 123456789012. With the policies summarized below, downloads fail with an access denied error that mentions `kms:Decrypt`. Which change completes the setup?',
        code: plain(`Bucket policy (123456789012):     Allow role Reconciler  s3:GetObject  on wren-settlements/*
Role identity policy (111122223333): Allow s3:GetObject on wren-settlements/*
                                     Allow kms:Decrypt  on the key ARN
Key policy (123456789012):        Allow account 123456789012 (root)  kms:*`),
        correct:
          'Add a statement to the key policy that allows the role, or account 111122223333, `kms:Decrypt`',
        wrong: [
          'Add `kms:GenerateDataKey` on the key ARN to the identity-based policy of the role `Reconciler`',
          'Add a statement to the bucket policy that allows the role `Reconciler` the action `kms:Decrypt`',
          'Enable an S3 Bucket Key on the bucket, so that reading an object no longer involves AWS KMS',
        ],
        why: 'Three resources take part, and across accounts each owner must allow the caller. The bucket policy and the identity-based policy are complete, but the key policy trusts only its own account, so AWS KMS refuses the external role. The key policy has to allow it. `kms:GenerateDataKey` is for uploads, a bucket policy cannot grant actions of another service, and a bucket key reduces KMS calls but the caller still needs permission to decrypt.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-rds-encryption',
    3,
    'Storage encryption of a database is chosen at one moment in its life. Find a path that passes through that moment again.',
    [
      {
        key: 'existing-instance',
        question:
          'An RDS for PostgreSQL instance was created without storage encryption and must now be encrypted. Which procedure works?',
        correct:
          'Create a new encrypted instance from it, through a restore, an encrypted read replica or a blue/green deployment, and switch to it',
        wrong: [
          'Modify the instance, enable storage encryption with a KMS key and apply the change in the next maintenance window',
          'Turn on encryption for the automated backups of the instance, so that its storage follows at the next backup window',
          'Enable EBS encryption by default in the Region, so that the storage of the instance is encrypted at the next reboot',
        ],
        why: 'An existing RDS instance cannot be modified to turn encryption on. The documented routes all create an encrypted copy of the database (a restore, an encrypted read replica, or a blue/green deployment), after which the application is switched over. Modifying the instance offers no such switch, encrypting backups does not change the storage of the source, and the EBS default setting does not reach RDS storage.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-encrypted-snapshot-sharing',
    4,
    'Sharing an encrypted resource means sharing two things. Which key encrypted it, and can the policy of that key be changed?',
    [
      {
        key: 'aws-managed-key',
        question:
          'An operator tries to share an EBS snapshot with account 111122223333 and the request is rejected. The snapshot details are shown. What is the way forward?',
        code: plain(`SnapshotId:  snap-07c2e9b41d6a3f850
Encrypted:   true
KmsKeyId:    arn:aws:kms:eu-west-1:123456789012:key/c41f7a06-2d8e-4b19-b3a5-9e0d6c7f1a82
Key alias:   alias/aws/ebs`),
        correct:
          'Copy the snapshot with a customer managed key, share the copy and allow the other account to use that key',
        wrong: [
          'Edit the key policy of `alias/aws/ebs` so that account 111122223333 is allowed to decrypt with the key',
          'Make the snapshot public for a short time, let the other account copy it and make it private again',
          'Turn off EBS encryption by default in the Region and repeat the request to share the same snapshot',
        ],
        why: 'A snapshot encrypted with the AWS managed key `aws/ebs` cannot be shared, because the policy of an AWS managed key cannot be changed to admit another account. The snapshot is copied, re-encrypting it under a customer managed key, and then both the copy and the key are shared. Encrypted snapshots cannot be made public, and the default setting has no bearing on an existing snapshot. Encrypted AMIs follow the same rule.',
      },
    ],
  ),
  ...selectFamily(
    'awso-data-protection-shared-snapshot-key-access',
    5,
    'The snapshot has reached the other account; the key has not. Both accounts must take a step regarding the key.',
    [
      {
        key: 'both-sides',
        question:
          'Account 123456789012 shares a snapshot, encrypted with its customer managed key, with account 111122223333. A user there, who has full Amazon EC2 permissions, cannot create a volume from it, and CloudTrail in account 111122223333 shows denied AWS KMS calls. The key policy has only the statement that enables IAM policies for account 123456789012. Which changes are required?',
        right: [
          'A key policy statement in account 123456789012 that allows account 111122223333 to use the key',
          'An identity-based policy in account 111122223333 that allows the user the KMS actions on that key',
        ],
        wrong: [
          'A resource share in AWS RAM in account 123456789012 that contains the KMS key',
          'A new key in account 111122223333 that has the same alias as the original key',
          'A replica of the key in account 111122223333, made by turning it into a multi-Region key',
        ],
        why: 'Using a key of another account is a cross-account request: the key policy must allow the external account (actions such as `kms:Decrypt`, `kms:DescribeKey`, `kms:ReEncrypt*`, `kms:GenerateDataKey*` and `kms:CreateGrant`), and the administrator of that account must pass the permission on to the user with an identity-based policy. A key is opened to another account through its key policy and not through a resource share, an alias is only a local name, and multi-Region replicas live in other Regions of the same account.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-acm-validation',
    2,
    'ACM must be able to prove, now and at each renewal, that you control the domain. Check whether the proof is where ACM looks for it.',
    [
      {
        key: 'dns-for-renewal',
        question:
          'A team will request about fifty public certificates from ACM for domains hosted in Amazon Route 53 and wants renewals to happen without anyone having to act. Which validation method should it choose?',
        correct: 'DNS validation, leaving the CNAME records that ACM asks for in the hosted zones',
        wrong: [
          'Email validation, sent to the administrative addresses of each domain',
          'DNS validation, removing the CNAME records once the certificate is issued',
          'Email validation, with a new certificate requested shortly before expiry',
        ],
        why: 'With DNS validation ACM checks a CNAME record that is unique to the domain and the account. As long as the record stays in place and the certificate is in use, ACM renews it automatically. Removing the record breaks the next renewal. Email validation depends on a person answering a message, which is the manual step the team wants to avoid.',
      },
      {
        key: 'pending',
        difficulty: 3,
        question:
          'A certificate requested two days ago is still not issued. The operator collects the output below. What should be done?',
        code: plain(`$ aws acm describe-certificate --certificate-arn arn:aws:acm:eu-west-1:123456789012:certificate/3e9a... \\
    --query 'Certificate.[Status,DomainValidationOptions[0].ResourceRecord]'
[
  "PENDING_VALIDATION",
  {
    "Name": "_3c8f1e0a7b2d.portal.saltmarsh.example.",
    "Type": "CNAME",
    "Value": "_9a41d7c6e5f0.xlfgrmvvlj.acm-validations.aws."
  }
]
$ dig +short CNAME _3c8f1e0a7b2d.portal.saltmarsh.example.
$`),
        correct: 'Create the CNAME record shown in the public DNS zone of `saltmarsh.example`',
        wrong: [
          'Open port 443 on the load balancer so that ACM can connect to the site',
          'Keep waiting, because DNS validation completes by itself within a week',
          'Attach the certificate to a listener, which triggers the validation',
        ],
        why: 'The certificate waits for proof of domain control, and the empty `dig` answer shows that the validation record does not exist in public DNS. Once the CNAME is created in the zone that serves the domain, ACM finds it and issues the certificate. ACM does not connect to the website, a request that is not validated within 72 hours fails instead of completing, and a certificate that is not issued cannot be attached.',
      },
      {
        key: 'not-in-use',
        difficulty: 4,
        question:
          'A public, non-exportable certificate that ACM issued with DNS validation is close to expiry. Its CNAME record is still in the hosted zone. The output below is found. Why is ACM not renewing it?',
        code: plain(`$ aws acm describe-certificate --certificate-arn arn:aws:acm:eu-west-1:123456789012:certificate/b71c... \\
    --query 'Certificate.[Type,Status,InUseBy,RenewalEligibility]'
[
  "AMAZON_ISSUED",
  "ISSUED",
  [],
  "INELIGIBLE"
]`),
        correct:
          'It is not associated with any AWS service, and ACM renews such a certificate only while it is in use',
        wrong: [
          'It was validated through DNS, and certificates validated that way always need a new record at each renewal',
          'It was requested in eu-west-1, and managed renewal is offered only for certificates in us-east-1',
          'It was issued by Amazon, and only certificates that were imported into ACM are renewed automatically',
        ],
        why: '`InUseBy` is empty: no load balancer, distribution or API uses the certificate. Managed renewal applies to certificates ACM issued that are in use by an integrated service (or have been exported, for exportable ones), with the validation record still present. Associating it with a resource makes it eligible; if it is truly unused it can be deleted. The CNAME is reused for renewals, renewal is not tied to a Region, and imported certificates are the ones ACM never renews.',
      },
    ],
  ),
  ...selectFamily(
    'awso-data-protection-acm-facts',
    3,
    'Consider where a certificate lives, where it can be attached, and who is responsible for replacing it before it expires.',
    [
      {
        key: 'scope-and-renewal',
        question:
          'An operator prepares certificates for an Application Load Balancer in eu-west-1 and a CloudFront distribution. Which statements are correct?',
        right: [
          'A certificate in ACM is Regional: the load balancer needs one in eu-west-1 and CloudFront one in us-east-1',
          'A certificate imported into ACM is not renewed by ACM; a new one must be imported before it expires',
        ],
        wrong: [
          'A certificate requested in any one Region can be attached to resources in all other Regions of the account',
          'A certificate validated through DNS needs a different CNAME record every time that it is renewed',
          'A certificate in ACM also encrypts the data that the load balancer stores at rest in its access logs',
        ],
        why: 'ACM certificates belong to a Region and can be attached only to resources there; CloudFront, a global service, reads its certificates from us-east-1. For imported certificates ACM stores and deploys but never renews, so expiry must be monitored (for example with the `DaysToExpiry` metric or expiry events). The DNS validation record stays the same across renewals, and certificates protect data in transit only.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-tls-enforcement',
    2,
    'Find the place where a plain HTTP request is still accepted and answered, and decide what should happen to it there.',
    [
      {
        key: 'alb-redirect',
        question:
          'An Application Load Balancer has the listeners below. No page may be served over plain HTTP any more, but people who type an `http://` address should still arrive at the site. Which change achieves this?',
        code: plain(`Listener  HTTP : 80    default action: forward to target group tg-portal
Listener  HTTPS: 443   certificate: portal.saltmarsh.example
                       default action: forward to target group tg-portal`),
        correct:
          'Change the default action of the port 80 listener to a redirect to HTTPS on port 443',
        wrong: [
          'Delete the port 80 listener and remove port 80 from the security group of the load balancer',
          'Attach the certificate to the port 80 listener, so that it encrypts the HTTP responses',
          'Turn on stickiness for the target group, so that clients stay on the HTTPS listener',
        ],
        why: 'A redirect action on the HTTP listener answers every plain request with a redirect (typically HTTP 301) to the HTTPS address, so content is served only over TLS and old links keep working. Deleting the listener would also satisfy the first requirement but leaves `http://` visitors with a failed connection. An HTTP listener cannot hold a certificate, and stickiness concerns target selection.',
      },
      {
        key: 'security-policy',
        difficulty: 3,
        question:
          'A scan reports that the HTTPS listener of an Application Load Balancer still accepts TLS 1.0 connections. The certificate is valid and issued by ACM. What should the operator change?',
        correct:
          'The security policy of the listener, choosing one that offers only TLS 1.2 and later',
        wrong: [
          'The certificate of the listener, requesting a new one with a larger key size',
          'The protocol of the target group, changing it from HTTP to HTTPS for all targets',
          'The security group of the load balancer, removing the inbound rule for TLS 1.0',
        ],
        why: 'Which protocol versions and ciphers a listener negotiates with clients is set by its security policy, a predefined combination chosen per HTTPS listener. Selecting a policy without TLS 1.0 and 1.1 fixes the finding. The certificate proves identity and does not set protocol versions, the target group protocol concerns the connection to the targets, and security groups filter by port and address, not by TLS version.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-secret-stores',
    1,
    'Both services hold encrypted values. Ask which of them can also change the value on a schedule, and what a reader must be allowed to do.',
    [
      {
        key: 'rotation-built-in',
        question:
          'A database password must be changed automatically every 30 days by a mechanism the service provides. Where should the password be stored?',
        correct: 'In AWS Secrets Manager, with rotation turned on',
        wrong: [
          'In Parameter Store, as a `String` parameter',
          'In AWS KMS, as a key with automatic rotation',
          'In AWS Certificate Manager, as a private key',
        ],
        why: 'AWS Secrets Manager stores secrets encrypted and can rotate them on a schedule, either with managed rotation or through a Lambda rotation function that changes the password in the database as well. Parameter Store can hold encrypted values (`SecureString`) but has no built-in rotation. AWS KMS holds keys, not passwords, and ACM manages certificates.',
      },
      {
        key: 'secure-string',
        difficulty: 2,
        question:
          'A script reads a `SecureString` parameter that is encrypted with a customer managed key, as shown, and receives ciphertext instead of the token. Which change returns the plaintext?',
        code: plain(`$ aws ssm get-parameter --name /billing/gateway/api-token \\
    --query 'Parameter.[Type,Value]'
[
  "SecureString",
  "AQICAHj8m0v...(encrypted)..."
]`),
        correct:
          'Add `--with-decryption`, using a role that is also allowed `kms:Decrypt` on the key',
        wrong: [
          'Add `--recursive`, so that the plaintext version under the same path is returned',
          'Change the parameter to the `StringList` type, which is returned without encoding',
          'Decode the value with a Base64 tool, since a `SecureString` is only encoded',
        ],
        why: 'A `SecureString` value is encrypted with a KMS key. `GetParameter` returns the ciphertext unless decryption is requested, and Parameter Store then calls AWS KMS with the credentials of the caller, who needs `ssm:GetParameter` and `kms:Decrypt` on the key. `--recursive` belongs to path queries, changing the type would store the token unencrypted, and ciphertext is not an encoding.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-data-protection-secret-rotation-network',
    3,
    'A rotation function talks to two endpoints. The log says which step timed out; work out which connection that step needs.',
    [
      {
        key: 'database-unreachable',
        question:
          'Rotation of a database secret fails. The rotation function runs in the VPC of the database with the security group `sg-0a7d3c51e9f24b680`. The evidence below is collected. What is the fix?',
        code: plain(`Function log:
  step=createSecret  ok   (new version staged as AWSPENDING)
  step=setSecret     error: connection to ledger-db.internal:5432 timed out

Security group of the database, inbound rules:
  tcp 5432  from sg-05b1e8f37c2d9a416   (application tier)`),
        correct:
          'Allow inbound port 5432 from `sg-0a7d3c51e9f24b680` in the security group of the database',
        wrong: [
          'Allow inbound port 443 from the database in the security group of the rotation function',
          'Lengthen the rotation interval of the secret, so that the step has more time to finish',
          'Move the secret to another KMS key, so that the function can decrypt the pending version',
        ],
        why: 'In the `setSecret` step the function connects to the database to change the password. The database accepts connections only from the application tier, so the attempt times out. An inbound rule for the security group of the function fixes it. The first step succeeded, which shows that Secrets Manager and the key are reachable and usable. The rotation interval is about scheduling, not about connection time.',
      },
      {
        key: 'service-unreachable',
        difficulty: 4,
        question:
          'A new rotation function is placed in private subnets that have no NAT gateway and no VPC endpoints. The database is reachable only inside the VPC, and its security group allows the function. Rotation fails with the log below. Which change fixes it?',
        code: plain(`Function log:
  step=createSecret  error: connect timeout on endpoint
                     https://secretsmanager.eu-west-1.amazonaws.com
  (function timed out after 30.00 seconds)`),
        correct: 'Create an interface VPC endpoint for Secrets Manager in the VPC of the function',
        wrong: [
          'Detach the function from the VPC, so that it reaches the service over the internet',
          'Add a resource policy to the secret that allows requests from the CIDR block of the VPC',
          'Allow inbound port 443 from the function in the security group of the database',
        ],
        why: 'A rotation function must reach both the database and the Secrets Manager API. In a subnet without a NAT gateway or endpoint, the call to the service endpoint has no route and times out. An interface endpoint (or a NAT gateway) provides the path. Outside the VPC the function could no longer reach the database, a resource policy controls authorization and not routing, and the database is not the endpoint that timed out.',
      },
    ],
  ),
  ...selectFamily(
    'awso-data-protection-secrets-manager-facts',
    3,
    'Think about what applications depend on: the name of a secret, a label on a version, and the Region they read from.',
    [
      {
        key: 'versions-and-replicas',
        question: 'Which statements about AWS Secrets Manager are correct?',
        right: [
          'A secret can be replicated to other Regions, and a rotated value propagates to the replicas',
          'After a rotation the new version is labeled `AWSCURRENT` and the one before it `AWSPREVIOUS`',
        ],
        wrong: [
          'A rotation gives the secret a new ARN, so applications have to be redeployed afterwards',
          'A secret is stored unencrypted unless a customer managed key is chosen when it is created',
          'A Lambda rotation function can be used only for the credentials of Amazon RDS databases',
        ],
        why: 'Secrets keep their name and ARN; rotation adds a version and moves staging labels, and applications that ask for the secret without a version receive `AWSCURRENT`. Replica secrets in other Regions receive the new value when the primary is rotated, which supports multi-Region applications and recovery. Every secret is encrypted, with the AWS managed key `aws/secretsmanager` by default, and a rotation function can be written for any kind of secret.',
      },
    ],
  ),
  ...selectFamily(
    'awso-data-protection-secret-cross-account',
    4,
    'Count the resources involved in reading the secret, and check which of their policies the owning account is able to edit.',
    [
      {
        key: 'owner-side',
        question:
          'A role in account 111122223333 must read a secret that is owned by account 123456789012 and is encrypted with the AWS managed key `aws/secretsmanager`. The role already has an identity-based policy for the secret and for KMS. What must the owning account do?',
        right: [
          'Attach a resource policy to the secret that allows the role `secretsmanager:GetSecretValue`',
          'Encrypt the secret with a customer managed key whose key policy allows the role `kms:Decrypt`',
        ],
        wrong: [
          'Replicate the secret to the Region in which the role of the other account runs',
          'Share the secret with the other account through a resource share in AWS RAM',
          'Turn on automatic rotation, which makes the secret readable across accounts',
        ],
        why: 'Cross-account access to a secret needs an allow on the secret (its resource policy) and on the key that encrypts it. The policy of an AWS managed key cannot be changed, so the secret must be re-encrypted under a customer managed key that admits the external role. Replication copies a secret between Regions of the same account, Secrets Manager secrets are not shared through AWS RAM, and rotation is unrelated to access.',
      },
    ],
  ),
];

// SOA-C03 4.2.5
const securityFindings: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-security-findings-which-service',
    1,
    'Sort the problem by its kind: suspicious activity, vulnerable software, a wrong setting, or sensitive data in the wrong place.',
    [
      {
        key: 'threat',
        question:
          'Which service reports that an EC2 instance is contacting a domain known for cryptocurrency mining, without any agent or log configuration by the customer?',
        correct: 'Amazon GuardDuty',
        wrong: ['Amazon Inspector', 'AWS Config', 'Amazon Macie'],
        why: 'Amazon GuardDuty is the threat detection service: it analyzes CloudTrail management events, VPC flow logs and DNS query logs with threat intelligence and machine learning and reports suspicious behavior such as contact with known bad domains. Inspector looks for vulnerable software, AWS Config for resource settings that break rules, and Macie for sensitive data in Amazon S3.',
      },
      {
        key: 'vulnerability',
        question:
          'Which service reports that a package installed on an EC2 instance, or contained in a container image in Amazon ECR, has a known vulnerability (CVE)?',
        correct: 'Amazon Inspector',
        wrong: ['Amazon GuardDuty', 'AWS Security Hub CSPM', 'AWS Trusted Advisor'],
        why: 'Amazon Inspector is the vulnerability management service: it discovers EC2 instances, container images in Amazon ECR and Lambda functions, and continually scans them for software vulnerabilities and unintended network exposure. GuardDuty reports threats in progress, Security Hub CSPM collects findings and runs configuration checks, and Trusted Advisor gives account-level recommendations.',
      },
      {
        key: 'configuration',
        difficulty: 2,
        question:
          'A rule says that every RDS instance must have deletion protection turned on. Which service evaluates existing and changed instances against such a rule and marks each as compliant or noncompliant?',
        correct: 'AWS Config',
        wrong: ['Amazon GuardDuty', 'Amazon Inspector', 'AWS CloudTrail'],
        why: 'AWS Config records the configuration of resources and evaluates it against rules, so a setting such as deletion protection is its territory. GuardDuty detects threats from activity, Inspector scans software and network reachability, and CloudTrail records the API calls without judging the resulting configuration.',
      },
      {
        key: 'ai-agent',
        question:
          'A development team wants AI-assisted, on-demand penetration tests of its web application, plus security reviews of design documents and of code in its repositories. Which AWS offering named in the exam guide is built for this?',
        correct: 'AWS Security Agent',
        wrong: ['Amazon Inspector', 'Amazon GuardDuty', 'AWS Trusted Advisor'],
        why: 'AWS Security Agent is an AI-driven application security tool: within agent spaces set up by an administrator it runs penetration tests against verified targets, code reviews, threat models and design reviews, and reports findings with remediation guidance. Inspector scans for known vulnerabilities, GuardDuty detects threats from account activity, and Trusted Advisor checks accounts against best practices.',
      },
    ],
  ),
  ...selectFamily(
    'awso-security-findings-service-roles',
    2,
    'Give each service one verb: detects threats, scans software, checks settings, finds data, or gathers the findings of the others.',
    [
      {
        key: 'pairs',
        question:
          'An operator explains the security services to a new colleague. Which descriptions are correct?',
        right: [
          'Amazon Macie reports S3 objects that contain sensitive data such as personal information',
          'AWS Security Hub CSPM collects findings from other services and checks controls of security standards',
        ],
        wrong: [
          'Amazon Inspector reports API calls made with credentials that were stolen from an instance',
          'Amazon GuardDuty reports operating system packages that lack the latest security patches',
          'AWS Config reports network connections from instances to addresses on threat lists',
        ],
        why: 'Macie discovers sensitive data in Amazon S3, and Security Hub CSPM both aggregates findings (from GuardDuty, Inspector, Macie and partners) and runs its own control checks. The wrong options swap the roles: stolen credentials and connections to malicious addresses are GuardDuty threat findings, unpatched packages are Inspector findings, and AWS Config judges configuration, not traffic.',
      },
    ],
  ),
  ...selectFamily(
    'awso-security-findings-guardduty-sources',
    2,
    'GuardDuty reads some sources by itself as soon as it is enabled. Others belong to optional protection plans or are not read at all.',
    [
      {
        key: 'foundational',
        question:
          'GuardDuty is enabled in an account that has no CloudTrail trail and no VPC flow logs configured. Which data does it analyze from the start?',
        right: [
          'AWS CloudTrail management events of the account',
          'VPC flow log data of the EC2 network interfaces',
        ],
        wrong: [
          'Application log groups in Amazon CloudWatch Logs',
          'Server access logs of the Amazon S3 buckets',
          'Operating system logs collected by SSM Agent',
        ],
        why: 'The foundational data sources of GuardDuty are CloudTrail management events, VPC flow logs and DNS query logs. GuardDuty obtains them through its own independent streams, so the customer does not have to create a trail or turn on flow logs, and existing ones are not touched. Application logs, S3 access logs and operating system logs are not sources; further sources come with protection plans such as S3 Protection or Runtime Monitoring.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-security-findings-guardduty-plans',
    3,
    'Match what must be observed (inside the operating system, inside a volume, inside a log of another service) with the plan that reads it.',
    [
      {
        key: 'runtime',
        question:
          'GuardDuty reports network-based findings for an Amazon ECS on EC2 fleet, but the security team also wants findings about suspicious processes and file access inside the hosts and containers. What should be enabled?',
        correct: 'Runtime Monitoring, with the GuardDuty security agent on the hosts',
        wrong: [
          'S3 Protection, with data events for all buckets of the account',
          'RDS Protection, with login activity monitoring for the databases',
          'Malware Protection for S3, with scans of newly uploaded objects',
        ],
        why: 'Runtime Monitoring observes operating system-level events (processes, file and network activity) on Amazon EKS, Amazon ECS and Amazon EC2 through a GuardDuty security agent, which the foundational sources cannot see. S3 Protection analyzes S3 data events, RDS Protection analyzes database login activity, and Malware Protection for S3 scans uploaded objects.',
      },
      {
        key: 'malware-scan',
        question:
          'After a finding about an instance, the operator wants GuardDuty to check the EBS volumes of that instance for malicious files, without installing software on the instance. Which GuardDuty feature does this?',
        correct: 'Malware Protection for EC2, which scans the volumes attached to the instance',
        wrong: [
          'Runtime Monitoring, which inspects the files through the security agent',
          'Lambda Protection, which inspects the network activity of the functions',
          'Extended Threat Detection, which correlates signals into attack sequences',
        ],
        why: 'Malware Protection for EC2 scans the EBS volumes attached to an instance or container workload, either automatically after certain findings or on demand, and it works from the volumes instead of an agent on the instance. Runtime Monitoring needs the agent, Lambda Protection reads network logs of functions, and Extended Threat Detection correlates events without scanning files.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-security-findings-guardduty-reading',
    2,
    'Read the three parts of the finding type (purpose, resource, detail) and then the severity number before deciding how urgent it is.',
    [
      {
        key: 'bitcoin-dns',
        question: 'The finding below arrives (shortened). What does it report?',
        code: json(`{
  "type": "CryptoCurrency:EC2/BitcoinTool.B!DNS",
  "severity": 8,
  "region": "eu-west-1",
  "resource": {
    "resourceType": "Instance",
    "instanceDetails": { "instanceId": "i-09c4e7a21f5b3d860" }
  },
  "service": {
    "action": {
      "actionType": "DNS_REQUEST",
      "dnsRequestAction": { "domain": "pool.coinrake.example" }
    }
  }
}`),
        correct:
          'The instance looked up a domain tied to cryptocurrency activity; it is probably compromised',
        wrong: [
          'The instance has a vulnerable DNS resolver package installed that needs a patch',
          'The instance has a security group rule that allows DNS queries from the internet',
          'The instance exceeded its DNS query quota, and further queries are throttled',
        ],
        why: 'A GuardDuty finding type reads purpose, resource type and detail: here cryptocurrency-related activity by an EC2 instance, seen in DNS. Severity 8 is in the high range (7.0 to 8.9), which means the resource is likely compromised and being used, so containment and investigation should start now. Vulnerable packages are Inspector findings, open rules are configuration findings, and quotas produce no GuardDuty finding.',
      },
      {
        key: 'low-recon',
        difficulty: 3,
        question:
          'A GuardDuty finding of type `Recon:EC2/PortProbeUnprotectedPort` with severity 2 names an instance whose security group allows port 5432 from 0.0.0.0/0. The database on it should be used only by the application tier. What is the appropriate reaction?',
        correct:
          'No sign of compromise yet, but restrict the rule to the application tier to remove the exposure',
        wrong: [
          'Treat the instance as compromised: isolate it at once and rebuild it from a clean image',
          'Archive the finding, because low severity findings never call for any change',
          'Rotate the access keys of all IAM users, because the probe exposed credentials',
        ],
        why: 'Low severity (1.0 to 3.9) means attempted suspicious activity that did not compromise anything, here a known scanner probing an open port. It is still useful: it points at an exposure that should not exist, and narrowing the security group removes it. Isolation and rebuilding fit a high severity finding, ignoring it leaves the door open, and nothing suggests that credentials were involved.',
      },
    ],
  ),
  ...selectFamily(
    'awso-security-findings-instance-containment',
    3,
    'Two aims compete in the first minutes: stop the damage and keep the evidence. Reject every step that destroys one of them.',
    [
      {
        key: 'first-response',
        question:
          'A high severity GuardDuty finding says that a production instance is communicating with a command and control server. The incident process requires containment while preserving evidence for the investigation. Which actions fit?',
        right: [
          'Replace the security groups of the instance with a restrictive isolation security group',
          'Investigate the instance for malware, for example with an on-demand GuardDuty malware scan',
        ],
        wrong: [
          'Terminate the instance immediately, so that the malicious software stops running',
          'Reboot the instance, so that the malicious process is cleared from memory',
          'Archive the finding, so that the on-call engineers are no longer paged by it',
        ],
        why: 'An isolation security group, which admits only what the responders need, cuts the instance off from normal traffic while leaving it intact, and a malware scan of its volumes is part of the investigation that the preserved instance makes possible. Termination removes the instance and with it what would show how the attacker got in, a reboot destroys what is in memory without removing the cause, and archiving hides the finding without containing anything. If the activity cannot be stopped, the instance is replaced from a trusted image.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-security-findings-isolation-detail',
    5,
    'A security group is stateful. Think about what that means for a conversation that started before the rules changed.',
    [
      {
        key: 'tracked-connection',
        question:
          'An operator isolates a compromised instance by replacing its security groups with one that has no inbound and no outbound rules. Minutes later the flow log excerpt below still shows accepted traffic to the attacker address 198.51.100.77, over a connection that began before the change. New connections from the instance are rejected. What explains the accepted traffic?',
        code: plain(`eni-0d27a41b9c63e5f08  10.0.3.41      198.51.100.77  49822  443  6  184  23110  ACCEPT  OK
eni-0d27a41b9c63e5f08  198.51.100.77  10.0.3.41      443  49822  6  171  20984  ACCEPT  OK
eni-0d27a41b9c63e5f08  10.0.3.41      203.0.113.90   50114  443  6  2    120    REJECT  OK`),
        correct:
          'Changing security groups does not end connections that are already tracked; only new traffic is blocked',
        wrong: [
          'A security group without outbound rules still allows all outbound traffic, as that is the default for every group',
          'A security group change is applied to an instance only after the instance has been stopped and started again',
          'A flow log keeps reporting the action that applied before the change for one full day after a rule is removed',
        ],
        why: 'Security groups track connections. An established, tracked flow keeps passing after its rule is removed, until it ends or times out, so the old session to the attacker survives while the new connection in the third record is rejected. Responders therefore also cut existing flows, for example with a network ACL deny for the address, which is stateless and applies to every packet. Rule changes take effect at once for new traffic, an empty group allows nothing, and flow logs report what actually happened.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-security-findings-exposed-credentials',
    3,
    'Identify what kind of credential leaked. A key that lives for years is handled differently from one that expires in hours.',
    [
      {
        key: 'long-term-key',
        question:
          'A check reports that the access key `AKIAIOSFODNN7EXAMPLE` of the IAM user `deploy-legacy` appears in a public code repository. What should the operator do first?',
        correct:
          'Deactivate the key, then issue a replacement to the workload and review CloudTrail for its use',
        wrong: [
          'Remove the commit from the repository, after which the key can stay in service',
          'Change the console password of the user, which invalidates its access keys too',
          'Wait for the next scheduled key rotation, since the exposure is already logged',
        ],
        why: 'A published key must be assumed stolen. Deactivating it stops its use immediately and is reversible if something legitimate breaks; the workload then gets a new key (or better, a role), the old key is deleted, and CloudTrail shows what the key did in the meantime. Deleting the commit does not unpublish the secret, a password change does not affect access keys, and waiting leaves the key usable.',
      },
      {
        key: 'temporary-key',
        difficulty: 4,
        question:
          'GuardDuty raises `UnauthorizedAccess:IAMUser/InstanceCredentialExfiltration.OutsideAWS` with the resource details below. The operator searches IAM for an access key to deactivate and finds none. What is the right containment?',
        code: json(`{
  "resourceType": "AccessKey",
  "accessKeyDetails": {
    "accessKeyId": "ASIAQ3EXAMPLE7LMNOP2",
    "principalId": "AROAEXAMPLEID4XKZ7Q:i-03e8b5a1c7d92f460",
    "userType": "AssumedRole",
    "userName": "AppServerRole"
  }
}`),
        correct:
          'Revoke the active sessions of `AppServerRole`, then investigate the instance the credentials came from',
        wrong: [
          'Delete every IAM user in the account whose access key ID begins with the letters `ASIA`',
          'Rotate the KMS keys of the account, since the credentials were encrypted with one of them',
          'Detach the instance profile and attach it again, which makes the stolen credentials invalid',
        ],
        why: 'A key ID that starts with `ASIA` is a temporary credential issued by AWS STS, here to the role of an instance, so there is no IAM user key to turn off. Revoking the sessions of the role adds a deny for all credentials issued before that moment; the instance then obtains fresh ones, while the stolen copy stops working. The instance itself must be investigated as compromised. Re-attaching the profile does not invalidate credentials already issued.',
      },
    ],
  ),
  ...selectFamily(
    'awso-security-findings-public-bucket',
    3,
    'Close the door first, then find out who opened it and whether anybody walked through.',
    [
      {
        key: 'respond',
        question:
          'A finding reports that the bucket `kestrel-internal-exports`, which holds internal reports, became publicly readable yesterday. Nobody intended this. Which actions belong to the response?',
        right: [
          'Turn on S3 Block Public Access for the bucket, and for the account if no bucket needs to be public',
          'Look up the policy or ACL change in CloudTrail and check the access logs for requests from outside',
        ],
        wrong: [
          'Turn on S3 Versioning for the bucket, so that public readers receive only old versions',
          'Suppress the finding in the console, so that the security score of the account recovers',
          'Add a lifecycle rule that moves the reports to an archive storage class within a day',
        ],
        why: 'Block Public Access overrides bucket policies and ACLs that grant public access, so it ends the exposure at once and prevents a repeat. The investigation then answers who changed the setting (a management event in CloudTrail) and whether data was read while the bucket was open (data events or server access logs). Versioning and lifecycle rules do not restrict access, and suppressing a finding changes nothing about the bucket.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-security-findings-inspector',
    2,
    'Inspector reports what it can see. Ask how it sees this resource, and what makes a finding go away for good.',
    [
      {
        key: 'patch',
        question:
          'Amazon Inspector reports the finding below for a fleet of managed EC2 instances. How is the finding resolved?',
        code: plain(`Title:             CVE-2026-31877 - openssl
Type:              Package vulnerability
Severity:          High
Affected package:  openssl 3.0.8-1    Fixed in: 3.0.8-4
Resources:         14 EC2 instances (tag fleet=checkout)`),
        correct:
          'Install the fixed package version, for example with Patch Manager; Inspector then closes the finding',
        wrong: [
          'Close the finding by hand in the console; Inspector then updates the package on the instances',
          'Restrict the security groups of the instances; Inspector then marks the package as patched',
          'Restart the SSM Agent on the instances; Inspector then removes findings older than a week',
        ],
        why: 'A package vulnerability finding names the installed and the fixed version. Updating the package, at fleet scale with Systems Manager Patch Manager, removes the vulnerability, and Inspector, which rescans when packages change, detects the fix and closes the finding by itself. Inspector never changes resources, network rules do not patch software, and findings stay open for as long as the vulnerability exists.',
      },
      {
        key: 'unmanaged',
        difficulty: 3,
        question:
          'Amazon Inspector is activated with standard agent-based scanning for Amazon EC2. Its coverage page lists most instances as actively monitored, but three instances with the status below and no findings. What should be fixed?',
        code: plain(`Instance               Status
i-0b5e2d91a4c7f3068    Unmanaged EC2 instance
i-07a1c9e53d2b8f414    Unmanaged EC2 instance
i-0e94f6b28a1d5c703    Unmanaged EC2 instance`),
        correct:
          'Make the instances Systems Manager managed nodes: SSM Agent, an instance profile and a path to the service',
        wrong: [
          'Turn on GuardDuty Runtime Monitoring for the instances, because Inspector reads the events of its agent',
          'Add the instances to an AWS Config conformance pack, because Inspector scans recorded resources only',
          'Open inbound port 22 from the Inspector service addresses, because Inspector signs in to each instance',
        ],
        why: 'Agent-based EC2 scanning collects the software inventory through AWS Systems Manager, so an instance must be a managed node: SSM Agent running, an instance profile with the Systems Manager permissions, and connectivity to the Systems Manager endpoints. Unmanaged instances are not scanned and show no findings, which is not the same as being free of vulnerabilities. Inspector does not use GuardDuty or AWS Config for this and never signs in over SSH.',
      },
      {
        key: 'score',
        difficulty: 4,
        question:
          'A vulnerability whose base score in the National Vulnerability Database is 9.8 appears in Amazon Inspector for one instance with a noticeably lower Inspector score. The instance is in a private subnet with no route from the internet. What explains the difference?',
        correct:
          'Inspector adjusts the base score with facts about the environment, such as the lack of a network path',
        wrong: [
          'Inspector lowers the score of every finding that has been open for longer than thirty days',
          'Inspector scores only the packages that it could inspect with root privileges on the instance',
          'Inspector averages the base score over all instances of the account that share the same image',
        ],
        why: 'The Amazon Inspector score starts from the CVSS base score and is adjusted to the resource: a vulnerability that needs network access is less urgent on an instance that cannot be reached from the internet. This helps to order remediation work; the vulnerability still exists and still needs the patch. Scores do not decay with age and are not averaged over resources.',
      },
      {
        key: 'report',
        difficulty: 2,
        question:
          'Management wants a file each month with all critical software vulnerabilities on EC2 instances and container images, to hand to an external auditor. What is the simplest way to produce it?',
        correct:
          'Export a findings report from Amazon Inspector, filtered by severity, as CSV or JSON',
        wrong: [
          'Download the IAM credential report and filter the rows by the names of the instances',
          'Export the GuardDuty findings of the month, which list the packages on each instance',
          'Run a Trusted Advisor refresh and save the security category as a spreadsheet',
        ],
        why: 'Amazon Inspector can export findings reports in CSV or JSON to an S3 bucket, using the same filters as the console, for example severity critical and status active. The credential report is about IAM users, GuardDuty findings describe threats and not installed packages, and Trusted Advisor does not scan software.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-security-findings-security-hub',
    2,
    'A control check needs something to check. Trace where Security Hub CSPM gets the state of a resource from, and where its findings are gathered.',
    [
      {
        key: 'what-cspm-does',
        question:
          'What does enabling the AWS Foundational Security Best Practices standard in AWS Security Hub CSPM add to an account?',
        correct:
          'Automated checks of resources against the controls of the standard, with findings and a security score',
        wrong: [
          'Service control policies that stop the creation of resources that would violate the standard',
          'Automatic patching of the EC2 instances that fail one of the controls in the standard',
          'A copy of every CloudTrail event that relates to a control, stored in a central bucket',
        ],
        why: 'A standard is a set of controls. Security Hub CSPM (the service long known simply as Security Hub) evaluates resources against each enabled control, mostly through AWS Config rules it manages, produces control findings and summarizes them in a score. It detects and reports: it neither blocks API calls nor patches or changes resources, and it is not a log archive.',
      },
      {
        key: 'config-missing',
        difficulty: 3,
        question:
          'Security Hub CSPM and a standard were enabled in a new account a week ago. Findings from GuardDuty arrive, but most controls of the standard show no data and no control findings exist. What is the most likely cause?',
        correct:
          'AWS Config is not recording resources in the account, and most controls rely on it',
        wrong: [
          'Amazon Inspector is not activated in the account, and controls are scored from its scans',
          'The account is not on a paid support plan, and control checks belong to those plans',
          'The standard needs thirty days of CloudTrail history before the first evaluation runs',
        ],
        why: 'Most Security Hub CSPM controls are evaluated by service-linked AWS Config rules, so AWS Config must be enabled and recording the relevant resource types in each Region. Without it, integrations still deliver findings, but controls have nothing to evaluate. Inspector contributes its own findings and is not the engine of the controls, support plans concern Trusted Advisor, and no waiting period of that kind exists.',
      },
      {
        key: 'cross-region',
        difficulty: 4,
        question:
          'Security Hub CSPM is enabled in eu-west-1 and eu-central-1. The operations team works in eu-west-1 and has an EventBridge rule there that pages on critical findings, but findings that arise in eu-central-1 neither appear in its console nor trigger the rule. Which change solves both with the least effort?',
        correct:
          'Configure cross-Region aggregation with eu-west-1 as home Region and eu-central-1 as linked Region',
        wrong: [
          'Disable Security Hub CSPM in eu-central-1, so that its checks are performed from eu-west-1 instead',
          'Create an AWS Config aggregator in eu-west-1, which copies the findings of every other Region',
          'Recreate the EventBridge rule on a custom event bus, which receives events from all Regions',
        ],
        why: 'Security Hub CSPM is a Regional service: findings stay in the Region that produced them unless cross-Region aggregation is set up. With a home Region (formerly called the aggregation Region) and linked Regions, findings are replicated to the home Region, where one console view and one EventBridge rule cover everything. Disabling the service in a Region stops its checks there, a Config aggregator handles AWS Config data, and a custom bus does not pull events from other Regions.',
      },
    ],
  ),
  ...selectFamily(
    'awso-security-findings-security-hub-naming',
    3,
    'Two services share a name. One checks posture against standards; the other sits above the detection services and ranks what they report.',
    [
      {
        key: 'two-services',
        question:
          'The console now lists both AWS Security Hub and AWS Security Hub CSPM. Which statements describe them correctly?',
        right: [
          'Security Hub CSPM evaluates resources against controls of security standards and collects findings',
          'Security Hub correlates findings from Security Hub CSPM, GuardDuty and Inspector to rank risks',
        ],
        wrong: [
          'Security Hub CSPM replaces GuardDuty, because it analyzes VPC flow logs and DNS logs itself',
          'Security Hub removes the need for AWS Config, because it records resource configurations itself',
          'Security Hub blocks API calls that would create a resource which violates an enabled control',
        ],
        why: 'Security Hub CSPM is the cloud security posture management service: standards, controls and aggregated findings. The service now called Security Hub builds on it and on GuardDuty and Inspector, receives their findings and correlates them, for instance into exposure findings, to show which issues matter most. Neither performs threat detection by itself, the control checks still depend on AWS Config, and both report without blocking.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-security-findings-eventbridge-routing',
    2,
    'Follow the event: which service emits it, what the rule matches on, and whether the target accepts deliveries from EventBridge.',
    [
      {
        key: 'notify',
        question:
          'The on-call channel must be notified through an Amazon SNS topic when GuardDuty creates a finding. No custom code should be written. What should the operator configure?',
        correct:
          'An EventBridge rule that matches GuardDuty finding events, with the SNS topic as its target',
        wrong: [
          'A CloudWatch alarm on the CPU utilization of the instances that GuardDuty monitors',
          'An S3 event notification on the bucket to which GuardDuty findings are exported',
          'A subscription filter on the CloudTrail log group that searches for the word finding',
        ],
        why: 'GuardDuty publishes each finding as an event to the default event bus of Amazon EventBridge. A rule with the source `aws.guardduty` and the detail type `GuardDuty Finding` selects them, and its target can be an SNS topic, a Lambda function or a Systems Manager Automation runbook. Alarms on metrics, bucket notifications and log filters would be indirect, slower and need more to maintain.',
      },
      {
        key: 'severity-pattern',
        difficulty: 3,
        question:
          'An EventBridge rule uses the event pattern below and sends matches to the pager. GuardDuty creates three findings with the severities 2, 5.5 and 8. Which of them page the on-call engineer?',
        code: json(`{
  "source": ["aws.guardduty"],
  "detail-type": ["GuardDuty Finding"],
  "detail": {
    "severity": [{ "numeric": [">=", 7] }]
  }
}`),
        correct: 'Only the finding with severity 8',
        wrong: [
          'The findings with severity 5.5 and 8',
          'All three findings, in order of severity',
          'None, since severity is a text field',
        ],
        why: 'The pattern matches events from GuardDuty whose `detail.severity` is numerically at least 7, which corresponds to the high and critical ranges. Severities 2 (low) and 5.5 (medium) do not match and stay visible only in the console. Numeric matching compares numbers in the event, and GuardDuty severity is a number.',
      },
      {
        key: 'topic-policy',
        difficulty: 4,
        question:
          'A rule for GuardDuty findings has an SNS topic as its only target, and no execution role is configured for the target. Subscribers receive nothing. The evidence below is collected. What should be changed?',
        code: plain(`Rule metrics (last 24 h):   MatchedEvents 14    Invocations 14    FailedInvocations 14

Access policy of the topic:
{
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::123456789012:root" },
  "Action": ["sns:Publish", "sns:Subscribe"],
  "Resource": "arn:aws:sns:eu-west-1:123456789012:security-pager"
}`),
        correct:
          'Add a statement to the topic policy that allows `events.amazonaws.com` to publish to the topic',
        wrong: [
          'Change the event pattern of the rule, because it does not match any GuardDuty finding events',
          'Raise the finding publishing frequency in GuardDuty, because events are sent only every six hours',
          'Confirm the email subscriptions of the topic again, because EventBridge delivers to confirmed ones',
        ],
        why: 'The rule matched fourteen events and every delivery failed, so the pattern is fine and the problem is at the target. EventBridge publishes to an SNS topic as the service principal `events.amazonaws.com`, which the topic access policy must allow when the target has no execution role; this policy admits only principals of the account. The console adds the statement when it creates the target, while templates and the CLI leave it to you. Publishing frequency and subscriptions do not cause failed invocations.',
      },
      {
        key: 'update-frequency',
        difficulty: 4,
        question:
          'Notifications for new GuardDuty findings arrive within minutes. When the same activity continues, however, the repeated occurrences of an existing finding reach the pager only hours later. The team wants them sooner. What should be changed?',
        correct:
          'The finding publishing frequency in the GuardDuty settings, from six hours to fifteen minutes',
        wrong: [
          'The schedule expression of the EventBridge rule, from a rate of six hours to fifteen minutes',
          'The retention period of the SNS topic, so that the messages are released without the delay',
          'The severity filter of the rule, so that updates of findings are matched as well as new ones',
        ],
        why: 'GuardDuty sends a new finding to EventBridge in near real time. Later occurrences of the same finding are added to the existing one and published as an update at a configurable frequency, six hours by default, with one hour and fifteen minutes as alternatives; the setting is changed in the GuardDuty administrator account. The rule here is event-driven and has no schedule, and SNS does not hold messages back.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-security-findings-cross-account-remediation',
    5,
    'The function runs in one account and the resource lives in another. Whose permissions apply when the function touches that resource?',
    [
      {
        key: 'assume-into-member',
        question:
          'GuardDuty is administered for the organization from the security account 123456789012. An EventBridge rule there invokes a Lambda function that replaces the security groups of the instance named in a finding. For instances of the security account it works; for an instance of member account 111122223333 the function log shows an authorization error for `ec2:ModifyInstanceAttribute`. The function role has `ec2:*` on all resources. Which change makes the remediation work for member accounts?',
        correct:
          'Deploy a role in each member account that trusts the function role, and let the function assume it',
        wrong: [
          'Attach `AdministratorAccess` to the function role, so that it is able to reach other accounts',
          'Add the instance ARNs of the member accounts to the resource element of the function role policy',
          'Move the rule to a custom event bus, so that the function runs with the identity of the member',
        ],
        why: 'Findings of member accounts are visible to the administrator account, but an identity-based policy gives access only to resources of its own account. To act on an instance elsewhere, the function must assume a role that exists in that account, trusts the function role and allows the Amazon EC2 actions; the account ID comes from the finding. Broader permissions in the security account, or naming foreign ARNs there, cannot cross the account boundary, and an event bus does not change who the function is.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-security-findings-suppression',
    3,
    'Decide whether the finding is wrong, expected, or real but accepted. Then choose the mechanism that hides exactly that and nothing more.',
    [
      {
        key: 'scanner-noise',
        question:
          'An approved vulnerability scanner on the instance `i-0c83a5d17e9b24f06` probes the internal network every night, and GuardDuty raises the same reconnaissance finding type for it each time. Detection for all other instances must stay untouched. What is the least-effort way to stop the noise?',
        correct: 'A GuardDuty suppression rule that matches that finding type and that instance ID',
        wrong: [
          'A scheduled job that suspends GuardDuty in the Region during the nightly scan',
          'A daily task for the on-call engineer to archive the new findings by hand',
          'A security group change that closes all outbound traffic of the scanner',
        ],
        why: 'A suppression rule is a saved filter: new findings that match it are archived automatically, and anything that does not match, such as the same finding type on another instance, is reported as usual. Suspending GuardDuty blinds the whole Region, manual archiving is recurring toil, and closing the outbound traffic of the scanner would stop the approved scans.',
      },
      {
        key: 'where-suppressed-go',
        difficulty: 4,
        question:
          'After a GuardDuty suppression rule was created for an expected finding, a Lambda function that is invoked by an EventBridge rule for GuardDuty findings no longer runs for those findings. An auditor asks whether the findings are lost. What is the correct answer?',
        correct:
          'They are still generated and can be viewed as archived findings, but they are not sent to EventBridge',
        wrong: [
          'They are no longer generated at all, because a suppression rule turns the detection off',
          'They are still sent to EventBridge, so the function must be failing for another reason',
          'They are deleted one hour after creation, because archived findings are not retained',
        ],
        why: 'Suppression does not turn off detection. GuardDuty continues to generate the findings, archives those that match the rule and keeps them viewable in the console under the archived filter. To reduce noise it does not forward suppressed findings to EventBridge or to other integrated services, which is why the function stopped being invoked for them. That is the intended effect, not a failure.',
      },
    ],
  ),
  ...selectFamily(
    'awso-security-findings-finding-workflow',
    3,
    'Hiding or labeling a finding is bookkeeping. Ask whether the statement also claims a change to the resource or to detection.',
    [
      {
        key: 'bookkeeping',
        question: 'A team tidies up its findings across services. Which statements are correct?',
        right: [
          'In Security Hub CSPM, the workflow status `SUPPRESSED` marks a finding as reviewed with no action planned',
          'In Security Hub CSPM, an automation rule can update fields of the findings that match its criteria',
        ],
        wrong: [
          'In Security Hub CSPM, suppressing a control finding makes the resource compliant in AWS Config',
          'In Amazon Inspector, a suppression rule stops the scanning of the resources that it matches',
          'In Amazon GuardDuty, archiving a finding removes the threat from the affected resource',
        ],
        why: 'Workflow status records where a finding stands in the investigation (`NEW`, `NOTIFIED`, `SUPPRESSED`, `RESOLVED`), and automation rules change finding fields such as severity or workflow status for matching findings without a person. None of this alters reality: the resource stays noncompliant until it is fixed, Inspector suppression rules only hide matching findings from the default views, and archiving in GuardDuty is filing, not remediation.',
      },
    ],
  ),
  ...selectFamily(
    'awso-security-findings-organization-enable',
    4,
    'Two dimensions must be covered: every account, and every Region. Check which setting handles which.',
    [
      {
        key: 'guardduty-org',
        question:
          'An organization wants GuardDuty findings for all current and future accounts managed from its security account. A test shows that activity in a member account in us-east-1 produces no finding, while eu-west-1 works. Which steps give full coverage?',
        right: [
          'From the management account, designate the security account as delegated administrator for GuardDuty',
          'In each Region in use, enable GuardDuty with automatic enablement for the member accounts',
        ],
        wrong: [
          'Enable GuardDuty once in us-east-1, which then covers all other Regions as a global service',
          'Create an organization trail, which GuardDuty needs before it can monitor member accounts',
          'Attach an SCP that grants `guardduty:*` to every member account of the organization',
        ],
        why: 'GuardDuty integrates with AWS Organizations through a delegated administrator account, which can enable it for existing members and automatically for new ones. It is a Regional service, though: the delegation and the auto-enable setting must be applied in every Region where accounts run, or activity there goes unwatched. GuardDuty does not depend on customer trails, and an SCP grants nothing and enables nothing.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const securityQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awso-iam-access': iamAccess,
  'awso-governance-compliance': governanceCompliance,
  'awso-data-protection': dataProtection,
  'awso-security-findings': securityFindings,
};
