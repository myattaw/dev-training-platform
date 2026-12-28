import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../helpers';

const VERSIONS = 'AWS services and exam guide SOA-C03 as of December 2026';

const imagesProvisioningLesson: LessonSource = {
  skillId: 'awso-images-provisioning',
  version: 1,
  versions: VERSIONS,
  summary:
    'How an operator produces machine and container images repeatably, moves and shares them across Regions and accounts (including encrypted ones), shares other resources with AWS RAM, and where Terraform and Git fit beside the AWS tools.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Every instance starts from an Amazon Machine Image (AMI): a template that holds the root volume, the other volumes to attach, and launch permissions. An operator who patches servers by hand ends up with machines that differ in small ways. The alternative is to build an image once, test it, and launch every server from it. This lesson follows an image through its life: creating it, automating the build, copying and sharing it, and retiring it. It then covers the container equivalent in Amazon ECR, sharing resources other than images with AWS Resource Access Manager (AWS RAM), and the third-party tools you will meet around all of this.',
    },
    {
      kind: 'paragraph',
      text: 'Nearly every AMI today is Amazon EBS-backed: its root volume is created from an EBS snapshot. Creating an image from an instance (`aws ec2 create-image`) snapshots the root volume and all other attached EBS volumes and records a block device mapping. By default the instance is shut down for the snapshots and started again, so the file system is consistent; the `--no-reboot` option avoids the interruption but gives up that guarantee. Data on instance store volumes is never captured. The older kind, Amazon S3-backed AMIs (formerly called instance store-backed), is at the end of its life; recognize the name and that such instances could not be stopped, only terminated.',
    },
    {
      kind: 'list',
      items: [
        'Regional: an AMI and its ID exist in one Region. To use it elsewhere, copy it (`aws ec2 copy-image`, run in the destination Region). The copy has a new ID and its own snapshots.',
        'Private by default: other accounts can launch from it only with a launch permission, which can name an account, an organization or an organizational unit (OU).',
        'Launch only: a recipient can launch instances but cannot modify, re-share or deregister the image, and pays for what it launches.',
        'Not carried by a copy: launch permissions. User-defined tags are copied only on request.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  R[Image recipe: base image + components] --> P[Image pipeline]
  I[Infrastructure configuration: instance type, subnet, profile] --> P
  D[Distribution configuration: Regions, accounts, permissions] --> P
  S[Schedule or manual run] --> P
  P --> B[Temporary build instance]
  B --> T[Test instance]
  T --> A[AMI or container image]
  A --> X[Copies in other Regions and accounts]`,
      caption:
        'An EC2 Image Builder pipeline combines a recipe, an infrastructure configuration and a distribution configuration. A run launches a temporary build instance, tests the result, creates the image and distributes it to the configured Regions and accounts.',
    },
    {
      kind: 'paragraph',
      text: 'Encryption adds one rule that causes most sharing problems. An image whose snapshots are encrypted can be used only by someone who may also use the KMS key. So sharing an encrypted AMI takes two grants: the launch permission on the image and permission in the key policy for the other account. The key must be a customer managed key, because the policy of an AWS managed key such as `alias/aws/ebs` cannot be edited, and an AMI encrypted with it cannot be shared at all. A copy can add encryption or change the key, but never remove encryption.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'When a launch from a shared image fails in the other account, check the two grants separately: is the account in the launch permissions, and does the key policy admit it, including `kms:CreateGrant` for services such as Auto Scaling that launch on its behalf?',
    },
  ],
  concepts: [
    {
      term: 'EC2 Image Builder',
      text: 'A managed service that builds images on a schedule. A component is a scripted step (build components change the image, test components check it). An image recipe is a base image plus an ordered list of components; a container recipe adds a Dockerfile template and a target Amazon ECR repository. The infrastructure configuration describes the temporary build instance: type, subnet, security group, instance profile, log bucket. The distribution configuration says where the result goes: Regions, launch permissions, and target accounts that receive their own copy. A pipeline ties these together with a schedule.',
    },
    {
      term: 'What the build instance needs',
      text: 'Image Builder drives the build instance through AWS Systems Manager. The instance profile needs the managed policies `EC2InstanceProfileForImageBuilder` and `AmazonSSMManagedInstanceCore` (plus `EC2InstanceProfileForImageBuilderECRContainerBuilds` for containers), and the subnet needs a route to Systems Manager through a NAT gateway or VPC endpoints. A build that launches an instance and then times out before any step runs is almost always one of these two.',
    },
    {
      term: 'Pipeline schedule',
      text: 'A schedule is a cron or rate expression plus a start condition. The default condition builds only when the expression matches and a newer base image or component version is available, so a quiet month produces no images. The other condition builds on every match. Use the first to avoid identical images and the second when a fresh image is wanted regardless.',
    },
    {
      term: 'Deprecate, disable, deregister',
      text: 'Three ways to retire an AMI, in rising severity. Deprecating sets a date after which the image is hidden from listings for other users, yet launches by ID still work, including from launch templates and Auto Scaling groups. Disabling blocks new launches and removes launch permissions, and can be undone. Deregistering deletes the image; running instances are unaffected, and the snapshots stay (and cost) unless you ask for them to be deleted too.',
    },
    {
      term: 'Amazon ECR',
      text: 'The container registry. Basic scanning checks operating system packages on push or on request; enhanced scanning uses Amazon Inspector, adds programming language packages and can rescan continuously. Scanning reports and never blocks. A lifecycle policy expires images by count or age, by rule priority, without knowing whether anything still runs them. For a pull from another account, the repository policy must allow the pull actions (`ecr:BatchGetImage`, `ecr:GetDownloadUrlForLayer`) for that account, and the pulling principal needs the same actions plus `ecr:GetAuthorizationToken` in its own IAM policy.',
    },
    {
      term: 'AWS Resource Access Manager (AWS RAM)',
      text: 'Shares a resource with other accounts while the owner keeps it. A resource share lists resources and principals: accounts, OUs or a whole organization. After the management account enables sharing with AWS Organizations, principals inside the organization get access without an invitation; an outside account must accept one. Shareable types include VPC subnets, transit gateways, Route 53 Resolver rules, License Manager configurations and Image Builder resources. AMIs are not among them: they use launch permissions.',
    },
    {
      term: 'Shared subnets',
      text: 'The most common RAM use. A network account owns the VPC and shares subnets with accounts of the same organization (subnets of a default VPC cannot be shared). Participants launch and own their instances, databases and load balancers there, but cannot change the subnet, its route tables or its network ACLs, and cannot see resources of other participants.',
    },
    {
      term: 'Terraform and Git',
      text: 'Terraform is a third-party tool that describes infrastructure in configuration files and calls the AWS APIs itself. Its state records which real resource belongs to which block; `terraform plan` shows what would change, and `terraform apply` changes it and updates the state. Teams keep the state in one remote backend with locking, such as an Amazon S3 bucket, so that two runs never work from different pictures. Git holds the configuration (and CloudFormation templates, recipes and scripts alike): changes are reviewed in a pull request, and a pipeline applies them after the merge.',
    },
  ],
  examples: [
    {
      title: 'Copy an image to another Region with a new key',
      goal: 'Make a hardened image from Oregon launchable in Frankfurt, encrypted with a key that exists there.',
      code: text(`aws ec2 copy-image \\
  --region eu-central-1 \\
  --source-region us-west-2 \\
  --source-image-id ami-0feedc0ffee123456 \\
  --name "hardened-al2023-v17" \\
  --encrypted \\
  --kms-key-id alias/images-frankfurt \\
  --copy-image-tags`),
      steps: [
        'The command is issued against the destination Region; `--source-region` says where the original lives.',
        'KMS keys are Regional resources, so the copy names a key in Frankfurt. The copy is re-encrypted under it.',
        'The result is a different AMI with a different ID. Launch templates in Frankfurt must use that ID.',
        'Launch permissions of the original are not carried over. If other accounts need the copy, add them to it and to the policy of the Frankfurt key.',
      ],
    },
    {
      title: 'A key policy statement for an account that launches from your image',
      goal: 'Let a second account launch instances, also through Auto Scaling, from an AMI encrypted with your customer managed key.',
      code: json(`{
  "Sid": "AllowUseByWorkloadAccount",
  "Effect": "Allow",
  "Principal": { "AWS": "arn:aws:iam::444455556666:root" },
  "Action": [
    "kms:Decrypt",
    "kms:DescribeKey",
    "kms:ReEncrypt*",
    "kms:GenerateDataKey*",
    "kms:CreateGrant"
  ],
  "Resource": "*"
}`),
      steps: [
        'The statement is added to the policy of the key that encrypts the snapshots, in the account that owns the image.',
        'Decrypting and generating data keys lets Amazon EBS create an encrypted volume from the snapshot for the other account.',
        '`kms:CreateGrant` matters for services that act for the account, which work through grants.',
        'For a whole organization or an OU, the principal can stay broad and a condition on `aws:PrincipalOrgID` or `aws:PrincipalOrgPaths` narrows it.',
        'The image itself still needs its launch permission. The snapshots do not have to be shared for launching.',
      ],
    },
    {
      title: 'A distribution configuration with a copy for another account',
      goal: 'After each successful build, keep the image in two Regions and hand a copy to the staging account.',
      code: json(`{
  "name": "hardened-distribution",
  "distributions": [
    {
      "region": "us-west-2",
      "amiDistributionConfiguration": {
        "name": "hardened-{{ imagebuilder:buildDate }}",
        "launchPermission": { "organizationalUnitArns": ["arn:aws:organizations::111122223333:ou/o-exampleorg/ou-ab12-cdef3456"] }
      }
    },
    {
      "region": "eu-central-1",
      "amiDistributionConfiguration": {
        "name": "hardened-{{ imagebuilder:buildDate }}",
        "targetAccountIds": ["444455556666"]
      }
    }
  ]
}`),
      steps: [
        'In Oregon the image stays in the build account and is shared with one OU through a launch permission. Nothing is copied to those accounts.',
        'In Frankfurt the image is copied into account 444455556666, which then owns its copy.',
        'For that copy, Image Builder assumes a role in the target account named `EC2ImageBuilderDistributionCrossAccountRole`. If the role is missing, the build succeeds and only this distribution fails.',
        'Sharing is cheaper and central; copying gives the other account an image that survives the deregistration of the original.',
      ],
    },
    {
      title: 'Reading a Terraform plan',
      goal: 'Decide from the plan in a pull request whether a change is safe to merge.',
      code: text(`  # aws_instance.report must be replaced
-/+ resource "aws_instance" "report" {
      ~ ami           = "ami-0aaa1111bbbb2222c" -> "ami-0ddd3333eeee4444f" # forces replacement
      ~ id            = "i-0123abcd4567ef890" -> (known after apply)
        instance_type = "t4g.small"
    }

Plan: 1 to add, 0 to change, 1 to destroy.`),
      steps: [
        'A plan only reports. At this point nothing in the account has changed.',
        'The marker `-/+` and the note about forced replacement say that the instance will be destroyed and a new one created, because the image of an instance cannot be changed in place.',
        'The summary line counts the same thing: one resource added, one destroyed.',
        'If losing this instance is not acceptable, the answer is a different rollout (for example an Auto Scaling group with an instance refresh), not merging and hoping.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Using an image ID from another Region',
      text: 'A template copied from one Region to another keeps the old AMI ID, and the launch fails because that ID does not exist there. Copy the image and use the ID of the copy, or look the ID up per Region with a mapping or a Systems Manager parameter.',
    },
    {
      title: 'Sharing an encrypted image without sharing the key',
      text: 'The image appears in the other account, so the share looks complete, but launches fail because the volume cannot be decrypted. Add the account to the key policy. If the snapshots use the AWS managed key, copy the image under a customer managed key first.',
    },
    {
      title: 'Expecting deregistration to free storage',
      text: 'Deregistering removes the image, not its snapshots. They stay in the account and on the bill until they are deleted, either with the delete option of the deregistration or separately. Launch templates that still name the image then fail on the next scale-out.',
    },
    {
      title: 'Trusting a lifecycle policy to know what is running',
      text: 'An ECR lifecycle rule counts and ages images. It will expire the image that production runs if the rule selects it, and the next task start cannot pull it. Preview the policy and keep release tags under a rule that retains enough of them.',
    },
    {
      title: 'Keeping Terraform state on a laptop',
      text: 'With local state, each operator knows only the resources that operator created. Plans then propose to create duplicates or to destroy what a colleague built. Use one remote backend with locking, and let a pipeline do the applying.',
    },
  ],
  docs: [
    doc(
      'Amazon EC2: Create an Amazon EBS-backed AMI',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/creating-an-ami-ebs.html',
    ),
    doc(
      'Amazon EC2: Copy an AMI',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/CopyingAMIs.html',
    ),
    doc(
      'Amazon EC2: Share an AMI with specific AWS accounts',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/sharingamis-explicit.html',
    ),
    doc(
      'Amazon EC2: Deprecate an AMI',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ami-deprecate.html',
    ),
    doc(
      'EC2 Image Builder: How it works',
      'https://docs.aws.amazon.com/imagebuilder/latest/userguide/how-image-builder-works.html',
    ),
    doc(
      'Amazon ECR: Scan images for software vulnerabilities',
      'https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-scanning.html',
    ),
    doc(
      'AWS RAM: Shareable AWS resources',
      'https://docs.aws.amazon.com/ram/latest/userguide/shareable.html',
    ),
    doc(
      'Amazon VPC: Share your VPC subnets with other accounts',
      'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-sharing.html',
    ),
  ],
};

const cloudformationLesson: LessonSource = {
  skillId: 'awso-cloudformation',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to read a CloudFormation template, predict what an update will do, protect what must not be lost, find out why a stack operation failed, and deploy the same stack to many accounts with StackSets or from code with the AWS CDK.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'AWS CloudFormation creates resources from a template: a YAML or JSON file that declares what should exist. Deploying a template creates a stack, and from then on the stack is the unit you update and delete. CloudFormation works out the order from the references between resources, creates them, and, if anything fails, rolls back to the last good state. An operator rarely writes large templates from nothing; the daily work is reading one, predicting what an update will do, and diagnosing a stack that ended in a failed status.',
    },
    {
      kind: 'list',
      items: [
        '`Parameters`: input values chosen when the stack is created or updated.',
        '`Mappings`: fixed lookup tables, read with `Fn::FindInMap` (for example an image ID per Region).',
        '`Conditions`: true or false, computed from parameters; decide whether a resource or a property exists.',
        '`Resources`: what the stack creates. The only required section. Each entry has a logical ID, a type and properties.',
        '`Outputs`: values reported after deployment. An output with an `Export` name can be read by other stacks in the same account and Region with `Fn::ImportValue`.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Intrinsic functions compute values at deployment. `Ref` returns a parameter value or the physical ID of a resource (for a bucket, its name). `Fn::GetAtt` returns another attribute, such as an ARN. `Fn::Sub` fills placeholders in a string, `Fn::Join` glues a list together, and `Fn::If` picks one of two values by a condition; with the pseudo parameter `AWS::NoValue` it removes a property. Pseudo parameters are values that CloudFormation supplies: `AWS::Region`, `AWS::AccountId`, `AWS::StackName` and a few more.',
    },
    {
      kind: 'paragraph',
      text: 'What an update does to a resource depends on which property changes. The resource reference lists one of three behaviors for every property: update with no interruption, update with some interruption (a restart, for example), or replacement. Replacement means a new resource with a new physical ID is created, references are moved to it, and the old one is deleted. For a database or a volume that means the data is gone unless you planned for it. A change set shows this before anything happens.',
    },
    {
      kind: 'diagram',
      mermaid: `stateDiagram-v2
  [*] --> CREATE_IN_PROGRESS
  CREATE_IN_PROGRESS --> CREATE_COMPLETE
  CREATE_IN_PROGRESS --> ROLLBACK_COMPLETE: creation failed
  ROLLBACK_COMPLETE --> [*]: delete only
  CREATE_COMPLETE --> UPDATE_IN_PROGRESS
  UPDATE_IN_PROGRESS --> UPDATE_COMPLETE
  UPDATE_IN_PROGRESS --> UPDATE_ROLLBACK_COMPLETE: update failed, rolled back
  UPDATE_IN_PROGRESS --> UPDATE_ROLLBACK_FAILED: rollback failed too
  UPDATE_ROLLBACK_FAILED --> UPDATE_ROLLBACK_COMPLETE: continue update rollback
  UPDATE_ROLLBACK_COMPLETE --> UPDATE_IN_PROGRESS`,
      caption:
        'Stack statuses after creation and update. A failed creation ends in ROLLBACK_COMPLETE, which allows only deletion. A failed update rolls back to UPDATE_ROLLBACK_COMPLETE and can be updated again; if the rollback itself fails, the stack stays in UPDATE_ROLLBACK_FAILED until the rollback is continued.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'To diagnose a failed stack, open its events and read upward from the first status that says FAILED. Later failures are usually consequences of that one, such as resources cancelled because a sibling failed.',
    },
  ],
  concepts: [
    {
      term: 'Change sets',
      text: 'A preview of an update: for each resource the action (add, modify, remove) and whether a modification replaces it. Creating a change set changes nothing. Executing it performs the update and removes the other change sets of the stack, because they were computed against a state that no longer exists.',
    },
    {
      term: 'DeletionPolicy and UpdateReplacePolicy',
      text: 'Two resource attributes for two moments. `DeletionPolicy` applies when the resource is removed from the stack or the stack is deleted: `Delete` (the usual default), `Retain` (leave it in the account, unmanaged) or `Snapshot` (for types that support it, such as volumes and databases). `UpdateReplacePolicy` applies to the old physical resource when an update replaces it, with the same values. Setting only the first leaves replacement unprotected.',
    },
    {
      term: 'Stack policy and termination protection',
      text: 'A stack policy is a JSON document that allows or denies update actions (`Update:Modify`, `Update:Replace`, `Update:Delete`) on named logical resources. Without one every update is allowed; once one is set, whatever it does not allow is denied, and it cannot be removed, only replaced or overridden for a single update. It applies to stack updates only. Termination protection is a separate switch, off by default, that makes deleting the stack fail.',
    },
    {
      term: 'Drift detection',
      text: 'Compares stack resources with the template and reports each as in sync, modified or deleted, with the differing properties. It checks only properties the template sets explicitly, it does not look into nested stacks unless you run it on them, and it never repairs anything.',
    },
    {
      term: 'Rollback and stack statuses',
      text: '`ROLLBACK_COMPLETE` follows a failed creation: the stack is an empty shell that can only be deleted. A failed update normally ends in `UPDATE_ROLLBACK_COMPLETE`, a working stack. `UPDATE_ROLLBACK_FAILED` means a resource could not be returned to its old state, often because it was changed or deleted outside CloudFormation; fix the cause and run `continue-update-rollback`, optionally skipping resources that cannot be restored, which leaves them out of line with the template. For debugging, rollback can be turned off so that successfully created resources are preserved.',
    },
    {
      term: 'Common failure causes',
      text: 'Permissions: CloudFormation acts with the credentials of the caller, or with a service role if one was passed, and that principal needs permission for every resource operation. Capabilities: templates with IAM resources need `CAPABILITY_IAM`, or `CAPABILITY_NAMED_IAM` when they set names; macros and transforms need `CAPABILITY_AUTO_EXPAND`. Name conflicts: a fixed physical name can exist once. Quotas: the account limit for a resource type is reached. Subnet size: AWS reserves five addresses per subnet, so a /27 offers 27, and a subnet cannot be resized. Deletion: a non-empty bucket or a security group still in use stops a delete.',
    },
    {
      term: 'CreationPolicy and helper scripts',
      text: 'By default an instance counts as created when Amazon EC2 says it runs, long before its software is ready. A `CreationPolicy` with a `ResourceSignal` makes CloudFormation wait for a number of success signals within a timeout (five minutes unless set). The instance sends the signal with the helper script `cfn-signal` at the end of its setup; `cfn-init` is the companion that applies the configuration described in the template metadata. No signal in time means the resource fails and the stack rolls back.',
    },
    {
      term: 'Nested stacks and cross-stack references',
      text: 'A nested stack is a stack created by a resource of type `AWS::CloudFormation::Stack` in a parent template, used to reuse a template or to split a large one; update it through the root stack. An export is the looser coupling: one stack publishes a value, others import it. While an import exists, the exporting stack cannot be deleted and the value cannot change.',
    },
    {
      term: 'StackSets',
      text: 'Deploy one template as stacks into many accounts and Regions from an administrator account. With self-managed permissions you create an administration role in the administrator account and an execution role in every target account. With service-managed permissions StackSets uses AWS Organizations, targets OUs and can deploy automatically to accounts that join them. Operation preferences control the rollout: maximum concurrent accounts, failure tolerance per Region (when exceeded, the operation stops there and remaining Regions are cancelled), and Regions in sequence or in parallel.',
    },
    {
      term: 'AWS CDK',
      text: 'Defines infrastructure in a programming language. An app contains stacks; stacks contain constructs, reusable building blocks that stand for one or more resources. `cdk synth` produces CloudFormation templates in `cdk.out`, `cdk diff` compares them with what is deployed, `cdk deploy` deploys through CloudFormation, and `cdk destroy` deletes the stacks. Each account and Region pair must be bootstrapped once with `cdk bootstrap`, which creates the `CDKToolkit` stack with a bucket, a repository and roles.',
    },
  ],
  examples: [
    {
      title: 'One template for two environments',
      goal: 'Read a template that sizes a volume by environment and creates an alarm topic only in production.',
      code: yaml(`Parameters:
  EnvName:
    Type: String
    AllowedValues: [dev, live]
Mappings:
  VolumeSize:
    dev:
      Gib: 20
    live:
      Gib: 500
Conditions:
  IsLive: !Equals [!Ref EnvName, live]
Resources:
  DataVolume:
    Type: AWS::EC2::Volume
    DeletionPolicy: Snapshot
    UpdateReplacePolicy: Snapshot
    Properties:
      AvailabilityZone: !Select [0, !GetAZs ""]
      Size: !FindInMap [VolumeSize, !Ref EnvName, Gib]
      Encrypted: true
  PagerTopic:
    Type: AWS::SNS::Topic
    Condition: IsLive
Outputs:
  VolumeId:
    Value: !Ref DataVolume
    Export:
      Name: !Sub "\${AWS::StackName}-VolumeId"`),
      steps: [
        'With `EnvName` set to `dev`, the lookup returns 20, the condition is false, and the topic is not created. With `live` the volume has 500 GiB and the topic exists.',
        'Both policies are set on the volume: a snapshot is taken when the stack is deleted and also when an update replaces the volume.',
        '`Ref` on the volume gives its ID, which the output exports under a name that starts with the stack name, so two stacks from this template do not collide.',
        'Another stack in the same account and Region can read the ID with `Fn::ImportValue`; while it does, this stack cannot be deleted.',
      ],
    },
    {
      title: 'Reading the events of a failed update',
      goal: 'Find the root cause in the event list and decide what to do.',
      code: text(`12:04:10  UPDATE_IN_PROGRESS          AWS::CloudFormation::Stack   media-api
12:04:15  UPDATE_IN_PROGRESS          AWS::Lambda::Function        Thumbnailer
12:04:16  UPDATE_IN_PROGRESS          AWS::EC2::VPCEndpoint        LogsEndpoint
12:04:19  UPDATE_FAILED               AWS::EC2::VPCEndpoint        LogsEndpoint
          You have exceeded the maximum number of VPC endpoints for this VPC.
12:04:20  UPDATE_FAILED               AWS::Lambda::Function        Thumbnailer
          Resource update cancelled
12:04:22  UPDATE_ROLLBACK_IN_PROGRESS AWS::CloudFormation::Stack   media-api
12:05:02  UPDATE_ROLLBACK_COMPLETE    AWS::CloudFormation::Stack   media-api`),
      steps: [
        'The first failure is the endpoint, with a quota message. The function failed a second later only because its update was cancelled.',
        'The stack rolled back and ended in `UPDATE_ROLLBACK_COMPLETE`: it is back on the previous template and can be updated again.',
        'The fix lies outside the template: remove an unused endpoint or request a higher quota, then repeat the update.',
        'Had the status been `UPDATE_ROLLBACK_FAILED`, the next step would have been to fix the blocking resource and continue the rollback, not to update.',
      ],
    },
    {
      title: 'Waiting for an instance to finish its setup',
      goal: 'Make the stack wait until a server reports that its software is running.',
      code: yaml(`Resources:
  Gateway:
    Type: AWS::EC2::Instance
    CreationPolicy:
      ResourceSignal:
        Count: 1
        Timeout: PT20M
    Properties:
      ImageId: ami-0abc1234def567890
      InstanceType: t3.small
      UserData:
        Fn::Base64: !Sub |
          #!/bin/bash
          dnf install -y nginx
          systemctl enable --now nginx
          /opt/aws/bin/cfn-signal -e $? --stack \${AWS::StackName} --resource Gateway --region \${AWS::Region}`),
      steps: [
        'The resource stays in progress until one success signal arrives or 20 minutes pass.',
        '`cfn-signal -e $?` sends the exit code of the previous command: zero is success, anything else fails the resource at once.',
        'If the stack reports that no signal arrived, there are three suspects: the script failed before the last line, the instance cannot reach CloudFormation, or the setup simply takes longer than the timeout. The cloud-init log on the instance tells which.',
        'To read that log, rollback has to be off for the attempt, because a rollback terminates the instance.',
      ],
    },
    {
      title: 'A StackSet operation with careful preferences',
      goal: 'Roll a baseline out to an OU without letting one bad change reach every account.',
      code: text(`aws cloudformation create-stack-instances \\
  --stack-set-name guardrails-baseline \\
  --deployment-targets OrganizationalUnitIds=ou-ab12-cdef3456 \\
  --regions eu-north-1 eu-west-3 us-west-1 \\
  --operation-preferences \\
      RegionConcurrencyType=SEQUENTIAL,MaxConcurrentPercentage=10,FailureTolerancePercentage=0`),
      steps: [
        'The targets are an OU, which is possible with service-managed permissions. No roles are created by hand.',
        'Regions are handled one after another in the order given, so the first Region acts as the test.',
        'At most a tenth of the accounts are worked on at a time, and no failure is tolerated: the first failed account stops the operation in that Region and cancels the Regions that follow.',
        'Stacks that were created successfully stay. The operator fixes the cause and runs the operation again.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Trying to update a stack in ROLLBACK_COMPLETE',
      text: 'After a failed first deployment the stack still appears in the list, so it is tempting to correct the template and update. That status accepts only deletion. Delete the stack and create it again.',
    },
    {
      title: 'Protecting data with DeletionPolicy alone',
      text: 'The attribute covers deletion of the resource from the stack, not replacement during an update. A property change that forces replacement deletes the old database or volume with the default behavior. Set `UpdateReplacePolicy` as well, and read the change set for replacements before executing.',
    },
    {
      title: 'Hard-coding physical names',
      text: 'A fixed bucket, table or role name makes a template deployable once per namespace, and replacement of such a resource fails because the new one cannot take a name that is still in use. Let CloudFormation generate names, or build them from the stack name.',
    },
    {
      title: 'Fixing drift by hand in UPDATE_ROLLBACK_FAILED',
      text: 'Deleting or editing resources in the service console while a stack is stuck usually makes the next rollback attempt fail too. Restore what the rollback expects, or continue the rollback while skipping the resource, and accept that the skipped resource must be reconciled afterwards.',
    },
    {
      title: 'Assuming the permissions of the caller are used',
      text: 'When a stack was created with a service role, every later operation uses that role, even when an administrator runs it. A denied action in the events names the role. Extend the role; do not look for the problem in the user.',
    },
  ],
  docs: [
    doc(
      'CloudFormation: Troubleshooting',
      'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/troubleshooting.html',
    ),
    doc(
      'CloudFormation: Update behaviors of stack resources',
      'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-update-behaviors.html',
    ),
    doc(
      'CloudFormation: Update stacks using change sets',
      'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-changesets.html',
    ),
    doc(
      'CloudFormation: Continue rolling back an update',
      'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-updating-stacks-continueupdaterollback.html',
    ),
    doc(
      'CloudFormation: DeletionPolicy attribute',
      'https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-attribute-deletionpolicy.html',
    ),
    doc(
      'CloudFormation: Prevent updates to stack resources',
      'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/protect-stack-resources.html',
    ),
    doc(
      'CloudFormation: StackSets concepts',
      'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/stacksets-concepts.html',
    ),
    doc('AWS CDK: Bootstrapping', 'https://docs.aws.amazon.com/cdk/v2/guide/bootstrapping.html'),
  ],
};

const deploymentStrategiesLesson: LessonSource = {
  skillId: 'awso-deployment-strategies',
  version: 1,
  versions: VERSIONS,
  summary:
    'How the common deployment strategies differ in capacity, downtime, cost and rollback, and how to configure and run them with Auto Scaling instance refresh, load balancer target groups, Route 53, AWS CodeDeploy, Amazon ECS, Elastic Beanstalk and Amazon RDS.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A deployment replaces a running version with a new one. The strategy decides what happens in between: how many servers serve users, whether two versions answer at the same time, how much extra capacity is paid for, and what it takes to go back. No strategy wins on every count, so the operator chooses by the limits that are stated: allowed downtime, risk, cost, and how fast a rollback must be.',
    },
    {
      kind: 'list',
      items: [
        'All at once: every instance is updated together. Fastest and cheapest; a short outage; rollback is a second deployment.',
        'Rolling: instances are updated in batches. No outage, but capacity is reduced by one batch, versions are mixed for the duration, and a failure leaves a mix.',
        'Rolling with an additional batch: an extra batch is launched first, so capacity never drops below normal. Slightly more cost; otherwise like rolling.',
        'Immutable: a full set of new instances is launched next to the old ones and takes over when healthy. Full capacity; on failure the new set is simply removed.',
        'Blue/green: a complete second environment (green) runs the new version; traffic is switched from the old (blue). Double cost for a while; rollback is switching back.',
        'Canary: a small share of traffic goes to the new version first; after an interval, the rest follows in one step.',
        'Linear: traffic moves in equal steps at equal intervals.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  U[Clients] --> L[Load balancer listener]
  L -->|weight 100, then 0| B[Blue target group: version 1]
  L -->|weight 0, then 100| G[Green target group: version 2]
  B --- BA[Auto Scaling group blue]
  G --- GA[Auto Scaling group green]`,
      caption:
        'Blue/green behind one load balancer: the listener forwards to two target groups, and changing their weights moves traffic from the blue fleet to the green fleet. Restoring the weights is the rollback.',
    },
    {
      kind: 'paragraph',
      text: 'To predict capacity, turn percentages into instance counts. A fleet of 16 with batches of 25 percent serves with 12 during a plain rolling deployment. If each instance handles a sixteenth of the peak, that is three quarters of what is needed, and users will notice. The same fleet with an additional batch runs 20 for a while and never fewer than 16 in service.',
    },
    {
      kind: 'paragraph',
      text: 'Traffic can be switched at two places. At the load balancer, a listener rule forwards to several target groups with weights from 0 to 999; a change takes effect for new requests at once. In DNS, Route 53 weighted records return each answer in proportion to its weight; a change reaches a client only when the answer it cached expires, so lower the TTL well before a cutover. For rollback speed the load balancer is the better switch.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Whenever two versions serve at the same time (rolling, canary, linear, a weighted shift), both must work with the same database schema and the same session data. A deployment strategy does not solve an incompatible data change.',
    },
  ],
  concepts: [
    {
      term: 'Auto Scaling instance refresh',
      text: 'Replaces the instances of an Auto Scaling group with ones from the current launch template, in batches. `MinHealthyPercentage` (90 unless set) is how much of the desired capacity must stay in service; `MaxHealthyPercentage` is how far above it the group may go. A minimum of 100 with a maximum above 100 launches before it terminates. Each batch must pass health checks and its warmup before the next starts. Skip matching leaves instances that already match alone.',
    },
    {
      term: 'Checkpoints and rollback of a refresh',
      text: 'Checkpoints pause a refresh at given percentages for a delay (one hour unless set), so that a first slice can be verified; the last one is 100. A rollback returns replaced instances to the previous configuration. It is available only when the refresh was started with a desired configuration and the launch template version is a number, not `$Latest` or `$Default`. With `AutoRollback` and an alarm specification the refresh rolls back by itself when a CloudWatch alarm fires; an alarm without auto rollback only fails the refresh and leaves a mix.',
    },
    {
      term: 'AWS CodeDeploy on EC2 and on-premises servers',
      text: 'An in-place deployment stops the application on each instance, installs the new revision and starts it. The deployment configuration sets the pace: `CodeDeployDefault.OneAtATime` (the default), `HalfAtATime` or `AllAtOnce`. A blue/green deployment provisions replacement instances, registers them with the load balancer and deregisters the originals, which are then terminated or kept. On-premises servers support only in-place.',
    },
    {
      term: 'AWS CodeDeploy for Lambda and Amazon ECS',
      text: 'Always blue/green: traffic shifts from the old function version or task set to the new one. Configurations are all-at-once, canary (for example `LambdaCanary10Percent5Minutes`: a tenth first, the rest five minutes later) and linear (for example `ECSLinear10PercentEvery3Minutes`). For Lambda the shift is a weighted alias, which can point to two published versions. For ECS it needs two target groups; the original task set is terminated after success.',
    },
    {
      term: 'Rollback in CodeDeploy',
      text: 'A rollback is a new deployment, with a new ID, of the last revision that succeeded. It starts automatically when the deployment fails or when an alarm listed in the deployment group fires during the deployment, each only if that kind of automatic rollback is enabled. After a deployment has succeeded nothing is watched any more; going back then means deploying the earlier revision yourself.',
    },
    {
      term: 'Amazon ECS rolling updates',
      text: 'The service scheduler replaces tasks within two bounds: `minimumHealthyPercent` (100 by default) and `maximumPercent` (200 by default) of the desired count. With the defaults it starts new tasks before stopping old ones, which requires spare capacity. The deployment circuit breaker fails a deployment whose tasks cannot become healthy and, with rollback enabled, returns to the last completed deployment; CloudWatch alarms can do the same. Amazon ECS also offers its own blue/green, linear and canary strategies, with a bake time during which the old revision is kept for a quick return.',
    },
    {
      term: 'Elastic Beanstalk deployment policies',
      text: 'All at once (the default), rolling, rolling with additional batch, immutable and traffic splitting. Rolling policies change the existing instances, so a failed batch leaves two versions and the fix is another deployment. Immutable and traffic splitting install on new instances and leave the old ones untouched on failure. Traffic splitting, which needs an Application Load Balancer, sends a set percentage of traffic to the new instances for an evaluation time first: a canary. Blue/green is done with a second environment and a swap of environment URLs, a DNS change.',
    },
    {
      term: 'Amazon RDS blue/green deployments',
      text: 'For database changes such as an engine upgrade. RDS creates a green copy of the production databases and keeps it in sync by replication while you change and test it. A switchover, protected by built-in checks, makes green the new production under the existing names and endpoints, usually within a minute. The old environment is kept, renamed, until you delete it.',
    },
  ],
  examples: [
    {
      title: 'An instance refresh that never drops capacity',
      goal: 'Roll a new launch template version through a group of 12 with a pause after the first quarter and automatic return on an alarm.',
      code: text(`aws autoscaling start-instance-refresh \\
  --auto-scaling-group-name search-asg \\
  --desired-configuration '{"LaunchTemplate":{"LaunchTemplateName":"search-lt","Version":"9"}}' \\
  --preferences '{
    "MinHealthyPercentage": 100,
    "MaxHealthyPercentage": 125,
    "InstanceWarmup": 120,
    "CheckpointPercentages": [25, 100],
    "CheckpointDelay": 900,
    "AutoRollback": true,
    "AlarmSpecification": { "Alarms": ["search-latency-high"] }
  }'`),
      steps: [
        'The minimum of 100 percent keeps 12 instances in service; the maximum of 125 percent allows 15, so up to three new instances are launched before three old ones are terminated.',
        'Each new instance must pass its health checks and then warm up for two minutes before the refresh goes on.',
        'When three instances (25 percent) are replaced, the refresh waits 15 minutes. This is the time to look at dashboards.',
        'If the alarm fires at any point, the refresh stops and puts instances with launch template version 8 back. That works because the desired configuration names a numbered version.',
      ],
    },
    {
      title: 'Shifting traffic between two target groups',
      goal: 'Send a twentieth of requests to the green fleet, keeping each visitor on one version.',
      code: json(`{
  "Type": "forward",
  "ForwardConfig": {
    "TargetGroups": [
      { "TargetGroupArn": "arn:aws:elasticloadbalancing:us-east-2:111122223333:targetgroup/portal-blue/1a2b3c4d5e6f7a8b", "Weight": 95 },
      { "TargetGroupArn": "arn:aws:elasticloadbalancing:us-east-2:111122223333:targetgroup/portal-green/8b7a6f5e4d3c2b1a", "Weight": 5 }
    ],
    "TargetGroupStickinessConfig": { "Enabled": true, "DurationSeconds": 1800 }
  }
}`),
      steps: [
        'The listener action forwards to both target groups; green receives 5 of every 100 new requests.',
        'With target group stickiness on, a visitor who was sent to green stays on green for half an hour and does not see the two versions alternate.',
        'To continue, the weights are changed step by step up to 0 and 100. To roll back, they are set to 100 and 0. Both take effect without waiting for DNS.',
        'The blue fleet is removed only after the new version has proved itself; until then both fleets are paid for.',
      ],
    },
    {
      title: 'Choosing an Elastic Beanstalk policy from requirements',
      goal: 'Pick a deployment policy for an environment of six instances that runs near its limit.',
      code: text(`Requirements
  - no fewer than six instances in service during a release
  - a failed release must not leave any instance on the new version
  - the environment URL stays the same
  - a few minutes of extra instances are acceptable

All at once              capacity drops to zero                      rejected
Rolling                  capacity drops by one batch                 rejected
Rolling + extra batch    full capacity, but failure leaves a mix     rejected
Immutable                full capacity, old instances untouched      chosen
Blue/green (URL swap)    meets them, but a second environment and
                         a DNS change are more than is needed        not needed`),
      steps: [
        'The capacity requirement removes all at once and plain rolling.',
        'Rolling with an additional batch keeps capacity but installs on the existing instances, so a failure halfway leaves both versions running.',
        'Immutable launches a fresh set of six beside the old ones and only removes the old ones when the new set is healthy; on failure the new set is terminated.',
        'A URL swap would also satisfy the list, at the cost of running and later cleaning up a whole second environment.',
      ],
    },
    {
      title: 'Reading a CodeDeploy deployment group',
      goal: 'Predict what happens when an alarm fires in the middle of a Lambda deployment.',
      code: json(`{
  "deploymentGroupName": "notify-live",
  "deploymentConfigName": "CodeDeployDefault.LambdaLinear10PercentEvery2Minutes",
  "alarmConfiguration": {
    "enabled": true,
    "alarms": [{ "name": "notify-errors" }]
  },
  "autoRollbackConfiguration": {
    "enabled": true,
    "events": ["DEPLOYMENT_FAILURE", "DEPLOYMENT_STOP_ON_ALARM"]
  }
}`),
      steps: [
        'The configuration moves a tenth of the traffic of the alias to the new version every two minutes, so the full shift takes about 20 minutes.',
        'CodeDeploy watches the listed alarm during that time. If it goes into alarm, the deployment is stopped.',
        'Because rollback on alarm is among the enabled events, CodeDeploy then starts a new deployment that points the alias back at the previous version.',
        'Without that event the deployment would stop, and someone would have to decide what to do with the alias.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Treating rolling as free of capacity loss',
      text: 'A plain rolling deployment always serves with one batch fewer. On a fleet sized exactly for its load, that is an overload. Use an additional batch, an immutable deployment, or an instance refresh that launches before it terminates.',
    },
    {
      title: 'Expecting a rollback to restore something',
      text: 'CodeDeploy and Elastic Beanstalk do not keep a copy of the old state. Rolling back means deploying the previous version again, which takes as long as a deployment. Only strategies that keep the old fleet running (blue/green, immutable until completion) can go back by switching.',
    },
    {
      title: 'Cutting over with DNS and expecting an instant effect',
      text: 'Weighted records in Route 53 change what new lookups return. Clients and resolvers that already hold an answer keep it until the TTL ends, so the old fleet receives traffic for that long, and so does a rollback. Shift at the load balancer when speed matters.',
    },
    {
      title: 'Enabling auto rollback on a group that uses $Latest',
      text: 'An instance refresh can roll back only to a pinned configuration. With `$Latest` there is nothing to return to, and the request is refused. Give the group a numbered launch template version and start the refresh with a desired configuration.',
    },
    {
      title: 'Leaving ECS defaults on a full cluster',
      text: 'With a minimum of 100 percent and no free capacity on the container instances, a rolling update cannot start a single new task and waits forever. Either add capacity or allow the service to go below its desired count during the update.',
    },
  ],
  docs: [
    doc(
      'Amazon EC2 Auto Scaling: Instance refresh',
      'https://docs.aws.amazon.com/autoscaling/ec2/userguide/instance-refresh-overview.html',
    ),
    doc(
      'Amazon EC2 Auto Scaling: Undo changes with a rollback',
      'https://docs.aws.amazon.com/autoscaling/ec2/userguide/instance-refresh-rollback.html',
    ),
    doc(
      'AWS CodeDeploy: Deployment configurations',
      'https://docs.aws.amazon.com/codedeploy/latest/userguide/deployment-configurations.html',
    ),
    doc(
      'AWS CodeDeploy: Redeploy and roll back a deployment',
      'https://docs.aws.amazon.com/codedeploy/latest/userguide/deployments-rollback-and-redeploy.html',
    ),
    doc(
      'Elastic Beanstalk: Deployment policies and settings',
      'https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.rolling-version-deploy.html',
    ),
    doc(
      'Amazon ECS: Deployment circuit breaker',
      'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-circuit-breaker.html',
    ),
    doc(
      'Amazon RDS: Blue/Green Deployments overview',
      'https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/blue-green-deployments-overview.html',
    ),
    doc(
      'Amazon Route 53: Weighted routing',
      'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy-weighted.html',
    ),
  ],
};

