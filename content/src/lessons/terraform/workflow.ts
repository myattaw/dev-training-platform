import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS =
  'Terraform 1.12 (HashiCorp Terraform Associate 004 objectives as of December 2026)';

const workflowLesson: LessonSource = {
  skillId: 'tf-workflow',
  version: 1,
  versions: VERSIONS,
  summary:
    'The write, plan, apply workflow and its first half in detail: preparing a working directory with terraform init, checking files with terraform validate, and producing and reading an execution plan before anything real is touched.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A Terraform configuration is a directory of `.tf` files that describe the infrastructure you want. The directory you run Terraform in is the working directory. Everything you do with it follows one loop, the core workflow: write the configuration, plan (let Terraform work out what would have to change in the real world), and apply (let Terraform make those changes). Then you edit again. A person working alone runs the loop in a terminal; a team puts the plan into a pull request so that reviewers see real effects, not just edited lines; HCP Terraform (formerly called Terraform Cloud) runs the same steps on a shared service.',
    },
    {
      kind: 'list',
      items: [
        '`terraform init`: prepares the working directory. Run once at the start, and again whenever providers, modules or the backend change.',
        '`terraform validate`: checks that the files are syntactically correct and consistent with each other. Uses no network and no state.',
        '`terraform plan`: compares configuration, state and real objects, and prints the actions that would make them agree. Changes nothing.',
        '`terraform apply`: carries a plan out. `terraform destroy` is its counterpart for removing everything. Both are covered in the next lesson.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  write[Write .tf files] --> init[terraform init]
  init --> validate[terraform validate]
  validate --> plan[terraform plan]
  plan --> review{Plan as expected?}
  review -->|no| write
  review -->|yes| apply[terraform apply]
  apply --> write`,
      caption:
        'The core workflow as a loop. You write configuration, initialize the working directory, validate the files and create a plan. If the plan is not what you expected you go back to editing; if it is, you apply it. After the apply the loop starts again with the next edit.',
    },
    {
      kind: 'paragraph',
      text: 'Initialization comes first because a fresh directory contains only text. `terraform init` reads the configuration and does three jobs: it sets up the backend (the place where state is stored; the local disk unless you configure another), it installs every module the configuration calls, and it downloads the provider plugins the configuration needs. Downloads go into a hidden `.terraform` directory, and the exact provider versions chosen are written to `.terraform.lock.hcl`, the dependency lock file. Init creates no infrastructure, and you can run it as often as you like.',
    },
    {
      kind: 'paragraph',
      text: 'A plan is the heart of the workflow. By default `terraform plan` first refreshes: it asks the providers for the current settings of every object in the state. Then it compares the configuration with that picture and lists one action per resource that differs. Each action has a symbol:',
    },
    {
      kind: 'list',
      items: [
        '`+` create: the resource is in the configuration but does not exist yet.',
        '`~` update in-place: the object stays and some of its attributes change.',
        '`-` destroy: the object exists but is no longer in the configuration.',
        '`-/+` destroy and then create replacement: an attribute changed that cannot be altered on a living object.',
        '`+/-` create replacement and then destroy: the same, in the opposite order, when the resource asks for it.',
        '`<=` read: a data source that can only be read during apply.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'The last line of a plan adds the actions up, for example `Plan: 2 to add, 1 to change, 0 to destroy.` A replacement counts once under add and once under destroy. Values that only the remote system can decide, such as a generated ID, appear as `(known after apply)`.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Run every command in this lesson yourself with Terraform installed on your own machine. You do not need a cloud account: the `local` and `random` providers create files and random names on your computer, which is enough to see init, validate and plan behave exactly as described. Reading about plan output is no substitute for producing some.',
    },
  ],
  concepts: [
    {
      term: 'The .terraform directory',
      text: 'The working directory cache created by init. It holds the downloaded provider plugins under `providers`, and installed modules under `modules`. Terraform manages it; you do not edit it or commit it to version control. If it is deleted, nothing real is lost: `terraform init` builds it again.',
    },
    {
      term: 'The dependency lock file',
      text: '`.terraform.lock.hcl` records, for each provider, the version that init selected, the constraints it considered and checksums of the packages. Commit it. As long as an entry exists, init selects the same version again on every machine, even when a newer release would satisfy the constraint. `terraform init -upgrade` is the deliberate way to move on: it ignores the recorded selections, picks the newest versions the constraints allow and rewrites the file. The lock file covers providers only, not modules.',
    },
    {
      term: 'When init must run again',
      text: 'Whenever something init is responsible for has changed: a provider was added or its version constraint edited, a `module` block was added or its source or version changed, or the `backend` block changed. Other commands then stop and tell you to initialize. Editing resources, variables or outputs does not require it.',
    },
    {
      term: 'Init options for the backend',
      text: 'When the backend configuration changes, init needs to know what should happen to the existing state. `-migrate-state` copies it to the new backend. `-reconfigure` sets up the new backend and ignores whatever was there before, so nothing is copied. `-backend-config=...` supplies backend settings that were left out of the configuration, from a file or as key-value pairs. `-backend=false` skips the backend entirely, which is useful when you only want providers and modules installed.',
    },
    {
      term: 'terraform validate',
      text: 'A static check of the configuration: syntax, unknown argument names, wrong types, references to variables or resources that are not declared. It needs an initialized directory, because it uses the installed providers to know which arguments each resource type has. It does not use variable values, the state or any provider API, so it cannot know whether credentials work, whether a named image exists or whether someone changed a resource by hand. On success it prints `Success! The configuration is valid.`',
    },
    {
      term: 'Speculative and saved plans',
      text: 'A plain `terraform plan` is speculative: it shows what would happen and is then forgotten. `terraform plan -out=FILE` also writes the plan to a file, and `terraform apply FILE` later performs exactly those actions. The file is not readable text (use `terraform show FILE` to display it), it can contain secrets in clear text, and it should not be named with a `.tf` suffix or committed.',
    },
    {
      term: 'Planning options',
      text: "`-var 'NAME=VALUE'` sets one input variable of the root module and `-var-file=FILE` sets many from a `.tfvars` file. `-replace=ADDRESS` plans a fresh copy of one resource although its configuration did not change, for an object that has gone bad. `-target=ADDRESS` restricts the plan to one resource and what it depends on; it exists for emergencies, because everything outside the target is left unexamined. `-refresh=false` skips the refresh step: faster, but blind to outside changes.",
    },
    {
      term: 'Planning modes',
      text: 'Besides the normal mode there are two others, and only one mode can be chosen per plan. `-destroy` plans the removal of every object the configuration manages. `-refresh-only` plans no change to infrastructure at all: it only proposes to update the state and outputs so that they reflect what the providers report.',
    },
    {
      term: 'Exit status with -detailed-exitcode',
      text: 'Normally `terraform plan` exits with 0 when it succeeds and 1 when it fails. With `-detailed-exitcode` a successful plan exits with 0 only if it found nothing to change, and with 2 if there are changes; 1 still means an error. Scripts use this to decide whether an apply is needed.',
    },
  ],
  examples: [
    {
      title: 'Initializing a new working directory',
      goal: 'See what init does with a small configuration that needs two providers, and what it leaves on disk.',
      code: text(`$ cat terraform.tf
terraform {
  required_providers {
    local = {
      source  = "hashicorp/local"
      version = "~> 2.5"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.7"
    }
  }
}

$ terraform init
Initializing the backend...
Initializing provider plugins...
- Finding hashicorp/local versions matching "~> 2.5"...
- Finding hashicorp/random versions matching "~> 3.7"...
- Installing hashicorp/local v2.5.3...
- Installed hashicorp/local v2.5.3 (signed by HashiCorp)
- Installing hashicorp/random v3.7.2...
- Installed hashicorp/random v3.7.2 (signed by HashiCorp)
Terraform has created a lock file .terraform.lock.hcl to record the provider
selections it made above.

Terraform has been successfully initialized!

$ ls -a
.  ..  .terraform  .terraform.lock.hcl  greeting.tf  terraform.tf`),
      steps: [
        'No backend is configured, so "Initializing the backend" sets up the local one: state will be a file in this directory once something is applied.',
        'For each provider, init looks for versions that satisfy the constraint, downloads one into `.terraform/providers` and verifies its signature.',
        'The versions it chose are written to `.terraform.lock.hcl`. Commit that file together with the `.tf` files; add `.terraform` to `.gitignore`.',
        'Nothing has been created and no plan exists yet. Run `terraform init` again and it reports that it is reusing the versions from the lock file.',
      ],
    },
    {
      title: 'Validate finds what the files alone reveal',
      goal: 'Use validate as a quick check after editing, and understand the kind of error it reports.',
      code: text(`$ cat greeting.tf
variable "recipient" {
  type    = string
  default = "team"
}

resource "random_pet" "mascot" {
  length = 2
}

resource "local_file" "greeting" {
  filename = "\${path.module}/greeting.txt"
  content  = "Hello \${var.recipent}, from \${random_pet.mascot.id}"
}

$ terraform validate
(error: on greeting.tf line 12, a reference to an undeclared input
 variable; no variable named "recipent" is declared in the module)

# fix the spelling, then:
$ terraform validate
Success! The configuration is valid.`),
      steps: [
        'The typo `var.recipent` is a reference to something that is not declared. That is an inconsistency inside the files, so validate reports it with the file and line.',
        'Validate needed no value for the variable and contacted nothing. It would equally accept a `filename` that points into a directory you are not allowed to write to: only an apply finds that out.',
        'After the fix the success message means "these files make sense together", not "this will deploy".',
        'A plan runs the same checks before it does anything else, so validate is mostly a faster, offline check for editors and pull request pipelines.',
      ],
    },
    {
      title: 'Reading a plan',
      goal: 'Work out from a plan what will happen to each resource and check the summary line.',
      code: text(`$ terraform plan
random_pet.mascot: Refreshing state... [id=brave-heron]
local_file.greeting: Refreshing state... [id=1d0b6c...]

Terraform used the selected providers to generate the following execution
plan. Resource actions are indicated with the following symbols:
  + create
-/+ destroy and then create replacement

Terraform will perform the following actions:

  # local_file.farewell will be created
  + resource "local_file" "farewell" {
      + content  = "Goodbye"
      + filename = "./farewell.txt"
      + id       = (known after apply)
      # ...
    }

  # random_pet.mascot must be replaced
-/+ resource "random_pet" "mascot" {
      ~ id        = "brave-heron" -> (known after apply)
      ~ length    = 2 -> 3 # forces replacement
        # (1 unchanged attribute hidden)
    }

Plan: 2 to add, 0 to change, 1 to destroy.`),
      steps: [
        'The two "Refreshing state" lines are the refresh: Terraform reads the objects it already manages before comparing.',
        '`local_file.farewell` is new in the configuration, so it is marked `+`. Its `id` will only exist once the file has been written.',
        'Changing `length` cannot be done to an existing pet name: the line is annotated `# forces replacement`, and the resource is marked `-/+`. The old name is destroyed and a new one generated.',
        'The summary counts the new file and the new pet as 2 to add and the old pet as 1 to destroy. Nothing is "to change", because no object is updated in place.',
        'If a replacement surprises you, this is the moment to stop. Nothing has happened yet.',
      ],
    },
    {
      title: 'A plan for a pipeline',
      goal: 'Save a plan with variable values from a file and let a script decide what to do next.',
      code: text(`$ terraform plan -input=false -var-file=nightly.tfvars \\
    -detailed-exitcode -out=nightly.tfplan
...
Plan: 1 to add, 0 to change, 0 to destroy.

Saved the plan to: nightly.tfplan

To perform exactly these actions, run the following command to apply:
    terraform apply "nightly.tfplan"
$ echo $?
2
$ terraform show nightly.tfplan`),
      steps: [
        '`-input=false` makes the command fail instead of waiting for someone to type a missing variable value, which is what you want without a terminal.',
        '`-var-file` reads the variable values. A file named `terraform.tfvars` or ending in `.auto.tfvars` would have been loaded without the option.',
        'The exit status 2 says: the plan worked and there is something to apply. With no differences it would be 0, and after an error 1.',
        '`terraform show` prints the saved plan again for a reviewer. Whoever applies `nightly.tfplan` later gets these actions and no others.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Treating a successful validate as proof that apply will work',
      text: 'Validate never talks to a provider API and never looks at the state. Wrong credentials, a name that is already taken, a quota, a resource changed by hand: none of these are visible to it. Use validate to catch typos early, and a plan (and in the end the apply) for everything that depends on the real world.',
    },
    {
      title: 'Expecting init to fetch the newest provider',
      text: 'After a new provider release, a plain `terraform init` keeps installing the version in `.terraform.lock.hcl`. That is intended: everyone on the team and the pipeline get identical plugins. Upgrade on purpose with `terraform init -upgrade`, review the changed lock file and commit it.',
    },
    {
      title: 'Reviewing one plan and applying another',
      text: 'If you read the output of `terraform plan` and later run `terraform apply`, apply computes a new plan. When the configuration or the infrastructure changed in between, it is not the plan you reviewed. Where that matters, save the plan with `-out` and apply the file.',
      wrong: text(`$ terraform plan            # reviewed at 10:00
$ terraform apply -auto-approve   # run at 16:00: a new plan nobody read`),
      right: text(`$ terraform plan -out=change.tfplan   # reviewed at 10:00
$ terraform apply change.tfplan       # run at 16:00: the same actions`),
    },
    {
      title: 'Making -target a habit',
      text: 'Targeting one resource makes a plan short, but it also hides every other difference between configuration and reality, and those differences pile up. The option is meant for unusual situations such as recovering from an error. If plans are too large to read, split the configuration into smaller ones.',
    },
    {
      title: 'Mixing up -refresh-only and -refresh=false',
      text: 'The names are similar and the effects are opposite. `-refresh-only` is a mode whose whole purpose is the refresh: it shows what changed outside Terraform and offers to record it in the state. `-refresh=false` is an option that leaves the refresh out of a normal plan, so outside changes go unnoticed.',
    },
  ],
  docs: [
    doc(
      'The core Terraform workflow',
      'https://developer.hashicorp.com/terraform/intro/core-workflow',
    ),
    doc('terraform init command', 'https://developer.hashicorp.com/terraform/cli/commands/init'),
    doc(
      'Dependency lock file',
      'https://developer.hashicorp.com/terraform/language/files/dependency-lock',
    ),
    doc(
      'terraform validate command',
      'https://developer.hashicorp.com/terraform/cli/commands/validate',
    ),
    doc('terraform plan command', 'https://developer.hashicorp.com/terraform/cli/commands/plan'),
    doc(
      'Tutorial: create a Terraform plan',
      'https://developer.hashicorp.com/terraform/tutorials/cli/plan',
    ),
  ],
};

