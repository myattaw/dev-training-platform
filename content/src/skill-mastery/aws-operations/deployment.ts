import type { QuestionSource } from '@pracstack/content-model';
import { json, plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Deployment, provisioning and automation (SOA-C03 domain 3): images and
 * shared resources, CloudFormation and the CDK, deployment strategies, and
 * operations automation with Systems Manager and events. Artifacts are shown
 * as text; nothing runs against AWS, so every key is reviewed by hand.
 */

const ACCOUNT = '123456789012';
const PARTNER = '210987654321';

// SOA-C03 3.1.1, 3.1.4 (AWS RAM), 3.1.6
const imagesProvisioning: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-images-provisioning-ami-create',
    2,
    'An AMI is built from snapshots of EBS volumes. Ask what a snapshot can and cannot capture, and in what state the disk was when it was taken.',
    [
      {
        key: 'what-is-captured',
        difficulty: 1,
        question:
          'An operator creates an AMI from the running instance described below. What does the new AMI contain?',
        code: plain(`Instance i-0a1b2c3d4e5f60718 (EBS-backed)
  /dev/xvda   EBS volume       30 GiB   root
  /dev/sdf    EBS volume      200 GiB   application data
  /dev/sdb    instance store  475 GiB   scratch space`),
        correct:
          'Snapshots of both EBS volumes and a block device mapping, without the scratch data',
        wrong: [
          'A snapshot of the root volume only, because data volumes are never part of an AMI',
          'Snapshots of all three volumes, because instance store data is copied to Amazon S3',
          'A pointer to the live volumes, so later changes on the instance appear in the AMI',
        ],
        why: 'Creating an AMI from an EBS-backed instance snapshots the root volume and every other attached EBS volume and records a block device mapping. Instance store volumes are mapped again at launch but arrive empty: their contents are not captured. An AMI is a point-in-time copy, not a link to the running volumes.',
      },
      {
        key: 'no-reboot',
        difficulty: 3,
        question:
          'A nightly job builds a golden AMI from a busy file server with the command below. Some instances launched from these AMIs report file system errors at first boot. What is the most likely cause?',
        code: plain(`aws ec2 create-image \\
  --instance-id i-0f9e8d7c6b5a41302 \\
  --name "files-golden-2026-12-14" \\
  --no-reboot`),
        correct:
          'The snapshots are taken while the disks are in use, so file system integrity is not guaranteed',
        wrong: [
          'The AMI name contains a date, which makes Amazon EC2 reuse the snapshots of an older image',
          'The instance must be stopped first, because a running instance produces an empty root snapshot',
          'The data volumes are skipped with this flag, so the mount points have nothing behind them',
        ],
        why: 'By default Amazon EC2 shuts the instance down, takes the snapshots and starts it again, which gives a clean file system. `--no-reboot` skips the shutdown, so buffered writes may be missing and consistency is not guaranteed. The flag does not exclude volumes, a running instance still yields a full snapshot, and the name has no effect on which snapshots are used.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-ami-region-copy',
    3,
    'An AMI and its ID exist in one Region only. What has to exist in the other Region, and what belongs to the image rather than to its contents?',
    [
      {
        key: 'not-found-in-region',
        difficulty: 2,
        question:
          'A launch template that works in Ireland is recreated in Frankfurt with the same values. Launches in Frankfurt fail with an error saying that the image ID does not exist. What should the operator do?',
        code: plain(`Launch template lt-web (eu-central-1)
  ImageId:       ami-0c11aa22bb33dd44e   # created in eu-west-1
  InstanceType:  m7g.large
  KeyName:       ops-frankfurt`),
        correct: 'Copy the AMI to `eu-central-1` and put the ID of the copy in the launch template',
        wrong: [
          'Share the AMI with the same account so that it becomes visible in every Region',
          'Add the source Region as a prefix to the image ID in the launch template',
          'Create a VPC peering connection so that Frankfurt can read the Ireland snapshots',
        ],
        why: 'An AMI is a Regional resource and its ID means something only in the Region where it is registered. Copying it creates a new AMI with its own ID and its own snapshots in the destination Region. Sharing works inside one Region, image IDs take no Region prefix, and networking between VPCs has nothing to do with where an image is registered.',
      },
      {
        key: 'launch-permissions-not-copied',
        question:
          'An AMI in `us-east-1` is shared with a partner account. The operator runs the command below, and the copy becomes available. The partner still cannot launch from the image in Sydney. Why?',
        code: plain(`aws ec2 copy-image \\
  --source-image-id ami-0aa11bb22cc33dd44 \\
  --source-region us-east-1 \\
  --region ap-southeast-2 \\
  --name "billing-base-v41"`),
        correct:
          'The copy is a new AMI with a new ID, and launch permissions are not copied with it',
        wrong: [
          'The command copied the image into `us-east-1` again, because `--region` names the source',
          'A copied AMI stays private for 24 hours before any launch permission takes effect',
          'The partner must first copy the image back, because shared AMIs are read from the source',
        ],
        why: 'The copy is started in the destination Region (`--region`) and produces a separate AMI with its own ID there. Launch permissions belong to each AMI and are not carried over, so the operator must add the partner account to the new image. There is no waiting period, and a launch never reads from the source Region.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-ami-encrypted-share',
    4,
    'Launching from an encrypted image needs two separate permissions: one on the image and one on the key that protects its snapshots.',
    [
      {
        key: 'key-policy-missing',
        question:
          'Account `123456789012` shares the AMI below with account `210987654321`. In the second account the image is listed, but every launch ends with the instance terminated shortly after it is requested. Unencrypted AMIs shared the same way launch normally. What is missing?',
        code: plain(`AMI ami-0b7c6d5e4f3a2b1c0 (us-west-2, owner ${ACCOUNT})
  Launch permissions:  ${PARTNER}
  Root snapshot:       encrypted
  KMS key:             alias/golden-images (customer managed)
  Key policy:          allows use by principals in ${ACCOUNT} only`),
        correct: 'The key policy does not let the second account use the KMS key of the snapshot',
        wrong: [
          'The snapshot itself must also be shared, because a launch permission never covers it',
          'The second account must enable EBS encryption by default before using the image',
          'The AMI must be copied to another Region, because encrypted images cannot be shared',
        ],
        why: 'A launch permission lets the other account use the image, and Amazon EC2 gives the launch access to the snapshots it references. The volume is created from an encrypted snapshot, though, so the launching account must also be allowed to use the customer managed key. Sharing the snapshot is not required for a launch, the encryption default of the recipient is irrelevant, and encrypted AMIs can be shared.',
      },
      {
        key: 'aws-managed-key',
        difficulty: 5,
        question:
          'An AMI must be shared with one other account in the same Region. The attempt to add the launch permission is rejected. Given the details below, which procedure makes the image usable in the other account with the least exposure?',
        code: plain(`AMI ami-04d3c2b1a0f9e8d7c (eu-west-1)
  Root snapshot:  encrypted
  KMS key:        alias/aws/ebs (AWS managed key)
  Requirement:    one named account may launch; nobody else`),
        correct:
          'Copy the AMI with a customer managed key, allow the account in that key policy, then share the copy',
        wrong: [
          'Edit the policy of `alias/aws/ebs` to allow the account, then add the launch permission again',
          'Copy the AMI without encryption so that no key is involved, then share the unencrypted copy',
          'Make the AMI public for the time of the launch, then set it back to private afterwards',
        ],
        why: 'An AMI whose snapshots use the AWS managed key cannot be shared, and the policy of an AWS managed key cannot be edited. A copy can be re-encrypted under a customer managed key whose policy admits the other account; that copy can then be shared with it alone. An encrypted snapshot can never be copied to an unencrypted one, and a public image would expose it to everyone.',
      },
    ],
  ),
  ...selectFamily(
    'awso-images-provisioning-ami-encrypted-select',
    5,
    'Separate what the image owner grants on the image from what the key owner grants on the key, and ask which steps a launch really depends on.',
    [
      {
        key: 'auto-scaling-other-account',
        question:
          'A central account builds an AMI whose snapshots are encrypted with a customer managed key. An Auto Scaling group in a workload account must launch from it in the same Region. Which changes in the central account are required?',
        code: plain(`Central account:   ${ACCOUNT}   owns ami-0e1d2c3b4a5f60798 and key alias/fleet-images
Workload account:  ${PARTNER}   Auto Scaling group "orders-asg", launch template version 12`),
        right: [
          'Add the workload account to the launch permissions of the AMI',
          'Allow the workload account to use the key, including creating grants on it',
        ],
        wrong: [
          'Share every snapshot of the AMI with the workload account one by one',
          'Replace the customer managed key with the AWS managed key for Amazon EBS',
          'Copy the AMI to a second Region and share that copy with the workload account',
        ],
        why: 'Two permissions are needed: the launch permission on the image, and permission in the key policy for the other account to use the key. Services that launch on behalf of the account, such as Auto Scaling, work through grants, so `kms:CreateGrant` is part of what is allowed. Snapshots need not be shared for launching, an AWS managed key would make the image unshareable, and a copy in another Region does not help a group in the same Region.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-ami-org-share',
    3,
    'Read the principal in the launch permission, then recall what a recipient of a shared image may do with it.',
    [
      {
        key: 'ou-launch-permission',
        question:
          'An operator in the image account runs the command below in `eu-north-1`. What is the result?',
        code: plain(`aws ec2 modify-image-attribute \\
  --image-id ami-09f8e7d6c5b4a3210 \\
  --launch-permission "Add=[{OrganizationalUnitArn=arn:aws:organizations::${ACCOUNT}:ou/o-a1b2c3d4e5/ou-x9y8-workload1}]"`),
        correct:
          'Accounts in that organizational unit can launch from the AMI in `eu-north-1`, but cannot change it',
        wrong: [
          'Every account in the organization can launch from the AMI in all commercial Regions',
          'Accounts in that organizational unit become co-owners and can deregister the AMI',
          'The AMI is copied into each account of the organizational unit as a private image',
        ],
        why: 'A launch permission can name an account, an organization or an organizational unit by its ARN. It applies to the AMI in the Region where it is registered, and it only allows launching: recipients cannot modify, re-share or deregister the image. Nothing is copied, and accounts outside the named unit gain nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-ami-lifecycle',
    3,
    'Three actions retire an image to different degrees. Which one only hides it, and which one removes it for every new launch?',
    [
      {
        key: 'hide-but-keep-working',
        difficulty: 2,
        question:
          'Version 7 of a base AMI is replaced by version 8. Teams that browse for images should no longer be offered version 7, but two Auto Scaling groups that name its ID must keep scaling out for another month. Which action fits?',
        correct: 'Set a deprecation date on the version 7 AMI',
        wrong: [
          'Deregister the version 7 AMI and keep its snapshots',
          'Disable the version 7 AMI until the month has passed',
          'Remove all launch permissions from the version 7 AMI',
        ],
        why: 'A deprecated AMI drops out of image listings for other users, yet anyone who names its ID, including launch templates and Auto Scaling groups, can still launch from it. Deregistering and disabling both stop new launches, which would break scale-out. Removing launch permissions would also stop other accounts from launching and does nothing for discovery in the owning account.',
      },
      {
        key: 'deregistered-still-billed',
        difficulty: 4,
        question:
          'A cleanup script ran the command below for 40 old AMIs. The next day the storage bill is unchanged and one Auto Scaling group cannot launch instances, although its running instances are healthy. Which explanation and fix are correct?',
        code: plain(`aws ec2 deregister-image --image-id ami-0123456789abcdef0

Auto Scaling activity (group "reports-asg"):
  Launching a new EC2 instance. Status Reason: the image id in the
  launch template is not valid.`),
        correct:
          'Deregistering only blocks new launches and keeps the snapshots; use a current AMI and delete the snapshots',
        wrong: [
          'Deregistering stops the instances after a grace period; register the snapshots as new AMIs',
          'Deregistering moves images to another Region; copy them back and wait for the bill to update',
          'Deregistering detaches the root volumes; attach the snapshots to the running instances again',
        ],
        why: 'A deregistered AMI can no longer be used for new launches, which is why the group fails, but instances already launched from it are unaffected. By default the snapshots behind the image stay and keep costing storage until they are deleted, either with the delete option at deregistration or afterwards. The launch template needs the ID of an image that still exists.',
      },
    ],
  ),
  ...selectFamily(
    'awso-images-provisioning-ami-share-select',
    3,
    'Think about what the recipient account sees and pays for, and what stays under the control of the owner.',
    [
      {
        key: 'sharing-facts',
        question:
          'An operations team shares an unencrypted, private AMI with three other accounts. Which statements about the shared image are true?',
        right: [
          'The other accounts can launch instances from it but cannot modify or re-share it',
          'It is available to the other accounts only in the Region where it was shared',
        ],
        wrong: [
          'The owning account is billed for the instances that the other accounts launch from it',
          'The snapshots must be shared separately before the other accounts can launch from it',
          'The ordinary tags on the image are visible to the other accounts once it is shared',
        ],
        why: 'Sharing grants launch permission in one Region and nothing more: recipients cannot change, share or delete the image. Each account pays for the instances it launches. Amazon EC2 gives a launch access to the referenced snapshots, so they are not shared separately, and ordinary tags are private to the account that set them.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-image-builder-parts',
    2,
    'Each Image Builder resource answers one question: what goes into the image, where it is built, where it goes afterwards, or when all of that runs.',
    [
      {
        key: 'infrastructure-configuration',
        difficulty: 1,
        question:
          'In EC2 Image Builder, which resource holds the settings below for the temporary instance that builds and tests an image?',
        code: plain(`instance type:      c7i.large
subnet:             subnet-0a12b34c56d78e90f
security group:     sg-0f1e2d3c4b5a69788
instance profile:   image-build-profile
log bucket:         s3://ops-image-build-logs`),
        correct: 'The infrastructure configuration',
        wrong: ['The distribution configuration', 'The image recipe', 'The build component'],
        why: 'The infrastructure configuration describes the environment in which Image Builder launches its temporary build and test instance: instance type, network placement, instance profile and logging. The recipe says what the image contains, components are the scripted steps a recipe uses, and the distribution configuration says where the finished image goes.',
      },
      {
        key: 'recipe',
        question:
          'A security team wants every new AMI to start from the latest Amazon Linux 2023 image, then run a hardening step, install an agent and run a test. Where is that sequence defined in EC2 Image Builder?',
        correct: 'In an image recipe that names the base image and the ordered components',
        wrong: [
          'In a distribution configuration that lists the hardening and test steps per Region',
          'In an infrastructure configuration that attaches the scripts to the build subnet',
          'In a pipeline schedule that names one script for each cron expression',
        ],
        why: 'An image recipe combines a base image with an ordered list of components; build components change the image and test components check it. The infrastructure configuration only describes the build environment, the distribution configuration only says where the result is copied and who may launch it, and a schedule only decides when the pipeline runs.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-image-builder-schedule',
    3,
    'A pipeline schedule has two parts: when to look, and under which condition a look turns into a build.',
    [
      {
        key: 'no-build-without-updates',
        question:
          'An image pipeline has the schedule below. The team expected a new AMI every Monday, but the last three Mondays produced none, and no failed builds are listed. What explains this?',
        code: json(`{
  "schedule": {
    "scheduleExpression": "cron(0 4 ? * MON *)",
    "pipelineExecutionStartCondition": "EXPRESSION_MATCH_AND_DEPENDENCY_UPDATES_AVAILABLE"
  }
}`),
        correct:
          'No newer base image or component version was available, so the pipeline skipped the builds',
        wrong: [
          'The cron expression is in local time, so the builds are queued for a later weekday',
          'A pipeline with a schedule cannot build until someone approves each run manually',
          'The distribution configuration has no extra Regions, so the builds were discarded',
        ],
        why: 'With this start condition a scheduled run builds only when the cron expression matches and a newer version of the base image or of a component in the recipe exists. `EXPRESSION_MATCH_ONLY` builds on every match. Schedules need no approval, the absence of failed builds rules out a build problem, and distribution settings do not decide whether a build starts.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-image-builder-troubleshoot',
    4,
    'Image Builder drives its build instance through Systems Manager and copies results with roles. Find the step that cannot reach or assume what it needs.',
    [
      {
        key: 'build-instance-unreachable',
        question:
          'Every run of an image pipeline launches its build instance and then fails after a long wait, before the first component starts. Given the configuration below, what is the most likely cause?',
        code: plain(`Infrastructure configuration "private-build"
  Instance profile role policies:
    EC2InstanceProfileForImageBuilder
    AmazonSSMManagedInstanceCore
  Subnet subnet-0c9d8e7f6a5b41230 route table:
    10.40.0.0/16   local
  VPC endpoints in the VPC:   none`),
        correct:
          'The build instance has no network path to Systems Manager, so no step can be run on it',
        wrong: [
          'The instance profile lacks a policy that allows the instance to register its own AMI',
          'The recipe must name a public subnet, because build instances need a public IP address',
          'The distribution configuration is missing, so the pipeline has nowhere to send the image',
        ],
        why: 'Image Builder runs components on the build instance through Systems Manager. The role carries the right policies, but the subnet has only a local route and the VPC has no endpoints, so the agent cannot reach the service and the build times out. A route through a NAT gateway or interface endpoints fixes it. Distribution happens after a successful build and is not involved.',
      },
      {
        key: 'cross-account-distribution',
        difficulty: 5,
        question:
          'A pipeline builds and tests an AMI successfully and distributes it in its own account. The distribution step for the target account below fails with an access error. What has to be done?',
        code: json(`{
  "region": "us-east-2",
  "amiDistributionConfiguration": {
    "name": "edge-proxy-{{ imagebuilder:buildDate }}",
    "targetAccountIds": ["${PARTNER}"]
  }
}`),
        correct:
          'Create the role `EC2ImageBuilderDistributionCrossAccountRole` in the target account',
        wrong: [
          'Add the target account to `launchPermission`, which also copies the image into it',
          'Enable sharing with AWS Organizations in AWS RAM in the management account',
          'Run the pipeline a second time with credentials of the target account',
        ],
        why: 'Listing `targetAccountIds` makes Image Builder copy the AMI into those accounts, and each target account then owns its copy. To do that it assumes a role with the fixed name `EC2ImageBuilderDistributionCrossAccountRole` in the target account, which must exist with the cross-account distribution policy attached. A launch permission only shares the image without copying it, and AWS RAM is not used for this step.',
      },
    ],
  ),
  ...selectFamily(
    'awso-images-provisioning-image-builder-select',
    3,
    'Follow one pipeline run from start to finish: what is created for the run, what remains afterwards, and what each resource contributes.',
    [
      {
        key: 'pipeline-facts',
        question:
          'A team is moving its hand-built AMIs and container images to EC2 Image Builder. Which statements are true?',
        right: [
          'A container recipe names a base image, components, a Dockerfile template and a target Amazon ECR repository',
          'The temporary build instance is removed after the image has been created',
        ],
        wrong: [
          'A pipeline updates the instances that were launched from its earlier images in place',
          'A pipeline can run only on a schedule, because a manual run is not supported',
          'The distribution configuration chooses the instance type on which the image is built',
        ],
        why: 'Image Builder produces AMIs from image recipes and container images from container recipes, which add a Dockerfile template and the repository to push to. Each run uses temporary resources that are cleaned up afterwards. A pipeline creates new images and never touches running instances, it can be run manually as well as on a schedule, and the build instance type belongs to the infrastructure configuration.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-ecr-scanning',
    2,
    'Compare what each scanning type inspects and when it looks again after the first scan.',
    [
      {
        key: 'enhanced',
        question:
          'Images in Amazon ECR must be checked for vulnerabilities in operating system packages and in application libraries, and images already stored must be checked again when new vulnerabilities are published. Which setting meets this?',
        correct: 'Enhanced scanning, which uses Amazon Inspector and can scan continuously',
        wrong: [
          'Basic scanning with scan on push, which repeats the scan every night',
          'A lifecycle policy that expires images when a vulnerability is published',
          'Tag immutability, which rejects images that contain vulnerable packages',
        ],
        why: 'Enhanced scanning integrates Amazon ECR with Amazon Inspector: it covers operating system and programming language packages and can keep rescanning stored images as new findings appear. Basic scanning looks at operating system packages on push or on request and does not repeat by itself. Lifecycle policies expire images by age or count, and tag immutability only stops a tag from being overwritten.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-ecr-cross-account',
    3,
    'A cross-account pull is allowed twice: by the repository for the caller, and by the caller account for its own principal. Check both sides, action by action.',
    [
      {
        key: 'identity-side-missing',
        question:
          'The repository policy below is attached to `payments/api` in account `123456789012`. An Amazon ECS task in account `210987654321` cannot pull the image; its task execution role has no Amazon ECR permissions. What fixes the pull?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowPullFromWorkloads",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::${PARTNER}:root" },
      "Action": [
        "ecr:BatchCheckLayerAvailability",
        "ecr:BatchGetImage",
        "ecr:GetDownloadUrlForLayer"
      ]
    }
  ]
}`),
        correct:
          'Give the execution role an IAM policy with the pull actions and `ecr:GetAuthorizationToken`',
        wrong: [
          'Add `ecr:GetAuthorizationToken` to the repository policy for the other account',
          'Make the repository public, because private repositories serve one account only',
          'Replicate the repository to the other account, because pulls cannot cross accounts',
        ],
        why: 'The repository policy admits the other account, but a principal in that account still needs its own identity policy: the pull actions on the repository and `ecr:GetAuthorizationToken`, which is how the client obtains a registry token. That action is not something a repository policy grants. Private repositories can serve other accounts, so neither a public repository nor replication is needed.',
      },
      {
        key: 'repository-policy-action',
        difficulty: 4,
        question:
          'A build role in account `210987654321` has an identity policy that allows all Amazon ECR read actions on every resource. Pulling `tools/linter` from account `123456789012` fails after the login succeeds; the error says the role is not authorized for `ecr:BatchGetImage` on that repository. Given the repository policy below, what is the fix?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::${PARTNER}:role/ci-build" },
      "Action": ["ecr:DescribeImages", "ecr:GetDownloadUrlForLayer"]
    }
  ]
}`),
        correct: 'Add `ecr:BatchGetImage` to the actions that the repository policy allows',
        wrong: [
          'Add `ecr:GetAuthorizationToken` to the identity policy of the build role',
          'Change the principal to the account root, because roles cannot be named',
          'Attach the same statement to the registry of the build account as well',
        ],
        why: 'For access across accounts both the identity policy and the resource policy must allow the action. The role side is complete and the login worked, so the token is not the problem. The repository policy allows describing images and downloading layers but not `ecr:BatchGetImage`, which fetches the manifest. A role is a valid principal, and the registry of the pulling account plays no part.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-ecr-lifecycle',
    4,
    'Apply each rule to the images it selects, lowest priority number first, and note which images no rule selects at all.',
    [
      {
        key: 'which-images-expire',
        question:
          'The lifecycle policy below is applied to a repository that holds 8 images tagged `prod-...`, 3 untagged images pushed 20 days ago, and 4 images tagged `dev-...` pushed 60 days ago. Which images are expired?',
        code: json(`{
  "rules": [
    {
      "rulePriority": 1,
      "selection": {
        "tagStatus": "tagged",
        "tagPrefixList": ["prod-"],
        "countType": "imageCountMoreThan",
        "countNumber": 5
      },
      "action": { "type": "expire" }
    },
    {
      "rulePriority": 2,
      "selection": {
        "tagStatus": "untagged",
        "countType": "sinceImagePushed",
        "countUnit": "days",
        "countNumber": 14
      },
      "action": { "type": "expire" }
    }
  ]
}`),
        correct: 'The 3 oldest `prod-` images and the 3 untagged images; the `dev-` images stay',
        wrong: [
          'The 5 oldest `prod-` images and the 3 untagged images; the `dev-` images stay',
          'The 3 untagged images and the 4 `dev-` images; all `prod-` images stay',
          'The 3 oldest `prod-` images only; untagged images need a rule of priority 1',
        ],
        why: 'Rule 1 keeps the five newest images with the `prod-` prefix and expires the rest, here three. Rule 2 expires untagged images pushed more than 14 days ago, which covers all three. The `dev-` images are tagged but match no prefix in any rule, so nothing selects them, however old they are. Priority orders the rules; it does not restrict which rule may handle untagged images.',
      },
    ],
  ),
  ...selectFamily(
    'awso-images-provisioning-ecr-select',
    2,
    'For each feature, ask whether it reports, removes or protects, and whether it knows anything about what is running.',
    [
      {
        key: 'registry-features',
        question:
          'An operator is setting up a new private repository in Amazon ECR. Which statements about its features are true?',
        right: [
          'A lifecycle policy expires images automatically by age or by count',
          'Scan on push starts a vulnerability scan when an image is pushed',
        ],
        wrong: [
          'A lifecycle policy skips images that running tasks are still using',
          'Basic scanning rejects the push of an image that has critical findings',
          'A repository created in one Region can be pulled from by name in all Regions',
        ],
        why: 'Lifecycle rules select images by tag status and by age or count and expire them without checking whether anything still runs them, so a preview is wise. Scan on push triggers a scan and reports findings; it never blocks a push. A repository lives in one Region and its URI names that Region; other Regions need replication or a pull across Regions.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-ram-share',
    3,
    'AWS RAM lets the owner keep a resource while other accounts use it. Check whether the other account is inside the organization or outside it.',
    [
      {
        key: 'shared-subnets',
        difficulty: 2,
        question:
          'A network account owns one VPC with centrally managed routing. Application accounts in the same organization must launch their own instances into subnets of that VPC, without building a VPC each. Which approach fits?',
        correct: 'Share the subnets with the application accounts through AWS RAM',
        wrong: [
          'Create a VPC peering connection from each application account to the VPC',
          'Copy the subnets to each application account with a CloudFormation StackSet',
          'Give the application accounts a role in the network account to launch from',
        ],
        why: 'AWS Resource Access Manager can share subnets with accounts of the same organization. Participants launch their own resources into the shared subnets and own them, while the network account keeps the VPC, route tables and network ACLs. Peering would require a VPC per account, subnets cannot be copied between accounts, and a role in the network account would make that account own the instances.',
      },
      {
        key: 'invitation-pending',
        question:
          'A transit gateway is shared with two accounts in one resource share. The account inside the organization can attach its VPC at once. The contractor account, which is outside the organization, does not see the transit gateway. Given the status below, what is needed?',
        code: plain(`Resource share "core-network"          status: ACTIVE
  Resource:   transit gateway tgw-0a1b2c3d4e5f67890
  Principal:  ${PARTNER}   (organization member)    ASSOCIATED
  Principal:  345678901234   (external account)       invitation PENDING`),
        correct: 'The contractor account must accept the invitation to the resource share',
        wrong: [
          'The owner must create a second transit gateway for accounts outside the organization',
          'The contractor account must enable sharing with AWS Organizations in AWS RAM',
          'The owner must add a route to the contractor VPC before the share becomes visible',
        ],
        why: 'When sharing with AWS Organizations is enabled, principals inside the organization get access without an invitation. An account outside the organization receives an invitation and sees the resource only after accepting it. Enabling organization sharing is a step for the management account of the owner, and routes matter only after an attachment exists.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-ram-shared-subnet',
    4,
    'In a shared subnet, list what belongs to the VPC owner and what belongs to the participant. The identity policy of the caller cannot move that line.',
    [
      {
        key: 'participant-route-table',
        question:
          'An administrator in a participant account launches instances into a shared subnet without problems. The attempt below, made with full administrator permissions in the participant account, is denied. What should happen next?',
        code: plain(`Subnet subnet-0d4c3b2a1f0e98765   owner ${ACCOUNT}, shared through AWS RAM

$ aws ec2 create-route --route-table-id rtb-0aa1bb2cc3dd4ee5f \\
    --destination-cidr-block 172.20.0.0/16 --transit-gateway-id tgw-0f0e0d0c0b0a09080
An error occurred (UnauthorizedOperation) when calling the CreateRoute operation`),
        correct:
          'Ask the account that owns the VPC to add the route, because participants cannot change route tables',
        wrong: [
          'Attach a permissions boundary to the administrator that allows `ec2:CreateRoute`',
          'Accept the resource share again so that route table permissions are included',
          'Create a new route table in the participant account and associate it with the subnet',
        ],
        why: 'Sharing a subnet lets participants create and manage their own resources in it. The subnet, its route tables and network ACLs remain resources of the owner account, and participants cannot modify or replace them, whatever their own IAM policies say. A permissions boundary can only restrict, the share has no route table option, and a participant cannot associate another route table with a subnet it does not own.',
      },
    ],
  ),
  ...selectFamily(
    'awso-images-provisioning-ram-select',
    3,
    'AWS RAM covers a specific list of resource types. Others are shared by their own mechanism: a policy, a permission on the resource, or a trust relationship.',
    [
      {
        key: 'shareable-types',
        question:
          'A platform team wants to share centrally owned resources with other accounts by using AWS Resource Access Manager. Which of these can be shared that way?',
        right: ['A transit gateway', 'A Route 53 Resolver rule'],
        wrong: ['An Amazon Machine Image', 'An IAM role', 'A service control policy'],
        why: 'Transit gateways and Route 53 Resolver rules are among the resource types that AWS RAM shares, alongside subnets and others. An AMI is shared with launch permissions on the image, an IAM role is used from another account through its trust policy, and a service control policy is attached to accounts or organizational units in AWS Organizations.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-images-provisioning-terraform-git',
    2,
    'Terraform compares three things: the configuration in Git, its record of what it created, and what really exists.',
    [
      {
        key: 'state',
        difficulty: 1,
        question:
          'A team manages its AWS resources with Terraform and keeps the configuration files in Git. What is the Terraform state for?',
        correct: 'It records which real resources belong to which blocks of the configuration',
        wrong: [
          'It stores the history of commits so that a configuration can be reverted',
          'It holds the AWS credentials that Terraform uses to call the service APIs',
          'It lists the providers that must be downloaded before a run can start',
        ],
        why: 'The state maps each resource in the configuration to the real resource that Terraform created, with its attributes. Terraform uses it to work out what to add, change or destroy. History and review live in Git, credentials come from the environment or a role, and required providers are declared in the configuration.',
      },
      {
        key: 'plan-output',
        question:
          'A pipeline runs the command below on every pull request. A reviewer sees this summary line. What has happened in the AWS account at this point?',
        code: plain(`$ terraform plan -out=tfplan
...
Plan: 2 to add, 1 to change, 0 to destroy.`),
        correct: 'Nothing yet: the plan only shows what an apply would create and change',
        wrong: [
          'Two resources were created, and one change waits for a manual approval',
          'The resources were created in a temporary account that is removed afterwards',
          'The state was updated, so the changes count as applied from now on',
        ],
        why: '`terraform plan` compares the configuration with the state and the real resources and prints the actions it proposes; it changes nothing. `terraform apply` carries the plan out and then updates the state. Reviewing the plan in the pull request and applying after the merge is how Git and Terraform are usually combined.',
      },
    ],
  ),
  ...selectFamily(
    'awso-images-provisioning-terraform-select',
    4,
    'Both operators believe they hold the truth about what exists. Where should that record live, and who should be allowed to act on it?',
    [
      {
        key: 'shared-state',
        question:
          'Two operators run `terraform apply` from their laptops against the same AWS account. Each keeps a local state file. Resources are now duplicated, and one run deleted a subnet the other had created. Which changes address the cause?',
        code: plain(`laptop A:  terraform.tfstate   (knows vpc-0a1, subnet-0b2)
laptop B:  terraform.tfstate   (knows vpc-0c3, subnet-0d4, subnet-0e5)
Git:       main.tf, variables.tf   (one branch, both push to it)`),
        right: [
          'Keep the state in one remote backend with locking, such as an Amazon S3 bucket',
          'Run apply from one pipeline that starts when a change is merged in Git',
        ],
        wrong: [
          'Run `terraform plan` twice before every apply so that both states agree',
          'Give each operator a separate copy of the configuration files in Git',
          'Delete both state files so that Terraform reads everything from AWS',
        ],
        why: 'Each local state knows only what that laptop created, so each run plans against a partial picture. One remote state that every run reads and locks removes the split, and applying from a single pipeline after a merge makes Git the only way in. Planning more often does not merge states, separate configurations make the split worse, and without state Terraform would try to create everything again.',
      },
    ],
  ),
];

// SOA-C03 3.1.2, 3.1.3, 3.1.4 (StackSets)
const cloudformation: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-cloudformation-template-sections',
    2,
    'Each top-level section has one job: take input, look values up, decide, declare, or report. Find the section the question is about and follow the lookup.',
    [
      {
        key: 'required-section',
        difficulty: 1,
        question:
          'A colleague sends the smallest CloudFormation template that still deploys. Which top-level section must it contain?',
        correct: '`Resources`',
        wrong: ['`Parameters`', '`Outputs`', '`Mappings`'],
        why: '`Resources` is the only required section: it declares what the stack creates. `Parameters` take input at deployment, `Mappings` are fixed lookup tables, `Conditions` decide whether something is created, and `Outputs` report values after deployment. All of those are optional.',
      },
      {
        key: 'find-in-map',
        question:
          'The template below is deployed in `eu-west-1` with `Tier` set to `large`. Which instance type does the instance get?',
        code: yaml(`Parameters:
  Tier:
    Type: String
    AllowedValues: [small, large]
    Default: small
Mappings:
  Sizes:
    us-east-1:
      small: t4g.small
      large: m7g.large
    eu-west-1:
      small: t4g.medium
      large: m7g.xlarge
Resources:
  Worker:
    Type: AWS::EC2::Instance
    Properties:
      ImageId: ami-0a1b2c3d4e5f67890
      InstanceType: !FindInMap [Sizes, !Ref "AWS::Region", !Ref Tier]`),
        correct: '`m7g.xlarge`',
        wrong: ['`m7g.large`', '`t4g.medium`', '`t4g.small`'],
        why: '`Fn::FindInMap` takes the map name, a top-level key and a second-level key. The pseudo parameter `AWS::Region` resolves to the Region of the stack, `eu-west-1`, and the parameter supplies `large`, which gives `m7g.xlarge`. The default `small` applies only when no value is passed, and the `us-east-1` row is never read.',
      },
    ],
  ),
  ...selectFamily(
    'awso-cloudformation-template-select',
    2,
    'Ask when each section is evaluated and whether its values can differ from one deployment of the template to the next.',
    [
      {
        key: 'section-facts',
        question:
          'An operator reviews a template before reusing it for test and production stacks. Which statements about template sections are true?',
        right: [
          'A parameter value is supplied when the stack is created or updated',
          'An output can be exported so that stacks in the same Region can import it',
        ],
        wrong: [
          'A mapping can be changed from the command line when the stack is updated',
          'A condition is evaluated again every time a resource of the stack is used',
          'An output creates a resource of its own that appears in the stack resources',
        ],
        why: 'Parameters are the input of a template, set at create or update time. Outputs report values and can carry an export name for other stacks in the same account and Region. Mappings are fixed in the template, conditions are evaluated from parameters when the stack is created or updated, and outputs are values, not resources.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-intrinsic-functions',
    3,
    'Decide what each function returns for this resource type or these inputs, then substitute it into the string.',
    [
      {
        key: 'ref-bucket',
        difficulty: 1,
        question:
          'In the fragment below, which value does the output `Store` show after the stack is created?',
        code: yaml(`Resources:
  Archive:
    Type: AWS::S3::Bucket
Outputs:
  Store:
    Value: !Ref Archive
  StoreArn:
    Value: !GetAtt Archive.Arn`),
        correct: 'The name of the bucket that CloudFormation created',
        wrong: [
          'The logical ID `Archive`, exactly as it is written in the template',
          'The Amazon Resource Name of the bucket, the same as `StoreArn`',
          'The website endpoint of the bucket, because it has no other name',
        ],
        why: '`Ref` on a resource returns its physical ID, which for an S3 bucket is the bucket name. Since no name is set, CloudFormation generates one. Other attributes, such as the ARN, are read with `Fn::GetAtt`. The logical ID is only the name of the resource inside the template.',
      },
      {
        key: 'sub-pseudo',
        question:
          'The stack below is created in account `123456789012` in `ap-south-1` with `Stage` set to `prod`. What is the bucket named?',
        code: yaml(`Parameters:
  Stage:
    Type: String
Resources:
  Logs:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: !Sub "\${AWS::AccountId}-\${Stage}-logs-\${AWS::Region}"`),
        correct: '`123456789012-prod-logs-ap-south-1`',
        wrong: [
          '`AWS::AccountId-prod-logs-AWS::Region`',
          '`123456789012-Stage-logs-ap-south-1`',
          '`123456789012-prod-logs`',
        ],
        why: '`Fn::Sub` replaces each placeholder with the value of the named parameter, resource or pseudo parameter. `AWS::AccountId` and `AWS::Region` are pseudo parameters that CloudFormation fills in for the stack, and `Stage` is the template parameter. Every placeholder is substituted, and none is dropped.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-conditions',
    3,
    'Evaluate the condition for the given parameter value first. Then see what refers to it: a whole resource, or one property.',
    [
      {
        key: 'conditional-resource',
        question:
          'The template below is deployed with `Stage` set to `test`. What does the stack contain?',
        code: yaml(`Parameters:
  Stage:
    Type: String
    AllowedValues: [test, prod]
Conditions:
  IsProd: !Equals [!Ref Stage, prod]
Resources:
  Queue:
    Type: AWS::SQS::Queue
    Properties:
      KmsMasterKeyId: !If [IsProd, alias/orders, !Ref "AWS::NoValue"]
  Failures:
    Type: AWS::SQS::Queue
    Condition: IsProd`),
        correct: 'One queue, `Queue`, created without a KMS key setting',
        wrong: [
          'Two queues, of which `Queue` is encrypted with `alias/orders`',
          'Two queues, both created without a KMS key setting',
          'No queue, because a false condition stops the whole stack',
        ],
        why: '`IsProd` is false for `test`. A resource with a `Condition` attribute is created only when the condition is true, so `Failures` is left out. Inside `Queue`, `Fn::If` returns its third argument, and `AWS::NoValue` removes the property altogether, so the queue is created with the default setting. A false condition is not an error.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-exports',
    3,
    'An export is a name in one account and one Region that other stacks may depend on. Ask who depends on it and where they are.',
    [
      {
        key: 'export-in-use',
        question:
          'An operator tries to delete the stack `net-core`. The deletion fails with a message that the export `net-core-PrivateSubnets` is in use by `orders-api`. What must happen first?',
        code: yaml(`# net-core
Outputs:
  PrivateSubnets:
    Value: !Join [",", [!Ref SubnetA, !Ref SubnetB]]
    Export:
      Name: net-core-PrivateSubnets

# orders-api
      Subnets: !Split [",", !ImportValue net-core-PrivateSubnets]`),
        correct: 'Change or delete `orders-api` so that it no longer imports the value',
        wrong: [
          'Turn off termination protection on `net-core` and retry the deletion',
          'Rename the export in `net-core` so that the import no longer matches',
          'Delete the two subnets by hand so that the export becomes empty',
        ],
        why: 'While another stack imports an exported output, the exporting stack cannot be deleted and the exported value cannot be changed or removed. The import has to go first: update `orders-api` to take the value another way, or delete it. Termination protection gives a different error, renaming an export in use is refused for the same reason, and deleting resources behind the stack only causes drift.',
      },
      {
        key: 'cross-region-import',
        difficulty: 4,
        question:
          'A certificate stack in `us-east-1` exports `edge-CertArn`. An application stack in `eu-west-1`, in the same account, fails at once with a message that no export named `edge-CertArn` was found. The export is visible in the console in `us-east-1`. What is the cause?',
        code: yaml(`# application stack, eu-west-1
Resources:
  Listener:
    Type: AWS::ElasticLoadBalancingV2::Listener
    Properties:
      Certificates:
        - CertificateArn: !ImportValue edge-CertArn`),
        correct: 'Exports can be imported only by stacks in the same account and the same Region',
        wrong: [
          'The export name must be prefixed with the Region when it is used elsewhere',
          'The certificate stack must be updated once before a new export can be imported',
          'A listener cannot take a value from `Fn::ImportValue`, only from a parameter',
        ],
        why: 'Export names are unique per account and Region, and `Fn::ImportValue` looks only in the Region of the importing stack. A value from another Region has to arrive another way, for example as a parameter. There is no Region prefix for export names, exports are usable as soon as the exporting stack is complete, and the function can be used in resource properties.',
      },
    ],
  ),
  ...selectFamily(
    'awso-cloudformation-change-set-select',
    3,
    'A change set is a preview that belongs to one state of the stack. Ask what creating it does, what it shows, and what happens to the others once one is used.',
    [
      {
        key: 'change-set-facts',
        question:
          'Before updating a production stack, an operator creates two change sets from two candidate templates and reads them. Which statements are true?',
        code: plain(`Change set "resize-db"
  Action   Logical ID     Type                    Replacement
  Modify   Database       AWS::RDS::DBInstance    False
Change set "rename-db"
  Action   Logical ID     Type                    Replacement
  Modify   Database       AWS::RDS::DBInstance    True`),
        right: [
          'Creating the change sets has not changed any resource of the stack',
          'Executing `rename-db` creates a new database instance and removes the old one',
        ],
        wrong: [
          'After `resize-db` is executed, `rename-db` can still be executed unchanged',
          'A replacement keeps the physical ID, so clients keep the same endpoint',
          'A change set can be executed against any other stack that uses the template',
        ],
        why: 'A change set only describes what an update would do. A replacement means CloudFormation creates a new resource with a new physical ID, repoints dependents and then deletes the old one, so data in the old instance is gone unless it was preserved. Executing one change set removes the others of that stack, because they were computed against the earlier state, and a change set belongs to one stack.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-resource-policies',
    3,
    'Two attributes cover two different moments: when the resource leaves the stack, and when an update swaps it for a new one.',
    [
      {
        key: 'retain-on-delete',
        question:
          'The stack that contains the resource below is deleted. The bucket holds 40,000 objects. What is the outcome?',
        code: yaml(`Resources:
  Invoices:
    Type: AWS::S3::Bucket
    DeletionPolicy: Retain
    Properties:
      VersioningConfiguration:
        Status: Enabled`),
        correct: 'The stack is deleted, and the bucket with its objects stays in the account',
        wrong: [
          'The deletion fails, because a bucket that holds objects cannot be removed',
          'The bucket is emptied and deleted, and a snapshot of it is kept for restore',
          'The stack stays in place until the `DeletionPolicy` attribute is removed',
        ],
        why: 'With `DeletionPolicy: Retain`, CloudFormation removes the resource from the stack without deleting it, so the stack deletion completes and the bucket remains, now unmanaged. Without the attribute the deletion would fail on the non-empty bucket. `Snapshot` exists only for resource types that support snapshots, such as volumes and databases, not for buckets.',
      },
      {
        key: 'replacement-without-policy',
        difficulty: 5,
        question:
          'An update changes `DBInstanceIdentifier` of the resource below, a property whose change requires replacement. The team assumes the data is safe because of the attribute shown. What happens to the old database instance?',
        code: yaml(`Resources:
  Ledger:
    Type: AWS::RDS::DBInstance
    DeletionPolicy: Snapshot
    Properties:
      DBInstanceIdentifier: ledger-main
      Engine: postgres
      DBInstanceClass: db.m7g.large
      AllocatedStorage: "200"`),
        correct:
          'It is deleted without a snapshot, because only `UpdateReplacePolicy` covers replacement',
        wrong: [
          'It is snapshotted and then deleted, because `DeletionPolicy` covers every deletion',
          'It is kept and renamed, because databases are never deleted during an update',
          'It is modified in place, because the attribute turns replacement into an update',
        ],
        why: '`DeletionPolicy` applies when the resource is removed from the template or the stack is deleted. When an update replaces a resource, the old physical resource is handled by `UpdateReplacePolicy`, whose default is to delete. To keep the data, set `UpdateReplacePolicy: Snapshot` or `Retain` as well. Neither attribute changes whether a property change needs a replacement.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-stack-policy',
    4,
    'A stack policy is evaluated for stack updates only. Match the kind of update action to the statements, remembering that an explicit deny wins.',
    [
      {
        key: 'deny-replace',
        question:
          'The stack policy below is set on a production stack. Which operation does it prevent?',
        code: json(`{
  "Statement": [
    { "Effect": "Allow", "Action": "Update:*", "Principal": "*", "Resource": "*" },
    {
      "Effect": "Deny",
      "Action": ["Update:Replace", "Update:Delete"],
      "Principal": "*",
      "Resource": "LogicalResourceId/ProdDatabase"
    }
  ]
}`),
        correct: 'A stack update that would replace the resource `ProdDatabase`',
        wrong: [
          'A stack update that changes `ProdDatabase` in place without replacing it',
          'A deletion of the whole stack by a user with full CloudFormation access',
          'A change made to the database directly in the Amazon RDS console',
        ],
        why: 'The policy allows all update actions and then denies replacement and deletion of one logical resource during stack updates. An in-place modification is `Update:Modify`, which stays allowed. A stack policy applies only to stack updates: it does not stop the deletion of the stack, which is what termination protection is for, and it knows nothing about changes made outside CloudFormation.',
      },
    ],
  ),
  ...selectFamily(
    'awso-cloudformation-protection-select',
    3,
    'Each safeguard guards one operation. Name the operation for each: deleting the stack, updating a resource, or deleting a resource.',
    [
      {
        key: 'safeguards',
        question:
          'A team wants to protect a production stack from accidents. Which statements about the CloudFormation safeguards are true?',
        right: [
          'Termination protection makes an attempt to delete the stack fail',
          'Once a stack policy is set, an update it does not explicitly allow is denied',
        ],
        wrong: [
          'Termination protection stops the EC2 instances of the stack from being terminated',
          'A stack policy can be deleted again when the protection is no longer wanted',
          '`DeletionPolicy: Retain` prevents an update from modifying the resource',
        ],
        why: 'Termination protection is off by default and, when on, blocks deletion of the stack; it has nothing to do with instance termination. A stack without a policy allows every update, but a policy, once set, denies whatever it does not allow and cannot be removed, only replaced or overridden for one update. `DeletionPolicy` decides what happens to the resource on deletion, not whether it may be changed.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-drift',
    3,
    'Drift detection compares what the template set with what exists now. Ask which properties it compares and what it does with a difference.',
    [
      {
        key: 'find-manual-change',
        difficulty: 2,
        question:
          'During an incident someone opened port 22 on a security group that belongs to a stack, using the console. A week later nobody remembers which stacks were touched. Which feature reports the differences?',
        correct: 'Drift detection on the stacks, which compares resources with their templates',
        wrong: [
          'A change set from the current template, which lists manual changes as updates',
          'Termination protection, which records every change made outside the stack',
          'The stack events, which list changes that were made in the service consoles',
        ],
        why: 'Drift detection compares the current configuration of stack resources with what the template expects and marks each as in sync, modified or deleted, with the differing properties. A change set compares templates, not the live resource, so an unchanged template shows no change. Stack events record only what CloudFormation did, and termination protection records nothing.',
      },
      {
        key: 'property-not-in-template',
        difficulty: 4,
        question:
          'An auditor turned on versioning for the bucket below in the console. Drift detection on the stack then reports the result shown. Why is the change not reported?',
        code: plain(`Template:
  Reports:
    Type: AWS::S3::Bucket
    Properties:
      BucketEncryption: { ... }

Drift detection:
  Stack drift status:  IN_SYNC
  Reports              AWS::S3::Bucket     IN_SYNC`),
        correct:
          'Only properties that the template sets explicitly are compared, and versioning is not set',
        wrong: [
          'Drift detection had already reverted the bucket to the template before reporting',
          'Changes made in the console are reported only after the next stack update',
          'Buckets are skipped by drift detection, so their status never changes',
        ],
        why: 'Drift detection checks the property values that the template specifies; properties left to their defaults are not compared. Versioning is not in the template, so enabling it is invisible to the check. Setting the property explicitly would make later changes detectable. Drift detection only reports and never changes a resource, and it does not wait for an update.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-rollback-states',
    3,
    'The status tells which operation failed and how far the rollback got. From that follows what the stack still accepts.',
    [
      {
        key: 'rollback-complete',
        difficulty: 2,
        question:
          'A first deployment failed, and the operator corrected the template. The update is refused. Given the status below, what is the next step?',
        code: plain(`$ aws cloudformation describe-stacks --stack-name ingest-queue \\
    --query "Stacks[0].StackStatus"
"ROLLBACK_COMPLETE"`),
        correct: 'Delete the stack and create it again from the corrected template',
        wrong: [
          'Run `continue-update-rollback` and then repeat the update',
          'Create a change set, because only a direct update is refused',
          'Wait until the status returns to `CREATE_COMPLETE` by itself',
        ],
        why: '`ROLLBACK_COMPLETE` appears only after a failed creation whose resources were removed again. Such a stack is an empty shell that accepts nothing but deletion, so it must be deleted and created anew. `continue-update-rollback` is for a failed rollback of an update, a change set is an update too, and the status does not change by itself.',
      },
      {
        key: 'update-rollback-failed',
        difficulty: 4,
        question:
          'An update failed and its rollback failed too. The events show the cause. The production resources of the stack are otherwise healthy and must stay. What should the operator do?',
        code: plain(`Stack status: UPDATE_ROLLBACK_FAILED

UPDATE_FAILED   CacheParams   AWS::ElastiCache::ParameterGroup
   The parameter group orders-cache-v1 does not exist.
   (it was deleted by hand during the update)`),
        correct:
          'Run `continue-update-rollback` and skip `CacheParams`, then bring the stack and resource back in line',
        wrong: [
          'Run `update-stack` with the previous template, which is accepted in this status',
          'Delete the stack and create it again, which is the only exit from this status',
          'Run `cancel-update-stack`, which returns the stack to its previous status',
        ],
        why: 'In `UPDATE_ROLLBACK_FAILED` the stack cannot be updated, but the rollback can be continued once the cause is fixed. When a resource cannot be restored, it can be skipped: CloudFormation marks it complete and finishes, leaving its real state out of line with the template, which the operator must then correct. Deleting the stack would destroy healthy resources, and a cancel applies only to an update in progress.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-capabilities',
    3,
    'CloudFormation asks for an explicit acknowledgment before it creates identities. Which acknowledgment depends on what the template says about names.',
    [
      {
        key: 'named-iam',
        question:
          'The deployment below is rejected with an insufficient capabilities error before any resource is created. What should be changed?',
        code: plain(`$ aws cloudformation deploy --stack-name batch-roles \\
    --template-file roles.yaml --capabilities CAPABILITY_IAM

# roles.yaml
Resources:
  RunnerRole:
    Type: AWS::IAM::Role
    Properties:
      RoleName: batch-runner
      AssumeRolePolicyDocument: { ... }`),
        correct: 'Pass `CAPABILITY_NAMED_IAM`, because the role has a custom name',
        wrong: [
          'Pass `CAPABILITY_AUTO_EXPAND`, because the template creates a role',
          'Add `iam:CreateRole` to the caller, because the capability was accepted',
          'Remove `--capabilities`, because roles need no acknowledgment',
        ],
        why: 'A template with IAM resources must be acknowledged with a capability. `CAPABILITY_IAM` covers IAM resources whose names CloudFormation generates; a custom name such as `RoleName` requires `CAPABILITY_NAMED_IAM`. `CAPABILITY_AUTO_EXPAND` is for templates with macros or transforms. The error is raised before permissions are used, so it is not a missing IAM permission.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-permissions',
    4,
    'CloudFormation calls each service with one set of credentials. Find out whose they are for this stack before reading the error.',
    [
      {
        key: 'service-role',
        question:
          'An administrator with full access creates the stack below, and it rolls back. Given the command and the event, what is the cause?',
        code: plain(`$ aws cloudformation create-stack --stack-name mail-queue \\
    --template-body file://queue.yaml \\
    --role-arn arn:aws:iam::${ACCOUNT}:role/cfn-deploy-limited

CREATE_FAILED   Inbox   AWS::SQS::Queue
   ... role/cfn-deploy-limited is not authorized to perform: sqs:CreateQueue`),
        correct: 'The service role passed to the stack lacks permission to create queues',
        wrong: [
          'The administrator lacks `sqs:CreateQueue`, which the stack uses in every case',
          'The template needs `CAPABILITY_IAM`, because a role is named in the command',
          'The queue name is already taken by a queue in another Region of the account',
        ],
        why: 'When a service role is passed with `--role-arn`, CloudFormation uses that role, not the permissions of the caller, for every resource operation of the stack, now and in later operations. The event names the role as the principal that was denied. The fix is to add the permission to the role or use a different one. Capabilities concern IAM resources in the template, and a name conflict gives a different message.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-subnet-sizing',
    4,
    'Count the addresses the subnet can really hand out and compare that with everything that needs one.',
    [
      {
        key: 'out-of-addresses',
        question:
          'A stack update raises the desired capacity of an Auto Scaling group from 6 to 14 and fails. The group uses the single subnet below, which also holds 3 other network interfaces. What is the cause, and the fix?',
        code: plain(`Subnet subnet-0b1a2c3d4e5f60789   CIDR 10.8.3.0/28

UPDATE_FAILED   WorkerGroup   AWS::AutoScaling::AutoScalingGroup
   ... there are not enough free addresses in the subnet`),
        correct:
          'A /28 offers 11 usable addresses; add larger subnets to the group, since a subnet cannot be resized',
        wrong: [
          'A /28 offers 16 usable addresses; request a higher instance quota for the Region',
          'A /28 offers 14 usable addresses; change the CIDR of the subnet to /24 in the template',
          'A /28 offers 11 usable addresses; assign secondary private addresses to the instances',
        ],
        why: 'A /28 has 16 addresses, and AWS reserves five in every subnet, leaving 11. Three are taken, so only eight instances fit, not 14. The CIDR block of an existing subnet cannot be changed; the group needs additional or larger subnets. An instance quota is a different limit with a different message, and secondary addresses would use up even more of the subnet.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-already-exists',
    3,
    'A physical name set in a template can exist only once in its namespace. Ask what a second stack from the same template would try to create.',
    [
      {
        key: 'fixed-name',
        question:
          'A template that runs as stack `shop-test` is deployed again in the same account and Region as `shop-staging`. The second stack fails with the event below. What is the best fix?',
        code: plain(`CREATE_FAILED   OrdersTable   AWS::DynamoDB::Table
   Resource of type 'AWS::DynamoDB::Table' with identifier 'orders' already exists.

# template
  OrdersTable:
    Type: AWS::DynamoDB::Table
    Properties:
      TableName: orders`),
        correct:
          'Remove the fixed name or build it from a parameter, so each stack gets its own table',
        wrong: [
          'Add `DeletionPolicy: Retain` so that the second stack adopts the existing table',
          'Pass `CAPABILITY_NAMED_IAM` so that custom names are accepted by the stack',
          'Create a change set first so that the existing table is skipped on creation',
        ],
        why: 'The template hard-codes the table name, and a table of that name already exists in the account and Region, created by the first stack. Leaving the name out lets CloudFormation generate a unique one; building it from a parameter or the stack name also works. `DeletionPolicy` does not adopt resources, the capability concerns IAM names only, and a change set does not skip resources.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-creation-policy',
    5,
    'CloudFormation waits a fixed time for a signal sent from the instance. Compare when the signal was sent with how long the stack was willing to wait.',
    [
      {
        key: 'signal-too-late',
        question:
          'A stack fails with the event below. The instance is in a public subnet with outbound internet access. Given the template fragment and the log from the instance, what should be changed?',
        code: plain(`CREATE_FAILED   AppServer   AWS::EC2::Instance
   Failed to receive 1 resource signal(s) within the specified duration

  AppServer:
    Type: AWS::EC2::Instance
    CreationPolicy:
      ResourceSignal:
        Count: 1
        Timeout: PT10M

/var/log/cloud-init-output.log (instance launched 09:00:05)
  09:00:41  installing packages ...
  09:13:52  application started, health check passed
  09:13:53  cfn-signal --exit-code 0 --stack web --resource AppServer  -> sent`),
        correct:
          'Raise the timeout, because the success signal was sent after the 10 minutes had passed',
        wrong: [
          'Add a VPC endpoint for CloudFormation, because the signal could not leave the subnet',
          'Set `Count` to 0, because one instance cannot send the signal that is expected',
          'Remove `--exit-code 0`, because that value tells CloudFormation the setup failed',
        ],
        why: 'A creation policy holds the resource in progress until the required number of success signals arrive or the timeout ends. The log shows the bootstrap succeeded and the signal was sent almost 14 minutes after launch, after the 10-minute window. A longer timeout, or a faster bootstrap from a prepared AMI, fixes it. The signal was sent, so the network path works, and exit code 0 means success.',
      },
    ],
  ),
  ...selectFamily(
    'awso-cloudformation-delete-failed-select',
    4,
    'CloudFormation deletes a resource the same way an operator would. Ask why the service refuses, and what choices remain for a stack that is half deleted.',
    [
      {
        key: 'bucket-not-empty',
        question:
          'Deleting a stack ends in the status below. The bucket still holds log files that nobody needs. Which actions let the stack deletion finish?',
        code: plain(`Stack status: DELETE_FAILED

DELETE_FAILED   AccessLogs   AWS::S3::Bucket
   The bucket you tried to delete is not empty.`),
        right: [
          'Empty the bucket, then delete the stack again',
          'Delete the stack again and choose to retain `AccessLogs`',
        ],
        wrong: [
          'Run `continue-update-rollback` on the stack',
          'Turn on termination protection and retry the deletion',
          'Detect drift on the stack so that the bucket is removed',
        ],
        why: 'Amazon S3 refuses to delete a bucket that holds objects, so the stack deletion stops there. Emptying the bucket removes the obstacle. Alternatively, a stack in `DELETE_FAILED` can be deleted while retaining the resources that failed; the bucket then stays in the account, unmanaged. Continuing a rollback applies to failed updates, termination protection blocks deletion, and drift detection changes nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-nested-stacks',
    3,
    'A nested stack is a resource of its parent. Decide which stack owns the values you want to change.',
    [
      {
        key: 'update-from-root',
        question:
          'The root stack below creates a nested network stack. An operator needs to change `VpcCidr`. How should the change be made?',
        code: yaml(`Resources:
  Network:
    Type: AWS::CloudFormation::Stack
    Properties:
      TemplateURL: https://s3.amazonaws.com/ops-templates-example/network.yaml
      Parameters:
        VpcCidr: 10.30.0.0/16`),
        correct: 'Change the value in the root template and update the root stack',
        wrong: [
          'Update the nested stack directly with the new parameter value',
          'Delete the nested stack by hand and let the root stack recreate it',
          'Create a StackSet from the nested template with the new value',
        ],
        why: 'A nested stack is created by an `AWS::CloudFormation::Stack` resource and is managed through its parent: updates start at the root stack, which passes the new parameter down. Updating or deleting the nested stack directly leaves the root out of step with it. StackSets deploy a template to several accounts and Regions and are unrelated to this hierarchy.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-stacksets',
    3,
    'StackSets work from an administrator account into target accounts. Ask how the permission to act in a target account comes about, and what the operation preferences allow.',
    [
      {
        key: 'service-managed',
        difficulty: 2,
        question:
          'A logging baseline must be deployed to every account of an organizational unit in three Regions, and to accounts that join the unit later, with no roles created by hand. Which StackSet setup meets this?',
        correct: 'Service-managed permissions with automatic deployment turned on',
        wrong: [
          'Self-managed permissions with one execution role per account',
          'A nested stack in the management account for each member account',
          'Service-managed permissions with drift detection turned on',
        ],
        why: 'With service-managed permissions, StackSets uses the trust between CloudFormation and AWS Organizations to create the roles it needs, targets organizational units, and can deploy automatically to accounts added to them later. Self-managed permissions require roles in every account. Nested stacks stay inside one account and Region, and drift detection deploys nothing.',
      },
      {
        key: 'self-managed-role',
        question:
          'A StackSet with self-managed permissions deploys to five accounts. The operation succeeds in four; for the fifth, a recently created account, the stack instance is not created and the status reason says the execution role cannot be assumed. What is the fix?',
        correct:
          'Create the execution role in the fifth account, trusting the administrator account',
        wrong: [
          'Create the administration role in the fifth account, trusting CloudFormation',
          'Raise the failure tolerance of the operation so that the account is retried',
          'Invite the fifth account to the organization and deploy to it again',
        ],
        why: 'In the self-managed model, an administration role in the administrator account assumes an execution role in each target account, and that execution role must exist and trust the administrator account. A new account does not have it yet. The administration role belongs in the administrator account, failure tolerance only decides when an operation stops, and the self-managed model does not need an organization.',
      },
      {
        key: 'failure-tolerance',
        difficulty: 5,
        question:
          'A StackSet update runs with the preferences below against 10 accounts. In `eu-west-1`, stacks in two accounts fail to update. What happens next?',
        code: json(`{
  "RegionConcurrencyType": "SEQUENTIAL",
  "RegionOrder": ["eu-west-1", "us-east-1", "ap-southeast-1"],
  "MaxConcurrentCount": 2,
  "FailureToleranceCount": 1
}`),
        correct:
          'The operation fails in `eu-west-1` and is cancelled for the two Regions that follow',
        wrong: [
          'The operation continues to `us-east-1`, because the tolerance is counted over all Regions',
          'The two failed accounts are retried until they succeed before the next Region starts',
          'All accounts in `eu-west-1` are rolled back to the previous template automatically',
        ],
        why: 'Failure tolerance is the number of accounts per Region in which stacks may fail before the operation stops in that Region. Two failures exceed a tolerance of one, so the Region is marked failed, and with sequential Regions the operation does not go on to the remaining ones. Accounts are not retried, and stacks that updated successfully are not rolled back by the StackSet.',
      },
    ],
  ),
  ...selectFamily(
    'awso-cloudformation-stacksets-select',
    4,
    'A careful rollout limits how many accounts can be hit before someone notices. Which preferences shrink that number?',
    [
      {
        key: 'careful-rollout',
        question:
          'A change to a network baseline must go to 60 accounts in four Regions. A faulty change should reach as few accounts as possible before the operation stops. Which operation preferences fit?',
        right: [
          'A low maximum of concurrent accounts with a failure tolerance of 0',
          'Sequential Region deployment with the least critical Region first',
        ],
        wrong: [
          'Parallel Region deployment so that all Regions fail at the same moment',
          'A failure tolerance of 100 percent so that every account is attempted',
          'A maximum of concurrent accounts of 100 percent with a tolerance of 0',
        ],
        why: 'Few concurrent accounts and no tolerated failure mean the operation stops in a Region as soon as one account fails, after touching only a handful. Deploying Regions one after another, in a chosen order, keeps a failure from spreading to later Regions. Parallel Regions, a high tolerance or full concurrency all let a faulty change reach many accounts before anything stops.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-cloudformation-cdk',
    3,
    'The CDK turns code into CloudFormation templates and then lets CloudFormation deploy them. Ask which step each command performs and what that step needs in the account.',
    [
      {
        key: 'synth',
        difficulty: 1,
        question:
          'A developer hands over an AWS CDK app. What does running `cdk synth` in it produce?',
        correct: 'A CloudFormation template for each stack of the app, written to `cdk.out`',
        wrong: [
          'A deployed stack in the default account and Region of the profile',
          'A list of differences between the app and the deployed stacks',
          'An S3 bucket and roles that later deployments of the app use',
        ],
        why: '`cdk synth` runs the app and writes a cloud assembly, which includes one CloudFormation template per stack, to the `cdk.out` directory. Nothing is deployed. `cdk deploy` deploys, `cdk diff` compares the app with what is deployed, and `cdk bootstrap` prepares an account and Region with the bucket and roles.',
      },
      {
        key: 'bootstrap',
        question:
          'A CDK app deploys from a pipeline to `eu-west-1` without problems. The first `cdk deploy` of the same app to `sa-east-1` in the same account fails, reporting that the deployment bucket and roles of the CDK cannot be found there. What is needed?',
        correct: 'Run `cdk bootstrap` for the account in `sa-east-1`',
        wrong: [
          'Run `cdk synth` again so the templates are built for `sa-east-1`',
          'Copy the `cdk.out` directory to an S3 bucket in `sa-east-1` by hand',
          'Run `cdk diff` against `eu-west-1` to import its resources',
        ],
        why: 'Before the CDK can deploy to an environment, an account and Region pair, that environment must be bootstrapped. Bootstrapping deploys a stack named `CDKToolkit` with an S3 bucket, an Amazon ECR repository and IAM roles that deployments use. Environments are independent, so a bootstrapped `eu-west-1` does nothing for `sa-east-1`. Synthesizing or diffing does not create those resources.',
      },
    ],
  ),
  ...selectFamily(
    'awso-cloudformation-cdk-select',
    3,
    'Keep the layers apart: constructs in code, templates produced from them, and CloudFormation doing the deployment.',
    [
      {
        key: 'cdk-facts',
        question:
          'An operations team takes over infrastructure that developers wrote with the AWS CDK. Which statements are true?',
        right: [
          '`cdk diff` shows what a deployment would change compared with the deployed stack',
          'A deployed CDK stack is a CloudFormation stack and appears in its console',
        ],
        wrong: [
          '`cdk deploy` calls the service APIs directly and leaves no stack behind',
          'A construct can be used only once in an app, like a logical ID',
          '`cdk destroy` removes the synthesized templates but keeps the resources',
        ],
        why: 'The CDK synthesizes templates and deploys them through CloudFormation, so every CDK stack is an ordinary stack with events, drift detection and rollback. `cdk diff` compares the synthesized template with the deployed one. Constructs are reusable building blocks that can be instantiated many times, and `cdk destroy` deletes the stacks and with them their resources.',
      },
    ],
  ),
];

// SOA-C03 3.1.5
const deploymentStrategies: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-deployment-strategies-compare',
    2,
    'For each strategy ask three things: how many instances serve during the rollout, whether two versions run side by side, and what a rollback consists of.',
    [
      {
        key: 'all-at-once',
        difficulty: 1,
        question:
          'A test environment may be unavailable for a few minutes during a release, and the release should finish as quickly as possible with no extra instances. Which deployment strategy fits?',
        correct: 'All at once',
        wrong: ['Immutable', 'Blue/green', 'Rolling with an additional batch'],
        why: 'An all-at-once deployment updates every instance at the same time. It is the fastest and needs no extra capacity, at the price of a short outage and a rollback that is another full deployment. Immutable and blue/green launch a second set of instances, and a rolling deployment with an additional batch launches extra instances and proceeds batch by batch.',
      },
      {
        key: 'blue-green-definition',
        difficulty: 1,
        question:
          'Which description matches a blue/green deployment of a fleet behind a load balancer?',
        correct:
          'A second, complete environment runs the new version, and traffic is switched over to it',
        wrong: [
          'The instances are updated in batches while the remaining ones keep serving',
          'A small share of the instances is updated first, then the rest in equal steps',
          'Every instance is stopped, updated and started again in a single step',
        ],
        why: 'Blue/green keeps the current environment (blue) untouched, builds a full copy with the new version (green) and moves traffic from one to the other. Rollback is moving traffic back while blue still exists. Updating in batches is a rolling deployment, a small first share describes a canary, and updating everything in one step is all at once.',
      },
      {
        key: 'additional-batch',
        question:
          'A fleet of 10 instances runs close to its capacity limit all day. A release must not reduce the number of instances in service at any moment, and running a complete second fleet is considered too expensive. Which strategy fits?',
        correct: 'Rolling with an additional batch',
        wrong: ['Rolling', 'All at once', 'Blue/green'],
        why: 'A rolling deployment with an additional batch first launches one extra batch of instances, so that taking a batch out of service for the update never drops the fleet below its normal size. Plain rolling serves with one batch fewer, all at once serves with none, and blue/green keeps capacity but doubles the fleet for the duration.',
      },
      {
        key: 'fast-rollback',
        difficulty: 3,
        question:
          'A payment service has the requirements below for its releases. Which strategy meets all of them?',
        code: plain(`- no reduction in serving capacity during the release
- old and new version must not serve production traffic at the same time
- rollback within seconds, without installing anything
- twice the instance cost during a release is acceptable`),
        correct: 'Blue/green with a single switch of all traffic to the new fleet',
        wrong: [
          'Rolling with an additional batch through the existing fleet',
          'A canary that sends 10 percent of traffic to the new version first',
          'Immutable, with the new instances joining the existing ones',
        ],
        why: 'Blue/green builds the new fleet beside the old one, switches all traffic in one step and keeps the old fleet ready, so rollback is switching back. Rolling variants and a canary deliberately serve both versions for a while, and a rollback of a rolling deployment means deploying again. The cost of a second fleet is the price, and here it is accepted.',
      },
    ],
  ),
  ...selectFamily(
    'awso-deployment-strategies-capacity-select',
    2,
    'Count the instances in service at the worst moment of each strategy and compare with the normal fleet size.',
    [
      {
        key: 'full-capacity',
        question:
          'A release of a fleet of 8 instances must never leave fewer than 8 instances in service. Which deployment strategies satisfy that?',
        right: ['Immutable', 'Rolling with an additional batch'],
        wrong: ['Rolling in batches of 2', 'All at once', 'Rolling in batches of 1'],
        why: 'An immutable deployment launches a full set of new instances beside the old ones, and a rolling deployment with an additional batch adds a batch before it takes one out of service, so both keep at least the normal count. Plain rolling serves with one batch fewer for the whole rollout, however small the batch, and all at once takes every instance out together.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-capacity-math',
    3,
    'Work out the batch size, then subtract the instances that are out of service while their batch is being updated.',
    [
      {
        key: 'rolling-quarter',
        question:
          'An environment of 12 instances is deployed with the settings below. Each instance can serve 500 requests per second, and the load during the release is 4,800 requests per second. What happens during the rollout?',
        code: plain(`Deployment policy:   Rolling
Batch size:          25 percent
Additional batch:    none`),
        correct:
          '9 instances serve at a time, which is 4,500 requests per second, so the fleet is overloaded',
        wrong: [
          '12 instances serve at a time, because a batch is replaced before it is removed',
          '11 instances serve at a time, because a rolling deployment updates one at a time',
          '3 instances serve at a time, because the other 9 wait for their own batch',
        ],
        why: 'A batch of 25 percent of 12 is 3 instances. In a plain rolling deployment each batch is taken out of service while it is updated, so 9 instances remain, with a capacity of 4,500 requests per second against a load of 4,800. A smaller batch or an additional batch would avoid the shortfall. The instances that wait for their batch keep serving the old version.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-canary',
    2,
    'Read the name of the configuration as a sentence: which share moves first, and when the rest follows.',
    [
      {
        key: 'canary-definition',
        difficulty: 1,
        question:
          'A Lambda function is deployed through CodeDeploy with the configuration `CodeDeployDefault.LambdaCanary10Percent5Minutes`. How is traffic moved to the new version?',
        correct: '10 percent at first, and the remaining 90 percent five minutes later',
        wrong: [
          '10 percent more every five minutes until all traffic is moved',
          'All of it after a waiting period of five minutes for 10 percent of users',
          '10 percent for five minutes, after which the old version takes over again',
        ],
        why: 'A canary configuration shifts traffic in two steps: the named share first, then everything else after the named interval, provided nothing stopped the deployment. Shifting equal shares at regular intervals is what a linear configuration does. The old version does not return unless the deployment is rolled back.',
      },
      {
        key: 'alias-weights',
        question:
          'An operator shifts traffic by hand with the command below. How are invocations of the alias `live` distributed afterwards?',
        code: plain(`aws lambda update-alias --function-name resize-images --name live \\
  --function-version 6 \\
  --routing-config 'AdditionalVersionWeights={"7"=0.1}'`),
        correct: 'About 10 percent go to version 7 and about 90 percent to version 6',
        wrong: [
          'About 10 percent go to version 6 and about 90 percent to version 7',
          'All go to version 7, and version 6 is kept as a fallback for errors',
          'They alternate between `$LATEST` and version 7 in a ratio of 9 to 1',
        ],
        why: 'An alias points to one version and can send a weighted share to one additional published version. Here the main version is 6 and version 7 receives a weight of 0.1, about 10 percent. Setting the additional weights back to empty returns all traffic to version 6. An alias with weights cannot involve `$LATEST`, and there is no fallback on errors.',
      },
    ],
  ),
  ...selectFamily(
    'awso-deployment-strategies-codedeploy-select',
    3,
    'CodeDeploy treats servers differently from Lambda functions and ECS services. Ask what is being replaced in each case.',
    [
      {
        key: 'compute-platforms',
        question:
          'A team uses AWS CodeDeploy for EC2 instances, Lambda functions and Amazon ECS services. Which statements are true?',
        right: [
          'Every Lambda and Amazon ECS deployment made by CodeDeploy is a blue/green deployment',
          'A linear configuration shifts traffic in equal increments at equal intervals',
        ],
        wrong: [
          'An in-place deployment launches new instances and deregisters the old ones',
          'On-premises servers can be deployed to with either in-place or blue/green',
          'A canary configuration shifts all traffic at once after a single test request',
        ],
        why: 'For Lambda and Amazon ECS, CodeDeploy always shifts traffic from the old version or task set to a new one, which is blue/green, using an all-at-once, canary or linear configuration. Linear means equal steps at equal intervals; canary means two steps. In-place deployments update the application on the existing instances, and on-premises servers support only in-place.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-instance-refresh',
    4,
    'The healthy percentages bound the group from below and from above while instances are replaced. Translate them into instance counts first.',
    [
      {
        key: 'min-healthy-math',
        difficulty: 3,
        question:
          'An Auto Scaling group with a desired capacity of 20 gets a new launch template version, and the refresh below is started. How does the replacement proceed?',
        code: plain(`aws autoscaling start-instance-refresh \\
  --auto-scaling-group-name checkout-asg \\
  --preferences '{"MinHealthyPercentage": 90, "MaxHealthyPercentage": 100, "InstanceWarmup": 180}'`),
        correct:
          'In batches of up to 2 instances, with each batch warmed up before the next one starts',
        wrong: [
          'In batches of up to 18 instances, so that 2 old instances remain as a reference',
          'One instance at a time, because a refresh never replaces more than one instance',
          'All 20 at once, because the maximum healthy percentage allows the full group',
        ],
        why: 'With a minimum of 90 percent, at least 18 of 20 instances must stay in service, so up to 2 are terminated and replaced at a time. Because the maximum is 100 percent, the group does not grow above 20. The refresh waits for health checks and the warmup of the new instances before it continues. A minimum of 0 would replace everything at once.',
      },
      {
        key: 'launch-before-terminate',
        question:
          'A group of 20 instances is at its capacity limit, so a refresh must never leave fewer than 20 in service. A software license allows at most 22 instances. Which preferences meet both limits?',
        correct: '`MinHealthyPercentage` 100 and `MaxHealthyPercentage` 110',
        wrong: [
          '`MinHealthyPercentage` 90 and `MaxHealthyPercentage` 100',
          '`MinHealthyPercentage` 100 and `MaxHealthyPercentage` 200',
          '`MinHealthyPercentage` 0 and `MaxHealthyPercentage` 110',
        ],
        why: 'A minimum of 100 percent makes Auto Scaling launch new instances before it terminates old ones, and the maximum says how far above the desired capacity it may go: 110 percent of 20 is 22. A minimum of 90 lets the group drop to 18, a maximum of 200 could run up to 40 instances, and a minimum of 0 allows every instance to be replaced at the same time.',
      },
      {
        key: 'checkpoints',
        question:
          'A refresh of a group of 40 instances is started with the preferences below. What does the operator observe?',
        code: json(`{
  "MinHealthyPercentage": 90,
  "CheckpointPercentages": [25, 100],
  "CheckpointDelay": 1800
}`),
        correct:
          'After 10 instances are replaced the refresh pauses for 30 minutes, then replaces the rest',
        wrong: [
          'After 10 instances are replaced the refresh ends, and the rest keep the old version',
          'Every 30 minutes one batch of 10 instances is replaced, four times in a row',
          'The refresh waits 30 minutes before it replaces anything, then runs to the end',
        ],
        why: 'Checkpoints pause a refresh when the given percentage of the group has been replaced: 25 percent of 40 is 10 instances. The delay, here 1,800 seconds, is how long it waits before continuing, which gives time to verify the new instances or to cancel. The last checkpoint is 100 so that the whole group is replaced. Batches inside each phase still follow the minimum healthy percentage.',
      },
      {
        key: 'rollback-needs-version',
        difficulty: 5,
        question:
          'An operator wants a refresh that returns to the previous configuration by itself when the alarm `checkout-5xx` fires. The request below is rejected. Given the group configuration, what must change?',
        code: plain(`Auto Scaling group "checkout-asg"
  LaunchTemplate:  lt-0a9b8c7d6e5f41230   Version: $Latest

start-instance-refresh preferences:
  { "AutoRollback": true,
    "AlarmSpecification": { "Alarms": ["checkout-5xx"] } }
  (no desired configuration given)`),
        correct:
          'Start the refresh with a desired configuration that names a numbered launch template version',
        wrong: [
          'Remove the alarm, because auto rollback and alarms cannot be combined in one refresh',
          'Set `SkipMatching` to true, so that the previous instances are kept for the rollback',
          'Set `MinHealthyPercentage` to 100, because rollback needs every instance in service',
        ],
        why: 'A rollback needs to know both the configuration it is leaving and the one it returns to. It is available only when the refresh is started with a desired configuration, and not when the group uses the `$Latest` or `$Default` version of its launch template, because those do not pin a configuration. Alarms and auto rollback are meant to be used together, and the other two preferences do not enable rollback.',
      },
    ],
  ),
  ...selectFamily(
    'awso-deployment-strategies-instance-refresh-select',
    3,
    'An instance refresh works on instances as units. Ask what it does to an instance, in what order, and when it leaves one alone.',
    [
      {
        key: 'refresh-facts',
        question:
          'A team replaces a manual procedure with Auto Scaling instance refresh to roll out new AMIs. Which statements are true?',
        right: [
          'Instances are replaced in batches that respect the minimum healthy percentage',
          'With skip matching, instances that already have the desired configuration are left alone',
        ],
        wrong: [
          'The new software is installed on the running instances without replacing them',
          'A refresh can be used only when the group is attached to a load balancer',
          'A refresh always doubles the group before it terminates any old instance',
        ],
        why: 'An instance refresh terminates and launches instances batch by batch, waiting for health checks and warmup, within the healthy percentages. Skip matching avoids replacing instances that already match. It never updates an instance in place, it works with or without a load balancer, and whether the group grows during the refresh depends on the maximum healthy percentage.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-alb-weighted',
    3,
    'With two target groups behind one listener, the weights decide the split for new requests. Ask what a returning client needs in order to stay where it was.',
    [
      {
        key: 'weights',
        question:
          'The listener rule below forwards to two target groups. What is the effect, and how is the cutover completed?',
        code: json(`{
  "Type": "forward",
  "ForwardConfig": {
    "TargetGroups": [
      { "TargetGroupArn": "arn:aws:elasticloadbalancing:eu-west-1:${ACCOUNT}:targetgroup/shop-blue/6d0ecf831eec9f09", "Weight": 90 },
      { "TargetGroupArn": "arn:aws:elasticloadbalancing:eu-west-1:${ACCOUNT}:targetgroup/shop-green/2f1a0b9c8d7e6f50", "Weight": 10 }
    ]
  }
}`),
        correct:
          'About 10 percent of requests reach green; setting the weights to 0 and 100 completes it',
        wrong: [
          'Green receives requests only when blue is unhealthy; deleting blue completes it',
          'About 10 percent of the targets in green are used; raising the target count completes it',
          'Requests alternate per client address; changing the DNS record completes it',
        ],
        why: 'A forward action with several target groups splits requests in proportion to the weights, here 90 to 10. Moving the weights step by step, or in one step to 0 and 100, completes the shift, and restoring the old weights is the rollback. Weights are not a failover order, they say nothing about how many targets of a group are used, and no DNS change is involved.',
      },
      {
        key: 'stickiness',
        difficulty: 4,
        question:
          'During a 50/50 shift between two target groups, users report that a multi-step form shows the new layout on one page and the old layout on the next. The targets themselves are healthy. Which change keeps a user on one version during the shift?',
        code: plain(`Listener rule:   forward   shop-blue weight 50, shop-green weight 50
Target group stickiness (rule level):   disabled
Session state:   stored in a shared cache, readable by both versions`),
        correct:
          'Turn on target group stickiness on the rule, so a client stays with one target group',
        wrong: [
          'Set the deregistration delay of both target groups to zero seconds',
          'Change the weights to 99 and 1, so that only one version is ever used',
          'Turn on cross-zone load balancing for both of the target groups',
        ],
        why: 'By default each request is assigned to a target group by weight, independently of earlier requests, so a client can alternate between versions. Target group stickiness on the forward action makes the load balancer set a cookie that keeps the client on the chosen target group for its duration. Deregistration delay and cross-zone balancing do not affect which group is chosen, and 99 to 1 still sends some requests to the other version.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-route53-weighted',
    4,
    'A DNS answer is remembered by resolvers for as long as its TTL says. What does that mean for the moment a weight changes?',
    [
      {
        key: 'ttl',
        question:
          'A blue/green cutover uses the weighted records below. At 14:00 the operator set the weight of blue to 0 and of green to 100. At 14:40 the blue load balancer still receives a steady share of requests. Why?',
        code: plain(`app.example.com   CNAME   blue-alb-1234.eu-west-1.elb.amazonaws.com    weight 0     TTL 3600   set-id blue
app.example.com   CNAME   green-alb-5678.eu-west-1.elb.amazonaws.com   weight 100   TTL 3600   set-id green

Weights before 14:00:   blue 100, green 0
Both load balancers and all of their targets are healthy.`),
        correct:
          'Resolvers cached the old answers for up to an hour, so clients keep using blue until they expire',
        wrong: [
          'A weight of 0 still receives a fixed minimum share of traffic from Route 53',
          'Weighted records apply only to new hosted zones, so the change was ignored',
          'Health checks are missing, so Route 53 keeps using both records equally',
        ],
        why: 'Route 53 answers each query according to the weights at that moment, but resolvers and clients reuse an answer until its TTL runs out. Answers handed out just before the change, with a TTL of 3,600 seconds, stay in use for up to an hour. Lowering the TTL well before a cutover, or shifting at the load balancer instead, avoids this. A weight of 0 receives no new answers while the other record is healthy, the records already have weights, and health checks are not required for weighted routing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-codedeploy-types',
    3,
    'In-place reuses the machines; blue/green needs new ones and something that can move traffic. Check what the environment can provide.',
    [
      {
        key: 'on-premises',
        question:
          'A deployment group contains the servers below. The team asks for a blue/green deployment with CodeDeploy. What should the operator answer?',
        code: plain(`Deployment group "branch-office"
  Compute platform:  EC2/On-premises
  Instances:         14 on-premises servers, registered with CodeDeploy
  Load balancer:     none`),
        correct:
          'Only in-place deployments are possible, because on-premises servers do not support blue/green',
        wrong: [
          'Blue/green is possible once the servers are tagged with a second environment name',
          'Blue/green is possible when the configuration `CodeDeployDefault.HalfAtATime` is used',
          'Only all-at-once deployments are possible, because there is no load balancer',
        ],
        why: 'A blue/green deployment on the EC2/On-premises platform provisions replacement EC2 instances and moves traffic with a load balancer; CodeDeploy does not offer it for on-premises servers. They are updated in place, where the application on each server is stopped, replaced and started. The deployment configuration only decides how many servers are updated at a time, and in-place deployments work without a load balancer.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-codedeploy-rollback',
    3,
    'CodeDeploy does not undo anything. Ask what it deploys when it rolls back, and what has to be true for it to start that by itself.',
    [
      {
        key: 'rollback-is-new-deployment',
        question:
          'After a failed release, the deployment history of an application looks like this. A manager asks why there are two entries for one release. What is the explanation?',
        code: plain(`Deployment     Revision          Status      Initiated by
d-7KQ2M9XTA    app-2026.12.3     Failed      user
d-9PL4C1ZRB    app-2026.12.2     Succeeded   autoRollback`),
        correct:
          'An automatic rollback is a new deployment, with its own ID, of the last revision that succeeded',
        wrong: [
          'The failed deployment was retried once with the same revision and then succeeded',
          'The second entry is the restore of a snapshot that CodeDeploy took before the release',
          'The second entry is the second half of the fleet, which is deployed separately',
        ],
        why: 'CodeDeploy rolls back by deploying the last known good revision again as a new deployment with a new ID; it does not restore a previous state. That is why the history shows the failed deployment of the new revision followed by a successful one of the old revision. No snapshots are involved, and a deployment covers the whole deployment group.',
      },
      {
        key: 'after-success',
        difficulty: 4,
        question:
          'A deployment group has automatic rollback enabled for failed deployments. Revision 41 was deployed and the deployment succeeded. Ninety minutes later the error rate rises and the team traces it to revision 41. What does CodeDeploy do, and what should the operator do?',
        correct:
          'Nothing by itself; create a new deployment of revision 40 to the deployment group',
        wrong: [
          'It rolls back when the next alarm fires; wait until the rollback has started',
          'It keeps revision 40 on standby instances; switch the load balancer back to them',
          'Nothing by itself; stop the finished deployment so that its changes are reverted',
        ],
        why: 'Automatic rollback reacts to a deployment that fails, or to an alarm threshold reached while the deployment runs. Once a deployment has succeeded, later problems do not trigger it. A manual rollback is simply a new deployment of an earlier revision. A finished in-place deployment cannot be stopped, and nothing keeps the old revision on standby.',
      },
    ],
  ),
  ...selectFamily(
    'awso-deployment-strategies-codedeploy-alarm-select',
    4,
    'Two separate settings are involved: what tells CodeDeploy that something is wrong, and what it should do once it has stopped.',
    [
      {
        key: 'stop-and-roll-back',
        question:
          'A linear deployment of an ECS service should stop and return to the previous task set when the alarm `api-p99-latency` goes into alarm during the traffic shift. Which settings of the deployment group are needed?',
        code: plain(`Deployment group "api-prod"
  Deployment config:   CodeDeployDefault.ECSLinear10PercentEvery3Minutes
  Alarms:              none configured
  Automatic rollback:  disabled`),
        right: [
          'Add the CloudWatch alarm to the alarm configuration of the deployment group',
          'Enable automatic rollback for the case that an alarm threshold is met',
        ],
        wrong: [
          'Change the configuration to `CodeDeployDefault.ECSAllAtOnce`',
          'Enable automatic rollback for the case that the deployment fails only',
          'Add the alarm as a scaling policy of the ECS service',
        ],
        why: 'CodeDeploy watches only the alarms listed in the deployment group, and stops a deployment when one of them fires. Whether it then redeploys the previous version depends on the automatic rollback setting for alarm thresholds; rollback on failure alone does not cover a deployment stopped by an alarm. Shifting all at once removes the window in which the alarm could act, and a scaling policy only changes the task count.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-ecs-codedeploy',
    3,
    'At any moment during the shift two task sets exist. Use the configuration name to work out which one gets which share.',
    [
      {
        key: 'canary-mid-shift',
        question:
          'An ECS service behind an Application Load Balancer is deployed with CodeDeploy as shown. Two minutes after the traffic shift began, what serves production traffic?',
        code: plain(`Deployment config:   CodeDeployDefault.ECSCanary10Percent5Minutes
Target groups:       orders-tg-1 (original task set), orders-tg-2 (replacement task set)
Traffic shift began: 10:00:00        Current time: 10:02:00`),
        correct:
          'The original task set serves about 90 percent and the replacement about 10 percent',
        wrong: [
          'The replacement task set serves all traffic, and the original is being drained',
          'The original task set serves all traffic until the five minutes have passed',
          'Each task set serves half, because the shift proceeds by 10 percent per 30 seconds',
        ],
        why: 'With this canary configuration 10 percent of traffic moves to the replacement task set at the start and the remaining 90 percent after five minutes. At two minutes the split is therefore 90 to 10. After a successful deployment the original task set is terminated. A steady increase in equal steps would be a linear configuration.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-ecs-rolling',
    4,
    'The two percentages say how far the service may shrink and how far it may grow while tasks are replaced. Check which of the two the cluster can afford.',
    [
      {
        key: 'circuit-breaker',
        difficulty: 2,
        question:
          'A rolling update of an ECS service uses an image that crashes at startup. The service keeps launching tasks that stop again, for hours. Which feature ends such a deployment and returns the service to the last completed one?',
        correct: 'The deployment circuit breaker with rollback enabled',
        wrong: [
          'A lower `maximumPercent` for the service',
          'Target tracking scaling on the service',
          'A longer health check grace period',
        ],
        why: 'The deployment circuit breaker watches a rolling update for tasks that fail to reach a running, healthy state and, past a threshold, marks the deployment as failed. With the rollback option it then returns the service to the last deployment that completed. The percentages only bound task counts during the update, scaling changes the desired count, and a longer grace period only delays health checks.',
      },
      {
        key: 'stalled-no-capacity',
        question:
          'A service of 4 tasks runs on EC2 container instances that are completely full, and the cluster must not be enlarged. A rolling update makes no progress. Given the settings and the event, which change lets it proceed?',
        code: plain(`Service "ledger"   desired count 4   launch type EC2
  minimumHealthyPercent: 100
  maximumPercent:        200

service ledger was unable to place a task because no container
instance met all of its requirements (insufficient memory)`),
        correct:
          'Lower `minimumHealthyPercent` to 50, so that old tasks may stop before new ones start',
        wrong: [
          'Raise `maximumPercent` to 300, so that more new tasks may start at the same time',
          'Lower `maximumPercent` to 100, so that the service stops starting extra tasks',
          'Raise the desired count to 8, so that the scheduler has more tasks to replace',
        ],
        why: 'With a minimum of 100 percent the scheduler may not stop any old task before a new one is healthy, and with a full cluster there is no room to start one, so nothing moves. A minimum of 50 percent lets it stop two old tasks, which frees room for two new ones. Raising the maximum or the desired count only asks for room that does not exist, and a maximum of 100 with a minimum of 100 leaves no slack at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-beanstalk',
    3,
    'For each Elastic Beanstalk policy ask where the new version is installed: on the existing instances, or on new ones that can simply be thrown away.',
    [
      {
        key: 'failed-rolling',
        question:
          'A rolling deployment in an Elastic Beanstalk environment of 8 instances fails in the third of four batches. What is the state of the environment, and how is it brought back to one version?',
        code: plain(`Deployment policy:  Rolling, batch size 2
Batch 1  (2 instances)   version v58   ok
Batch 2  (2 instances)   version v58   ok
Batch 3  (2 instances)   failed: command timed out
Batch 4  (2 instances)   not started, version v57`),
        correct:
          'Old and new versions both run; deploy the known good version again to all instances',
        wrong: [
          'All instances are back on v57; nothing more is needed after the automatic revert',
          'The four updated instances were terminated; wait until Auto Scaling replaces them',
          'The environment is deleted; restore it from the saved configuration of v57',
        ],
        why: 'A rolling deployment changes the existing instances batch by batch. When a batch fails, the deployment stops, and the batches already completed keep the new version, so the environment runs a mix. The way back is another deployment of the known good version. Only policies that install the new version on new instances, such as immutable, leave the old instances untouched on failure.',
      },
      {
        key: 'traffic-splitting',
        difficulty: 5,
        question:
          'An Elastic Beanstalk environment with an Application Load Balancer has the requirements below for releases. Which deployment policy meets all of them?',
        code: plain(`- the new version is installed on newly launched instances only
- the new version must first receive a fixed share of real traffic for 10 minutes
- if the new instances turn unhealthy in that time, traffic returns to the old ones
  without a redeployment
- the environment URL must not change`),
        correct: 'Traffic splitting',
        wrong: ['Immutable', 'Rolling with additional batch', 'Blue/green with a URL swap'],
        why: 'A traffic-splitting deployment launches a temporary group of new instances, sends a set percentage of client traffic to them for an evaluation period and, if they stay healthy, completes the shift; otherwise traffic goes back to the old instances. Immutable also uses new instances but has no fixed share and period of live traffic. Rolling with an additional batch changes the old instances, and a URL swap involves a second environment.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-beanstalk-swap',
    4,
    'A URL swap exchanges two whole environments. Ask what belongs to an environment and would therefore be left behind.',
    [
      {
        key: 'database-in-environment',
        question:
          'A team plans a blue/green release in Elastic Beanstalk by cloning the environment, deploying the new version to the clone and swapping the environment URLs. Given the environment below, what must be done before this plan is safe?',
        code: plain(`Environment "tickets-prod"
  Platform:   Node.js on Amazon Linux 2023
  Instances:  4, behind an Application Load Balancer
  Database:   Amazon RDS instance created as part of the environment`),
        correct:
          'Decouple the database from the environment, so that both environments use one independent database',
        wrong: [
          'Change the deployment policy to immutable, so that the swap copies the database',
          'Lower the batch size to one instance, so that the database is migrated gradually',
          'Add a second load balancer, so that each environment has its own database endpoint',
        ],
        why: 'A database created inside an environment belongs to that environment and shares its life cycle: a clone gets a separate database, and terminating the old environment would remove the production data. Blue/green by URL swap requires the application to run independently of the production database, so the database is decoupled first. Deployment policies and load balancers do not change who owns the database.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-rds-blue-green',
    2,
    'The question is how to rehearse a risky database change on a copy that stays current, and then trade places with production.',
    [
      {
        key: 'engine-upgrade',
        question:
          'An RDS for MySQL instance needs a major version upgrade. The change must be tested on a copy that keeps receiving production changes, and the final cutover should take about a minute without new connection strings. Which feature fits?',
        correct: 'An Amazon RDS blue/green deployment, followed by a switchover',
        wrong: [
          'A manual snapshot restored to a new instance, followed by a DNS change',
          'A Multi-AZ failover during the next maintenance window',
          'An instance refresh of the database subnet group',
        ],
        why: 'An RDS blue/green deployment creates a green staging environment that stays in sync with production through replication, where the upgrade can be made and tested. A switchover then promotes green and gives it the names and endpoints of the old production environment, typically in under a minute. A restored snapshot does not stay current, a failover does not change the engine version, and instance refresh is an Auto Scaling feature.',
      },
    ],
  ),
  ...selectFamily(
    'awso-deployment-strategies-rds-blue-green-select',
    3,
    'Follow the two environments through the switchover: what keeps them alike before it, what moves during it, and what is left afterwards.',
    [
      {
        key: 'switchover-facts',
        question:
          'An operator prepares the switchover of an Amazon RDS blue/green deployment. Which statements are true?',
        right: [
          'The green environment stays in sync with production through replication until the switchover',
          'After the switchover, applications reach the new production under the existing endpoints',
        ],
        wrong: [
          'The old production environment is deleted automatically when the switchover ends',
          'The switchover is carried out without any interruption of database connections',
          'The green environment must be created in a different Region from production',
        ],
        why: 'Green is a staging copy kept current by replication. The switchover, guarded by built-in checks, gives the green databases the names and endpoints of production, so applications need no change, at the cost of a short interruption that is usually under a minute. The former production environment is kept, renamed, until the operator deletes it, and both environments are in the same Region.',
      },
    ],
  ),
  ...selectFamily(
    'awso-deployment-strategies-blue-green-select',
    4,
    'Compare the two approaches at the worst moment of a release: how many instances are paid for, and how much work it is to go back.',
    [
      {
        key: 'versus-rolling',
        question:
          'A team that uses rolling deployments for a fleet of 20 instances considers blue/green with two target groups. Which statements about the change are true?',
        right: [
          'For the duration of a release the team pays for up to 40 instances instead of about 20',
          'A rollback becomes a change of listener weights while the old fleet still runs',
        ],
        wrong: [
          'Old and new versions serve side by side for longer than in a rolling deployment',
          'The switch of traffic requires a maintenance window with planned downtime',
          'Auto Scaling groups can no longer be used for either of the two fleets',
        ],
        why: 'Blue/green runs a complete second fleet beside the first until the old one is removed, which roughly doubles the instance cost for that time. In return, going back is only a matter of pointing the listener at the old target group again. Traffic can be switched in one step without downtime, a rolling deployment is what mixes versions over its whole duration, and each fleet can be an Auto Scaling group.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-deployment-strategies-constrained-choice',
    5,
    'Turn every limit into a number of instances, then discard each option that crosses one of them at any point of the rollout.',
    [
      {
        key: 'license-cap',
        question:
          'A fleet of 30 instances in one Auto Scaling group gets a new AMI. Given the limits below, which rollout meets all of them?',
        code: plain(`- never fewer than 30 instances in service
- never more than 33 instances running (license limit)
- the rollout must stop and return to the old AMI by itself when the
  alarm "cart-errors" fires
- the team does not operate a second load balancer or target group`),
        correct:
          'An instance refresh with healthy percentages of 100 and 110, the alarm, and auto rollback',
        wrong: [
          'An instance refresh with healthy percentages of 90 and 100, the alarm, and auto rollback',
          'A blue/green release with a second group of 30 instances and a switch of traffic',
          'An instance refresh with healthy percentages of 100 and 110 and a 1-hour checkpoint',
        ],
        why: 'A minimum of 100 percent keeps 30 instances in service by launching before terminating, and a maximum of 110 percent caps the group at 33. The alarm with auto rollback stops the refresh and replaces the new instances with the previous configuration. A minimum of 90 lets the fleet drop to 27, blue/green needs 60 instances, and a checkpoint only pauses: someone still has to notice the alarm and roll back.',
      },
    ],
  ),
];

// SOA-C03 3.2.1, 3.2.2
const operationsAutomation: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-operations-automation-managed-node',
    4,
    'A managed node needs three things at once: the agent, permission to talk to Systems Manager, and a network path to it. Use the evidence to tick off two and find the third.',
    [
      {
        key: 'prerequisites',
        difficulty: 1,
        question:
          'An EC2 instance should appear as a managed node in AWS Systems Manager. Which combination makes that happen?',
        correct:
          'SSM Agent running, IAM permissions for Systems Manager, and a network path to its endpoints',
        wrong: [
          'An SSH key pair, an inbound rule for port 22, and a public IPv4 address on the instance',
          'A CloudWatch agent, an Elastic IP address, and a tag that names the patch group',
          'An AWS Config recorder, a resource group, and termination protection on the instance',
        ],
        why: 'SSM Agent on the instance calls Systems Manager, so it must be installed and running, it must have permissions (an instance profile such as one with `AmazonSSMManagedInstanceCore`, or the default host management configuration), and it must be able to reach the service endpoints over HTTPS. No inbound port, key pair or public address is needed, and tags, AWS Config or the CloudWatch agent do not register a node.',
      },
      {
        key: 'no-endpoints',
        question:
          'A new instance in a private subnet does not appear in Fleet Manager. Given the evidence below, what is the fix?',
        code: plain(`Instance profile:   role "app-node" with AmazonSSMManagedInstanceCore
SSM Agent:          active (running)
Agent log:          ... request to ssm.eu-central-1.amazonaws.com timed out, retrying
Subnet route table: 10.20.0.0/16 local
                    pl-6ea54007 (Amazon S3)  ->  vpce-0aa11bb22cc33dd44 (gateway)
NAT gateway:        none`),
        correct:
          'Create interface VPC endpoints for Systems Manager, such as `ssm` and `ssmmessages`, in the VPC',
        wrong: [
          'Attach the policy `AmazonSSMFullAccess` to the role, because the core policy is read-only',
          'Open inbound port 443 on the security group of the instance for Systems Manager',
          'Restart SSM Agent after adding a route for the S3 prefix list to the subnet',
        ],
        why: 'The agent runs and the role has the right policy, but its calls to the Systems Manager endpoint time out: the subnet has no NAT gateway and only a gateway endpoint for Amazon S3. Interface endpoints for the Systems Manager services give the agent a private path. The agent only makes outbound calls, so no inbound rule is needed, and broader IAM permissions cannot fix a network timeout.',
      },
      {
        key: 'endpoint-security-group',
        difficulty: 5,
        question:
          'Instances in subnet A are managed nodes. Instances in subnet B, launched from the same AMI with the same instance profile, never register. Both subnets are in one VPC that has no internet path. Given the evidence, what is the cause?',
        code: plain(`Interface endpoints (private DNS enabled): ssm, ssmmessages, ec2messages
  Endpoint security group sg-0e1d2c3b4a5f60789
    inbound   TCP 443   source 10.50.1.0/24

Subnet A: 10.50.1.0/24      Subnet B: 10.50.2.0/24
Network ACLs: default (allow all) on both subnets
Agent log on a subnet B instance: connection to ssm endpoint timed out`),
        correct:
          'The security group of the endpoints does not allow HTTPS from the address range of subnet B',
        wrong: [
          'The endpoints need private DNS turned off, so that subnet B resolves the public names',
          'The instances in subnet B need an inbound rule for port 443 from the endpoints',
          'The endpoint for `ec2messages` must be replaced by a gateway endpoint for subnet B',
        ],
        why: 'Interface endpoints are network interfaces protected by a security group, which must allow inbound HTTPS from the instances that use them. Here only the range of subnet A is admitted, so connections from subnet B time out although DNS resolves to the endpoints. Turning private DNS off would send the agent to public addresses it cannot reach, the instances need no inbound rule, and Systems Manager has no gateway endpoints.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-default-host-management',
    3,
    'This setting gives instances Systems Manager permissions without an instance profile. Ask where the setting lives and how far it reaches.',
    [
      {
        key: 'per-region',
        question:
          'To avoid attaching instance profiles, an operator turned on the default host management configuration. Instances without a profile in `us-east-1` became managed nodes; identical instances in `us-west-2` did not. What explains this?',
        code: plain(`us-east-1   Default Host Management Configuration: enabled
            role: AWSSystemsManagerDefaultEC2InstanceManagementRole
us-west-2   Default Host Management Configuration: not configured
Instances in both Regions: same AMI, current SSM Agent, IMDSv2, no instance profile`),
        correct: 'The setting applies per Region and has to be turned on in `us-west-2` as well',
        wrong: [
          'The setting applies to the first Region only, and other Regions need instance profiles',
          'The role is global, so the instances in `us-west-2` only need to be restarted',
          'The setting applies per VPC and has to be attached to each subnet in `us-west-2`',
        ],
        why: 'The default host management configuration lets Systems Manager manage EC2 instances that have no instance profile by applying a default role, and it is turned on for one account in one Region at a time. It needs a recent SSM Agent and IMDSv2, which these instances have. It can be enabled in every Region, it is not attached to VPCs or subnets, and a restart does not extend it to another Region.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-run-command',
    2,
    'Run Command sends one document to many nodes. Look at how the nodes are chosen and at the two numbers that pace the rollout.',
    [
      {
        key: 'target-by-tag',
        question:
          'An operator must restart a service on every Linux instance tagged `Role=render`, about 60 instances whose membership changes daily, without logging in to any of them. Which approach fits?',
        correct: 'Run Command with the `AWS-RunShellScript` document, targeting the tag',
        wrong: [
          'Session Manager with one interactive session opened per instance',
          'Parameter Store with the restart command saved as a `StringList`',
          'Inventory with a custom inventory type that names the service',
        ],
        why: 'Run Command runs a command document, here the shell script document, on all managed nodes that match its targets, which can be tags, so the current members are picked up at run time. Session Manager is interactive and per instance, Parameter Store only stores values, and Inventory collects metadata and never runs commands.',
      },
      {
        key: 'max-errors',
        difficulty: 4,
        question:
          'The command below is sent to 200 managed nodes. The script fails on the third node that reports back. What does Systems Manager do next?',
        code: plain(`aws ssm send-command \\
  --document-name "AWS-RunShellScript" \\
  --targets "Key=tag:Fleet,Values=kiosk" \\
  --parameters 'commands=["/opt/kiosk/rotate-certs.sh"]' \\
  --max-concurrency "10" --max-errors "0"`),
        correct:
          'It stops sending the command to further nodes, while nodes already running it finish',
        wrong: [
          'It cancels the script on the nodes that are running it and reverts the first two',
          'It continues with all 200 nodes and reports the failures when the last one is done',
          'It retries the failed node until it succeeds before it goes on to the others',
        ],
        why: '`--max-errors 0` tells Systems Manager to stop sending the command to additional nodes after the first error is returned. Invocations already in progress, up to the concurrency of 10, are not interrupted and may fail as well. Nothing is reverted or retried automatically. To be certain that at most one node is affected, the concurrency would have to be 1.',
      },
    ],
  ),
  ...selectFamily(
    'awso-operations-automation-run-command-select',
    4,
    'Decide how many nodes may be touched before the first result is known, and how many failures the fleet can absorb.',
    [
      {
        key: 'risky-script',
        question:
          'A configuration script that has only been tested on two machines must be run on 300 production nodes with Run Command. Which settings limit the damage if the script is faulty?',
        right: [
          'A low `--max-concurrency`, so that few nodes run the script at the same time',
          'A low `--max-errors`, so that sending stops after the first failures',
        ],
        wrong: [
          'A `--max-concurrency` of 100 percent, so that all results arrive together',
          'A `--max-errors` of 100 percent, so that every node gets its attempt',
          'A longer `--timeout-seconds`, so that slow failures still count as success',
        ],
        why: 'Concurrency controls how many nodes run the command at once, and the error threshold decides when Systems Manager stops sending it to more nodes. Low values for both mean a faulty script reaches only a few nodes. Full concurrency removes the chance to stop, a full error threshold never stops, and a longer timeout changes neither.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-patch-manager',
    3,
    'Patch Manager separates the rules (which patches are approved), the grouping (which nodes use which rules) and the operation (look or install).',
    [
      {
        key: 'scan-only',
        difficulty: 2,
        question:
          'A State Manager association runs the document below on all nodes every night. What is its effect?',
        code: plain(`Document:    AWS-RunPatchBaseline
Parameters:  Operation = Scan`),
        correct:
          'Missing patches are reported as compliance data, and nothing is installed or rebooted',
        wrong: [
          'Missing patches are installed, and the node is rebooted when a patch requires it',
          'Missing patches are downloaded to the node, ready for the next maintenance window',
          'Missing patches are added to the patch baseline as approved for the next run',
        ],
        why: '`AWS-RunPatchBaseline` with `Operation` set to `Scan` compares the node with its patch baseline and records which approved patches are missing; it installs nothing and never reboots. `Install` is the operation that installs missing approved patches and, by default, reboots if needed. Neither operation changes the baseline.',
      },
      {
        key: 'patch-group',
        question:
          'An account has the baselines and nodes below, all Amazon Linux 2023. Which baseline is used when node C is patched?',
        code: plain(`Patch baselines (Amazon Linux 2023)
  AWS-AmazonLinux2023DefaultPatchBaseline     default baseline
  al2023-web-strict                           registered for patch group "web"
  al2023-db-slow                              registered for patch group "db"

Node A   tag  Patch Group = web
Node B   tag  Patch Group = db
Node C   no Patch Group tag`),
        correct: 'The default baseline for its operating system',
        wrong: [
          'The baseline `al2023-web-strict`, because it was registered first',
          'Both custom baselines, with a patch rejected by either one left out',
          'No baseline, so the patch operation fails for node C',
        ],
        why: 'A node joins a patch group through its `Patch Group` (or `PatchGroup`) tag, and a patch group has one registered baseline per operating system. A node that is in no patch group is patched with the default baseline for its operating system. A node never combines baselines, and the missing tag is not an error.',
      },
      {
        key: 'no-reboot',
        difficulty: 4,
        question:
          'After a patch window the compliance report shows the nodes below as noncompliant, although the install runs ended successfully. Given the parameters of the run, what is the cause and the remedy?',
        code: plain(`Document:    AWS-RunPatchBaseline
Parameters:  Operation = Install, RebootOption = NoReboot

Node i-0c2f4e6a8b0d1f357
  kernel            InstalledPendingReboot
  openssl-libs      InstalledPendingReboot
  Compliance:       NON_COMPLIANT`),
        correct:
          'The patches wait for a restart; reboot the nodes in a suitable window and scan again',
        wrong: [
          'The patches were rejected by the baseline; approve them and run the install again',
          'The patches were only downloaded; change the operation to `Scan` to apply them',
          'The patches need a newer SSM Agent; update the agent and run the install again',
        ],
        why: 'With `RebootOption` set to `NoReboot`, patches are installed but the node is not restarted, so patches that need a restart are reported as `InstalledPendingReboot` and the node counts as noncompliant until it has been rebooted and scanned. The default, `RebootIfNeeded`, would have restarted it. Rejected patches would not be installed at all, and `Scan` installs nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-scheduling-tools',
    2,
    'One feature keeps nodes in a defined state over time; the other opens a time slot in which disruptive tasks may run.',
    [
      {
        key: 'maintenance-window',
        difficulty: 1,
        question:
          'Patching and a cleanup runbook may run on the database nodes only on Sundays between 02:00 and 05:00. Which Systems Manager feature defines that time slot and the tasks that run in it?',
        correct: 'A maintenance window with registered targets and tasks',
        wrong: [
          'A patch baseline with an approval delay of seven days',
          'A Parameter Store parameter that holds the schedule',
          'An OpsItem that is assigned to the database team',
        ],
        why: 'A maintenance window has a schedule, a duration, registered targets and registered tasks, which can be Run Command, Automation, Lambda or Step Functions tasks. It is the feature for running disruptive work only at agreed times. A patch baseline decides which patches are approved, not when they are installed, and parameters or OpsItems run nothing.',
      },
      {
        key: 'state-manager',
        difficulty: 3,
        question:
          'A monitoring agent must be installed and configured on every instance tagged `Env=prod`. Instances that join later must get it too, and a configuration that someone changed by hand must be put right again within a day. Which approach fits?',
        correct:
          'A State Manager association of the document with the tag as target and a daily schedule',
        wrong: [
          'A Run Command invocation of the document against the tag, sent once after each release',
          'An Inventory association with the tag as target that lists the agent as installed software',
          'A Session Manager preference that runs the document at the start of every session',
        ],
        why: 'A State Manager association binds a document to targets and a schedule: it runs when it is created and again at each interval, so matching nodes are brought to the defined state and brought back to it after manual changes. Run Command acts once on the nodes that exist at that moment. Inventory only reports what is installed, and session preferences affect interactive sessions only.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-session-manager',
    3,
    'Separate two records: that a session was started, and what was typed in it. Each is kept in a different place.',
    [
      {
        key: 'no-bastion',
        difficulty: 2,
        question:
          'A security review demands that port 22 be closed on all instances and that the bastion host be removed. Administrators still need an interactive shell on instances in private subnets. Which feature provides it?',
        correct: 'Session Manager, which needs no inbound port and no bastion host',
        wrong: [
          'Run Command, which opens a shell when a document is sent',
          'EC2 Instance Connect, which works once port 22 is closed',
          'OpsCenter, which starts a shell from an operational item',
        ],
        why: 'Session Manager opens a shell through the outbound connection that SSM Agent keeps to Systems Manager, so no inbound port, bastion host or SSH key is required, and access is granted with IAM policies. Run Command is not interactive, OpsCenter tracks operational work items, and EC2 Instance Connect is still an SSH connection to port 22.',
      },
      {
        key: 'session-content',
        difficulty: 4,
        question:
          'An auditor asks which commands an administrator typed in a session last Tuesday. The team finds only the record below. What should be configured so that this question can be answered in future?',
        code: json(`{
  "eventSource": "ssm.amazonaws.com",
  "eventName": "StartSession",
  "userIdentity": { "arn": "arn:aws:sts::${ACCOUNT}:assumed-role/ops-admin/dana" },
  "requestParameters": { "target": "i-0d1c2b3a4f5e67890" }
}`),
        correct:
          'Session logging to Amazon S3 or CloudWatch Logs in the Session Manager preferences',
        wrong: [
          'CloudTrail data events for Systems Manager, which include typed commands',
          'VPC Flow Logs for the subnet, which record the content of each session',
          'A CloudTrail Insights event selector for the `StartSession` API call',
        ],
        why: 'CloudTrail records the API calls of Session Manager, such as `StartSession`, with who started a session on which node, but not what happened inside it. Session activity is captured only when session logging to an S3 bucket or a CloudWatch Logs log group is configured in the preferences. Flow logs hold connection metadata, and no CloudTrail option adds the session content.',
      },
    ],
  ),
  ...selectFamily(
    'awso-operations-automation-session-manager-select',
    3,
    'Think about what a classic SSH setup needs on the network and on the administrator side, and which of those needs disappear.',
    [
      {
        key: 'benefits',
        question:
          'A team replaces SSH access through a bastion host with Session Manager. Which statements describe the new setup correctly?',
        right: [
          'The instances need no inbound rule for administrative access',
          'Who may start a session on which instance is decided by IAM policies',
        ],
        wrong: [
          'Each administrator still needs the SSH private key of the instance',
          'The instances need a public IP address so that the session can reach them',
          'CloudTrail stores every command typed in a session by default',
        ],
        why: 'The agent on the instance connects outward to Systems Manager, so nothing has to be opened inbound and no public address is needed when a NAT gateway or VPC endpoints exist. Access is an IAM permission, not possession of a key. CloudTrail records that a session was started; the content of a session is kept only when session logging is configured.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-parameter-store',
    3,
    'Check the type and the tier of the parameter, and what the caller must be allowed to do with the key behind it.',
    [
      {
        key: 'secure-string-ciphertext',
        difficulty: 2,
        question:
          'A deployment script reads a database password with the command below and then fails to log in. Given the output, what is wrong?',
        code: plain(`$ aws ssm get-parameter --name /billing/prod/db-password
{
  "Parameter": {
    "Name": "/billing/prod/db-password",
    "Type": "SecureString",
    "Value": "AQICAHhZ1q0Example...Vb3k=",
    "Version": 4
  }
}`),
        correct:
          'The value is still encrypted; the call needs `--with-decryption` and permission to use the key',
        wrong: [
          'The value is version 4, and a script can read only version 1 of a parameter',
          'The value is a `SecureString`, which can be read in the console but not by scripts',
          'The value is truncated, because standard parameters return 16 characters at most',
        ],
        why: 'A `SecureString` is stored encrypted with a KMS key. Without `--with-decryption` the API returns the ciphertext, which is what the script used as the password. With the flag, and with `kms:Decrypt` on the key for the caller, the plaintext is returned. Scripts can read any version, the latest by default, and values are not truncated.',
      },
      {
        key: 'tier',
        difficulty: 4,
        question:
          'Storing a 6 KB JSON document as a new parameter fails with the message that the value exceeds the size limit. The account uses the default tier setting, standard. Which statement about the fix is correct?',
        correct:
          'Create it in the advanced tier, which is charged for and cannot be changed back to standard',
        wrong: [
          'Create it as a `StringList`, which splits the value over several standard parameters',
          'Create it as a `SecureString`, which compresses the value below the standard limit',
          'Create it in the advanced tier, which is free and can be changed back at any time',
        ],
        why: 'A standard parameter holds a value of up to 4 KB; the advanced tier allows 8 KB and adds parameter policies. Advanced parameters incur a charge, and an advanced parameter cannot be converted to standard later. The parameter type does not change the size limit: a `StringList` is one comma-separated value, and encryption does not compress.',
      },
    ],
  ),
  ...selectFamily(
    'awso-operations-automation-parameter-store-select',
    3,
    'Compare the two stores on what happens to a value over time and on how values are organized and protected.',
    [
      {
        key: 'store-facts',
        question:
          'A team decides where to keep configuration values and credentials. Which statements about Parameter Store and Secrets Manager are true?',
        right: [
          'Secrets Manager can rotate a database credential automatically; Parameter Store cannot',
          'Parameters named with paths such as `/shop/prod/...` can be read together by path',
        ],
        wrong: [
          'A `SecureString` parameter is stored in plain text and encrypted only in transit',
          'A `StringList` parameter holds several values that each have their own version',
          'A standard parameter can hold a value of up to 8 KB without a charge',
        ],
        why: 'Automatic rotation is a feature of Secrets Manager; Parameter Store stores values and can only notify about parameters that have not changed. Hierarchical names let a caller fetch everything under a path in one request. A `SecureString` is encrypted at rest with a KMS key, a `StringList` is a single comma-separated value with one version history, and the standard tier is limited to 4 KB.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-hybrid',
    2,
    'Servers outside AWS have no instance profile. Ask what takes its place when the agent registers.',
    [
      {
        key: 'activation',
        question:
          'Forty servers in a company data center should be patched and inventoried with Systems Manager, next to the EC2 fleet. What is needed to register them?',
        correct:
          'A hybrid activation, whose code and ID are used when SSM Agent is installed on each server',
        wrong: [
          'An instance profile, which is attached to each server through its hardware address',
          'An AWS Direct Connect link, because the agent cannot register over the internet',
          'An AMI import of each server, because only EC2 instances can be managed nodes',
        ],
        why: 'A hybrid activation provides an activation code and ID and names an IAM service role. Installing SSM Agent on a server with that code and ID registers it as a managed node, whose ID starts with `mi-`. Instance profiles exist only for EC2 instances, the agent needs outbound HTTPS and not a dedicated link, and servers do not have to become EC2 instances.',
      },
    ],
  ),
  ...selectFamily(
    'awso-operations-automation-capabilities-select',
    3,
    'Sort the Systems Manager tools by what they do with a node: read facts about it, track work about it, or change it.',
    [
      {
        key: 'inventory-opscenter',
        question:
          'An operations team reviews which Systems Manager tools to adopt. Which statements are true?',
        right: [
          'Inventory collects metadata from managed nodes, such as the installed applications',
          'OpsCenter gathers operational work items, which CloudWatch alarms can create',
        ],
        wrong: [
          'Inventory installs the applications that are missing from a managed node',
          'OpsCenter opens an interactive shell on the node named in a work item',
          'Patch Manager approves a patch as soon as Inventory has found it on a node',
        ],
        why: 'Inventory is read-only: it gathers metadata such as applications, network configuration and services, through an association, and can be synchronized to Amazon S3. OpsCenter is a place to view, investigate and resolve OpsItems, which can be created from alarms and events and linked to Automation runbooks. Installing software is the job of documents run by Run Command or State Manager, and approvals come from patch baselines.',
      },
    ],
  ),
  ...selectFamily(
    'awso-operations-automation-s3-destinations-select',
    2,
    'Amazon S3 can notify only a short list of services directly. Everything else is reached through one of them.',
    [
      {
        key: 'direct-destinations',
        question:
          'An operator configures Amazon S3 Event Notifications for object uploads. Which of these can be configured as a destination on the bucket?',
        right: ['A standard Amazon SQS queue', 'An AWS Lambda function'],
        wrong: [
          'An Amazon SQS FIFO queue',
          'An AWS Step Functions state machine',
          'A Systems Manager Automation runbook',
        ],
        why: 'S3 Event Notifications can be delivered to Amazon SNS topics, standard Amazon SQS queues, Lambda functions and Amazon EventBridge. FIFO queues are not supported as a destination. A state machine or a runbook is started indirectly, for example by an EventBridge rule that matches the S3 event or by a Lambda function.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-s3-notification-permissions',
    3,
    'Amazon S3 is the caller here. Ask which policy on the destination, or on the key that protects it, has to name the S3 service.',
    [
      {
        key: 'queue-policy',
        question:
          'Saving the notification configuration below is rejected with a message that the destination configuration could not be validated. The queue exists in the same account and Region. Given its policy, what is missing?',
        code: json(`{
  "QueueConfigurations": [
    {
      "QueueArn": "arn:aws:sqs:us-east-2:${ACCOUNT}:scan-uploads",
      "Events": ["s3:ObjectCreated:*"]
    }
  ],
  "_queuePolicyOfScanUploads": {
    "Statement": [
      {
        "Effect": "Allow",
        "Principal": { "AWS": "arn:aws:iam::${ACCOUNT}:role/scanner" },
        "Action": ["sqs:ReceiveMessage", "sqs:DeleteMessage"]
      }
    ]
  }
}`),
        correct:
          'A queue policy statement that lets `s3.amazonaws.com` send messages from this bucket',
        wrong: [
          'A bucket policy statement that lets the queue read the uploaded objects',
          'An IAM role for the bucket that Amazon S3 assumes to call Amazon SQS',
          'A queue policy statement that lets the scanner role send messages',
        ],
        why: 'Amazon S3 publishes the notification itself, as the service principal `s3.amazonaws.com`, and checks when the configuration is saved that it may do so. The queue policy must allow `SQS:SendMessage` for that principal, ideally limited with `aws:SourceArn` and `aws:SourceAccount` to the bucket and account. S3 does not assume a role for notifications, and the consumer role only receives.',
      },
      {
        key: 'encrypted-queue',
        difficulty: 4,
        question:
          'Notifications to a queue worked until the queue was encrypted with a customer managed KMS key. The queue policy still allows `s3.amazonaws.com` to send messages, yet no new messages arrive. Given the key policy below, what is the fix?',
        code: json(`{
  "Statement": [
    {
      "Sid": "KeyAdministration",
      "Effect": "Allow",
      "Principal": { "AWS": "arn:aws:iam::${ACCOUNT}:root" },
      "Action": "kms:*",
      "Resource": "*"
    }
  ]
}`),
        correct:
          'Allow `s3.amazonaws.com` to use `kms:GenerateDataKey` and `kms:Decrypt` in the key policy',
        wrong: [
          'Allow `sqs.amazonaws.com` to use `kms:CreateGrant` in the bucket policy',
          'Allow the consumers of the queue to use `kms:Encrypt` in their IAM policies',
          'Allow `s3.amazonaws.com` to use `sqs:ReceiveMessage` in the queue policy',
        ],
        why: 'To put a message on an encrypted queue, the sender must be able to obtain a data key. For S3 notifications the key policy of the customer managed key must therefore allow the S3 service principal `kms:GenerateDataKey` and `kms:Decrypt`. A bucket policy cannot grant key usage, consumers need to decrypt rather than encrypt, and receiving messages is not what S3 does.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-eventbridge',
    3,
    'Follow the event: was it matched, was the target called, and did the target accept the call? Each step has its own permission or setting.',
    [
      {
        key: 'scheduler-time-zone',
        question:
          'A report function must run at 07:30 local time in Berlin on weekdays, in summer and in winter, without anyone editing the schedule twice a year. Which setup fits?',
        correct:
          'An EventBridge Scheduler schedule with a cron expression and the time zone `Europe/Berlin`',
        wrong: [
          'An EventBridge scheduled rule on the default event bus with a cron expression for 07:30',
          'An S3 Event Notification on a bucket that receives a marker object every morning',
          'A maintenance window in Systems Manager with a rate expression of 24 hours',
        ],
        why: 'EventBridge Scheduler supports cron and one-time schedules in a named time zone and follows its daylight saving changes. Scheduled rules of EventBridge are evaluated in UTC only, so 07:30 local time would drift by an hour twice a year. An S3 notification needs someone to create the object, and a rate of 24 hours is not tied to weekdays or to local time.',
      },
      {
        key: 'failed-invocations',
        difficulty: 4,
        question:
          'A rule created with the CLI should invoke a Lambda function when an instance stops. Instances stop, but the function has no invocations and no log streams. Given the evidence, what is missing?',
        code: plain(`Rule "on-instance-stopped" (default bus)   state: ENABLED
  pattern: {"source":["aws.ec2"],
            "detail-type":["EC2 Instance State-change Notification"],
            "detail":{"state":["stopped"]}}
  target:  arn:aws:lambda:eu-west-1:${ACCOUNT}:function:tag-stopped   (no role)

CloudWatch metrics for the rule, last hour
  MatchedEvents       7
  FailedInvocations   7

$ aws lambda get-policy --function-name tag-stopped
An error occurred (ResourceNotFoundException): The resource you requested does not exist.`),
        correct:
          'A resource-based policy on the function that lets `events.amazonaws.com` invoke it for this rule',
        wrong: [
          'A change of the event pattern, because it does not match the stop events',
          'An execution role for the function that allows `events:PutEvents`',
          'A dead-letter queue on the function, because the events arrive too fast',
        ],
        why: 'The metrics show that events matched the rule and that every attempt to call the target failed. For a Lambda target without a role, EventBridge relies on the resource-based policy of the function, and the function has none. The console adds that permission automatically; the CLI needs `aws lambda add-permission` with the principal `events.amazonaws.com` and the rule ARN as source. The execution role governs what the function may do, not who may invoke it.',
      },
      {
        key: 'scheduler-role-trust',
        difficulty: 5,
        question:
          'A schedule in EventBridge Scheduler should invoke a Lambda function every 15 minutes, but the function never runs. Given the configuration below, what must be changed?',
        code: json(`{
  "Schedule": {
    "ScheduleExpression": "rate(15 minutes)",
    "State": "ENABLED",
    "Target": {
      "Arn": "arn:aws:lambda:us-west-2:${ACCOUNT}:function:sweep-temp",
      "RoleArn": "arn:aws:iam::${ACCOUNT}:role/sweep-schedule"
    }
  },
  "RoleSweepSchedule": {
    "PermissionsPolicy": {
      "Effect": "Allow",
      "Action": "lambda:InvokeFunction",
      "Resource": "arn:aws:lambda:us-west-2:${ACCOUNT}:function:sweep-temp"
    },
    "TrustPolicy": {
      "Effect": "Allow",
      "Principal": { "Service": "events.amazonaws.com" },
      "Action": "sts:AssumeRole"
    }
  }
}`),
        correct:
          'The trust policy of the role must name `scheduler.amazonaws.com` as the service principal',
        wrong: [
          'The function needs a resource-based policy for `events.amazonaws.com` and this schedule',
          'The permissions policy of the role must allow `scheduler:CreateSchedule` on the function',
          'The schedule expression must be a cron expression, because rates start at one hour',
        ],
        why: 'EventBridge Scheduler invokes its target by assuming the execution role named in the schedule. The role allows the invocation, but only `events.amazonaws.com`, the principal of EventBridge rules, may assume it; Scheduler uses `scheduler.amazonaws.com`. A resource-based policy for the rules principal belongs to rule targets, not schedules, and a rate of 15 minutes is a valid expression.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-lambda-glue',
    3,
    'An event-driven function can be called more than once for one event. Read the log to see how the invocation ended, then ask what a repeat would do.',
    [
      {
        key: 'timeout',
        difficulty: 2,
        question:
          'A function that copies each uploaded object to a second bucket works for small files and fails for large ones. Given the log line below, which setting should be changed?',
        code: plain(`START RequestId: 7c1e5d0a-93b2-4f6e-a8d1-2b3c4d5e6f70
... copying s3://intake-raw/scans/batch-0042.tar (1.8 GB)
END RequestId: 7c1e5d0a-93b2-4f6e-a8d1-2b3c4d5e6f70
REPORT ... Duration: 3000.00 ms  Billed Duration: 3000 ms  Memory Size: 512 MB  Max Memory Used: 141 MB
Task timed out after 3.00 seconds`),
        correct: 'The timeout of the function, which is still at its default of 3 seconds',
        wrong: [
          'The memory of the function, which is exhausted by the large object',
          'The reserved concurrency of the function, which throttles large objects',
          'The retry attempts of the function, which are used up after 3 seconds',
        ],
        why: 'The log says the task timed out after 3 seconds, which is the default timeout of a new function; a large copy needs longer, so the timeout must be raised. Memory use is far below the configured size, throttling would prevent the invocation from starting at all, and retries concern what happens after a failed asynchronous invocation, not its duration.',
      },
      {
        key: 'idempotent',
        difficulty: 5,
        question:
          'An S3 Event Notification invokes a function that inserts one row per uploaded invoice. Some invoices now appear twice. The log shows the pattern below for each duplicate. Which change removes duplicates without losing invoices?',
        code: plain(`10:14:02  START RequestId: 4b9d...   key=invoices/2026/12/inv-88213.pdf
10:14:31  row inserted
10:14:32  Task timed out after 30.00 seconds
10:15:33  START RequestId: 4b9d...   key=invoices/2026/12/inv-88213.pdf   (same request ID)
10:15:41  row inserted
10:15:41  END`),
        correct:
          'Make the insert idempotent, for example a conditional write keyed on the object key and version',
        wrong: [
          'Set the retry attempts of the asynchronous invocation to 0',
          'Send the notifications to an Amazon SQS FIFO queue first',
          'Raise the timeout to 60 seconds and leave the code unchanged',
        ],
        why: 'Amazon S3 invokes the function asynchronously, and Lambda retries an invocation that ends in an error, here a timeout that struck after the row was written. Because events are delivered at least once and retried, the function must tolerate repeats: a write that does nothing when the row already exists. No retries would lose invoices on real failures, S3 cannot notify a FIFO queue, and a longer timeout removes this trigger but not other repeats.',
      },
    ],
  ),
  ...selectFamily(
    'awso-operations-automation-lambda-failure-select',
    4,
    'After the last retry Lambda gives up on an asynchronous event. Which settings give the event somewhere to go?',
    [
      {
        key: 'keep-failed-events',
        question:
          'An EventBridge rule invokes a function that sometimes fails for all of its attempts, after which the event is gone. The team wants every event that could not be processed to be kept for inspection. Which settings achieve that?',
        code: plain(`Function "quarantine-volume"   asynchronous invocation
  Retry attempts:        2
  Maximum event age:     6 hours
  On-failure destination: none
  Dead-letter queue:      none`),
        right: [
          'An on-failure destination, such as a standard Amazon SQS queue',
          'A dead-letter queue on the function, such as a standard Amazon SQS queue',
        ],
        wrong: [
          'Reserved concurrency for the function, which stores events that fail',
          'A higher memory setting for the function, which adds retry attempts',
          'An alias for the function, which keeps failed events with the version',
        ],
        why: 'For asynchronous invocations Lambda retries a failed event, twice by default, and then discards it unless it has somewhere to send it. An on-failure destination (a queue, a topic, a function, an event bus or a bucket) or a dead-letter queue (a standard queue or topic) receives such events. Concurrency, memory and aliases do not retain events.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-operations-automation-ops-agent',
    1,
    'One of these services is an AI agent that works on incidents; the others each perform one fixed kind of check or change.',
    [
      {
        key: 'recognize',
        question:
          'A team wants an AI-based service that starts investigating as soon as an alarm or ticket arrives, correlates telemetry, code and deployment data to find a root cause, and proposes mitigation steps. Which AWS service is described?',
        correct: 'AWS DevOps Agent, which is now named AWS Ops Agent',
        wrong: [
          'Amazon Inspector, which scans workloads for vulnerabilities',
          'AWS Config, which records and evaluates resource configurations',
          'Systems Manager Patch Manager, which installs approved patches',
        ],
        why: 'AWS DevOps Agent, renamed AWS Ops Agent in December 2026, is an AI agent that investigates incidents automatically when an alert or ticket comes in, correlating telemetry, code and deployments, and that suggests mitigations and preventive improvements. Amazon Inspector finds vulnerabilities, AWS Config tracks configuration and compliance, and Patch Manager patches nodes; none of them investigates incidents.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const deploymentQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awso-images-provisioning': imagesProvisioning,
  'awso-cloudformation': cloudformation,
  'awso-deployment-strategies': deploymentStrategies,
  'awso-operations-automation': operationsAutomation,
};