const operationsAutomationLesson: LessonSource = {
  skillId: 'awso-operations-automation',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to run a fleet without logging in to it: managed nodes and the Systems Manager tools that patch, configure and inspect them, and event-driven automation with Amazon S3 Event Notifications, Amazon EventBridge and AWS Lambda.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Operating many servers by hand does not scale: every login is a chance for a mistake, and nothing records what was done. AWS Systems Manager is a group of tools that act on servers through an agent, so that a command, a patch run or a configuration is applied to a hundred machines the same way and leaves a trail. The second half of this lesson is automation that reacts: something happens (an object is uploaded, an instance stops, a time arrives) and a small piece of code responds.',
    },
    {
      kind: 'paragraph',
      text: 'Everything in Systems Manager starts with the managed node: a machine that Systems Manager can act on. For an EC2 instance three things must hold at the same time. SSM Agent must be installed and running (it is preinstalled on Amazon Linux and other common AMIs). The instance needs permission to call Systems Manager: an instance profile whose role has the managed policy `AmazonSSMManagedInstanceCore`, or the Default Host Management Configuration, a setting per account and Region that supplies a default role to instances without their own (it requires IMDSv2 and a recent agent). And the agent needs an outbound HTTPS path to the service: through the internet, a NAT gateway, or interface VPC endpoints for `ssm` and `ssmmessages` (and `ec2messages` for older agents) whose security group accepts port 443 from the instances.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  A[Instance not listed as a managed node] --> B{SSM Agent installed and running?}
  B -->|no| B1[Install or start the agent]
  B -->|yes| C{Role with Systems Manager permissions?}
  C -->|no| C1[Attach an instance profile or enable default host management]
  C -->|yes| D{Outbound HTTPS path to the endpoints?}
  D -->|no| D1[Add a NAT route or interface endpoints, check their security group]
  D -->|yes| E[Check Region, agent log and instance metadata access]`,
      caption:
        'A decision path for an instance that does not appear as a managed node: check the agent, then the permissions, then the network path to the Systems Manager endpoints, and only then less common causes.',
    },
    {
      kind: 'list',
      items: [
        'Run Command: run a document (a script or a predefined action) on many nodes now, chosen by tag, resource group or ID.',
        'State Manager: keep nodes in a defined state by applying a document on a schedule (an association).',
        'Patch Manager: scan for and install patches according to a patch baseline.',
        'Maintenance Windows: a recurring time slot in which registered tasks may run.',
        'Session Manager: an interactive shell without inbound ports, bastion hosts or SSH keys.',
        'Parameter Store: named configuration values and encrypted secrets.',
        'Inventory: metadata about what is installed on each node. OpsCenter: a list of operational work items (OpsItems).',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Servers outside AWS can be managed nodes too. A hybrid activation produces an activation code and ID and names an IAM service role; installing the agent with that code and ID registers the server, whose ID then begins with `mi-` in place of the `i-` of an EC2 instance. An activation expires (after a day unless set otherwise) and has a limit on how many machines may use it.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Event-driven delivery is at least once. Amazon S3 can deliver a notification twice, and Lambda retries a failed asynchronous invocation. Write the code that reacts so that running it again for the same event does no harm.',
    },
  ],
  concepts: [
    {
      term: 'Run Command rate controls',
      text: 'Two numbers pace a command across a fleet. Concurrency (`--max-concurrency`, 50 nodes unless set, as a count or a percentage) is how many nodes run it at once. The error threshold (`--max-errors`, 0 unless set) is how many failures are tolerated before Systems Manager stops sending the command to further nodes. Invocations already running are not interrupted, so more nodes than the threshold can fail; a concurrency of 1 is the only strict cap.',
    },
    {
      term: 'Patch baselines and patch groups',
      text: 'A patch baseline defines which patches are approved: rules by classification and severity with an auto-approval delay in days, plus explicit approved and rejected lists (a patch on both is rejected). AWS provides a predefined baseline per operating system that cannot be edited; a custom baseline can be made the default. A patch group, set with the tag `Patch Group` or `PatchGroup` on a node, maps nodes to a baseline: one baseline per operating system per group, one group per node, and the default baseline for nodes in no group. Patch policies in Quick Setup are the newer way to configure patching for an organization and do not use patch groups.',
    },
    {
      term: 'Scan, install and compliance',
      text: 'The document `AWS-RunPatchBaseline` takes an operation. `Scan` reports missing patches as compliance data and changes nothing. `Install` installs approved missing patches and reboots if needed, unless `RebootOption` is `NoReboot`, in which case patches that need a restart show as installed pending reboot and the node stays noncompliant until it restarts. Patching is normally scheduled as a task in a maintenance window, which has a schedule, a duration, targets and tasks (Run Command, Automation, Lambda or Step Functions).',
    },
    {
      term: 'Session Manager',
      text: 'Opens a shell or a port-forwarding tunnel over the connection the agent already holds, so security groups need no inbound rule and instances need no public address. Who may connect to what is an IAM question (`ssm:StartSession` on chosen instances). AWS CloudTrail records that a session was started and by whom; what was typed is kept only if session logging to Amazon S3 or CloudWatch Logs is turned on in the preferences.',
    },
    {
      term: 'Parameter Store and Secrets Manager',
      text: 'Parameter Store holds `String`, `StringList` (one comma-separated value) and `SecureString` (encrypted with a KMS key) parameters, named in a hierarchy such as `/payroll/test/db-host` that can be read by path. Reading a `SecureString` in plain text needs the decryption option and permission to use the key. The standard tier is free of additional charge with values up to 4 KB; the advanced tier is charged, allows 8 KB and parameter policies, and cannot be turned back into standard. AWS Secrets Manager is the choice when a secret must be rotated automatically; Parameter Store does not rotate.',
    },
    {
      term: 'Amazon S3 Event Notifications',
      text: 'A bucket can send events such as object creation to an Amazon SNS topic, a standard Amazon SQS queue (not FIFO), a Lambda function, or Amazon EventBridge, which is switched on per bucket and then receives all events. Amazon S3 is the caller, so the destination must admit the service principal `s3.amazonaws.com`: a topic policy, a queue policy, or the resource-based policy of the function, best narrowed with `aws:SourceArn` and `aws:SourceAccount`. If the queue or topic is encrypted, the customer managed key must admit that principal too.',
    },
    {
      term: 'Amazon EventBridge rules and Scheduler',
      text: 'A rule on an event bus matches events with a JSON pattern and sends them to targets. For a Lambda, SNS or SQS target the rule needs either a role or a resource-based policy on the target that admits `events.amazonaws.com`; the console adds it, other tools do not. Rules can also run on a schedule, in UTC and on the default bus only. EventBridge Scheduler is the recommended service for schedules: rate, cron and one-time expressions, time zones, and an execution role that trusts `scheduler.amazonaws.com` to invoke the target.',
    },
    {
      term: 'Lambda as glue',
      text: 'A function invoked by S3, SNS or EventBridge runs asynchronously: the event is queued, and a failed attempt is retried, twice unless configured otherwise. After the last attempt the event is dropped unless an on-failure destination or a dead-letter queue is set. The function must be invocable by the caller (resource-based policy) and able to do its work (execution role), and its timeout, three seconds unless set, must cover the slowest case.',
    },
    {
      term: 'AWS Ops Agent',
      text: 'An AI agent for operations, named AWS DevOps Agent until December 2026 and still listed under that name in the exam guide. It starts investigating when an alert or ticket arrives, correlates telemetry, code and deployment data to suggest a root cause and mitigation steps, recommends improvements that prevent repeats, and can review code changes for production risk. It works inside Agent Spaces, containers that define which accounts and tools it may access. For the exam, recognize what it is for.',
    },
  ],
  examples: [
    {
      title: 'A careful Run Command across a fleet',
      goal: 'Restart an agent on all nodes with a given tag, a few at a time, and stop early if it goes wrong.',
      code: text(`aws ssm send-command \\
  --document-name "AWS-RunShellScript" \\
  --targets "Key=tag:Service,Values=ingest" \\
  --parameters 'commands=["systemctl restart collector && systemctl is-active collector"]' \\
  --max-concurrency "5%" \\
  --max-errors "2" \\
  --output-s3-bucket-name "ops-command-output-example"`),
      steps: [
        'The targets are a tag, so the set of nodes is resolved when the command is sent. No list of instance IDs has to be kept.',
        'Only a twentieth of the matching nodes run the command at any moment.',
        'Once failures go past the threshold of two, no further nodes receive the command; those in flight still finish.',
        'Full output goes to a bucket, because the console keeps only the first part of it.',
      ],
    },
    {
      title: 'An S3 notification to a Lambda function, set up without the console',
      goal: 'Invoke a function for every new object under a prefix, including the permission the console would have added.',
      code: text(`aws lambda add-permission \\
  --function-name make-preview \\
  --statement-id s3-uploads \\
  --action lambda:InvokeFunction \\
  --principal s3.amazonaws.com \\
  --source-arn arn:aws:s3:::media-intake-example \\
  --source-account 111122223333

aws s3api put-bucket-notification-configuration \\
  --bucket media-intake-example \\
  --notification-configuration '{
    "LambdaFunctionConfigurations": [{
      "LambdaFunctionArn": "arn:aws:lambda:eu-west-2:111122223333:function:make-preview",
      "Events": ["s3:ObjectCreated:*"],
      "Filter": { "Key": { "FilterRules": [{ "Name": "prefix", "Value": "raw/" }] } }
    }]
  }'`),
      steps: [
        'The first command adds a statement to the resource-based policy of the function: the S3 service may invoke it, but only for this bucket in this account.',
        'The order matters. Amazon S3 validates the destination when the configuration is saved, so the permission must exist first.',
        'The filter limits events to keys under `raw/`. If the function wrote its output under the same prefix, it would trigger itself in a loop; it writes elsewhere.',
        'The call replaces the whole notification configuration of the bucket, so existing entries must be included again.',
      ],
    },
    {
      title: 'An event pattern for a state change',
      goal: 'React when any instance of one Auto Scaling group is terminated, and nothing else.',
      code: json(`{
  "source": ["aws.autoscaling"],
  "detail-type": ["EC2 Instance Terminate Successful"],
  "detail": {
    "AutoScalingGroupName": ["render-farm"]
  }
}`),
      steps: [
        'Every field named in the pattern must match; fields that are not named are ignored. Values are lists, and any listed value matches.',
        'The pattern is tested against the event as delivered, so the names must be spelled exactly as in the event.',
        'A rule with this pattern counts matches in the metric `MatchedEvents`. If that rises while the target does nothing, look at `FailedInvocations` and at the permission of the target.',
        'If `MatchedEvents` stays at zero, the pattern is wrong or the rule is on a different bus or in a different Region than the event.',
      ],
    },
    {
      title: 'Patching on a schedule',
      goal: 'Install approved patches on the reporting servers every Saturday night and know afterwards which nodes are compliant.',
      code: text(`Patch baseline  "reports-al2023"   approve Security patches 5 days after release
  registered for patch group "reports"

Nodes           tag  Patch Group = reports

Maintenance window "sat-night"   cron(0 1 ? * SAT *)   duration 3 hours
  target:  tag  Patch Group = reports
  task:    Run Command  AWS-RunPatchBaseline
           Operation = Install, RebootOption = RebootIfNeeded
           max concurrency 25%, max errors 10%`),
      steps: [
        'The baseline decides what is approved. A patch released two days before the window is not yet approved and is not installed this week.',
        'The tag puts the nodes into the patch group, which selects this baseline over the default one for their operating system.',
        'The window supplies the when and the where; the task supplies the what. A quarter of the nodes are patched at a time, so the service stays up.',
        'Because nodes reboot when needed, they report as compliant after the run. A daily association with the `Scan` operation keeps the compliance data fresh between windows.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Opening inbound ports for Systems Manager',
      text: 'The agent calls out; nothing calls in. An instance that is not managed is missing the agent, the permissions or the outbound path. Adding inbound rules to its security group changes none of these. The one inbound rule that matters is on the security group of the interface endpoints.',
    },
    {
      title: 'Assuming CloudTrail shows what was typed in a session',
      text: 'CloudTrail has the API call that started the session, with the user and the target. The commands and their output exist only in session logs, and only if logging to a bucket or a log group was configured before the session.',
    },
    {
      title: 'Creating a rule or notification with a tool and forgetting the permission',
      text: 'The console quietly adds the resource-based permission that lets EventBridge or Amazon S3 call a function. The CLI, CloudFormation and Terraform do not. The symptom for a rule is matched events with failed invocations; for an S3 notification it is a configuration that cannot be saved.',
    },
    {
      title: 'Reusing a rule-style role for EventBridge Scheduler',
      text: 'Scheduler is a separate service with its own principal. A role that only `events.amazonaws.com` may assume cannot be used by a schedule. The trust policy must name the Scheduler service.',
    },
    {
      title: 'Counting on exactly-once processing',
      text: 'A notification can arrive twice, and a function that timed out after doing its work is run again. Code that inserts, charges or sends on every invocation will do so twice. Key the work on something unique in the event and make the repeat a no-op.',
    },
  ],
  docs: [
    doc(
      'Systems Manager: Troubleshooting managed node availability',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/fleet-manager-troubleshooting-managed-nodes.html',
    ),
    doc(
      'Systems Manager: Default Host Management Configuration',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/fleet-manager-default-host-management-configuration.html',
    ),
    doc(
      'Systems Manager: Run commands at scale',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/send-commands-multiple.html',
    ),
    doc(
      'Systems Manager: Patch groups',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/patch-manager-patch-groups.html',
    ),
    doc(
      'Systems Manager: Session Manager',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager.html',
    ),
    doc(
      'Amazon S3: Event Notifications',
      'https://docs.aws.amazon.com/AmazonS3/latest/userguide/EventNotifications.html',
    ),
    doc(
      'EventBridge Scheduler: Schedule types',
      'https://docs.aws.amazon.com/scheduler/latest/UserGuide/schedule-types.html',
    ),
    doc(
      'AWS Lambda: Error handling for asynchronous invocations',
      'https://docs.aws.amazon.com/lambda/latest/dg/invocation-async-error-handling.html',
    ),
    doc(
      'About AWS Ops Agent',
      'https://docs.aws.amazon.com/devopsagent/latest/userguide/about-aws-devops-agent.html',
    ),
  ],
};

export const deploymentLessons: readonly LessonSource[] = [
  imagesProvisioningLesson,
  cloudformationLesson,
  deploymentStrategiesLesson,
  operationsAutomationLesson,
];
