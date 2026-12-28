import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * The core workflow (init, validate, plan, apply, destroy, fmt) and the
 * commands that bring existing objects into state and read state back
 * (import, state list/show, show, output, TF_LOG). Artifacts are
 * configuration, commands and their output shown as text; nothing is run, so
 * every key is reviewed by hand against the Terraform 1.12 documentation.
 */

const workflow: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-workflow-core-steps',
    1,
    'The core workflow has three stages: author the configuration, preview the changes, carry them out.',
    [
      {
        key: 'preview-stage',
        question:
          'A developer ran the commands below in a new project. Which of them is the stage of the core workflow that previews changes without making any?',
        code: plain(`$ terraform init
$ terraform fmt
$ terraform plan
$ terraform apply`),
        correct: '`terraform plan`, which shows what would change and changes nothing',
        wrong: [
          '`terraform init`, which lists the resources that will be created later',
          '`terraform fmt`, which reports the differences from real infrastructure',
          '`terraform apply`, which only prints a preview until it is run twice',
        ],
        why: 'Write, plan, apply: `terraform plan` is the preview stage. It compares the configuration with the state and with the real objects and prints the proposed actions, but carries none of them out. `terraform init` prepares the working directory, `terraform fmt` only rewrites the layout of files, and `terraform apply` is the stage that makes changes.',
      },
      {
        key: 'team-review',
        difficulty: 2,
        question:
          'A team keeps its configuration in Git. The note below describes how a change reaches production. Which stage of the core workflow gives reviewers the evidence they need in step 2?',
        code: plain(`1. Edit *.tf files on a branch and open a pull request.
2. Reviewers read what the change would do to real infrastructure.
3. After the merge, the change is carried out against production.`),
        correct: 'Plan: the plan output for the branch is attached to the pull request',
        wrong: [
          'Write: the diff of the `.tf` files already shows every real effect',
          'Apply: the change is applied first and reviewed in the pull request after',
          'Init: the list of installed providers shows what the change will do',
        ],
        why: 'In a team, the plan is the review point: its output shows which real objects would be created, changed or destroyed, which a diff of the files alone cannot show (a one-line edit may force a replacement). Applying before review defeats the review, and `terraform init` only installs providers and modules and configures the backend.',
      },
    ],
  ),
  ...selectFamily(
    'tf-workflow-init-does',
    2,
    'Initialization prepares the working directory. Ask which of the statements describe preparing, and which describe changing infrastructure.',
    [
      {
        key: 'first-init',
        question:
          'The output below is from the first `terraform init` in a directory that uses the default local backend. Which statements describe what this command did?',
        code: plain(`$ terraform init
Initializing the backend...
Initializing provider plugins...
- Finding hashicorp/random versions matching "~> 3.6"...
- Installing hashicorp/random v3.7.2...
- Installed hashicorp/random v3.7.2 (signed by HashiCorp)
Terraform has created a lock file .terraform.lock.hcl to record the provider
selections it made above.

Terraform has been successfully initialized!`),
        right: [
          'It downloaded the `random` provider plugin into the `.terraform` directory',
          'It recorded the selected provider version in `.terraform.lock.hcl`',
        ],
        wrong: [
          'It created the resources declared in the configuration',
          'It compared the configuration with the real infrastructure',
          'It wrote the planned changes to a file for a later apply',
          'It deleted the state that earlier runs had recorded',
        ],
        why: '`terraform init` prepares a working directory: it initializes the backend, installs the modules the configuration calls and the providers it needs (into `.terraform`), and records the provider selections in the dependency lock file. It creates no infrastructure and makes no plan, and it never deletes existing configuration or state.',
      },
      {
        key: 'directory-contents',
        difficulty: 3,
        question:
          'After `terraform init`, a project directory looks as shown. Which statements about these files and directories are correct?',
        code: plain(`$ ls -a
.  ..  .terraform  .terraform.lock.hcl  main.tf  variables.tf

$ ls .terraform
modules  providers`),
        right: [
          '`.terraform.lock.hcl` belongs in version control so that everyone gets the same provider versions',
          '`.terraform` is a local cache that Terraform manages; it is not committed and can be rebuilt with `terraform init`',
        ],
        wrong: [
          '`.terraform.lock.hcl` records the version selected for every module the configuration calls',
          '`.terraform/providers` holds the infrastructure state of the default local backend',
          'Deleting `.terraform` destroys the infrastructure that the configuration manages',
          '`.terraform` must be committed so that colleagues can skip initialization',
        ],
        why: 'The lock file records provider selections (version, constraints, checksums) and is committed, so every later `terraform init` selects the same versions. It does not track modules. `.terraform` holds downloaded providers and modules; it is managed by Terraform, kept out of version control and recreated by `terraform init`. Removing it touches no real infrastructure.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-init-rerun',
    2,
    'What did the last edit add that has to be downloaded or configured before Terraform can use it?',
    [
      {
        key: 'new-module',
        question:
          'A directory was initialized last week. Today the block below was added to `main.tf`, and `terraform plan` now stops with an error saying that the module is not installed. What is the fix?',
        code: plain(`module "network" {
  source = "./modules/network"

  cidr_block = "10.20.0.0/16"
}`),
        correct: 'Run `terraform init` again, which installs the newly added module',
        wrong: [
          'Run `terraform validate`, which downloads the modules it checks',
          'Run `terraform apply`, which installs missing modules before planning',
          'Run `terraform fmt`, which registers new blocks in `.terraform`',
        ],
        why: 'Modules are installed by `terraform init` (even local ones are registered in `.terraform/modules`). After adding a `module` block, run `terraform init` again; it is safe to rerun and only installs what is new. `validate`, `plan` and `apply` all need an initialized directory and install nothing, and `fmt` only changes the layout of files.',
      },
      {
        key: 'rerun-is-safe',
        question:
          'A developer is unsure whether a cloned repository was already initialized and runs `terraform init` a second time, as shown. What is the effect of the second run?',
        code: plain(`$ terraform init
...
Terraform has been successfully initialized!
$ terraform init
Initializing the backend...
Initializing provider plugins...
- Reusing previous version of hashicorp/local from the dependency lock file
- Using previously-installed hashicorp/local v2.5.3

Terraform has been successfully initialized!`),
        correct:
          'Nothing harmful: it finds everything in place and changes no state or configuration',
        wrong: [
          'It resets the state, so the next plan proposes to create everything again',
          'It upgrades the provider to the newest release that exists',
          'It fails, because a directory can be initialized only once',
        ],
        why: '`terraform init` is safe to run any number of times. It brings the working directory up to date with the configuration and never deletes configuration or state. Without `-upgrade` it keeps the provider version recorded in the lock file, as the output shows, so nothing is upgraded.',
      },
    ],
  ),
  ...selectFamily(
    'tf-workflow-init-triggers',
    3,
    'Init deals with three things: providers, modules and the backend. Which edits touch one of them?',
    [
      {
        key: 'which-edits',
        question:
          'A working directory is initialized and its last apply succeeded. Which of these edits to the configuration require `terraform init` to be run again before the next plan?',
        code: plain(`A  Change an argument of an existing resource.
B  Add a provider that the configuration did not use before.
C  Add an output block that exposes an attribute of a resource.
D  Change the backend block to store state somewhere else.
E  Add a default value to an input variable.`),
        right: [
          'B, because the new provider plugin must be installed',
          'D, because the backend must be initialized again',
        ],
        wrong: [
          'A, because changed arguments are downloaded by init',
          'C, because outputs are registered in `.terraform`',
          'E, because variable defaults are stored in the lock file',
        ],
        why: 'Init is needed again when what it manages changes: a provider is added or its version constraint changes, a module is added or its source or version changes, or the `backend` (or `cloud`) block changes. Ordinary edits to resources, variables and outputs need only a new plan.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-init-upgrade',
    3,
    'The lock file remembers a selection. Ask what makes Terraform keep it and what tells Terraform to choose again.',
    [
      {
        key: 'locked-version',
        question:
          'A repository contains the two fragments below. Version 3.7.2 of the provider was released after the lock file was committed. A new colleague clones the repository and runs `terraform init`. Which version is installed?',
        code: plain(`# terraform.tf
terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}

# .terraform.lock.hcl
provider "registry.terraform.io/hashicorp/random" {
  version     = "3.6.0"
  constraints = "~> 3.6"
  hashes = [
    # ...
  ]
}`),
        correct: '3.6.0, the version recorded in the lock file',
        wrong: [
          '3.7.2, the newest version that the constraint allows',
          '3.6.x, the newest patch release of the locked minor version',
          'None: init stops until the lock file is deleted',
        ],
        why: 'When the lock file has an entry for a provider, `terraform init` selects that exact version again, even if a newer one matches the constraint. That is what makes runs repeatable across machines. Only `terraform init -upgrade` ignores the recorded selection and picks the newest version the constraint allows, updating the lock file.',
      },
      {
        key: 'constraint-changed',
        difficulty: 4,
        question:
          'The lock file records version 3.6.0 of a provider. A developer changes the constraint as shown, and `terraform init` now fails, reporting that the locked version does not match the configured constraint. Which command resolves this as the developer intends?',
        code: plain(`     random = {
       source  = "hashicorp/random"
-      version = "~> 3.6.0"
+      version = "~> 3.7"
     }`),
        correct: '`terraform init -upgrade`, which selects a new version and updates the lock file',
        wrong: [
          '`terraform init -reconfigure`, which discards the recorded provider selections',
          '`terraform init -migrate-state`, which moves the lock entry to the new version',
          '`terraform validate`, which rewrites the lock file to match the constraint',
        ],
        why: 'The locked 3.6.0 no longer satisfies `~> 3.7`, and plain init refuses to change a recorded selection. `-upgrade` tells init to ignore the lock file selections, choose the newest versions that satisfy the constraints and record them. `-reconfigure` and `-migrate-state` are about the backend, and `validate` never writes the lock file.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-init-backend-flags',
    4,
    'Two init options deal with a changed backend. One carries the existing state along, the other ignores it.',
    [
      {
        key: 'carry-state-over',
        question:
          'A project has used the local backend for months and its state describes real resources. The block below is now added so that the team shares the state. Which command initializes the new backend and copies the existing state into it?',
        code: plain(`terraform {
  backend "s3" {
    bucket = "acme-tfstate"
    key    = "billing/terraform.tfstate"
    region = "eu-west-1"
  }
}`),
        correct: '`terraform init -migrate-state`',
        wrong: [
          '`terraform init -reconfigure`',
          '`terraform init -upgrade`',
          '`terraform plan -refresh-only`',
        ],
        why: 'After a backend change, init must be told what to do with the existing state. `-migrate-state` copies it to the new backend (asking for confirmation). `-reconfigure` initializes the new backend while disregarding the existing configuration, so nothing is migrated. `-upgrade` concerns provider and module versions, and a refresh-only plan does not initialize anything.',
      },
      {
        key: 'ignore-old-state',
        difficulty: 5,
        question:
          'A developer experimented in a scratch copy of a project with a local backend and then pointed the `backend` block at the shared remote state, which already holds the real state of the project. The local scratch state must not be copied anywhere. The first attempt is shown. Which command should be run instead?',
        code: plain(`$ terraform init
Initializing the backend...
(error: the backend configuration changed; Terraform asks for
 "terraform init -migrate-state" or "terraform init -reconfigure")`),
        correct:
          '`terraform init -reconfigure`, which sets up the new backend and migrates nothing',
        wrong: [
          '`terraform init -migrate-state`, which keeps the remote state and drops the local one',
          '`terraform init -upgrade`, which replaces the backend settings with the new ones',
          '`terraform init -backend=false`, which switches to the remote state without copying',
        ],
        why: 'Both options accept the changed backend, but they differ on the old state. `-migrate-state` would offer to copy the scratch state into the shared backend, which is exactly what must not happen. `-reconfigure` disregards the previous backend configuration and its state. `-upgrade` is about dependencies, and `-backend=false` skips backend initialization altogether.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-validate-scope',
    2,
    'Validate looks only at the files in front of it. What can be known from the files alone?',
    [
      {
        key: 'success-means',
        difficulty: 1,
        question: 'What has been established when Terraform prints the message below?',
        code: plain(`$ terraform validate
Success! The configuration is valid.`),
        correct: 'The configuration is syntactically correct and internally consistent',
        wrong: [
          'The credentials of every provider were accepted by its API',
          'The real infrastructure matches what the state records',
          'An apply of this configuration will succeed without errors',
        ],
        why: '`terraform validate` checks the configuration files themselves: syntax, argument names and types, references to things that are declared. It does not contact provider APIs or read state, so it says nothing about credentials, drift or whether an apply will succeed. `terraform plan` is the command that checks a configuration against real infrastructure.',
      },
      {
        key: 'what-it-reports',
        difficulty: 3,
        question:
          'The configuration below has several problems. Which one does `terraform validate` report?',
        code: plain(`variable "instance_type" {
  type    = string
  default = "t3.micro"
}

resource "aws_instance" "web" {
  ami           = "ami-0123456789abcdef0" # this image was deleted last month
  instance_type = var.instance_typ
}`),
        correct: 'The reference to `var.instance_typ`, an input variable that is not declared',
        wrong: [
          'The image ID, which no longer exists in the cloud account',
          'The missing credentials for the account the instance belongs to',
          'The difference between this block and the instance that is running',
        ],
        why: 'A reference to an undeclared variable is an inconsistency inside the configuration, which is exactly what validate finds. Whether an image exists, whether credentials work and whether real infrastructure has drifted can only be learned from the provider API and the state, and validate uses neither.',
      },
      {
        key: 'ci-without-backend',
        difficulty: 4,
        question:
          'A pull request check should run `terraform validate` on a configuration with a remote backend. The check has no credentials for the backend, and its first version fails as shown. Which change makes the check work without giving it backend access?',
        code: plain(`$ terraform validate
(error: the working directory is not initialized: required providers
 are not installed; Terraform suggests running "terraform init")`),
        correct: 'Run `terraform init -backend=false` before `terraform validate`',
        wrong: [
          'Run `terraform validate -backend=false` so that validation skips the providers',
          'Run `terraform plan -refresh=false` before `terraform validate`',
          'Run `terraform init -reconfigure` before `terraform validate`',
        ],
        why: 'Validation needs an initialized working directory with the referenced providers and modules installed, but it does not use the backend. `terraform init -backend=false` installs them without touching the backend, so no backend credentials are needed. `validate` has no such option, a plan would itself need the backend, and `-reconfigure` still initializes the backend.',
      },
    ],
  ),
  ...selectFamily(
    'tf-workflow-validate-vs-plan',
    4,
    'One command reads only files; the other also reads the state and asks the providers about real objects.',
    [
      {
        key: 'compare',
        question:
          'A pipeline runs the two steps below on every pull request. Which statements about them are correct?',
        code: plain(`steps:
  - run: terraform validate
  - run: terraform plan -input=false -var-file=ci.tfvars`),
        right: [
          '`terraform validate` can pass without any value being given for required input variables',
          '`terraform plan` also checks the configuration, so an invalid configuration fails that step as well',
          '`terraform plan` reads the state and asks the providers about existing objects; `terraform validate` does neither',
        ],
        wrong: [
          '`terraform validate` reports resources that were changed outside Terraform',
          '`terraform validate` makes the plan step redundant when it succeeds',
          '`terraform plan` changes real infrastructure when it finds no errors',
        ],
        why: 'Validate checks the configuration regardless of variable values or existing state and contacts no remote service, so it cannot see drift and cannot replace a plan. A plan includes an implied validation, then refreshes the state from the providers and computes the difference. Neither step changes infrastructure.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-plan-symbols',
    2,
    'Each symbol in front of a resource is an action. Read the symbol, then the comment line above the block.',
    [
      {
        key: 'create',
        difficulty: 1,
        question: 'What will Terraform do with `random_pet.suffix` if this plan is applied?',
        code: plain(`  # random_pet.suffix will be created
  + resource "random_pet" "suffix" {
      + id        = (known after apply)
      + length    = 2
      + separator = "-"
    }`),
        correct: 'Create it: the object does not exist yet',
        wrong: [
          'Update it in place: two arguments are added to it',
          'Replace it: the old object is destroyed first',
          'Read it: the values are only looked up',
        ],
        why: 'A `+` in front of a resource means create, and the comment line says so in words. An in-place update is marked `~`, a replacement `-/+` (or `+/-`), a destroy `-`, and a data source that is read during apply `<=`.',
      },
      {
        key: 'update-in-place',
        question: 'What does this excerpt of a plan tell you about the instance?',
        code: plain(`  # aws_instance.web will be updated in-place
  ~ resource "aws_instance" "web" {
        id            = "i-0a1b2c3d4e5f67890"
      ~ instance_type = "t3.micro" -> "t3.small"
        # (30 unchanged attributes hidden)
    }

Plan: 0 to add, 1 to change, 0 to destroy.`),
        correct: 'The existing instance is kept and one attribute is changed on it',
        wrong: [
          'The instance is destroyed and a new one with a new ID is created',
          'A second instance is created next to the existing one',
          'Only the state is corrected; the real instance is not touched',
        ],
        why: '`~` on the resource line means update in place: the same object stays, and the attribute lines marked `~` show the old and new value around `->`. The summary counts it under "to change". A replacement would be marked `-/+` and counted as one to add and one to destroy.',
      },
      {
        key: 'replacement',
        difficulty: 3,
        question:
          'A one-line edit produced the plan below. What happens to the instance on apply, and why?',
        code: plain(`  # aws_instance.web must be replaced
-/+ resource "aws_instance" "web" {
      ~ ami           = "ami-0aa11bb22cc33dd44" -> "ami-0ee55ff66aa77bb88" # forces replacement
      ~ id            = "i-0a1b2c3d4e5f67890" -> (known after apply)
        instance_type = "t3.micro"
        # (28 unchanged attributes hidden)
    }

Plan: 1 to add, 0 to change, 1 to destroy.`),
        correct:
          'It is destroyed and then a new one is created, because `ami` cannot be changed on an existing object',
        wrong: [
          'It is updated in place, because only the lines marked `~` are sent to the provider',
          'A new one is created first and the old one destroyed after, because `-/+` lists the steps in reverse',
          'It is destroyed and not created again, because the summary counts one object to destroy',
        ],
        why: '`-/+` means destroy and then create a replacement. The attribute annotated `# forces replacement` is the reason: the provider cannot change it on an existing object. The new object gets a new `id`. Create-then-destroy is written `+/-` and happens only with `create_before_destroy`. The summary counts a replacement as one to add and one to destroy.',
      },
      {
        key: 'data-read',
        difficulty: 3,
        question:
          'A plan contains the block below in addition to several resources. What does the `<=` symbol say about it?',
        code: plain(`  # data.local_file.banner will be read during apply
  # (config refers to values not yet known)
 <= data "local_file" "banner" {
      + content  = (known after apply)
      + filename = (known after apply)
      + id       = (known after apply)
    }`),
        correct: 'A data source will be read during apply; nothing is created or changed by it',
        wrong: [
          'A resource will be imported into the state during apply',
          'A resource will be updated in place with values from a file',
          'A data source will be removed from the state during apply',
        ],
        why: '`<=` marks a read of a data source. Most data sources are read while planning; this one depends on a value that is not known until apply, so the read is postponed and shown in the plan. Reading creates and changes no infrastructure, and it is not counted in the summary line.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-plan-summary',
    4,
    'Count each action once, and remember that one of the symbols stands for two actions.',
    [
      {
        key: 'count-actions',
        question:
          'The resource lines of a plan are shown without their attributes. Which summary line does Terraform print at the end of this plan?',
        code: plain(`  + resource "random_pet" "suffix" {
  + resource "local_file" "motd" {
  ~ resource "aws_s3_bucket" "assets" {
-/+ resource "aws_instance" "web" {
  - resource "aws_instance" "legacy" {`),
        correct: '`Plan: 3 to add, 1 to change, 2 to destroy.`',
        wrong: [
          '`Plan: 2 to add, 2 to change, 1 to destroy.`',
          '`Plan: 2 to add, 1 to change, 1 to destroy.`',
          '`Plan: 3 to add, 2 to change, 2 to destroy.`',
        ],
        why: 'Two creates and the create half of the replacement make 3 to add. The in-place update is the only change. The destroy and the destroy half of the replacement make 2 to destroy. A replacement is never counted under "to change": it is one object destroyed and one created.',
      },
      {
        key: 'nothing-to-do',
        difficulty: 2,
        question:
          'Right after a successful apply, a developer runs `terraform plan` again without editing anything, and Terraform reports that there are no changes. What does that report mean?',
        code: plain(`$ terraform apply
...
Apply complete! Resources: 2 added, 0 changed, 0 destroyed.
$ terraform plan
(Terraform refreshes both resources and reports that no changes are needed)`),
        correct: 'The real objects already match the configuration, so there is nothing to apply',
        wrong: [
          'The configuration was not read, because no file changed since the last run',
          'The plan was skipped, because a plan can only follow `terraform init`',
          'The state is locked by the earlier apply, so nothing can be compared',
        ],
        why: 'Terraform is declarative: a plan is the difference between what the configuration asks for and what exists. After an apply with no further edits and no outside changes, that difference is empty. Terraform still read the configuration and refreshed the state to find that out.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-known-after-apply',
    2,
    'Some values are decided by the remote system at the moment an object is created.',
    [
      {
        key: 'computed-id',
        question: 'Why does the plan below show `(known after apply)` for two attributes?',
        code: plain(`  # aws_s3_bucket.assets will be created
  + resource "aws_s3_bucket" "assets" {
      + arn    = (known after apply)
      + bucket = "acme-assets-prod"
      + id     = (known after apply)
      + tags   = {
          + "team" = "web"
        }
    }`),
        correct:
          'Their values are produced when the object is created, so the plan cannot show them yet',
        wrong: [
          'Their values are sensitive, so the plan hides them from the terminal',
          'Their values are missing from the configuration, so the apply will fail',
          'Their values are unchanged, so the plan leaves them out for brevity',
        ],
        why: '`(known after apply)` marks an attribute whose value the provider learns only when the remote object exists, such as a generated ID. It is not an error. A sensitive value is printed as `(sensitive value)`, and unchanged attributes are summarized in a comment such as `# (3 unchanged attributes hidden)`.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-plan-out',
    3,
    'A plan printed on the screen is a preview. Ask what has to exist for the same actions to be carried out later.',
    [
      {
        key: 'apply-exactly',
        question:
          'A pipeline must apply exactly the actions that a reviewer approved, even if the configuration branch moves on in the meantime. Which pair of commands does that?',
        code: plain(`Option 1   terraform plan                 then   terraform apply
Option 2   terraform plan -out=tfplan     then   terraform apply tfplan
Option 3   terraform plan > plan.txt      then   terraform apply plan.txt
Option 4   terraform validate             then   terraform apply -auto-approve`),
        correct: 'Option 2: the saved plan file is what `terraform apply` executes',
        wrong: [
          'Option 1: `terraform apply` reuses the plan that was printed last',
          'Option 3: the redirected text is a plan that `terraform apply` can read',
          'Option 4: a valid configuration always produces the approved actions',
        ],
        why: '`terraform plan -out=FILE` saves the plan in a format that `terraform apply FILE` executes as is. A plan without `-out` is speculative: a later `terraform apply` computes a new plan from whatever the configuration and infrastructure are then. Redirected terminal output is only text, and validate produces no plan at all.',
      },
    ],
  ),
  ...selectFamily(
    'tf-workflow-plan-file',
    4,
    'A saved plan is a file with contents. Think about what must be inside it for an apply to work from it alone.',
    [
      {
        key: 'handling',
        question:
          'A job produces a plan file as shown. Which statements about the file `tfplan` are correct?',
        code: plain(`$ terraform plan -out=tfplan
...
Plan: 2 to add, 0 to change, 0 to destroy.

Saved the plan to: tfplan

To perform exactly these actions, run the following command to apply:
    terraform apply "tfplan"`),
        right: [
          'It can contain sensitive values in clear text, so it should not be committed to version control',
          '`terraform show tfplan` prints its contents in the same readable form as the plan output',
        ],
        wrong: [
          'It is a text file in the Terraform language that can be edited before it is applied',
          'It is valid only if its name ends in `.tf`, like the other configuration files',
          'Creating it already locked in the changes, so the two resources now exist',
          'It stays applicable however much the state changes after it was made',
        ],
        why: 'A plan file is an opaque file that includes the configuration, the planned actions and values from the state, possibly secrets in clear text: treat it as sensitive. `terraform show` (optionally with `-json`) displays it. It is not editable HCL, should not use a suffix such as `.tf` that Terraform would read as configuration, changes nothing by existing, and becomes unusable once the state it was made from has changed.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-plan-vars',
    2,
    'Root input variables can be given a value on the command line, one at a time or from a file.',
    [
      {
        key: 'single-value',
        question:
          'The variable below has no default. A developer wants to see a plan for three replicas once, without editing or adding any file. Which command does that?',
        code: plain(`variable "replica_count" {
  type        = number
  description = "How many copies of the service to run"
}`),
        correct: "`terraform plan -var 'replica_count=3'`",
        wrong: [
          '`terraform plan -target=var.replica_count=3`',
          '`terraform plan -replace=var.replica_count`',
          '`terraform plan -out=replica_count=3`',
        ],
        why: '`-var` sets one root module input variable for this run. `-var-file=FILE` does the same for many values kept in a `.tfvars` file. `-target` and `-replace` take resource addresses, not variables, and `-out` names the file in which the plan is saved.',
      },
      {
        key: 'values-file',
        difficulty: 3,
        question:
          'A project keeps the two files below. Neither name is loaded automatically. Which command plans with the staging values and never stops to ask a question in an unattended job?',
        code: plain(`# staging.tfvars
region        = "eu-central-1"
replica_count = 2

# production.tfvars
region        = "eu-west-1"
replica_count = 6`),
        correct: '`terraform plan -var-file=staging.tfvars -input=false`',
        wrong: [
          '`terraform plan -var=staging.tfvars -auto-approve`',
          '`terraform plan -out=staging.tfvars -input=false`',
          '`terraform plan -target=staging.tfvars -input=false`',
        ],
        why: '`-var-file` reads values for root variables from a `.tfvars` file. `-input=false` stops Terraform from prompting for a variable that has no value, so an unattended job fails instead of hanging. `-var` takes a single `NAME=VALUE`, `-out` would name the saved plan, `-target` takes a resource address, and plan has nothing to approve.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-plan-target',
    4,
    'Targeting narrows a plan to part of the configuration. What happens to everything outside that part?',
    [
      {
        key: 'what-is-planned',
        question:
          'A configuration manages forty resources, and several of them have pending changes. An engineer runs the command below during an incident. What does the resulting plan contain?',
        code: plain(`$ terraform plan -target=aws_instance.web`),
        correct:
          'Changes for `aws_instance.web` and for the resources it depends on; other pending changes are left out',
        wrong: [
          'Changes for all forty resources, with `aws_instance.web` planned first',
          'A forced replacement of `aws_instance.web`, whether or not it has changed',
          'Changes for every resource except `aws_instance.web`, which is protected',
        ],
        why: '`-target=ADDRESS` limits planning to the given resource and its dependencies. Everything else is ignored for this run, even if it has pending changes. It does not force a replacement (that is `-replace`), and it does not exclude or protect the named resource.',
      },
      {
        key: 'routine-use',
        difficulty: 5,
        question:
          'A team has made the script below its normal way of deploying, "to keep plans small". After a month, an untargeted plan shows many unexpected changes. What is the correct assessment?',
        code: plain(`#!/bin/sh
# deploy.sh <resource address>
terraform apply -target="$1" -auto-approve`),
        correct:
          'Targeting is for exceptional situations: each run skipped the other pending changes, so configuration and infrastructure drifted apart unnoticed',
        wrong: [
          'Targeting is the recommended way to work with large configurations: the unexpected changes come from the `-auto-approve` option',
          'Targeting corrupted the state: every targeted apply removes the resources it skipped from the state file',
          'Targeting is harmless here: an untargeted plan always shows these changes, because it never trusts earlier targeted runs',
        ],
        why: 'The documentation reserves `-target` for exceptional circumstances such as recovering from a mistake. A targeted run applies only part of the configuration, so the rest is never brought up to date and differences accumulate without anyone seeing them in a plan. It removes nothing from state. Large configurations are better split into smaller ones than routinely targeted.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-plan-replace',
    3,
    'One planning option asks for a new object although the configuration did not change.',
    [
      {
        key: 'as-requested',
        question:
          'The configuration has not changed since the last apply, but the virtual machine behind `aws_instance.worker` no longer responds. Which command produces a plan that destroys it and creates a fresh one?',
        code: plain(`$ terraform plan
(Terraform reports that no changes are needed)`),
        correct: '`terraform plan -replace=aws_instance.worker`',
        wrong: [
          '`terraform plan -target=aws_instance.worker`',
          '`terraform plan -refresh-only`',
          '`terraform plan -destroy`',
        ],
        why: '`-replace=ADDRESS` plans the replacement of one resource instance even though its configuration is unchanged; the plan marks it `-/+` and says it will be replaced as requested. `-target` only narrows the plan and would still find nothing to do, `-refresh-only` only updates the state, and `-destroy` plans to destroy everything.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-plan-modes',
    3,
    'Besides the normal mode there are two special planning modes. Each has one goal.',
    [
      {
        key: 'refresh-only',
        question:
          'Someone changed a tag on a bucket in the cloud console. An engineer runs the command below. What does this plan propose?',
        code: plain(`$ terraform plan -refresh-only`),
        correct:
          'Only to update the state (and outputs) to what really exists; no real object is changed',
        wrong: [
          'To change the bucket back to the tag that the configuration declares',
          'To destroy the bucket and create it again from the configuration',
          'To rewrite the configuration files so that they contain the new tag',
        ],
        why: 'A refresh-only plan has one goal: reconcile the state and the root output values with changes made outside Terraform. It proposes no changes to infrastructure. Reverting the tag is what a normal plan would propose, and Terraform never edits configuration files as part of a plan.',
      },
      {
        key: 'destroy-mode',
        difficulty: 2,
        question: 'What does the plan produced by this command describe?',
        code: plain(`$ terraform plan -destroy`),
        correct:
          'The destruction of every object the configuration manages, without carrying it out',
        wrong: [
          'The destruction of the objects that were removed from the configuration',
          'The removal of all resources from the state, leaving the real objects alone',
          'The immediate destruction of all objects, after a confirmation prompt',
        ],
        why: '`terraform plan -destroy` runs a plan in destroy mode: it shows what `terraform destroy` would remove, which is everything managed by this configuration, and executes nothing. Destroying only what was removed from the configuration is what a normal plan does, and forgetting objects without destroying them is a state operation, not a plan mode.',
      },
    ],
  ),
  ...selectFamily(
    'tf-workflow-plan-options-combined',
    5,
    'Sort the options into modes (what the plan is for) and options that adjust a plan. Modes exclude each other.',
    [
      {
        key: 'which-hold',
        question:
          'An engineer considers the four commands below. Which statements about them are correct?',
        code: plain(`1  terraform plan -refresh=false
2  terraform plan -destroy -refresh-only
3  terraform plan -replace=random_pet.suffix -out=tfplan
4  terraform plan -var-file=staging.tfvars -target=module.network`),
        right: [
          'Command 1 skips synchronizing the state with real objects, so it is faster but can miss changes made outside Terraform',
          'Command 2 is rejected, because the planning modes are mutually exclusive',
          'Command 3 saves a plan in which `random_pet.suffix` is replaced even if its configuration is unchanged',
        ],
        wrong: [
          'Command 1 produces a plan whose only goal is to update the state',
          'Command 4 sets the variable `module.network` from the file `staging.tfvars`',
          'Command 3 replaces the resource at once, because `-out` applies the plan',
        ],
        why: '`-refresh=false` disables the refresh that normally precedes planning; updating only the state is `-refresh-only`, a different thing. `-destroy` and `-refresh-only` are planning modes and cannot be combined. `-replace` and `-out` combine freely: the replacement is planned and saved, not applied. In command 4, `-target` narrows the plan to a module and `-var-file` supplies variable values.',
      },
    ],
  ),
  ...selectFamily(
    'tf-workflow-plan-steps',
    3,
    'A plan is computed from three inputs: the configuration, the state, and what the providers report about real objects.',
    [
      {
        key: 'default-steps',
        question:
          'The beginning of the output of a plain `terraform plan` is shown. Which statements describe what the command does by default?',
        code: plain(`$ terraform plan
random_pet.suffix: Refreshing state... [id=keen-otter]
local_file.motd: Refreshing state... [id=4f1c0e...]
...`),
        right: [
          'It reads the current settings of the existing real objects, so that it works from up-to-date information',
          'It compares the configuration with what exists and proposes the actions that would make them match',
        ],
        wrong: [
          'It carries out the proposed actions when all of them are in-place updates',
          'It saves the proposed actions to a file named `tfplan` unless told otherwise',
          'It installs providers that are missing from the `.terraform` directory',
          'It waits for the word `yes` before it prints the proposed actions',
        ],
        why: 'By default a plan refreshes: it reads the current state of existing remote objects, compares the configuration with the result and proposes create, update and destroy actions. It executes nothing and asks nothing. A plan is saved only with `-out`, and missing providers are installed by `terraform init`, not by plan.',
      },
    ],
  ),
  ...selectFamily(
    'tf-workflow-init-options',
    4,
    'Read each option by its name: what part of initialization does it adjust?',
    [
      {
        key: 'four-commands',
        question:
          'A runbook lists the four commands below. Which statements about them are correct?',
        code: plain(`1  terraform init -upgrade
2  terraform init -backend-config=prod.s3.tfbackend
3  terraform init -backend=false
4  terraform init -input=false`),
        right: [
          'Command 1 may change the provider versions recorded in `.terraform.lock.hcl`',
          'Command 2 supplies backend settings that were left out of the `backend` block',
          'Command 4 fails with an error instead of asking a question when input is needed',
        ],
        wrong: [
          'Command 1 upgrades the Terraform CLI itself to the newest release',
          'Command 2 copies the existing state into the backend named in the file',
          'Command 3 deletes the `backend` block from the configuration',
        ],
        why: '`-upgrade` lets init pick the newest provider and module versions that satisfy the constraints and update the lock file; it does not update Terraform. `-backend-config` completes a partial backend configuration from a file or key-value pairs; copying state is the job of `-migrate-state`. `-backend=false` skips backend initialization without editing anything, and `-input=false` disables prompts.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-workflow-detailed-exitcode',
    4,
    'With this option the exit status tells three outcomes apart instead of two.',
    [
      {
        key: 'status-two',
        question: 'A script runs the commands below. What does the printed number mean?',
        code: plain(`$ terraform plan -detailed-exitcode -out=tfplan > /dev/null
$ echo $?
2`),
        correct: 'The plan succeeded and contains changes to make',
        wrong: [
          'The plan failed with two errors in the configuration',
          'The plan succeeded and found nothing to change',
          'The plan was saved, but two resources could not be refreshed',
        ],
        why: 'With `-detailed-exitcode`, `terraform plan` exits with 0 when it succeeded with an empty diff, 1 on error and 2 when it succeeded with a non-empty diff. Without the option, a successful plan exits with 0 whether or not it contains changes.',
      },
      {
        key: 'script-branches',
        difficulty: 5,
        question:
          'A nightly job should apply only when there is something to apply, and must alert the team when planning itself fails. Which completion of the script is correct?',
        code: plain(`terraform plan -detailed-exitcode -input=false -out=tfplan
status=$?
if   [ "$status" -eq A ]; then echo "nothing to do"
elif [ "$status" -eq B ]; then terraform apply tfplan
else  notify_team "plan failed"
fi`),
        correct: 'A is 0 and B is 2',
        wrong: ['A is 2 and B is 0', 'A is 0 and B is 1', 'A is 1 and B is 2'],
        why: 'Exit status 0 means success with no changes, 2 means success with changes, and 1 means an error. So "nothing to do" belongs to 0, the apply of the saved plan to 2, and the remaining case, 1, reaches the alert. Applying on 1 would try to apply after a failed plan.',
      },
    ],
  ),
];

const applyDestroy: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-apply-destroy-apply-default',
    1,
    'Apply without a plan file does two things in a row, with a question in between.',
    [
      {
        key: 'plan-then-ask',
        question:
          'A developer runs `terraform apply` with no other arguments in an initialized directory. What does Terraform do first?',
        code: plain(`$ terraform apply`),
        correct: 'It creates a new plan, shows it and waits for approval before changing anything',
        wrong: [
          'It carries out the plan that `terraform plan` printed most recently',
          'It changes the infrastructure at once and prints a summary afterwards',
          'It stops with an error, because apply always needs a saved plan file',
        ],
        why: 'Without a plan file, `terraform apply` works in automatic plan mode: it makes a plan exactly as `terraform plan` would, prints it and asks for approval. A plan printed earlier is not reused; only a plan saved with `-out` and passed to apply is executed as is.',
      },
      {
        key: 'only-yes',
        difficulty: 2,
        question: 'A developer answers the prompt below as shown. What happens next?',
        code: plain(`Plan: 1 to add, 0 to change, 0 to destroy.

Do you want to perform these actions?
  Terraform will perform the actions described above.
  Only 'yes' will be accepted to approve.

  Enter a value: y`),
        correct: 'The apply is cancelled and nothing is changed',
        wrong: [
          'The plan is applied, because `y` is short for yes',
          'The plan is saved to a file for a later apply',
          'The prompt is repeated until a valid answer is given',
        ],
        why: 'The prompt says it literally: only the word `yes` approves. Any other answer, including `y`, cancels the apply without changing infrastructure or state. Nothing is saved; to keep a plan for later it must be created with `terraform plan -out=FILE`.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-auto-approve',
    2,
    'Ask who answers the approval prompt when no person is at the terminal.',
    [
      {
        key: 'skips-prompt',
        question: 'What is different about this command compared with a plain `terraform apply`?',
        code: plain(`$ terraform apply -auto-approve`),
        correct: 'It still makes a plan, but applies it without asking for approval',
        wrong: [
          'It skips planning and applies the configuration blindly',
          'It approves only changes that create or update, never a destroy',
          'It answers the prompts for missing input variables with defaults',
        ],
        why: '`-auto-approve` removes the interactive approval step and nothing else: a plan is still computed and printed, then applied immediately, destroys included. That is why it suits only workflows where nobody can change the infrastructure or configuration unnoticed between review and apply. It supplies no variable values.',
      },
      {
        key: 'unattended-job',
        difficulty: 4,
        question:
          'A deployment job runs the command below and fails every time at the approval step, although the plan itself is computed correctly. The team wants the job to apply only what a person reviewed. Which change fits best?',
        code: plain(`$ terraform apply -input=false`),
        correct:
          'Save the reviewed plan with `terraform plan -out=tfplan` and run `terraform apply -input=false tfplan`',
        wrong: [
          'Remove `-input=false`, so that the job can answer the approval prompt itself',
          'Add `-auto-approve`, so that the job applies whatever the plan is at that moment',
          'Add `-lock=false`, so that the approval prompt is not blocked by the state lock',
        ],
        why: 'With `-input=false` Terraform cannot ask for approval, so it does not apply. Applying a saved plan needs no approval, because handing over the plan file is the approval, and it executes exactly what was reviewed. `-auto-approve` would also get past the prompt, but it applies a fresh, unreviewed plan. A job has no terminal to answer a prompt, and locking is unrelated.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-saved-plan',
    3,
    'A plan file is both the description of the actions and the approval to carry them out.',
    [
      {
        key: 'no-prompt',
        question:
          'The plan file was created an hour ago and nothing has changed since. What does the second command do?',
        code: plain(`$ terraform plan -out=release.tfplan
...
Plan: 3 to add, 1 to change, 0 to destroy.
$ terraform apply release.tfplan`),
        correct: 'It carries out the saved actions immediately, without asking for approval',
        wrong: [
          'It computes a new plan and asks for approval if that plan differs',
          'It shows the saved plan again and waits for the word `yes`',
          'It applies only the three additions; changes need `-auto-approve`',
        ],
        why: 'When `terraform apply` is given a saved plan file, it performs exactly the actions in it and does not prompt: passing the file counts as approval. It does not plan again. `-auto-approve` has no meaning here, because there is no prompt to skip.',
      },
    ],
  ),
  ...selectFamily(
    'tf-apply-destroy-saved-plan-rules',
    4,
    'Everything that influences a plan was decided when the plan was made. What is left for apply to decide?',
    [
      {
        key: 'what-holds',
        question:
          'A release process creates `tfplan` in one job and applies it in another, as shown. Which statements about the second job are correct?',
        code: plain(`# job 1
terraform plan -var-file=prod.tfvars -out=tfplan

# job 2
terraform apply tfplan`),
        right: [
          'It needs no approval prompt and no `-auto-approve`: the plan file itself is the approval',
          'It cannot add planning options such as `-var` or `-replace`: they were fixed when the plan was made',
        ],
        wrong: [
          'It must repeat `-var-file=prod.tfvars`, or the variables fall back to their defaults',
          'It plans again and applies only the actions that both plans have in common',
          'It keeps working after the state was changed by another apply in between',
          'It can add `-destroy` to turn the saved plan into a destroy plan',
        ],
        why: 'A saved plan contains the variable values and planning options it was made with, so applying it accepts no further planning modes or options and does not plan again. It also does not prompt. If the state has changed since the plan was created, the plan no longer applies and Terraform refuses it.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-stale-plan',
    5,
    'A plan was computed against one particular version of the state. Is that still the current one?',
    [
      {
        key: 'state-moved-on',
        question:
          'Two engineers work on the same configuration and shared state. The timeline shows what happened. What is the result of the last step?',
        code: plain(`Mon 10:00  Ana    terraform plan -out=ana.tfplan     (adds a bucket)
Mon 14:00  Ben    terraform apply                    (resizes an instance, approved)
Tue 09:00  Ana    terraform apply ana.tfplan`),
        correct:
          'Terraform rejects the plan as out of date; Ana has to create and review a new plan',
        wrong: [
          'Terraform applies the plan and silently reverts the resize, because the plan is older',
          'Terraform applies only the bucket and asks for approval because of the changed instance',
          'Terraform merges both changes into one plan and applies the result without a prompt',
        ],
        why: 'A saved plan is tied to the state it was computed from. Another apply changed that state, so the saved plan can no longer be applied and Terraform reports an error instead of acting on outdated information. It never merges plans and never prompts for a saved plan. The fix is a new plan against the current state.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-partial-failure',
    3,
    'An apply is a series of separate API calls, not one transaction. What is true of the calls that already succeeded?',
    [
      {
        key: 'no-rollback',
        question:
          'An apply of three new resources ends as shown. The developer fixes the cause of the error and runs `terraform apply` again. What does the new plan propose?',
        code: plain(`random_pet.suffix: Creating...
random_pet.suffix: Creation complete after 0s [id=keen-otter]
local_file.motd: Creating...
local_file.motd: Creation complete after 0s [id=4f1c0e...]
aws_s3_bucket.assets: Creating...
(error: the request to create the bucket was refused by the provider API)`),
        correct: 'To create only the bucket: the two finished resources are recorded in the state',
        wrong: [
          'To create all three again: a failed apply writes nothing to the state',
          'To create all three again: Terraform rolled the first two back',
          'To destroy the first two: resources of a failed apply are discarded',
        ],
        why: 'Terraform does not roll back a partially completed apply. Every resource that was created successfully is saved in the state as it completes, the failed one is reported, and the state is unlocked. After the error is fixed, the next plan shows only what is still missing.',
      },
      {
        key: 'tainted',
        difficulty: 5,
        question:
          'During an apply, the creation of a virtual machine failed part-way: the machine exists, but a later step of its creation returned an error. After fixing the cause, the developer runs `terraform plan` and sees the excerpt below. What explains it?',
        code: plain(`  # aws_instance.worker is tainted, so must be replaced
-/+ resource "aws_instance" "worker" {
      ~ id = "i-0f9e8d7c6b5a43210" -> (known after apply)
        # (29 unchanged attributes hidden)
    }

Plan: 1 to add, 0 to change, 1 to destroy.`),
        correct:
          'Terraform recorded the half-created machine in the state and marked it as not trustworthy, so it plans to replace it',
        wrong: [
          'Terraform rolled the machine back during the failed apply and now plans to create it for the first time',
          'Terraform found that the configuration changed an argument that cannot be updated in place',
          'Terraform lost track of the machine and plans to import it again under the same address',
        ],
        why: 'When an object is only partially created, Terraform keeps it in the state but marks it as tainted: it exists, yet may not be fully functional. The next plan therefore replaces it, destroying the leftover object and creating a clean one. Nothing was rolled back, no argument changed (no line is annotated as forcing replacement), and import is not involved.',
      },
    ],
  ),
  ...selectFamily(
    'tf-apply-destroy-after-error',
    4,
    'After an error, the state should describe what really exists. Which statements follow from that?',
    [
      {
        key: 'state-after-error',
        question:
          'An apply was meant to create five resources. It stopped with an error after the third; the fourth failed and the fifth, which depends on the fourth, was never started. Which statements are correct?',
        code: plain(`Apply summary as reported by Terraform:
  3 resources created
  1 resource failed
  1 resource not attempted (depends on the failed one)`),
        right: [
          'The three created resources are in the state and will not be created again',
          'Running `terraform apply` again after fixing the error continues with what is missing',
        ],
        wrong: [
          'The three created resources were destroyed again to undo the failed apply',
          'The state must be deleted before the configuration can be applied again',
          'The fifth resource was created anyway, because resources are independent',
          'A saved plan from before the error can simply be applied a second time',
        ],
        why: 'Terraform records each completed action and does not undo it when a later one fails. A resource that depends on a failed one is skipped. The way forward is to fix the cause and apply again: the new plan covers the remainder. The state must be kept, and the old saved plan no longer matches the state.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-update-vs-replace',
    2,
    'Look at the symbol on the resource line, then for an annotation on the attribute that changed.',
    [
      {
        key: 'in-place',
        question: 'A developer changed one argument and got this plan. What will the apply do?',
        code: plain(`  # local_file.motd will be updated in-place
  ~ resource "local_file" "motd" {
      ~ file_permission = "0644" -> "0600"
        id              = "9b2d5e..."
        # (4 unchanged attributes hidden)
    }

Plan: 0 to add, 1 to change, 0 to destroy.`),
        correct: 'Modify the existing object; it keeps its identity',
        wrong: [
          'Destroy the object and create a new one in its place',
          'Create a second object with the new setting',
          'Record the new value in the state only',
        ],
        why: '`~` on the resource line and "updated in-place" in the comment mean that the provider can change this attribute on the existing object. The object is not destroyed, so its `id` stays. A replacement would be marked `-/+` and would be counted as one to add and one to destroy.',
      },
      {
        key: 'which-argument',
        difficulty: 3,
        question:
          'Two arguments of a resource were edited at once, and the plan below is the result. Which statement is correct?',
        code: plain(`  # aws_instance.web must be replaced
-/+ resource "aws_instance" "web" {
      ~ availability_zone = "eu-west-1a" -> "eu-west-1b" # forces replacement
      ~ id                = "i-0a1b2c3d4e5f67890" -> (known after apply)
      ~ instance_type     = "t3.micro" -> "t3.small"
        # (27 unchanged attributes hidden)
    }`),
        correct:
          'The change of `availability_zone` causes the replacement; the other edit alone would not',
        wrong: [
          'The change of `instance_type` causes the replacement; it is the last one listed',
          'Editing two arguments in one run always causes a replacement',
          'The change of `id` causes the replacement; IDs cannot be edited',
        ],
        why: 'The annotation `# forces replacement` marks the attribute that the provider cannot change on an existing object. Attributes marked only `~` could have been updated in place. The `id` line is a consequence, not a cause: the new object will get a new ID, known after apply.',
      },
      {
        key: 'consequences',
        difficulty: 4,
        question:
          'A plan marks a database server `-/+` because of one argument, and the configuration has no `lifecycle` block. Which consequence should the reviewer expect if this plan is applied as it is?',
        code: plain(`  # aws_db_instance.orders must be replaced
-/+ resource "aws_db_instance" "orders" {
      ~ identifier = "orders" -> "orders-eu" # forces replacement
        # ...
    }

Plan: 1 to add, 0 to change, 1 to destroy.`),
        correct:
          'The existing server is destroyed before the new one exists, so there is an outage and the new server starts empty',
        wrong: [
          'The existing server is renamed, so there is a short restart and its contents stay',
          'The new server is created first and the old one removed once the new one is healthy',
          'The existing server stays untouched until the new one is approved in a second prompt',
        ],
        why: '`-/+` is destroy and then create: the default order for a replacement. The old object and whatever lives only in it are destroyed first, and a new, empty object is created afterwards. Creating first requires `create_before_destroy` and is shown as `+/-`. A rename in place would be shown as `~`, and there is only one approval for the whole plan.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-create-before-destroy',
    4,
    'The lifecycle setting changes the order of the two halves of a replacement, not whether there is a replacement.',
    [
      {
        key: 'order',
        question:
          'With the block below in the configuration, a change that forces replacement produces a plan whose resource line starts with `+/-`. In which order does the apply work?',
        code: plain(`resource "aws_instance" "web" {
  ami           = var.image_id
  instance_type = "t3.micro"

  lifecycle {
    create_before_destroy = true
  }
}`),
        correct: 'The replacement is created first; the old instance is destroyed after that',
        wrong: [
          'The old instance is destroyed first; the replacement is created after that',
          'The old instance is updated in place, so nothing is destroyed at all',
          'The replacement is created and the old instance is kept until a later apply',
        ],
        why: 'By default a replacement destroys the old object and then creates the new one (`-/+`). `create_before_destroy = true` reverses the order (`+/-`): the new object exists before the old one is removed, which shortens or avoids an outage. It does not turn a replacement into an in-place update, and both steps happen in the same apply.',
      },
      {
        key: 'name-collision',
        difficulty: 5,
        question:
          'To avoid downtime, a developer adds `create_before_destroy = true` to the resource below. The platform requires load balancer names to be unique. What has to be considered before relying on it?',
        code: plain(`resource "aws_lb" "public" {
  name               = "shop-public"
  load_balancer_type = "application"
  subnets            = var.public_subnet_ids

  lifecycle {
    create_before_destroy = true
  }
}`),
        correct:
          'During a replacement both objects exist at once, so creating the new one fails while the old one still holds the fixed name',
        wrong: [
          'During a replacement the old object is destroyed first anyway, so the setting has no effect on named resources',
          'During a replacement Terraform renames the old object automatically, so the fixed name is always free',
          'During a replacement the setting is ignored unless `prevent_destroy` is also set on the same resource',
        ],
        why: 'Create-before-destroy means the old and the new object overlap in time. Where the remote system insists on unique names (or similar constraints), the new object cannot be created under a name the old one still uses. That is why the behavior is opt-in. Terraform renames nothing by itself, and `prevent_destroy` is a separate setting.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-parallelism',
    3,
    'Terraform walks the dependency graph and works on independent resources at the same time, up to a limit.',
    [
      {
        key: 'limit',
        question:
          'An API rejects requests when too many arrive at once, so an engineer applies with the option below. What does the option change?',
        code: plain(`$ terraform apply -parallelism=3`),
        correct: 'At most 3 resource operations run at the same time, instead of the default 10',
        wrong: [
          'At most 3 resources are changed in total; the rest wait for the next apply',
          'The apply is retried up to 3 times when the API rejects a request',
          'The plan is split into 3 separately approved stages',
        ],
        why: '`-parallelism=n` limits the number of concurrent operations while Terraform walks the graph; the default is 10. All planned actions are still carried out in this apply, in dependency order. It is not a retry count and does not create approval stages.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-destroy',
    1,
    'Destroy is an apply with a different goal. What is its scope, and what stays?',
    [
      {
        key: 'scope',
        question: 'What does the command below remove once it has been approved?',
        code: plain(`$ terraform destroy`),
        correct: 'All real objects that this configuration manages',
        wrong: [
          'All objects in the cloud account, managed or not',
          'The `.tf` files and the `.terraform` directory',
          'Only objects that were changed outside Terraform',
        ],
        why: '`terraform destroy` deprovisions every object managed by the configuration in the current working directory (and workspace). Objects that Terraform does not manage are untouched, and so are the configuration files and the installed providers: the same configuration can be applied again afterwards.',
      },
      {
        key: 'preview',
        difficulty: 2,
        question:
          'Before a test environment is torn down, a lead wants to read what would be removed, with no risk of removing it. Which command gives that?',
        code: plain(`Environment: test
Managed resources in state: 14
Goal: see the destroy actions, change nothing`),
        correct: '`terraform plan -destroy`',
        wrong: [
          '`terraform destroy -auto-approve`',
          '`terraform apply -destroy`',
          '`terraform validate -destroy`',
        ],
        why: '`terraform plan -destroy` runs a plan in destroy mode and only prints it. `terraform apply -destroy` is the same as `terraform destroy`: it would show the plan and then ask to carry it out, and with `-auto-approve` it does not even ask. `validate` has no destroy mode.',
      },
    ],
  ),
  ...selectFamily(
    'tf-apply-destroy-destroy-prompt',
    3,
    'Read the prompt: what does it say about the scope, about undoing, and about the accepted answer?',
    [
      {
        key: 'reading-the-prompt',
        question: 'Terraform shows the prompt below. Which statements are correct?',
        code: plain(`Plan: 0 to add, 0 to change, 6 to destroy.

Do you really want to destroy all resources?
  Terraform will destroy all your managed infrastructure, as shown above.
  There is no undo. Only 'yes' will be accepted to confirm.

  Enter a value:`),
        right: [
          'Nothing has been destroyed yet; the six objects are removed only after the answer `yes`',
          'After the destroy, applying the same configuration creates six new objects, not the old ones',
        ],
        wrong: [
          'The six objects were already removed; the prompt asks whether to clean the state too',
          'Terraform keeps a backup of the objects that `terraform apply` can restore',
          'Pressing Enter without typing anything confirms the destroy',
          'The configuration files are deleted together with the six objects',
        ],
        why: 'The plan is shown first and nothing happens until the exact word `yes` is entered. A destroy cannot be undone: Terraform can create the resources again from the configuration, which stays on disk, but they are new objects, and data that lived in the old ones is gone.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-remove-one',
    3,
    'Terraform makes reality match the configuration. What does it conclude about an object that is in the state but no longer in the files?',
    [
      {
        key: 'delete-the-block',
        question:
          'A configuration manages the three resources listed. Only the bucket `aws_s3_bucket.reports` should go away, permanently. What is the normal way to do that?',
        code: plain(`$ terraform state list
aws_instance.web
aws_s3_bucket.assets
aws_s3_bucket.reports`),
        correct: 'Delete its `resource` block from the configuration and run `terraform apply`',
        wrong: [
          'Run `terraform destroy`, which asks which of the resources to remove',
          'Delete the bucket in the cloud console and leave the configuration as it is',
          'Run `terraform fmt`, which removes blocks that are no longer referenced',
        ],
        why: 'When a resource is in the state but its block is gone from the configuration, the next plan proposes to destroy it, and apply does so after approval. `terraform destroy` removes everything without asking which. Deleting the bucket by hand while the block remains makes the next apply create it again, and `fmt` never removes blocks.',
      },
      {
        key: 'targeted-destroy',
        difficulty: 4,
        question:
          'An engineer destroys one instance as shown and approves the plan. The configuration files are not changed. What will the next plain `terraform plan` propose?',
        code: plain(`$ terraform destroy -target=aws_instance.worker
...
Destroy complete! Resources: 1 destroyed.`),
        correct:
          'To create `aws_instance.worker` again, because its block is still in the configuration',
        wrong: [
          'Nothing, because a targeted destroy also removes the block from the configuration',
          'To destroy the remaining resources, because the destroy mode stays active',
          'Nothing, because Terraform remembers that this resource was destroyed on purpose',
        ],
        why: '`-target` limits a destroy to one resource (and what hangs on it), but it changes no files. The configuration still declares the instance while the state no longer has it, so an ordinary plan proposes to create it. To remove a resource for good, remove its block; targeting is meant for exceptional situations.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-prevent-destroy',
    3,
    'The setting lives inside the resource block. What does it do while the block is there, and what when it is gone?',
    [
      {
        key: 'blocks-destroy',
        question:
          'A configuration contains the resource below, which exists in the cloud. A developer runs `terraform destroy` to clean up a whole environment. What happens?',
        code: plain(`resource "aws_s3_bucket" "audit_log" {
  bucket = "acme-audit-log"

  lifecycle {
    prevent_destroy = true
  }
}`),
        correct:
          'Terraform returns an error instead of a plan, because the plan would destroy this bucket',
        wrong: [
          'Terraform destroys everything else and silently skips this bucket',
          'Terraform asks for a second confirmation before destroying this bucket',
          'Terraform destroys the bucket, because the setting only applies to replacements',
        ],
        why: '`prevent_destroy = true` makes Terraform reject any plan that would destroy the object, whether through `terraform destroy` or a change that forces replacement. The whole operation fails with an error; nothing is skipped quietly and there is no extra prompt. To really remove the object, the setting has to be taken out first.',
      },
      {
        key: 'block-removed',
        difficulty: 5,
        question:
          'The bucket below is protected as shown. During a cleanup, someone deletes the entire `resource` block from the file and runs `terraform apply`. What does Terraform plan?',
        code: plain(`# before the cleanup
resource "aws_s3_bucket" "audit_log" {
  bucket = "acme-audit-log"

  lifecycle {
    prevent_destroy = true
  }
}

# after the cleanup: the block above no longer exists in any file`),
        correct:
          'To destroy the bucket: the protection was part of the block and disappeared with it',
        wrong: [
          'An error: the state remembers that the bucket must not be destroyed',
          'Nothing: a protected resource is kept in the state and ignored from then on',
          'To forget the bucket: it is removed from the state and left in place',
        ],
        why: '`prevent_destroy` is read from the configuration, so it protects only while the resource block is present. Removing the block removes the setting, and Terraform plans to destroy the object like any other resource that left the configuration. The state does not store the protection, which is why such deletions deserve a careful read of the plan.',
      },
    ],
  ),
  ...selectFamily(
    'tf-apply-destroy-no-prompt',
    3,
    'There are exactly two ways past the approval prompt. Everything else leaves it in place or makes the apply fail.',
    [
      {
        key: 'which-commands',
        question:
          'Each command below is run against a configuration with pending changes; `nightly.tfplan` was saved by `terraform plan -out`. Which commands change infrastructure without stopping at an approval prompt?',
        code: plain(`A  terraform apply -auto-approve
B  terraform apply -input=false
C  terraform apply nightly.tfplan
D  terraform apply -parallelism=1
E  terraform apply -compact-warnings`),
        right: [
          'A, because the option skips the approval step',
          'C, because a saved plan is applied without a prompt',
        ],
        wrong: [
          'B, because disabling input counts as an approval',
          'D, because one operation at a time needs no approval',
          'E, because compact output leaves the prompt out',
        ],
        why: 'Approval is skipped by `-auto-approve`, or by applying a saved plan file, which is itself the approval. `-input=false` only forbids prompting, so an apply that needs approval fails instead of proceeding. `-parallelism` limits concurrent operations and `-compact-warnings` shortens warnings; neither affects the prompt.',
      },
    ],
  ),
  ...selectFamily(
    'tf-apply-destroy-prevent-destroy-scope',
    4,
    'The setting rejects plans that contain one particular action for this resource. Which operations lead to that action?',
    [
      {
        key: 'what-is-refused',
        question:
          'The database below exists and is managed by this configuration. Which of the listed operations does Terraform refuse with an error because of the `lifecycle` block?',
        code: plain(`resource "aws_db_instance" "orders" {
  identifier     = "orders"
  instance_class = var.db_class
  # ...

  lifecycle {
    prevent_destroy = true
  }
}`),
        right: [
          '`terraform destroy` for the whole configuration',
          'An apply after editing an argument whose change forces replacement',
        ],
        wrong: [
          'An apply after editing an argument that can be updated in place',
          'An apply after deleting this entire resource block from the file',
          '`terraform plan -refresh-only` after a change made in the console',
          'An apply that replaces a different resource declared in the same file',
        ],
        why: '`prevent_destroy` rejects any plan that would destroy this object. A full destroy does, and so does a replacement, which destroys the old object. An in-place update and a refresh-only plan destroy nothing. Deleting the block removes the setting together with the resource, so that destroy is not prevented, and other resources are unaffected.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-fmt-basics',
    1,
    'The formatter rewrites how the text is laid out. Compare the two versions line by line.',
    [
      {
        key: 'what-changed',
        question: 'A file is shown before and after `terraform fmt`. What did the command change?',
        code: plain(`# before
resource "local_file" "motd" {
content = "Welcome"
      filename="/tmp/motd.txt"
  file_permission   = "0644"
}

# after
resource "local_file" "motd" {
  content         = "Welcome"
  filename        = "/tmp/motd.txt"
  file_permission = "0644"
}`),
        correct: 'The indentation, now two spaces, and the spacing that lines up the equals signs',
        wrong: [
          'The order of the arguments, which is now alphabetical',
          'The values of the arguments, which are now normalized',
          'The name of the resource, which now follows the convention',
        ],
        why: '`terraform fmt` rewrites files into the canonical layout: two spaces per nesting level and aligned equals signs for consecutive arguments. The arguments are in the same order with the same values, and no name was touched. The formatter changes what the text looks like, never what it means.',
      },
      {
        key: 'printed-names',
        difficulty: 2,
        question:
          'A developer runs the formatter in a project directory and sees the output below. What does it mean?',
        code: plain(`$ terraform fmt
main.tf
outputs.tf`),
        correct: 'These two files were not in canonical format and have been rewritten',
        wrong: [
          'These two files contain errors that have to be fixed by hand',
          'These two files are the only ones the formatter looked at',
          'These two files were checked and found to be formatted already',
        ],
        why: 'By default `terraform fmt` scans the configuration files in the current directory, rewrites those that differ from the canonical format and prints their names. Files that were already formatted are not listed. A file with a syntax error is reported with an error message, not just a name.',
      },
    ],
  ),
  ...selectFamily(
    'tf-apply-destroy-fmt-limits',
    2,
    'Separate layout from meaning: spacing is layout, while names, order and correctness are not.',
    [
      {
        key: 'does-and-does-not',
        question: 'Which changes will `terraform fmt` make to the file below?',
        code: plain(`variable "bucketName" {
type = string
}

resource "aws_s3_bucket" "aws_s3_bucket_assets" {
    bucket = var.bucket_name
  force_destroy=true
}`),
        right: [
          'Indent the arguments inside each block by two spaces',
          'Put spaces around `=` and line up the equals signs of `bucket` and `force_destroy`',
        ],
        wrong: [
          'Rename the variable `bucketName` to `bucket_name`',
          'Report that `var.bucket_name` refers to an undeclared variable',
          'Shorten the resource name to `assets`',
          'Add a `description` to the variable',
        ],
        why: 'The formatter only adjusts layout. Naming (underscores, no resource type repeated in the name) and documenting variables are style conventions that people apply themselves. The broken reference is a consistency error, which `terraform validate` reports; `fmt` neither checks nor repairs it.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-fmt-options',
    3,
    'Three options matter: one reports instead of writing, one shows the changes, one widens the search.',
    [
      {
        key: 'check',
        question:
          'A pull request check runs the commands below. What do the result and the exit status tell the team?',
        code: plain(`$ terraform fmt -check
network.tf
$ echo $?
(a non-zero number)`),
        correct:
          '`network.tf` is not in canonical format; the file was left as it is and the check fails',
        wrong: [
          '`network.tf` was reformatted on disk; the non-zero status only reports that',
          '`network.tf` has syntax errors; the formatter could not read it',
          '`network.tf` is the only file that is formatted correctly',
        ],
        why: 'With `-check`, the formatter writes nothing. It lists the files that would need changes and exits with a non-zero status when there are any (zero when everything is formatted), which makes it suitable for a CI check. The fix is to run `terraform fmt` locally and commit the result.',
      },
      {
        key: 'recursive',
        difficulty: 4,
        question:
          'A repository is laid out as shown. A developer runs `terraform fmt` in the root, sees only `main.tf` listed, and the CI check on `modules/queue/main.tf` still fails for formatting. Why?',
        code: plain(`.
|-- main.tf
|-- variables.tf
\`-- modules
    \`-- queue
        |-- main.tf
        \`-- variables.tf`),
        correct:
          'By default the formatter processes only the given or current directory; `-recursive` includes subdirectories',
        wrong: [
          'The formatter skips modules on purpose; they are formatted when `terraform init` installs them',
          'The formatter only processes files named in the root `main.tf`; the module is not called yet',
          'The formatter needs `-check` to reach subdirectories; without it only one file is handled',
        ],
        why: '`terraform fmt` does not descend into subdirectories unless `-recursive` is given. Running `terraform fmt -recursive` in the root formats the module files too. Whether a module is called makes no difference to the formatter, `init` does not format, and `-check` only switches from writing to reporting.',
      },
    ],
  ),
  ...selectFamily(
    'tf-apply-destroy-fmt-ci',
    4,
    'Decide for each option whether it writes, reports or displays.',
    [
      {
        key: 'combined-options',
        question:
          'A CI job runs the command below from the repository root. Which statements are correct?',
        code: plain(`$ terraform fmt -check -diff -recursive`),
        right: [
          'No file is modified: `-check` turns the formatter into a report',
          'For each badly formatted file, the changes that formatting would make are displayed',
          'Files in subdirectories such as `modules/` are examined as well',
        ],
        wrong: [
          'The job also fails when a variable has no `description`',
          'The exit status is zero even when some files need formatting',
          'The command reformats the files and then shows what it changed',
        ],
        why: '`-check` reports and sets a non-zero exit status when files need formatting, without writing. `-diff` displays the formatting changes. `-recursive` extends the run to subdirectories. The formatter enforces layout only; conventions such as describing every variable are not checked by it.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-fmt-not-validate',
    3,
    'A file can look tidy and still be wrong. Which command judges which property?',
    [
      {
        key: 'tidy-but-wrong',
        question:
          'A developer runs the formatter, gets no output, and concludes that the configuration below is ready to plan. What is the correct assessment?',
        code: plain(`$ terraform fmt
$ cat main.tf
resource "random_pet" "suffix" {
  length = 2
}

output "name" {
  value = random_pet.sufix.id
}`),
        correct:
          'It is only formatted correctly; `terraform validate` would report the reference to an undeclared resource',
        wrong: [
          'It is correct; the formatter prints the name of every file that has a problem',
          'It is correct; the formatter resolves references while it aligns the arguments',
          'It is only formatted correctly; the misspelled reference shows up as drift in the state',
        ],
        why: 'No output from `terraform fmt` means nothing needed reformatting. The formatter does not check references, so the misspelled `random_pet.sufix` goes unnoticed until `terraform validate` or `terraform plan` reports it. Running both `fmt` and `validate` before committing is the recommended habit.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-apply-destroy-style-names',
    2,
    'The style guide describes names as nouns in lower case with underscores, without repeating what the address already says.',
    [
      {
        key: 'resource-line',
        question:
          'Which of these four lines follows the naming conventions of the HashiCorp style guide?',
        code: plain(`A  resource aws_instance webAPI {
B  resource "aws_instance" "web-api-aws-instance" {
C  resource "aws_instance" "web_api" {
D  resource "aws_instance" "aws_instance_web_api" {`),
        correct: 'Line C',
        wrong: ['Line A', 'Line B', 'Line D'],
        why: 'The style guide asks for the resource type and name in double quotes, a descriptive noun as the name, words separated by underscores, and no resource type inside the name, because the address `aws_instance.web_api` already contains it. A lacks quotes and uses camel case, B uses hyphens and repeats the type, D repeats the type.',
      },
    ],
  ),
  ...selectFamily(
    'tf-apply-destroy-style-conventions',
    4,
    'Some conventions are applied by the formatter; the others are habits a reviewer has to look for.',
    [
      {
        key: 'review-comments',
        question:
          'A reviewer checks the file below against the HashiCorp style guide after `terraform fmt` reported nothing to change. Which review comments are justified?',
        code: plain(`// size of the worker pool
variable "worker_count" {
  default = 2
}

resource "aws_instance" "worker" {
  ami           = var.image_id
  instance_type = "t3.micro"
  count         = var.worker_count
}`),
        right: [
          'Use `#` for the comment; `//` is accepted by Terraform but is not the idiomatic form',
          'Give the variable a `type` and a `description`',
          'Put the meta-argument `count` first in the resource block, separated by a blank line',
        ],
        wrong: [
          'Indent the arguments with four spaces instead of two',
          'Rename the resource to `aws_instance_worker`',
          'Remove the alignment of the equals signs',
        ],
        why: 'The formatter covers only a subset of the style guide (indentation, alignment). The guide also recommends `#` comments, a `type` and `description` on every variable, and meta-arguments such as `count` at the top of a block. Two-space indentation and aligned equals signs are the canonical layout, and names should not repeat the resource type.',
      },
    ],
  ),
];

const importInspect: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-import-inspect-import-block',
    1,
    'An import block answers two questions: which existing object, and which address in the configuration.',
    [
      {
        key: 'two-arguments',
        question: 'What do the two arguments of the `import` block below tell Terraform?',
        code: plain(`import {
  to = aws_s3_bucket.invoices
  id = "acme-invoices-2019"
}

resource "aws_s3_bucket" "invoices" {
  bucket = "acme-invoices-2019"
}`),
        correct:
          '`id` identifies the existing real object; `to` is the resource address it will be managed under',
        wrong: [
          '`id` is the name of a new object to create; `to` is the provider that creates it',
          '`to` identifies the existing real object; `id` is the key of its entry in the state',
          '`id` is the Terraform resource name; `to` is the file that receives its configuration',
        ],
        why: 'An `import` block binds an object that already exists to a resource in the configuration. `id` is the identifier the provider uses to find the object (its format depends on the resource type), and `to` is the address of the `resource` block that will manage it from then on. Nothing new is created by the import.',
      },
      {
        key: 'plan-line',
        difficulty: 2,
        question:
          'An `import` block was added for a bucket that has existed for years, and the plan ends with the line below. What will `terraform apply` do?',
        code: plain(`  # aws_s3_bucket.invoices will be imported
    resource "aws_s3_bucket" "invoices" {
        bucket = "acme-invoices-2019"
        # ...
    }

Plan: 1 to import, 0 to add, 0 to change, 0 to destroy.`),
        correct:
          'Record the existing bucket in the state under that address, without changing the bucket',
        wrong: [
          'Create a second bucket and copy the contents of the first one into it',
          'Download the configuration of the bucket and write it into `main.tf`',
          'Destroy the bucket and create it again so that Terraform owns it',
        ],
        why: 'An import is planned and applied like any other change, and its effect is on the state: the existing object becomes bound to the address. The summary shows nothing to add, change or destroy, so the real bucket is left exactly as it is. Configuration is written only when generation is requested at plan time.',
      },
    ],
  ),
  ...selectFamily(
    'tf-import-inspect-import-with-changes',
    3,
    'After the import, the object is compared with its resource block like any managed resource.',
    [
      {
        key: 'import-and-change',
        question:
          'A hand-made server is being imported with an `import` block and a hand-written `resource` block. The plan summary is shown. Which statements are correct?',
        code: plain(`Plan: 1 to import, 0 to add, 1 to change, 0 to destroy.`),
        right: [
          'The resource block differs from the real server in at least one argument',
          'Applying this plan imports the server and then changes it to match the configuration',
        ],
        wrong: [
          'The import failed, and the change is the retry that Terraform schedules',
          'Applying this plan changes the configuration file to match the real server',
          'The summary counts the import twice, once as an import and once as a change',
          'The server will be replaced, because imported objects cannot be updated',
        ],
        why: 'Import and change are separate actions on the same resource: the object is brought into the state, and because the written arguments differ from its real settings, an in-place update is planned as well. If the real settings are what you want, edit the resource block until the plan shows only the import. Terraform does not rewrite the configuration.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-import-idempotent',
    3,
    'Ask what an import has left to do once the object is already in the state at that address.',
    [
      {
        key: 'block-left-in',
        question:
          'An import was applied successfully, as shown, and the `import` block is still in the configuration. What does the next `terraform plan` propose for this resource, assuming nothing else changed?',
        code: plain(`aws_s3_bucket.invoices: Importing... [id=acme-invoices-2019]
aws_s3_bucket.invoices: Import complete [id=acme-invoices-2019]

Apply complete! Resources: 1 imported, 0 added, 0 changed, 0 destroyed.`),
        correct: 'Nothing: the object is already in the state, so the block has no further effect',
        wrong: [
          'A second import, which creates a duplicate entry in the state',
          'An error, because an applied `import` block must be deleted first',
          'A destroy, because the import block and the state now conflict',
        ],
        why: 'An `import` block is idempotent: once the resource is in the state at that address, later plans do not import it again. The block may be removed after the apply or kept as a record of where the resource came from. Neither choice causes an error or a change.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-import-needs-config',
    3,
    'Importing fills the state. Something else has to describe the resource in the configuration.',
    [
      {
        key: 'block-without-resource',
        question:
          'The file below is the whole configuration apart from the provider settings. `terraform plan` fails, saying that the configuration for the import target does not exist. Which two ways forward does Terraform offer?',
        code: plain(`import {
  to = aws_instance.legacy
  id = "i-0c4d5e6f7a8b9c0d1"
}`),
        correct:
          'Write a `resource "aws_instance" "legacy"` block, or let the plan generate one with `-generate-config-out`',
        wrong: [
          'Run `terraform apply` instead of plan, or add `-auto-approve` so that the block is created',
          'Rename the block to `resource`, or move the `id` argument into the provider block',
          'Run `terraform init -upgrade`, or delete the lock file so that the instance is found',
        ],
        why: 'The `to` address must point at a resource in the configuration. Either you write that `resource` block yourself, or you run `terraform plan -generate-config-out=FILE`, which writes a block for each import target that has none. Apply would fail on the same check, and initialization has nothing to do with it.',
      },
      {
        key: 'command-without-resource',
        difficulty: 2,
        question:
          'A developer runs the command below in a directory whose configuration contains no `resource "aws_instance" "legacy"` block. What happens?',
        code: plain(`$ terraform import aws_instance.legacy i-0c4d5e6f7a8b9c0d1`),
        correct:
          'The command fails and asks for the resource block to be added to the configuration first',
        wrong: [
          'The command writes a matching resource block into `main.tf`',
          'The command stores the instance in the state under a generated name',
          'The command creates a new instance with that ID in the cloud account',
        ],
        why: '`terraform import ADDRESS ID` needs the address to exist in the configuration: you add a `resource` block first (its body may be completed afterwards) and then import. The command never writes configuration and never creates infrastructure; it only records an existing object in the state.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-generate-config',
    3,
    'One planning option writes a file. For which resources, and what state is that file in afterwards?',
    [
      {
        key: 'what-is-written',
        question:
          'A configuration contains two `import` blocks. One targets a resource that already has a `resource` block; the other targets `aws_instance.legacy`, which has none. What does the command below write into `generated.tf`?',
        code: plain(`$ terraform plan -generate-config-out=generated.tf`),
        correct:
          'A `resource` block for `aws_instance.legacy` only, built from the settings of the real object',
        wrong: [
          'A `resource` block for every resource in the configuration, replacing the existing ones',
          'An `import` block for every object that the provider finds in the account',
          'A copy of the saved plan in the Terraform language, ready for `terraform apply`',
        ],
        why: '`-generate-config-out` generates configuration for import targets that are not already present in the configuration, using what the provider reports about the real object. Existing blocks are left alone, nothing is discovered beyond the `import` blocks you wrote, and the file is configuration, not a plan.',
      },
    ],
  ),
  ...selectFamily(
    'tf-import-inspect-generate-config-rules',
    4,
    'Treat generated configuration as a first draft produced by a feature that is still marked experimental.',
    [
      {
        key: 'draft',
        question:
          'A team plans to import forty existing resources with `import` blocks and the command below. Which statements should be part of its procedure?',
        code: plain(`$ terraform plan -generate-config-out=imported.tf`),
        right: [
          'The path must not point to a file that already exists, or Terraform reports an error',
          'The generated blocks are a starting point: review and edit them before applying and committing',
        ],
        wrong: [
          'The command also applies the imports, so no `terraform apply` is needed afterwards',
          'The generated file must be left untouched, or the imports no longer match',
          'The command writes the `import` blocks too, from a list of resource IDs',
          'The generated blocks are guaranteed to be valid for every resource type',
        ],
        why: 'Configuration generation writes a new file and refuses an existing path. Its output is a template: it can contain every argument the provider returned, sometimes even conflicting ones that must be removed, and may be moved and edited freely. It is still a plan, so `terraform apply` follows, and the `import` blocks have to be written by you.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-import-command',
    2,
    'The command form of import is immediate. Which of the three places (configuration, state, real infrastructure) does it write to?',
    [
      {
        key: 'state-only',
        question: 'The command below succeeds. What did it change?',
        code: plain(`$ terraform import aws_s3_bucket.invoices acme-invoices-2019
...
Import successful!`),
        correct:
          'Only the state: the existing bucket is now recorded under `aws_s3_bucket.invoices`',
        wrong: [
          'The configuration: the arguments of the bucket were filled in',
          'The bucket itself: it was tagged as managed by Terraform',
          'The state and the configuration, which now both describe the bucket',
        ],
        why: '`terraform import` finds the existing object by its ID and writes it into the state at the given address. It does not touch the real object and does not complete the `resource` block. The next step is `terraform plan`, to compare the written configuration with what was imported and adjust the configuration.',
      },
      {
        key: 'after-import-plan',
        difficulty: 4,
        question:
          'Before importing, a developer wrote the resource block with an empty body, as the workflow allows. The import succeeded. What is the right next step?',
        code: plain(`resource "aws_s3_bucket" "invoices" {
}

$ terraform import aws_s3_bucket.invoices acme-invoices-2019
...
Import successful!`),
        correct:
          'Run `terraform plan` and complete the block until the plan no longer proposes unwanted changes',
        wrong: [
          'Run `terraform apply -auto-approve`, which writes the real settings into the empty block',
          'Run `terraform import` again, which fills in the arguments on its second pass',
          'Nothing: an empty block tells Terraform to accept the real settings as they are',
        ],
        why: 'After an import the state knows the object, but the configuration still has to describe it. `terraform plan` shows the differences between the block and the real object; you add arguments until the plan is clean (or shows only changes you want). Applying with an incomplete block could change the object, and no command fills in the block for you except configuration generation with `import` blocks.',
      },
    ],
  ),
  ...selectFamily(
    'tf-import-inspect-block-vs-command',
    4,
    'One form is a block in the configuration that goes through plan and apply; the other is a command that acts at once.',
    [
      {
        key: 'compare',
        question:
          'A team must bring an existing database server under Terraform and compares the two approaches below. Which statements are correct?',
        code: plain(`Approach 1 (configuration)
  import {
    to = aws_db_instance.orders
    id = "orders-prod"
  }

Approach 2 (command line)
  $ terraform import aws_db_instance.orders orders-prod`),
        right: [
          'Approach 1 shows the import in a plan that can be reviewed before the state changes',
          'Approach 2 changes the state as soon as it runs, without a plan to approve',
          'Approach 1 can generate a first version of the resource block; approach 2 cannot',
        ],
        wrong: [
          'Approach 2 imports the server together with every object that belongs to it',
          'Approach 1 works without a resource block for the address in the end',
          'Approach 2 leaves the state alone until the next `terraform apply`',
        ],
        why: 'An `import` block is ordinary configuration: it is planned, reviewed and applied, can be run in a pipeline, and can be combined with `-generate-config-out`. The command acts immediately on the state, one resource per invocation, and needs the `resource` block to be written by hand first. Both end with a resource block in the configuration.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-import-limits',
    3,
    'Think about how many real objects one invocation handles, and how many addresses one real object may have.',
    [
      {
        key: 'one-at-a-time',
        question:
          'A network with twelve subnets was built by hand. An engineer hopes that the command below brings the network and its subnets under management in one step. What will it do?',
        code: plain(`$ terraform import aws_vpc.main vpc-0a1b2c3d4e5f67890`),
        correct:
          'Import the network alone; each subnet needs its own resource block and its own import',
        wrong: [
          'Import the network and every subnet, generating a resource block for each',
          'Import the network and mark the subnets for import on the next apply',
          'Fail, because a network can only be imported after all of its subnets',
        ],
        why: 'The command imports one resource per invocation: the object with the given ID, at the given address. It does not follow relationships to other objects. Every subnet has to be declared and imported separately (with twelve commands, or twelve `import` blocks in one plan).',
      },
      {
        key: 'two-addresses',
        difficulty: 5,
        question:
          'While reorganizing a configuration, a developer imports one existing bucket twice, as shown, and keeps both resource blocks. Why is this a problem?',
        code: plain(`$ terraform import aws_s3_bucket.invoices acme-invoices-2019
$ terraform import module.archive.aws_s3_bucket.this acme-invoices-2019`),
        correct:
          'Terraform expects each real object to be bound to one address; two resources now manage the same bucket and can act against each other',
        wrong: [
          'Terraform keeps only the second import; the first address silently disappears from the state at the next plan',
          'Terraform creates a second bucket for the second address at the next apply, doubling the storage cost',
          'Terraform locks the state permanently when it detects the duplicate, until the bucket is deleted by hand',
        ],
        why: 'Each remote object should be bound to exactly one resource address. Importing it at two addresses is not prevented, but both resources then believe they own the bucket: a change or destroy through one is unknown to the other, and the results are unpredictable. To move a resource to a different address, use a refactoring tool, not a second import.',
      },
    ],
  ),
  ...selectFamily(
    'tf-import-inspect-import-does-not',
    5,
    'List what exists before an import and what exists after it. Whatever is not in the second list is still your job.',
    [
      {
        key: 'expectations',
        question:
          'A manager summarizes a migration plan as "we just import the old servers and then everything is in Terraform". Which corrections are accurate for imports done with the command shown?',
        code: plain(`$ terraform import aws_instance.app_1 i-0aa11bb22cc33dd44
$ terraform import aws_instance.app_2 i-0ee55ff66aa77bb88`),
        right: [
          'The resource blocks still have to be written to match the servers; the command does not produce them',
          'Disks, addresses and other objects attached to the servers are not imported along with them',
          'Once imported, the servers are fully managed: a later `terraform destroy` would remove them',
        ],
        wrong: [
          'The servers are restarted by the import, so a maintenance window is needed',
          'Imported servers are read-only for Terraform and can never be changed by it',
          'The import copies the servers, so the originals remain outside Terraform',
        ],
        why: 'Importing only records existing objects in the state. Writing configuration that matches them is separate work, and related objects must be imported one by one. The real objects are not touched by the import, but from then on they are ordinary managed resources, with everything that implies for changes and destroys.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-import-address',
    4,
    'The address must name exactly one resource instance, including its module path and its index or key.',
    [
      {
        key: 'for-each-key',
        question:
          'The resource below is declared with `for_each`. An existing queue named `orders-blue` should become the instance for the key `blue`. Which `import` block is correct?',
        code: plain(`resource "aws_sqs_queue" "orders" {
  for_each = toset(["blue", "green"])

  name = "orders-\${each.key}"
}`),
        correct: 'An import block with `to = aws_sqs_queue.orders["blue"]`',
        wrong: [
          'An import block with `to = aws_sqs_queue.orders.blue`',
          'An import block with `to = aws_sqs_queue.orders[0]`',
          'An import block with `to = aws_sqs_queue.blue`',
        ],
        why: 'Instances of a resource with `for_each` are addressed by key in square brackets with quotes: `aws_sqs_queue.orders["blue"]`. A numeric index is used with `count`. Dot notation does not select an instance, and `aws_sqs_queue.blue` would be a different resource altogether.',
      },
      {
        key: 'module-and-count',
        question:
          'The state listing shows how a configuration is organized. A third, hand-made worker instance should be imported as the next instance of the same resource. Which command does that on Linux or macOS?',
        code: plain(`$ terraform state list
module.workers.aws_instance.worker[0]
module.workers.aws_instance.worker[1]`),
        correct: "`terraform import 'module.workers.aws_instance.worker[2]' i-0f1e2d3c4b5a69788`",
        wrong: [
          "`terraform import 'aws_instance.worker[2]' i-0f1e2d3c4b5a69788`",
          "`terraform import 'module.workers[2]' i-0f1e2d3c4b5a69788`",
          "`terraform import i-0f1e2d3c4b5a69788 'module.workers.aws_instance.worker'`",
        ],
        why: 'The address comes first and the ID second, and the address must be complete: the module path, the resource type and name, and the index of the instance. Quoting the address keeps the shell from interpreting the brackets. (The `count` in the module must also be raised to 3 so that the instance exists in the configuration.)',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-state-list',
    1,
    'This command prints one line per resource instance and nothing else.',
    [
      {
        key: 'what-it-prints',
        question: 'What is each line of the output below?',
        code: plain(`$ terraform state list
data.aws_ami.base
aws_instance.web
aws_s3_bucket.assets
module.network.aws_subnet.public[0]
module.network.aws_subnet.public[1]`),
        correct: 'The address of a resource instance that is recorded in the state',
        wrong: [
          'The name of a block in the configuration, whether applied or not',
          'The ID that the cloud provider assigned to a resource',
          'The name of a file that contains part of the state',
        ],
        why: '`terraform state list` prints the addresses of everything in the state: managed resources, data sources, and resources inside modules with their module path and instance index. It reads the state, not the configuration, and shows no attributes or provider IDs; `terraform state show ADDRESS` gives those for one resource.',
      },
      {
        key: 'filter-by-module',
        difficulty: 3,
        question:
          'A state contains several hundred resources. An engineer only wants the addresses of the resources inside the module `network`. Which command prints them?',
        code: plain(`$ terraform state list | wc -l
412`),
        correct: '`terraform state list module.network`',
        wrong: [
          '`terraform state show module.network`',
          '`terraform output module.network`',
          '`terraform show -module=network`',
        ],
        why: '`terraform state list` accepts addresses as filters: a module address lists the resources in that module and its submodules, and a resource address lists the instances of that resource. `state show` needs the address of a single resource, `output` prints root output values, and `show` has no such option.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-state-show',
    2,
    'Listing gives addresses; another subcommand takes one address and prints what is stored for it.',
    [
      {
        key: 'one-resource',
        question:
          'An engineer needs the private IP address that Terraform has recorded for one instance, without printing the whole state. Which command shows the attributes of just that instance?',
        code: plain(`$ terraform state list
aws_instance.web
aws_security_group.web
aws_s3_bucket.assets`),
        correct: '`terraform state show aws_instance.web`',
        wrong: [
          '`terraform state list aws_instance.web`',
          '`terraform output aws_instance.web`',
          '`terraform validate aws_instance.web`',
        ],
        why: '`terraform state show ADDRESS` prints the attributes stored in the state for one resource. `state list` with an address still prints only addresses. `terraform output` prints output values of the root module, not resources, and `validate` checks configuration and takes no address.',
      },
      {
        key: 'instance-address',
        difficulty: 3,
        question:
          'The resource `aws_instance.worker` uses `count`, as the listing shows. Which command prints the attributes of the first worker in a Linux or macOS shell?',
        code: plain(`$ terraform state list
aws_instance.worker[0]
aws_instance.worker[1]
aws_instance.worker[2]`),
        correct: "`terraform state show 'aws_instance.worker[0]'`",
        wrong: [
          '`terraform state show aws_instance.worker.0`',
          '`terraform state show aws_instance.worker --index 0`',
          "`terraform state show 'aws_instance.worker[1]'`",
        ],
        why: '`state show` needs an address that points to a single resource instance. With `count`, instances are numbered from zero in square brackets, so the first is `aws_instance.worker[0]`; the quotes protect the brackets from the shell. Dot notation and an index option do not exist.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-show',
    2,
    'One command renders either the current state or a saved plan in readable form, depending on its argument.',
    [
      {
        key: 'no-argument',
        question: 'What does the command below print when it is run without any argument?',
        code: plain(`$ terraform show`),
        correct:
          'The latest state in readable form: every resource with its attributes, then the outputs',
        wrong: [
          'The configuration files of the directory, joined into one listing',
          'The changes that the next apply would make to the infrastructure',
          'The addresses of the resources in the state, one per line',
        ],
        why: 'Without a file argument, `terraform show` displays the latest state snapshot in human-readable form. It does not print configuration, and it computes no plan (that is `terraform plan`). A bare list of addresses is what `terraform state list` prints.',
      },
      {
        key: 'saved-plan',
        difficulty: 3,
        question:
          'A plan was saved yesterday by a pipeline, as shown. A reviewer wants to read what it would do, without creating a new plan. Which command does that?',
        code: plain(`$ terraform plan -out=release.tfplan
...
Saved the plan to: release.tfplan`),
        correct: '`terraform show release.tfplan`',
        wrong: [
          '`terraform plan release.tfplan`',
          '`terraform state show release.tfplan`',
          '`terraform output release.tfplan`',
        ],
        why: '`terraform show` accepts the path of a saved plan (or of a state file) and prints it in readable form. `terraform plan` would compute a new plan and takes no plan file. `state show` expects a resource address and `output` expects the name of an output value.',
      },
    ],
  ),
  ...selectFamily(
    'tf-import-inspect-show-json',
    4,
    'Machine-readable output exists for tools. Think about what such output can no longer hide.',
    [
      {
        key: 'for-tools',
        question:
          'A policy check in a pipeline runs the command below and reads the result with a JSON tool. Which statements are correct?',
        code: plain(`$ terraform show -json release.tfplan > plan.json`),
        right: [
          'The file is a machine-readable representation of the saved plan, intended for programs',
          'Sensitive values appear in plain text in this output, so `plan.json` must be protected',
        ],
        wrong: [
          'The command applies the plan and records the result as JSON',
          'The file has the same opaque format as `release.tfplan` under another name',
          'Values marked sensitive are replaced by `(sensitive value)` in JSON output',
          'The file can be passed to `terraform apply` in place of `release.tfplan`',
        ],
        why: '`terraform show -json` prints a documented JSON representation of a plan file (or of the state) for tools to consume. It only reads; nothing is applied, and JSON is not a plan that apply accepts. Unlike the human-readable form, JSON output displays sensitive values in plain text, so treat the file like the state itself.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-output',
    2,
    'Output values of the root module are stored in the state, and one command reads them back in several formats.',
    [
      {
        key: 'all-outputs',
        question: 'What does the command below read, and from where?',
        code: plain(`$ terraform output
bucket_name = "acme-assets-prod"
db_password = <sensitive>
web_ips = [
  "10.0.1.15",
  "10.0.2.31",
]`),
        correct: 'The output values of the root module, from the state',
        wrong: [
          'The output values of every module, from the configuration files',
          'The attributes of every resource, from the provider APIs',
          'The values of the input variables, from the last `terraform plan`',
        ],
        why: '`terraform output` extracts output values from the state, and only those defined in the root module. Without a name it lists them all and shows sensitive ones as `<sensitive>`. A child module output appears only if the root module declares an output that passes it on.',
      },
      {
        key: 'raw-for-scripts',
        difficulty: 3,
        question:
          'A shell script needs the bucket name as a bare string to pass to another program. The attempt below shows what the developer saw. Which command should the script use?',
        code: plain(`$ terraform output bucket_name
"acme-assets-prod"`),
        correct: '`terraform output -raw bucket_name`',
        wrong: [
          '`terraform output -no-color bucket_name`',
          '`terraform state show bucket_name`',
          '`terraform show -raw bucket_name`',
        ],
        why: 'By name, `terraform output` prints a string value with quotes, in a human-readable form. `-raw` prints the string itself with no quoting or extra formatting, which is what a script needs. `-no-color` only removes color codes, `state show` works on resource addresses, and `show` has no `-raw` option.',
      },
      {
        key: 'raw-with-list',
        difficulty: 4,
        question:
          'A script must read all addresses from the output `web_ips`, which is a list of strings. The command below fails. What is the reason, and what works instead?',
        code: plain(`$ terraform output -raw web_ips
(error: the value cannot be printed in raw form)`),
        correct:
          '`-raw` supports only strings, numbers and booleans; use `terraform output -json web_ips`',
        wrong: [
          '`-raw` supports only sensitive values; use `terraform output -no-color web_ips`',
          '`-raw` needs the state to be unlocked first; use `terraform output -lock=false web_ips`',
          '`-raw` prints one element at a time; use `terraform output -raw web_ips[0]`',
        ],
        why: '`-raw` converts a single primitive value to a string and prints it. Lists, maps and objects have no raw form: for those, `-json` prints a JSON value that a tool such as `jq` can take apart. The command takes the name of an output, not an expression with an index.',
      },
    ],
  ),
  ...selectFamily(
    'tf-import-inspect-output-sensitive',
    4,
    'Hiding a value in a listing is a display choice. Check what each way of asking for the value prints.',
    [
      {
        key: 'where-it-shows',
        question:
          'The output `db_password` is declared with `sensitive = true`. Which of these commands print the actual password?',
        code: plain(`1  terraform output
2  terraform output db_password
3  terraform output -json
4  terraform plan
5  terraform state list`),
        right: [
          'Command 2, because asking for one output by name prints its value',
          'Command 3, because JSON output shows sensitive values in plain text',
        ],
        wrong: [
          'Command 1, because the full listing never hides anything',
          'Command 4, because plans print every output value in full',
          'Command 5, because the listing includes the stored values',
        ],
        why: 'The listing without a name shows `<sensitive>` in place of the value. Requesting the output by name, or using `-json` or `-raw`, prints it in plain text: marking a value sensitive hides it from casual display, not from someone who can read the state. A plan redacts sensitive values, and `state list` prints only addresses.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-graph-console',
    2,
    'Two further read-only tools: one draws relationships, the other evaluates expressions.',
    [
      {
        key: 'graph',
        question: 'What does the first command in the pipeline below produce?',
        code: plain(`$ terraform graph | dot -Tpng > graph.png`),
        correct:
          'A description of the dependency graph of the resources in DOT format, which Graphviz can draw',
        wrong: [
          'A picture of the real network topology as the cloud provider reports it',
          'A chart of how long each resource took to create in the last apply',
          'A list of the resources in the order in which they were added to the state',
        ],
        why: '`terraform graph` prints the dependency relationships between the resources of the configuration in the DOT language. It is text; a tool such as Graphviz `dot` turns it into an image. It shows the order constraints Terraform works with, not the real network and not timings.',
      },
      {
        key: 'console',
        difficulty: 3,
        question:
          'An engineer wants to check what an expression evaluates to against the current state before putting it into an output. The session below shows the tool. What is true of it?',
        code: plain(`$ terraform console
> length(aws_instance.worker)
3
> upper("blue")
"BLUE"
> exit`),
        correct:
          'It evaluates expressions against the configuration and state and changes no infrastructure',
        wrong: [
          'It applies each line as a change, so every expression needs approval',
          'It edits the state directly, so a backup is required before using it',
          'It evaluates only built-in functions and cannot see resources in the state',
        ],
        why: '`terraform console` is an interactive prompt for evaluating expressions: built-in functions, variables, and values of resources already in the state. It is for experimenting and inspecting and performs no changes (it holds the state lock while open, so other operations wait). `exit` or Control-D closes it.',
      },
    ],
  ),
  ...selectFamily(
    'tf-import-inspect-read-only',
    3,
    'For each command ask whether it writes anything: to the state, to real infrastructure, or neither.',
    [
      {
        key: 'safe-to-run',
        question:
          'A new team member may inspect production but must not modify the state or the infrastructure. Which of the listed commands only read?',
        code: plain(`A  terraform state list
B  terraform import aws_instance.web i-0a1b2c3d4e5f67890
C  terraform state show aws_instance.web
D  terraform apply -refresh-only
E  terraform output -json`),
        right: [
          'A, which prints the addresses in the state',
          'C, which prints the stored attributes of one resource',
          'E, which prints the root module outputs as JSON',
        ],
        wrong: [
          'B, which only looks an existing instance up',
          'D, which only compares state and reality',
        ],
        why: '`state list`, `state show`, `show` and `output` read the state and change nothing. `terraform import` writes a resource into the state, and a refresh-only apply updates the state to match reality after approval. Neither touches real infrastructure, but both modify the state, which the rule forbids.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-log-levels',
    1,
    'The levels run from the most detailed to the least. Which end do you need for a bug report?',
    [
      {
        key: 'most-verbose',
        question: 'Which of the settings below makes Terraform write the most detailed log?',
        code: plain(`A  export TF_LOG=ERROR
B  export TF_LOG=WARN
C  export TF_LOG=INFO
D  export TF_LOG=TRACE`),
        correct: 'D: `TRACE` is the most verbose level',
        wrong: [
          'A: `ERROR` includes everything that could matter',
          'B: `WARN` adds all warnings to all other messages',
          'C: `INFO` is the level that prints every detail',
        ],
        why: 'The levels, from most to least verbose, are `TRACE`, `DEBUG`, `INFO`, `WARN` and `ERROR`. `TRACE` records every step and is the level to use for a bug report. `ERROR` prints only errors and is the quietest.',
      },
      {
        key: 'enable',
        question:
          'A provider call fails with an unhelpful message. Which line turns on detailed logging for the following `terraform plan` in a Linux or macOS shell?',
        code: plain(`$ terraform plan
(error: the provider returned an unexpected response)`),
        correct: '`export TF_LOG=DEBUG`',
        wrong: [
          '`terraform plan -log=DEBUG`',
          '`terraform plan -verbose`',
          '`export TERRAFORM_DEBUG=1`',
        ],
        why: 'Detailed logs are switched on with the environment variable `TF_LOG`, set to one of the levels `TRACE`, `DEBUG`, `INFO`, `WARN` or `ERROR`. Terraform commands have no verbosity option on the command line for this, and other variable names are ignored.',
      },
      {
        key: 'quieter-level',
        difficulty: 2,
        question:
          'With the setting shown, the log of one plan is thousands of lines long. The engineer only wants warnings and errors. Which value fits?',
        code: plain(`$ export TF_LOG=TRACE
$ terraform plan 2> plan.log
$ wc -l plan.log
18342 plan.log`),
        correct: '`TF_LOG=WARN`',
        wrong: ['`TF_LOG=DEBUG`', '`TF_LOG=INFO`', '`TF_LOG=QUIET`'],
        why: 'Each level includes the levels that are less verbose than itself. `WARN` logs warnings and errors and leaves out informational, debug and trace messages. `DEBUG` and `INFO` would still include far more, and `QUIET` is not one of the levels.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-log-path',
    3,
    'One variable switches logging on; a second one only says where the log goes.',
    [
      {
        key: 'path-alone',
        difficulty: 4,
        question:
          'An engineer wants a log file of a failing apply and runs the commands below in a fresh shell. No file appears. Why?',
        code: plain(`$ export TF_LOG_PATH=./apply.log
$ terraform apply
...
$ ls apply.log
ls: cannot access 'apply.log': No such file or directory`),
        correct:
          'Logging was never enabled: `TF_LOG` must be set as well; the path only chooses the destination',
        wrong: [
          'The path must be absolute: relative paths are ignored by Terraform',
          'The file is written only when the apply ends with a crash',
          'The log went to the state backend, where it is stored with the state',
        ],
        why: '`TF_LOG_PATH` names a file to which the log is appended, but it does not turn logging on. Without `TF_LOG` (or one of its more specific variants) set to a level, there is no log to write. Setting both, for example `TF_LOG=TRACE` and `TF_LOG_PATH=./apply.log`, produces the file.',
      },
      {
        key: 'appends',
        question:
          'Both variables below stay set while an engineer runs `terraform plan` three times to reproduce a problem. What does `debug.log` contain afterwards?',
        code: plain(`$ export TF_LOG=DEBUG
$ export TF_LOG_PATH=./debug.log`),
        correct: 'The log of all three runs, because each run appends to the file',
        wrong: [
          'The log of the last run only, because each run starts a new file',
          'The log of the first run only, because an existing file is not touched',
          'The plan output of the three runs, without any log messages',
        ],
        why: 'With `TF_LOG_PATH` set, log output is appended to the named file, so repeated runs accumulate. Delete or rename the file between runs if you want one log per run. The normal command output still goes to the terminal; only the log is redirected.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-log-stderr',
    4,
    'A program has two output streams. Which one carries the result, and which one the log?',
    [
      {
        key: 'redirect',
        question:
          'An engineer saves a plan to a text file as shown and is surprised that the terminal still fills with log lines while `plan.txt` contains only the plan. What explains this?',
        code: plain(`$ export TF_LOG=INFO
$ terraform plan > plan.txt`),
        correct: 'Logs are written to stderr, and `>` redirects only stdout',
        wrong: [
          'Logs are written to stdout, and the plan is written to stderr',
          'Logs are written to the terminal device directly and cannot be redirected',
          'Logs are written to `plan.txt` after the command exits',
        ],
        why: 'When `TF_LOG` is set and no `TF_LOG_PATH` is given, the detailed log appears on stderr, separate from the normal output on stdout. Redirecting stdout therefore captures only the plan. Redirect stderr (`2> file`) or set `TF_LOG_PATH` to collect the log in a file.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-import-inspect-log-core-provider',
    3,
    'Terraform itself and the provider plugins are separate programs, and each can have its own log level.',
    [
      {
        key: 'provider-only',
        question:
          'An engineer suspects that a provider plugin sends a wrong request to an API and wants detailed logs of the provider without the detailed logs of Terraform itself. Which setting does that?',
        code: plain(`Error while creating aws_s3_bucket.assets
(the API answer suggests a malformed request)`),
        correct: '`export TF_LOG_PROVIDER=TRACE`',
        wrong: [
          '`export TF_LOG_CORE=TRACE`',
          '`export TF_LOG_PATH=provider`',
          '`export TF_LOG=PROVIDER`',
        ],
        why: '`TF_LOG_PROVIDER` enables logging for the provider plugins only, and `TF_LOG_CORE` for Terraform itself; both take the same levels as `TF_LOG`, which enables both together. `TF_LOG_PATH` expects a file name, and `PROVIDER` is not a log level.',
      },
      {
        key: 'split-levels',
        difficulty: 5,
        question:
          'For a bug report to the maintainers of a provider, an engineer needs the fullest provider log in a file that can be attached, while keeping the log of Terraform itself to errors. Which set of variables achieves this?',
        code: plain(`A  TF_LOG=TRACE           TF_LOG_PATH=./bug.log
B  TF_LOG_PROVIDER=TRACE  TF_LOG_CORE=ERROR  TF_LOG_PATH=./bug.log
C  TF_LOG_PROVIDER=ERROR  TF_LOG_CORE=TRACE  TF_LOG_PATH=./bug.log
D  TF_LOG_PROVIDER=TRACE  TF_LOG_CORE=ERROR`),
        correct: 'Set B',
        wrong: ['Set A', 'Set C', 'Set D'],
        why: 'B gives the provider plugins the most verbose level, limits Terraform itself to errors and appends everything to a file. A logs both parts at `TRACE`, which is more than asked. C has the levels the wrong way round. D has the right levels but no `TF_LOG_PATH`, so the log goes to stderr and no file exists to attach.',
      },
    ],
  ),
  ...selectFamily(
    'tf-import-inspect-log-when',
    4,
    'Logging answers "what did Terraform and the provider actually do", not "what is wrong with my configuration".',
    [
      {
        key: 'right-tool',
        question:
          'An engineer sets the variables below before investigating. For which of the listed problems is this the appropriate tool?',
        code: plain(`$ export TF_LOG=TRACE
$ export TF_LOG_PATH=./terraform.log`),
        right: [
          'Terraform crashes during `terraform apply` and the maintainers ask for details',
          'A provider reports a vague API error and the exact request and response are needed',
        ],
        wrong: [
          'A file is badly indented and its equals signs are not aligned',
          'A reference in the configuration points to an undeclared variable',
          'The team wants to know which resources are recorded in the state',
          'A reviewer wants to see which resources the next apply will change',
        ],
        why: 'Verbose logs show the internal steps of Terraform and its conversation with providers, which helps when the tool itself misbehaves: a crash, a suspected bug, an opaque provider error. The `TRACE` log is what a bug report should include. Layout is the job of `fmt`, broken references of `validate`, state contents of `state list`, and upcoming changes of `plan`.',
      },
    ],
  ),
  ...selectFamily(
    'tf-import-inspect-log-facts',
    5,
    'Check each statement against the three things logging has: a level, a destination and a scope.',
    [
      {
        key: 'statements',
        question:
          'A wiki page describes the logging setup below, which a team uses in a debugging session. Which statements on the page are correct?',
        code: plain(`export TF_LOG_CORE=WARN
export TF_LOG_PROVIDER=DEBUG
export TF_LOG_PATH=/tmp/session.log
terraform plan
terraform apply`),
        right: [
          'Provider plugins log at `DEBUG`, which is less detailed than `TRACE` and more detailed than `INFO`',
          'Both commands append to `/tmp/session.log`, so the file holds the plan run followed by the apply run',
        ],
        wrong: [
          'Nothing is logged, because `TF_LOG` itself is not set',
          'Terraform itself logs at `DEBUG`, because the more verbose of the two levels wins',
          'The log replaces the normal plan and apply output on the terminal',
          'The settings are stored in `.terraform` and apply to later shells too',
        ],
        why: '`TF_LOG_CORE` and `TF_LOG_PROVIDER` enable logging separately for Terraform itself and for provider plugins, each at its own level, so `TF_LOG` is not needed in addition. `TF_LOG_PATH` appends across runs. Normal output is unaffected, and environment variables last only for the shell session in which they were set.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const workflowQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'tf-workflow': workflow,
  'tf-apply-destroy': applyDestroy,
  'tf-import-inspect': importInspect,
};