const applyDestroyLesson: LessonSource = {
  skillId: 'tf-apply-destroy',
  version: 1,
  versions: VERSIONS,
  summary:
    'How terraform apply turns a plan into real changes and what it does when something fails, how to tell an in-place update from a replacement, how to remove one resource or all of them, and what terraform fmt does to your files.',
  introduction: [
    {
      kind: 'paragraph',
      text: '`terraform apply` is the only step of the core workflow that changes real infrastructure. It can work in two ways. Run on its own, it creates a plan exactly as `terraform plan` would, prints it and asks whether to go ahead. Given the name of a plan file that was saved earlier with `terraform plan -out=FILE`, it skips both the planning and the question and performs the saved actions. In both cases it then works through the actions, records every finished one in the state, and ends with a line such as `Apply complete! Resources: 2 added, 0 changed, 0 destroyed.`',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  start([terraform apply]) --> file{Plan file given?}
  file -->|yes| run[Perform the saved actions]
  file -->|no| plan[Create and show a new plan]
  plan --> ask{Answer is yes?}
  ask -->|no| cancel([Cancelled, nothing changed])
  ask -->|yes| run
  run --> ok{Every action succeeded?}
  ok -->|yes| done([State holds all changes])
  ok -->|no| partial([Stops: finished actions stay in state])`,
      caption:
        'What terraform apply does. If a saved plan file is given, its actions are performed directly. Otherwise a new plan is created and shown, and only the answer yes continues; any other answer cancels with nothing changed. While the actions run, each finished one is recorded in the state. If one fails, apply stops, and the actions that already finished stay recorded.',
    },
    {
      kind: 'paragraph',
      text: 'The approval question accepts exactly one answer, the word `yes`. `-auto-approve` removes the question, which is convenient in a throwaway environment and risky anywhere else, because whatever the plan turns out to be is applied. Applying a saved plan needs no question at all: the file you hand over is the thing you approved.',
    },
    {
      kind: 'paragraph',
      text: 'Not every edit is applied in the same way. Many attributes can be changed on an existing object: the plan marks the resource `~` and says it will be updated in-place. Others are fixed when an object is created. Changing one of those makes the plan mark the attribute `# forces replacement` and the resource `-/+`: the old object is destroyed and a new one created, with a new identity and without whatever the old one contained. Which attributes behave which way is decided by each provider, so read the plan; do not guess.',
    },
    {
      kind: 'paragraph',
      text: 'Removing infrastructure uses the same machinery. `terraform destroy` is an apply whose plan is "remove every object this configuration manages". To remove a single resource, delete its block from the configuration and apply: Terraform sees an object in the state with no configuration and plans to destroy it. Finally, `terraform fmt` has nothing to do with infrastructure at all: it rewrites your `.tf` files into the standard layout so that every Terraform project reads the same way.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Try all of this with Terraform on your own machine. With the `local` and `random` providers you can apply, change, replace and destroy resources in seconds without a cloud account, answer the prompt wrongly on purpose, and break a file to see what `terraform fmt` and a failed apply look like. The commands only become familiar by running them.',
    },
  ],
  concepts: [
    {
      term: 'Approval and automation',
      text: 'An interactive apply asks for approval; an unattended one cannot. In automation there are two choices. `terraform apply -auto-approve` plans and applies in one go without review. Or one job runs `terraform plan -out=FILE`, a person or a policy checks the result, and a second job runs `terraform apply FILE`. `-input=false` tells Terraform never to prompt; an apply that would need approval then fails instead of waiting forever.',
    },
    {
      term: 'Applying a saved plan',
      text: 'A plan file contains the planned actions together with the variable values and options used to make it. That is why `terraform apply FILE` accepts no planning options such as `-var`, `-target` or `-replace`, and why it does not ask for approval. The file is bound to the state it was computed from: if another apply changed the state in the meantime, the saved plan is out of date and Terraform refuses it. Make a new plan.',
    },
    {
      term: 'Errors during apply',
      text: 'An apply is many separate API calls, not a transaction, and Terraform does not roll back. When an action fails, the ones that completed remain real and remain in the state; resources that depend on the failed one are not attempted. Fix the cause and run `terraform apply` again: the new plan contains only what is still missing. If an object was created only part-way, Terraform keeps it in the state marked as tainted, and the next plan replaces it.',
    },
    {
      term: 'Parallelism',
      text: 'Terraform works on resources that do not depend on each other at the same time, by default up to 10 operations at once. `-parallelism=n` changes that limit for plan, apply and destroy. Lower it when an API throttles you; it never changes which actions are performed.',
    },
    {
      term: 'create_before_destroy',
      text: 'A `lifecycle` setting inside a resource block that reverses the order of a replacement: the new object is created first and the old one destroyed afterwards. The plan shows `+/-` instead of `-/+`. It reduces downtime, but for a moment both objects exist, which fails where the remote system demands unique names. That is why it is something you opt into.',
      code: text(`resource "aws_instance" "api" {
  # ...

  lifecycle {
    create_before_destroy = true
  }
}`),
    },
    {
      term: 'terraform destroy and plan -destroy',
      text: '`terraform destroy` is a shorthand for `terraform apply -destroy`. It shows a plan in which every managed object is marked `-`, then asks "Do you really want to destroy all resources?" and again accepts only `yes`. To look without the risk of confirming, use `terraform plan -destroy`. Only objects in this configuration\'s state are affected, and your files stay as they are, so the same configuration can be applied again later.',
    },
    {
      term: 'prevent_destroy',
      text: 'Another `lifecycle` setting. With `prevent_destroy = true`, Terraform answers any plan that would destroy the object, including a replacement and a full `terraform destroy`, with an error. It is a guard against accidents, not a lock: the setting lives in the resource block, so deleting the whole block removes the guard too, and the object is then planned for destruction.',
    },
    {
      term: 'terraform fmt',
      text: 'Rewrites configuration files in the current directory into the canonical style: two spaces per nesting level, equals signs of neighboring arguments lined up, consistent spacing. It prints the names of the files it changed. It is deliberately opinionated and has no settings. It changes layout only: it never renames anything, reorders blocks or corrects a mistake, although it does report files it cannot parse.',
    },
    {
      term: 'fmt options',
      text: '`-check` writes nothing; it lists files that are not formatted and exits with a non-zero status if there are any, which is what a pull request check needs. `-diff` shows the changes. `-recursive` also processes subdirectories, which the command otherwise ignores. Giving a file or directory as an argument limits the run to it.',
    },
    {
      term: 'Style conventions',
      text: 'The HashiCorp style guide goes further than the formatter. Among its recommendations: `#` for comments; lower-case names with underscores; resource names that are nouns and do not repeat the resource type (`aws_instance.api`, not `aws_instance.api_instance`); a `type` and `description` for every variable; meta-arguments such as `count` and `for_each` first in a block and `lifecycle` last; and running `terraform fmt` and `terraform validate` before every commit.',
    },
  ],
  examples: [
    {
      title: 'An apply from prompt to summary',
      goal: 'Follow one interactive apply and see where the decision is made.',
      code: text(`$ terraform apply
...
  # random_pet.mascot will be created
  + resource "random_pet" "mascot" {
      + id        = (known after apply)
      + length    = 2
      + separator = "-"
    }

Plan: 1 to add, 0 to change, 0 to destroy.

Do you want to perform these actions?
  Terraform will perform the actions described above.
  Only 'yes' will be accepted to approve.

  Enter a value: yes

random_pet.mascot: Creating...
random_pet.mascot: Creation complete after 0s [id=brave-heron]

Apply complete! Resources: 1 added, 0 changed, 0 destroyed.`),
      steps: [
        'No plan file was given, so apply made its own plan. It is the same output `terraform plan` would have printed.',
        'Up to the prompt nothing has changed. Typing anything but `yes` (an empty line, `y`, `no`) ends the command there.',
        'After `yes`, each resource reports when its action starts and finishes, and the state is updated as it goes.',
        'The summary uses the past tense of the plan line: what was "to add" is now "added". Run `terraform apply` again and it reports that there is nothing to do.',
      ],
    },
    {
      title: 'Update or replacement?',
      goal: 'Predict from a plan whether an object survives a change.',
      code: text(`  # local_file.greeting must be replaced
-/+ resource "local_file" "greeting" {
      ~ content  = "Hello" -> "Hello again" # forces replacement
      ~ id       = "f7ff9e..." -> (known after apply)
        filename = "./greeting.txt"
        # (2 unchanged attributes hidden)
    }

  # aws_instance.api will be updated in-place
  ~ resource "aws_instance" "api" {
        id   = "i-0d1c2b3a4f5e67890"
      ~ tags = {
          ~ "owner" = "platform" -> "payments"
        }
        # (30 unchanged attributes hidden)
    }

Plan: 1 to add, 1 to change, 1 to destroy.`),
      steps: [
        'The file resource is marked `-/+`, and the `content` line carries `# forces replacement`: this provider cannot edit a file it wrote, it deletes it and writes a new one.',
        'The instance is marked `~`. Only a tag changes, the `id` line has no arrow, and the machine keeps running.',
        'The summary confirms the reading: the replacement is one add and one destroy, the tag edit is the one change.',
        'For a file, a replacement costs nothing. For a database it could mean an outage and an empty database, which is why this annotation is the first thing to look for in any plan.',
      ],
    },
    {
      title: 'Removing one resource, then everything',
      goal: 'Destroy a single resource the declarative way and compare it with a full destroy.',
      code: text(`# 1. delete the block  resource "local_file" "greeting" { ... }  from the file
$ terraform apply
  # local_file.greeting will be destroyed
  # (because local_file.greeting is not in configuration)
  - resource "local_file" "greeting" {
      - content  = "Hello again" -> null
      - filename = "./greeting.txt" -> null
      # ...
    }

Plan: 0 to add, 0 to change, 1 to destroy.
...
Apply complete! Resources: 0 added, 0 changed, 1 destroyed.

# 2. later, tear the whole project down
$ terraform plan -destroy
Plan: 0 to add, 0 to change, 1 to destroy.
$ terraform destroy
...
Do you really want to destroy all resources?
  Terraform will destroy all your managed infrastructure, as shown above.
  There is no undo. Only 'yes' will be accepted to confirm.

  Enter a value: yes

random_pet.mascot: Destroying... [id=brave-heron]
random_pet.mascot: Destruction complete after 0s

Destroy complete! Resources: 1 destroyed.`),
      steps: [
        'The file is gone from the configuration but still in the state, so an ordinary apply plans a `-` for it and even says why.',
        '`terraform plan -destroy` is the rehearsal: it lists what a destroy would remove and stops.',
        '`terraform destroy` shows the same plan and asks its own, more alarming question. After `yes` the remaining resource is destroyed.',
        'The `.tf` files are untouched. A new `terraform apply` would create a pet again, though not the same one: destroyed objects do not come back.',
      ],
    },
    {
      title: 'Formatting as a check',
      goal: 'See what the formatter would change without letting it write, as a pipeline does.',
      code: text(`$ cat storage.tf
resource "aws_s3_bucket" "archive" {
bucket = "northwind-archive"
    force_destroy=false
}

$ terraform fmt -check -diff
storage.tf
--- old/storage.tf
+++ new/storage.tf
@@ -1,4 +1,4 @@
 resource "aws_s3_bucket" "archive" {
-bucket = "northwind-archive"
-    force_destroy=false
+  bucket        = "northwind-archive"
+  force_destroy = false
 }
$ echo $?
(not zero)

$ terraform fmt
storage.tf`),
      steps: [
        'With `-check` the file on disk stays as it was. The name is printed because it is not in canonical format, and the exit status is not zero, so a pipeline step fails.',
        '`-diff` shows the repair: both arguments indented by two spaces, spaces around `=`, and the two equals signs aligned.',
        'The plain `terraform fmt` at the end performs that rewrite and prints the file name once more. A second run prints nothing.',
        'The bucket name, the argument order and the resource name are exactly as before. Formatting cannot change what a configuration does.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Believing a failed apply undoes itself',
      text: 'After an error it is tempting to assume that everything is back to where it was. It is not: the resources created before the error exist and are in the state. Do not delete the state or clean up by hand. Read the error, fix its cause and apply again; Terraform continues from what is already there.',
    },
    {
      title: 'Reading -/+ as a harmless update',
      text: 'The symbols `~` and `-/+` both appear on resources you only edited, and they mean very different things. `-/+` destroys the object. Its ID changes, anything that pointed at the old ID has to follow, and data stored only in the object is lost. Check every `# forces replacement` before approving.',
    },
    {
      title: 'Relying on prevent_destroy after removing the block',
      text: 'The guard is configuration. When a resource block is deleted, perhaps during a tidy-up or by moving code carelessly, its `lifecycle` settings go with it, and the plan simply shows the object as to be destroyed. The plan is still your safety net: read the destroy lines before you approve.',
    },
    {
      title: 'Using terraform destroy to remove one thing',
      text: '`terraform destroy` always means everything. Narrowing it with `-target` works, but leaves the resource block in place, so the next apply builds the resource again. The lasting way to remove one resource is to delete its block and apply.',
      wrong: text(`$ terraform destroy -target=aws_s3_bucket.archive
# the block is still in storage.tf: the next apply recreates the bucket`),
      right: text(`# delete the aws_s3_bucket.archive block from storage.tf, then:
$ terraform apply`),
    },
    {
      title: 'Expecting fmt to find mistakes',
      text: 'A file that `terraform fmt` accepts is tidy, not correct. The formatter does not notice a misspelled reference, a missing required argument or a badly chosen name. Run `terraform validate` as well; the two commands answer different questions.',
    },
  ],
  docs: [
    doc('terraform apply command', 'https://developer.hashicorp.com/terraform/cli/commands/apply'),
    doc(
      'terraform destroy command',
      'https://developer.hashicorp.com/terraform/cli/commands/destroy',
    ),
    doc('terraform fmt command', 'https://developer.hashicorp.com/terraform/cli/commands/fmt'),
    doc('Style guide', 'https://developer.hashicorp.com/terraform/language/style'),
    doc(
      'The lifecycle meta-argument',
      'https://developer.hashicorp.com/terraform/language/meta-arguments/lifecycle',
    ),
    doc(
      'Tutorial: apply Terraform configuration',
      'https://developer.hashicorp.com/terraform/tutorials/cli/apply',
    ),
  ],
};

const importInspectLesson: LessonSource = {
  skillId: 'tf-import-inspect',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to bring infrastructure that already exists under Terraform management with import blocks or the import command, how to read what Terraform has recorded with the state, show and output commands, and how to switch on detailed logs when Terraform itself misbehaves.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Terraform manages a real object only if two things exist: a `resource` block in the configuration and an entry in the state that links that block to the object. For resources Terraform created, apply wrote the entry. But most organizations also have infrastructure that was made by hand or by another tool. Terraform knows nothing about it, and a `resource` block written for it would simply make Terraform try to create a second copy. Importing closes the gap: it writes the state entry for an object that already exists.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  real[(Existing object)]
  cfg[resource block]
  state[(State entry)]
  real -->|import: by ID| state
  cfg -->|address| state
  you([You, or generated config]) --> cfg
  state --> plan[terraform plan]
  cfg --> plan
  plan --> clean{No changes?}
  clean -->|no| you
  clean -->|yes| managed([Managed by Terraform])`,
      caption:
        'Importing links an existing object to a resource block. The import finds the object by its ID and records it in the state under the address of the resource block. The block itself is written by you or generated as a draft. A plan then compares the block with the imported object; you adjust the block until the plan shows no changes, and from then on the object is managed by Terraform.',
    },
    {
      kind: 'paragraph',
      text: 'There are two ways to import. The current one is an `import` block in the configuration, with `to` (the address of the resource block) and `id` (how the provider identifies the object). It is planned and applied like any change, so it can be reviewed, and a plan can even draft the missing `resource` block for you. The older one is the command `terraform import ADDRESS ID`, which writes to the state immediately, one resource per call, and requires you to have written the `resource` block first. Neither changes the real object, and neither brings along other objects that belong to it.',
    },
    {
      kind: 'paragraph',
      text: 'Once objects are in the state, a family of read-only commands lets you look at them without opening the state file, which you should never edit or parse by hand:',
    },
    {
      kind: 'list',
      items: [
        '`terraform state list`: the addresses of everything in the state, one per line.',
        '`terraform state show ADDRESS`: the recorded attributes of one resource instance.',
        '`terraform show`: the whole current state in readable form, or a saved plan if you name the file. `-json` makes it machine-readable.',
        '`terraform output`: the output values of the root module. `-json` and `-raw` are for scripts.',
        '`terraform graph` prints the dependency graph in DOT format for drawing, and `terraform console` opens a prompt for trying out expressions against the state.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'The last tool of this lesson is for the day Terraform itself seems to be the problem: a crash, or a provider error that explains nothing. Setting the environment variable `TF_LOG` makes Terraform write a detailed log of what it and its providers are doing. The levels are, from most to least detail, `TRACE`, `DEBUG`, `INFO`, `WARN` and `ERROR`.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: "Practice on your own machine with Terraform installed. The inspection commands and logging work with any state, so a few `local` and `random` resources are enough: apply them, list them, show them, then run a plan with `TF_LOG=TRACE` and read the result. Import needs something that already exists; HashiCorp's import tutorial uses a Docker container on your computer, which costs nothing.",
    },
  ],
  concepts: [
    {
      term: 'What import does not do',
      text: 'Import records; it does not create, copy or change infrastructure. The `terraform import` command does not write configuration. No form of import discovers related objects: a network and its subnets are separate resources with separate imports. And import does not check your configuration for you: the plan after the import does that. One more rule: bind each real object to one address only. Importing the same object twice gives two resources that both believe they own it.',
    },
    {
      term: 'The import block',
      text: 'A top-level block with `to` and `id`. Instances of resources with `count` or `for_each` are addressed with an index or key (`to = aws_instance.build_agent[0]`), resources in a child module with the module path in front. The plan lists the resource as "will be imported" and counts it in the summary as `1 to import`. The block is idempotent: after the apply it does nothing more, and you can delete it or keep it as a note of where the resource came from.',
      code: text(`import {
  to = aws_s3_bucket.photos
  id = "northwind-photos"
}`),
    },
    {
      term: 'Generating configuration',
      text: '`terraform plan -generate-config-out=FILE` writes a `resource` block for every `import` block whose target is not in the configuration yet, filled with the settings the provider reports. The file must not exist beforehand. The feature is marked experimental and its result is a draft: it may list every possible argument, occasionally ones that conflict, so read it, trim it and move it where it belongs before you apply.',
    },
    {
      term: 'The terraform import command',
      text: "`terraform import [options] ADDRESS ID`. The address must already exist as a `resource` block (an empty body is enough to start), otherwise the command stops and tells you to add it. On success the object is in the state straight away; there was no plan to review. Quote addresses that contain brackets so the shell leaves them alone, for example `'aws_instance.build_agent[0]'`.",
    },
    {
      term: 'After an import: plan until clean',
      text: 'Whichever way you imported, run `terraform plan` next. Every difference between your `resource` block and the real object shows up as a proposed change. Edit the block until the plan proposes nothing (or only changes you actually want). Skipping this step and applying means Terraform alters the imported object to fit a half-written block.',
    },
    {
      term: 'state list and state show',
      text: '`terraform state list` prints addresses, including data sources and resources inside modules, and accepts an address to filter by: a resource address lists its instances, a module address everything inside that module. `terraform state show ADDRESS` takes exactly one resource instance and prints its attributes the way they are stored. Its output is for people; for programs use `terraform show -json`.',
    },
    {
      term: 'terraform show',
      text: 'With no argument it prints the latest state: each resource as a block with all attributes, followed by the outputs. With the path of a saved plan it prints that plan in the familiar plan format. `-json` gives a documented JSON structure of the state or plan for tools; be aware that JSON output contains sensitive values in plain text.',
    },
    {
      term: 'terraform output',
      text: 'Reads root module outputs from the state, so it shows what the last apply stored. Without a name it lists all of them and prints `<sensitive>` for outputs marked sensitive. With a name it prints that one value, in Terraform syntax (a string appears in quotes) and without redaction. `-raw` prints a single string, number or boolean with no decoration, ideal for shell scripts. `-json` handles every type, including lists and maps. Outputs of child modules are not shown unless the root module re-exports them.',
    },
    {
      term: 'TF_LOG and its relatives',
      text: '`TF_LOG=LEVEL` switches logging on for Terraform and its providers together. `TF_LOG_CORE` and `TF_LOG_PROVIDER` take the same levels but switch on only Terraform itself or only the provider plugins. Logs are written to stderr, apart from the normal output. `TF_LOG_PATH=FILE` sends them to a file instead, appending on every run; it does nothing unless one of the level variables is set. Unset the variables to return to normal.',
    },
  ],
  examples: [
    {
      title: 'Importing with an import block',
      goal: 'Bring an existing bucket under management in a way that a colleague can review.',
      code: text(`$ cat photos.tf
import {
  to = aws_s3_bucket.photos
  id = "northwind-photos"
}

resource "aws_s3_bucket" "photos" {
  bucket = "northwind-photos"
}

$ terraform plan
aws_s3_bucket.photos: Preparing import... [id=northwind-photos]
aws_s3_bucket.photos: Refreshing state... [id=northwind-photos]
...
  # aws_s3_bucket.photos will be imported
    resource "aws_s3_bucket" "photos" {
        bucket = "northwind-photos"
        # ...
    }

Plan: 1 to import, 0 to add, 0 to change, 0 to destroy.

$ terraform apply
...
Apply complete! Resources: 1 imported, 0 added, 0 changed, 0 destroyed.`),
      steps: [
        'The `import` block names the real bucket by its ID and points at the resource block that will manage it. Both are ordinary configuration and can go through a pull request.',
        'The plan looks the bucket up, compares it with the resource block and finds them in agreement: one import, no other action. Had the block differed, the summary would also show `1 to change`.',
        'Apply writes the state entry. The bucket itself was not modified at any point.',
        'A second `terraform plan` now reports no changes. The `import` block has done its work and can stay or go.',
      ],
    },
    {
      title: 'Letting a plan draft the resource block',
      goal: 'Import a hand-made server without typing all of its arguments.',
      code: text(`$ cat import.tf
import {
  to = aws_instance.build_agent
  id = "i-0b7a6c5d4e3f21098"
}

$ terraform plan -generate-config-out=generated.tf
...
  # aws_instance.build_agent will be imported
  # (config will be generated)
...
Plan: 1 to import, 0 to add, 0 to change, 0 to destroy.

$ head -n 6 generated.tf
# __generated__ by Terraform
# Please review these resources and move them into your main configuration files.

# __generated__ by Terraform from "i-0b7a6c5d4e3f21098"
resource "aws_instance" "build_agent" {
  ami = "ami-0cc99dd88ee77ff66"`),
      steps: [
        'There is no `resource "aws_instance" "build_agent"` block anywhere. A normal plan would stop with an error about the missing configuration for the import target.',
        'With `-generate-config-out`, the plan asks the provider for the settings of the server and writes a block to the new file `generated.tf`.',
        'The file begins with a reminder to review it. Remove arguments you do not want to manage, replace literal values with references and variables, and move the block next to related resources.',
        'Nothing has been imported yet: this was only a plan. `terraform apply` performs the import once the configuration looks right.',
      ],
    },
    {
      title: 'Finding a resource and reading a value',
      goal: 'Use the inspection commands in the order you usually need them.',
      code: text(`$ terraform state list
random_pet.mascot
module.site.local_file.page["about"]
module.site.local_file.page["home"]

$ terraform state show random_pet.mascot
# random_pet.mascot:
resource "random_pet" "mascot" {
    id        = "brave-heron"
    length    = 2
    separator = "-"
}

$ terraform output
admin_token = <sensitive>
mascot = "brave-heron"

$ terraform output -raw mascot
brave-heron
$ terraform output -json
{ "admin_token": { "sensitive": true, "type": "string", "value": "s3cr3t-example" }, ... }`),
      steps: [
        '`state list` answers "what is there, and what is it called". Note the module path and the `for_each` keys in the addresses.',
        '`state show` takes one of those addresses and prints what the state holds for it. To show a keyed instance, quote the address: `terraform state show \'module.site.local_file.page["home"]\'`.',
        'The plain `output` listing hides the sensitive value. `-raw` gives the bare text of one output, with no quotes and no trailing line break, ready for `$(...)` in a script.',
        '`-json` reveals the token. Marking a value sensitive keeps it off the screen in normal use; it does not protect it from anyone who can run commands against the state.',
      ],
    },
    {
      title: 'Capturing a log for a bug report',
      goal: "Record what a provider does during a failing plan without drowning in Terraform's own messages.",
      code: text(`$ export TF_LOG_PROVIDER=TRACE
$ export TF_LOG_CORE=ERROR
$ export TF_LOG_PATH=./provider-trace.log
$ terraform plan
(the plan fails with the same error as before)

$ grep -c . provider-trace.log
2317
$ unset TF_LOG_PROVIDER TF_LOG_CORE TF_LOG_PATH`),
      steps: [
        'Two separate levels: everything from the provider plugins, only errors from Terraform itself. Setting `TF_LOG=TRACE` instead would log both in full.',
        'Because `TF_LOG_PATH` is set, the log goes to the file and the terminal shows only the normal output. Without it, the log lines would arrive on stderr, mixed into the terminal.',
        'The file grows with every run, since Terraform appends. Remove it before reproducing the problem if you want a clean log.',
        'Unsetting the variables ends logging. Read the log before sharing it: it records requests and responses in detail.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting the import command to write configuration',
      text: '`terraform import` fills the state and nothing else. If the `resource` block is missing it refuses to run; if the block is incomplete, the next plan proposes changes to the real object. Only the `import` block together with `-generate-config-out` produces configuration, and that is a draft to be reviewed.',
    },
    {
      title: 'Applying straight after an import',
      text: 'An import that succeeded proves only that the object was found. Whether your configuration describes it correctly is a separate question, answered by `terraform plan`. Applying without reading that plan can change settings of a production resource that nobody meant to touch.',
      wrong: text(`$ terraform import aws_s3_bucket.photos northwind-photos
$ terraform apply -auto-approve`),
      right: text(`$ terraform import aws_s3_bucket.photos northwind-photos
$ terraform plan        # edit the resource block until this shows no changes`),
    },
    {
      title: 'Setting TF_LOG_PATH and waiting for a file',
      text: 'The path variable only redirects a log that is being produced. On its own it produces nothing, and no file appears. Set a level as well: `TF_LOG`, or `TF_LOG_CORE` and `TF_LOG_PROVIDER`.',
    },
    {
      title: 'Reaching for TRACE logs to fix a configuration error',
      text: 'Verbose logs describe the inner workings of Terraform and its providers. A typo, a wrong reference or an unexpected change in a plan is explained far better by the error message itself, by `terraform validate` and by reading the plan. Turn logging on when those have been ruled out and the tool itself is in doubt: a crash, a suspected bug, an API error with no detail.',
    },
    {
      title: 'Treating <sensitive> as protection',
      text: 'The placeholder appears in the output listing and in plans, but the value is stored in the state in plain text and is printed by `terraform output NAME`, `terraform output -json` and `terraform show -json`. Anyone who may read the state may read the secret, so access to the state is what has to be restricted.',
    },
  ],
  docs: [
    doc('Import existing resources', 'https://developer.hashicorp.com/terraform/language/import'),
    doc(
      'Generating configuration for imported resources',
      'https://developer.hashicorp.com/terraform/language/import/generating-configuration',
    ),
    doc(
      'terraform import command',
      'https://developer.hashicorp.com/terraform/cli/commands/import',
    ),
    doc(
      'terraform state list command',
      'https://developer.hashicorp.com/terraform/cli/commands/state/list',
    ),
    doc('terraform show command', 'https://developer.hashicorp.com/terraform/cli/commands/show'),
    doc(
      'terraform output command',
      'https://developer.hashicorp.com/terraform/cli/commands/output',
    ),
    doc('Debugging Terraform', 'https://developer.hashicorp.com/terraform/internals/debugging'),
  ],
};

export const workflowLessons: readonly LessonSource[] = [
  workflowLesson,
  applyDestroyLesson,
  importInspectLesson,
];
