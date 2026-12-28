import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS =
  'Terraform 1.12 and HCP Terraform (Terraform Associate 004 objectives as of December 2026)';

const modulesLesson: LessonSource = {
  skillId: 'tf-modules',
  version: 1,
  versions: VERSIONS,
  summary:
    'How Terraform packages configuration into modules: where module code comes from and when it is installed, what a child module can and cannot see, how values go in through variables and come out through outputs, and how to pin the version of a module you depend on.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A module is a directory of `.tf` files that Terraform treats as one unit. You have used one all along: the directory in which you run `terraform plan` is the root module. A root module can call other modules with `module` blocks; a module that is called is a child module. Modules exist for the same reason functions do: write a piece of infrastructure once (a network, a queue with its alarms, a bucket with the right settings), give it a few parameters, and use it many times without copying it.',
    },
    {
      kind: 'paragraph',
      text: 'A `module` block has a label, which is the local name of the call, a `source` that says where the code is, and arguments that set the input variables of the module. The same module can be called several times under different labels.',
    },
    {
      kind: 'code',
      code: text(`module "storage" {
  source = "./modules/storage"

  prefix      = "demo"
  environment = var.environment
}`),
      caption:
        'A call to a local module. `source` is a meta-argument; `prefix` and `environment` are inputs that the module declares as variables.',
    },
    {
      kind: 'paragraph',
      text: 'The `source` string decides where Terraform looks. Its shape is what you read:',
    },
    {
      kind: 'list',
      items: [
        'Local path: starts with `./` or `../`, for example `./modules/storage`. The directory is used where it is; nothing is downloaded.',
        'Public Terraform Registry: three parts, `<NAMESPACE>/<NAME>/<PROVIDER>`, for example `hashicorp/consul/aws`.',
        'Private registry: the same three parts with a host name in front, for example `app.terraform.io/<ORGANIZATION>/<NAME>/<PROVIDER>` for the private registry of an HCP Terraform organization.',
        'Git: any Git URL prefixed with `git::`, or the shorthand `github.com/<ORGANIZATION>/<REPOSITORY>`. A `?ref=` at the end selects a tag, branch or commit; without it you get the default branch.',
        'HTTP archive: an `https://` URL that ends in an archive extension such as `.zip` or `.tar.gz`.',
        'Object storage: `s3::` and `gcs::` prefixes for an archive in an S3 or Google Cloud Storage bucket. Recognize them; you will rarely write them.',
        'A double slash selects a subdirectory of whatever was fetched, as in `hashicorp/consul/aws//modules/consul-cluster`.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Module code has to be installed before Terraform can plan. `terraform init` does that along with providers and the backend (`terraform get` installs modules only). Remote modules are downloaded into `.terraform/modules` inside the working directory, a cache that is not committed. Whenever you add a `module` block or change its `source` or `version`, run init again; until then, plan stops with an error that the module is not installed. Editing the files of a local module needs no init, because Terraform reads that directory directly.',
    },
    {
      kind: 'paragraph',
      text: 'The most important rule is scope. A child module is a closed box. Inside, it can refer only to its own variables, locals, resources and data sources, and to the modules it calls itself. It cannot see the variables or resources of its caller, and the caller cannot see the resources inside it. Values cross the boundary in exactly two ways: in through input variables, set as arguments of the `module` block, and out through output values, read by the caller as `module.<label>.<output>`.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  subgraph root [Root module]
    rv[var.environment]
    mcall[module storage block]
    ro[output bucket_name]
  end
  subgraph child [Child module in modules/storage]
    cv[variable environment]
    res[resources]
    co[output name]
  end
  rv --> mcall
  mcall -->|argument environment| cv
  cv --> res
  res --> co
  co -->|module.storage.name| ro`,
      caption:
        'How a value travels. The root module passes its own variable into the module block as an argument. Inside the child module the argument arrives in a variable, which the resources use. A result leaves the child through an output, and the root reads it as module.storage.name, here to re-export it as a root output. There is no other path between the two modules.',
    },
    {
      kind: 'paragraph',
      text: 'One thing is inherited: provider configurations. A child module automatically uses the default (unaliased) configuration of each provider from its caller, so a reusable module contains no `provider` blocks. It does declare which providers it needs in `required_providers`. To hand a child a different configuration, the caller uses the `providers` meta-argument, for example `providers = { aws = aws.west }`.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Run this on your own machine: reading is not a substitute. Modules need no cloud account. Create a root module that calls a local module built from the `random` and `local` providers, run `terraform init` and watch the "Initializing modules" lines, then break things on purpose: use a variable the child does not declare, read a resource of the child from the root, add a `version` to a local module. Each error message teaches one rule of this lesson.',
    },
  ],
  concepts: [
    {
      term: 'Root module and child modules',
      text: 'Every configuration has exactly one root module: the `.tf` files in the working directory. Anything called with a `module` block is a child, and children can call modules of their own. Only the root module receives values from `-var`, `.tfvars` files and `TF_VAR_` environment variables, only its outputs are printed after `terraform apply` and by `terraform output`, and only it configures the backend.',
    },
    {
      term: 'Inputs: variables of the child',
      text: 'The arguments of a `module` block, apart from meta-arguments, must be names of variables that the child declares. A child variable without a `default` is required: leaving it out is an error. Passing an argument the child does not declare is an error too. A variable in the root with the same name as one in the child is unrelated to it; to pass it on you write `name = var.name` in the block.',
    },
    {
      term: 'Outputs: the only way out',
      text: 'A child exposes values with `output` blocks, and the caller reads `module.<label>.<output>`. Nothing else inside the child is addressable from outside. With nesting, every level has to pass a value up itself: if the root calls `platform` and `platform` calls `database`, the root can read an output of `database` only if `platform` re-exports it. Using a module output in another block also gives Terraform the dependency, so `depends_on` is rarely needed.',
    },
    {
      term: 'version and version constraints',
      text: 'For registry modules, public or private, the `version` argument takes a constraint, and Terraform installs the newest version that satisfies it. `= 2.1.0` or a bare `2.1.0` is exact; `>=`, `<=`, `>`, `<` and `!=` compare; several constraints separated by commas must all hold. `~>` lets only the right-most component you wrote increase: `~> 2.1` accepts 2.1 up to but not including 3.0, and `~> 2.1.0` accepts only 2.1.x. Without `version`, the newest release is installed. `version` is not allowed for any other kind of source: a Git module is pinned with `?ref=`, and a local module is whatever its directory contains.',
    },
    {
      term: 'Installed versus newest',
      text: 'Init leaves an installed module alone as long as it satisfies the constraint. `terraform init -upgrade` selects the newest allowed version again. The dependency lock file `.terraform.lock.hcl` records provider selections only, never modules, so a fresh checkout resolves each constraint anew and may install a newer module than your colleague has. When identical module code everywhere matters, use an exact version.',
    },
    {
      term: 'count and for_each on modules',
      text: 'A `module` block accepts `count` and `for_each`, which create several instances of the whole module. Instances are addressed as `module.<label>[0]` or `module.<label>["key"]`, and their outputs as `module.<label>["key"].<output>`. In plans the index sits right after the module name: `module.site["blog"].random_pet.name`. A module that contains its own `provider` block cannot be used with `count`, `for_each` or `depends_on`, one more reason to keep provider configuration in the root.',
    },
    {
      term: 'Standard module structure',
      text: 'By convention a reusable module has `main.tf` (the entry point with the resources), `variables.tf`, `outputs.tf` and a `README.md`; nested modules go under `modules/` and usage samples under `examples/`. Every variable and output should have a `description`. Terraform itself loads all `.tf` files of a directory and does not care about their names: the structure is for people and for tools that generate documentation.',
    },
    {
      term: 'Publishing to the public registry',
      text: 'To recognize, not to memorize in depth: a module on the public Terraform Registry lives in a public GitHub repository named `terraform-<PROVIDER>-<NAME>`, follows the standard structure, and is released by pushing Git tags that are semantic versions such as `v1.4.0`. The registry reads the tags to list versions. A private registry (in HCP Terraform or Terraform Enterprise) gives an organization the same versioned experience for internal modules.',
    },
  ],
  examples: [
    {
      title: 'A local module from scratch',
      goal: 'Write a child module that needs no cloud account, call it from a root module, and pass one value in and one value out.',
      code: text(`# modules/greeting/variables.tf
variable "recipient" {
  type        = string
  description = "Who the note is for."
}

# modules/greeting/main.tf
resource "random_pet" "signature" {
  length = 2
}

resource "local_file" "note" {
  filename = "\${path.root}/note-\${var.recipient}.txt"
  content  = "Hello \${var.recipient}, from \${random_pet.signature.id}"
}

# modules/greeting/outputs.tf
output "path" {
  value       = local_file.note.filename
  description = "Where the note was written."
}

# main.tf (root)
module "greeting" {
  source    = "./modules/greeting"
  recipient = "team"
}

output "note_path" {
  value = module.greeting.path
}`),
      steps: [
        'The child declares one required input, `recipient`, and one output, `path`. Everything else in it, such as `random_pet.signature`, is private.',
        'The root sets the input as an argument of the `module` block. Writing `var.recipient` inside the child works because the child declares that variable itself.',
        '`terraform init` prints "Initializing modules..." and registers the local module; nothing is downloaded for it, but the `random` and `local` providers that the child needs are installed.',
        'After `terraform apply`, only `note_path` is printed. The output `path` of the child is visible to the root as `module.greeting.path`, and the root chose to re-export it.',
        'In the plan the resources appear as `module.greeting.random_pet.signature` and `module.greeting.local_file.note`: the label of the call is part of every address.',
      ],
    },
    {
      title: 'A registry module with a pinned version',
      goal: 'Read a call to a module from the public Terraform Registry and predict which version is installed.',
      code: text(`module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 5.8"

  name = "demo"
  cidr = "10.0.0.0/16"
}

$ terraform init
Initializing modules...
Downloading registry.terraform.io/terraform-aws-modules/vpc/aws 5.21.0 for vpc...
- vpc in .terraform/modules/vpc`),
      steps: [
        'Three parts and no host name: the namespace `terraform-aws-modules`, the module `vpc`, and the provider `aws`. That is a public registry address.',
        '`~> 5.8` allows the minor number to grow: any 5.x from 5.8 on, never 6.0. Init picks the newest match that is published at that moment, here 5.21.0.',
        'The code lands in `.terraform/modules/vpc`. Running init again keeps this version; `terraform init -upgrade` would look for a newer 5.x.',
        'Had the constraint been `~> 5.8.0`, only 5.8.x releases would qualify. With `version = "5.8.1"`, every machine installs exactly that release.',
        'After changing the `version` argument, init must run again before plan works.',
      ],
    },
    {
      title: 'Connecting two modules through the root',
      goal: 'Give one module a value that another module produces, without either module knowing about the other.',
      code: text(`# main.tf (root)
module "files" {
  source    = "./modules/files"
  for_each  = toset(["alpha", "beta"])
  file_name = each.key
  signature = module.names.signature
}

module "names" {
  source = "./modules/names"
  words  = 3
}

output "written" {
  value = [for f in module.files : f.path]
}`),
      steps: [
        'The `names` module must declare `output "signature"`; the `files` module must declare the variables `file_name` and `signature` and an `output "path"`. Without those declarations the references are errors.',
        'The root is the switchboard: it reads `module.names.signature` and passes it into each instance of `files`. Sibling modules never refer to each other directly.',
        'Because `module "files"` refers to `module.names`, Terraform creates what `names` contains first, although its block is written second. The order of blocks in a file plays no role.',
        '`for_each` creates one instance of the whole module per key, addressed as `module.files["alpha"]` and `module.files["beta"]`. The `for` expression collects the `path` output of every instance.',
      ],
    },
    {
      title: 'Pinning a module that comes from Git',
      goal: 'Call a module directly from a Git repository and make sure the code cannot change unnoticed.',
      code: text(`module "alarms" {
  source = "git::https://git.example.com/ops/terraform-alarms.git//modules/latency?ref=v1.6.2"

  service   = "checkout"
  threshold = 300
}`),
      steps: [
        'The `git::` prefix tells Terraform to clone the repository. `//modules/latency` selects a subdirectory of it as the module.',
        '`?ref=v1.6.2` checks out that tag. A branch name or a commit hash works as well; a commit hash is the strictest pin.',
        'There is no `version` argument, and adding one would be an error, because this source is not a registry.',
        'To move to a newer release, change the `ref` and run `terraform init` again.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting the child to see the variables of the root',
      text: 'It feels natural that `var.environment`, declared once in the root, is available everywhere. It is not: each module has its own variables, and a child that uses an undeclared one fails validation. Declare the variable in the child and pass the value in the `module` block. The repetition is deliberate: the `variables.tf` of a module is its complete list of inputs.',
      wrong: text(`# root
module "storage" {
  source = "./modules/storage"
}
# modules/storage/main.tf uses var.environment without declaring it`),
      right: text(`# root
module "storage" {
  source      = "./modules/storage"
  environment = var.environment
}
# modules/storage/variables.tf
variable "environment" {
  type = string
}`),
    },
    {
      title: 'Reaching into a module for one of its resources',
      text: 'An expression such as `module.storage.aws_s3_bucket.this.arn` is invalid, however tempting. The caller can read declared outputs only. Add an `output` to the module and read `module.storage.<output>`. If the module is not yours, check its documented outputs; the registry page of a module lists them.',
    },
    {
      title: 'Using version with a source that is not a registry',
      text: 'Version constraints are answered by a registry, which knows the list of releases. A local path, a Git URL or an archive has no such list, so `version` is rejected there. Pin Git sources with `?ref=`, and treat local modules as part of the repository they live in.',
    },
    {
      title: 'Trusting the lock file to freeze modules',
      text: 'The dependency lock file pins providers and says nothing about modules. With a loose constraint such as `>= 2.0`, or none, a new clone of the repository can install a newer module release than the one you tested. Use an exact version or a narrow `~>` constraint, and upgrade deliberately with `terraform init -upgrade`.',
    },
    {
      title: 'Renaming a module call without thinking about state',
      text: 'The label of a `module` block is part of the address of everything inside it. Change `module "net"` to `module "network"` and Terraform sees objects to destroy at the old addresses and objects to create at the new ones. A `moved` block from `module.net` to `module.network`, covered in the lesson on drift and state changes, tells Terraform that it is the same module.',
    },
  ],
  docs: [
    doc('Modules overview', 'https://developer.hashicorp.com/terraform/language/modules'),
    doc(
      'module block reference (source and version)',
      'https://developer.hashicorp.com/terraform/language/block/module',
    ),
    doc(
      'Use modules from the registry',
      'https://developer.hashicorp.com/terraform/registry/modules/use',
    ),
    doc(
      'Standard module structure',
      'https://developer.hashicorp.com/terraform/language/modules/develop/structure',
    ),
    doc(
      'Providers within modules',
      'https://developer.hashicorp.com/terraform/language/modules/develop/providers',
    ),
    doc(
      'Version constraints',
      'https://developer.hashicorp.com/terraform/language/expressions/version-constraints',
    ),
    doc('Publishing modules', 'https://developer.hashicorp.com/terraform/registry/modules/publish'),
    doc('terraform get', 'https://developer.hashicorp.com/terraform/cli/commands/get'),
  ],
};

const backendsLesson: LessonSource = {
  skillId: 'tf-backends-locking',
  version: 1,
  versions: VERSIONS,
  summary:
    'Where Terraform keeps state and how it is protected: the default local backend and its files, state locking and what to do about a stuck lock, configuring a remote backend with the backend block, moving state between backends, and reading the outputs of another configuration.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'State is the record that ties each resource in your configuration to a real object. A backend is the place where Terraform stores that record. You have always had one: with no backend configured, Terraform uses the `local` backend, which writes the state to a file named `terraform.tfstate` in the working directory and runs every operation on your machine. When state is rewritten, the previous version is kept next to it as `terraform.tfstate.backup`. If you use CLI workspaces, each workspace other than `default` gets its own state file under the directory `terraform.tfstate.d`.',
    },
    {
      kind: 'paragraph',
      text: 'A file on one laptop works for one person. A team needs two more things. First, a single shared copy of state that everyone and every pipeline reads and writes, which is what a remote backend provides: state stored in an S3 bucket, an Azure storage container, a Google Cloud Storage bucket, a PostgreSQL database, HCP Terraform and so on. Second, protection against two runs writing that copy at once, which is state locking.',
    },
    {
      kind: 'paragraph',
      text: 'Locking is automatic. Before any operation that could write state (`apply`, `destroy`, `plan`, `import`, the `terraform state` subcommands that modify state), Terraform acquires a lock from the backend, and it releases the lock when the operation ends. While the lock is held, another operation on the same state does not continue: by default it fails immediately with an error that shows who holds the lock. Not every backend supports locking; the documentation of each backend says whether it does.',
    },
    {
      kind: 'diagram',
      mermaid: `sequenceDiagram
  participant A as Engineer A
  participant S as Backend with locking
  participant B as Engineer B
  A->>S: apply, acquire lock
  S-->>A: lock granted
  B->>S: plan, acquire lock
  S-->>B: error, lock is held by A
  A->>S: write new state
  A->>S: release lock
  B->>S: plan again, acquire lock
  S-->>B: lock granted`,
      caption:
        'Two engineers and one remote state. Engineer A starts an apply and is granted the lock. Engineer B starts a plan while A is still running and receives an error that names A as the holder. A writes the new state and releases the lock. B runs the plan again, is granted the lock, and now plans against the state that A has just written.',
    },
    {
      kind: 'paragraph',
      text: 'A backend is configured with a `backend` block inside the top-level `terraform` block of the root module. A configuration can have only one, and it is read during `terraform init`, before anything else is evaluated. For that reason it may contain only literal values: no variables, locals or references to resources.',
    },
    {
      kind: 'code',
      code: text(`terraform {
  backend "s3" {
    bucket       = "example-team-tfstate"
    key          = "inventory/terraform.tfstate"
    region       = "eu-central-1"
    use_lockfile = true
  }
}`),
      caption:
        'The `s3` backend stores state as an object in a bucket. `use_lockfile = true` turns on locking with a lock file in the same bucket.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Older S3 examples lock state with a DynamoDB table named in a `dynamodb_table` argument. In Terraform 1.12 that still works, but it is deprecated in favor of S3-native locking with `use_lockfile`, which is off unless you set it. You will meet both forms; know which one is current.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Practice on your own machine; none of it needs a cloud account. With the `random` provider and the default backend you can look at `terraform.tfstate` and its backup, create a workspace and find its file, start `terraform apply` in one terminal and `terraform plan` in a second one while the first waits at its approval prompt to see a real lock error, and add a `backend "local"` block with another `path` to practice `terraform init -migrate-state`.',
    },
  ],
  concepts: [
    {
      term: 'The local backend',
      text: 'The default. State is `terraform.tfstate` in the working directory (a `backend "local"` block with a `path` argument can put it elsewhere), locking uses the operating system, so it protects only against a second process on the same machine, and operations run locally. The file contains every attribute of every resource, secrets included, in plain text. That, and the lack of shared locking, is why committing it to Git is not a way to collaborate.',
    },
    {
      term: 'State locking',
      text: 'A lock gives one operation the exclusive right to write a state. `-lock-timeout=<duration>` (for example `-lock-timeout=3m`) makes a command keep retrying for that long before it gives up; the default of zero means it fails at once. `-lock=false` skips locking altogether, which is dangerous whenever someone else might run Terraform against the same state. You do not see a message when locking succeeds quickly.',
    },
    {
      term: 'terraform force-unlock',
      text: 'If a process dies while holding the lock (a crash, a lost connection, a killed pipeline), the lock can stay behind. `terraform force-unlock <LOCK_ID>`, with the ID printed in the lock error, removes it. It removes the lock and nothing else: it does not change infrastructure, repair state, or stop anyone. Use it only for a lock you know is stale; removing the lock of a run that is still alive lets two writers loose on one state.',
    },
    {
      term: 'Common backends',
      text: 'At recognition level: `s3` (Amazon S3, with the locking options described above), `azurerm` (an Azure storage container), `gcs` (a Google Cloud Storage bucket), `pg` (PostgreSQL), `consul`, `kubernetes`, `http`, and `remote`, the older way to use HCP Terraform. Today a configuration connects to HCP Terraform with a `cloud` block instead, and a configuration that has a `cloud` block cannot also have a `backend` block. Backends are built into Terraform; they are not plugins.',
    },
    {
      term: 'Partial configuration',
      text: 'You may leave arguments out of the `backend` block, even all of them, and supply the rest at init time: `terraform init -backend-config=<file>` reads a file of settings, and `-backend-config="key=value"` sets one. This is how one configuration is initialized against a different bucket per environment, since variables are not allowed in the block.',
    },
    {
      term: 'Credentials for a backend',
      text: 'Keep them out of the block. Whatever the backend is configured with, in the block or through `-backend-config`, Terraform writes in plain text into the `.terraform` directory and into saved plan files, and a block is committed to version control. The recommended way is to let the backend take credentials from environment variables or from the identity of the machine that runs Terraform.',
    },
    {
      term: 'Changing backends',
      text: 'Any change to the backend configuration requires `terraform init` again; until then other commands refuse to run. Init needs to know what to do with existing state. `terraform init -migrate-state` copies it to the newly configured backend. `terraform init -reconfigure` ignores the previous configuration and its state and simply starts using the new backend as it finds it. Removing the `backend` block is also a change: init then offers to migrate state back to the local backend.',
    },
    {
      term: 'terraform_remote_state',
      text: 'A data source that reads the state of another configuration and exposes its root-level outputs as `data.terraform_remote_state.<name>.outputs.<output>`. It cannot see resources or the outputs of nested modules unless the root of that configuration re-exports them. It also requires read access to the entire state, including secrets in it, so for sensitive setups it is better to publish values elsewhere or, on HCP Terraform, to use the `tfe_outputs` data source.',
    },
  ],
  examples: [
    {
      title: 'What the local backend leaves on disk',
      goal: 'Recognize every file and directory that Terraform creates in a working directory with the default backend.',
      code: text(`$ terraform init && terraform apply -auto-approve
$ terraform apply -auto-approve -var="length=3"
$ terraform workspace new review
$ terraform apply -auto-approve
$ ls -a
.terraform/              # providers, modules, backend settings (not committed)
.terraform.lock.hcl      # provider selections (committed)
main.tf
terraform.tfstate        # state of the default workspace
terraform.tfstate.backup # the state before the last write
terraform.tfstate.d/     # review/terraform.tfstate lives in here`),
      steps: [
        'The first apply creates `terraform.tfstate`. The second apply changes a resource; before writing the new state, Terraform saves the old one as `terraform.tfstate.backup`.',
        '`terraform workspace new review` creates a second, empty state for the same configuration and switches to it. The apply that follows writes `terraform.tfstate.d/review/terraform.tfstate`.',
        'The state of `default` is untouched by work in `review`. `terraform workspace select default` switches back.',
        'Of these files only `main.tf` and `.terraform.lock.hcl` belong in version control. State files hold secrets and change on every apply.',
      ],
    },
    {
      title: 'Reading a lock error',
      goal: 'Decide what to do when a command cannot get the state lock.',
      code: text(`$ terraform plan
Error: Error acquiring the state lock

Lock Info:
  ID:        d2c9f1a4-3b7e-4c68-9a05-6e8f0b1d7c33
  Path:      example-team-tfstate/inventory/terraform.tfstate
  Operation: OperationTypeApply
  Who:       priya@ws-114
  Version:   1.12.2
  Created:   2026-12-01 10:41:07.552 +0000 UTC

$ terraform plan -lock-timeout=3m`),
      steps: [
        'The error is the lock doing its job. `Who`, `Operation` and `Created` tell you that Priya started an apply from her workstation a moment ago.',
        'The normal response is to wait. `-lock-timeout=3m` lets the command wait by itself: it retries for up to three minutes and starts as soon as the lock is free.',
        'Only if the holder is certainly gone (Priya confirms that her terminal crashed, the pipeline shows the job as killed) is `terraform force-unlock d2c9f1a4-3b7e-4c68-9a05-6e8f0b1d7c33` appropriate.',
        'After a forced unlock, run `terraform plan` before anything else. The interrupted apply may have created some resources and not others, and the plan shows what is left.',
        'Never answer a lock error with `-lock=false`. It does not remove the other run; it only lets yours write at the same time.',
      ],
    },
    {
      title: 'Moving local state to a remote backend',
      goal: 'Add a backend to a project that already manages resources, without losing track of them.',
      code: text(`# backend.tf
terraform {
  backend "s3" {
    key          = "inventory/terraform.tfstate"
    region       = "eu-central-1"
    use_lockfile = true
  }
}

# staging.s3.tfbackend
bucket = "example-team-tfstate-staging"

$ terraform init -migrate-state -backend-config=staging.s3.tfbackend
Initializing the backend...
Do you want to copy existing state to the new backend?
  ...
  Enter a value: yes

Successfully configured the backend "s3"! ...
$ terraform plan
No changes. Your infrastructure matches the configuration.`),
      steps: [
        'The block is a partial configuration: the bucket is missing because it differs per environment. The file passed with `-backend-config` supplies it. Credentials are in neither place; they come from the environment.',
        'Because the backend configuration changed, init has to run. `-migrate-state` tells it to carry the existing local state over, and it asks for confirmation.',
        'The proof that the migration worked is a plan that reports no changes: Terraform finds every resource in the state it now reads from the bucket.',
        'Had the command been `terraform init -reconfigure`, the old state would have been ignored. The bucket would hold no state, and the next plan would propose to create everything a second time.',
        'After a successful migration, the leftover local `terraform.tfstate` files are stale copies full of secrets. Delete them.',
      ],
    },
    {
      title: 'Reading the outputs of another configuration',
      goal: 'Use a value that a separate configuration manages, here with two local directories so that you can try it.',
      code: text(`# ../names/main.tf  (apply this configuration first)
resource "random_pet" "team" {
  length = 2
}

output "team_name" {
  value = random_pet.team.id
}

# main.tf  (the consumer)
data "terraform_remote_state" "names" {
  backend = "local"

  config = {
    path = "../names/terraform.tfstate"
  }
}

output "greeting" {
  value = "Hello, \${data.terraform_remote_state.names.outputs.team_name}"
}`),
      steps: [
        'The two directories are separate configurations with separate states. The consumer does not call the other one as a module; it only reads its state.',
        '`backend` and `config` say where that state is, with the same arguments a `backend` block of that type would take.',
        'Only root outputs are available, under `outputs`. `random_pet.team` itself cannot be read; the `names` configuration decides what to publish.',
        'If you add an output to `names`, it becomes visible to the consumer only after `names` has been applied, because outputs are read from its state.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Using a variable in the backend block',
      text: 'It is the first thing everyone tries in order to reuse a configuration for several environments, and init rejects it, because the backend is set up before variables exist. Leave the argument out of the block and pass it with `-backend-config`.',
      wrong: text(`terraform {
  backend "gcs" {
    bucket = var.state_bucket
    prefix = "inventory"
  }
}`),
      right: text(`terraform {
  backend "gcs" {
    prefix = "inventory"
  }
}
# terraform init -backend-config="bucket=example-team-tfstate"`),
    },
    {
      title: 'Force-unlocking a lock that is still in use',
      text: 'A lock error is frustrating, and `terraform force-unlock` makes it go away, which is exactly the problem. If the other run is alive, there are now two writers and the state can end up missing resources that exist. Check who holds the lock and whether that process is really gone before you remove it.',
    },
    {
      title: 'Reaching for -reconfigure when you wanted -migrate-state',
      text: 'Both make the "backend configuration changed" error disappear. `-reconfigure` does so by forgetting the old backend and its state. If the new backend is empty, Terraform believes it manages nothing, and the next apply tries to create duplicates of everything. Use `-migrate-state` whenever existing state should come along.',
    },
    {
      title: 'Putting credentials in the backend block',
      text: 'Keys written in the block are committed with the code, and Terraform copies the backend configuration in plain text into `.terraform/terraform.tfstate` and into saved plans. Passing them with `-backend-config` on the command line also leaves them in the shell history. Supply credentials through the environment.',
    },
    {
      title: 'Expecting terraform_remote_state to expose resources',
      text: 'The data source shows root-level outputs and nothing else. If the value you need is an attribute of a resource, or an output of a child module, the owning configuration has to add a root `output` for it and apply. Remember too that being allowed to use the data source means being allowed to read that whole state.',
    },
  ],
  docs: [
    doc('Backend block', 'https://developer.hashicorp.com/terraform/language/backend'),
    doc('Backend type: local', 'https://developer.hashicorp.com/terraform/language/backend/local'),
    doc('Backend type: s3', 'https://developer.hashicorp.com/terraform/language/backend/s3'),
    doc('State locking', 'https://developer.hashicorp.com/terraform/language/state/locking'),
    doc(
      'terraform force-unlock',
      'https://developer.hashicorp.com/terraform/cli/commands/force-unlock',
    ),
    doc('terraform init', 'https://developer.hashicorp.com/terraform/cli/commands/init'),
    doc(
      'The terraform_remote_state data source',
      'https://developer.hashicorp.com/terraform/language/state/remote-state-data',
    ),
    doc('CLI workspaces', 'https://developer.hashicorp.com/terraform/cli/workspaces'),
  ],
};

const driftLesson: LessonSource = {
  skillId: 'tf-drift-state',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to keep state, configuration and real infrastructure in step: detecting changes made outside Terraform and deciding whether to revert or accept them, forcing a replacement, renaming and moving resources without destroying them, and letting go of a resource without deleting it.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Terraform works with three records of your infrastructure. The configuration says what should exist. The real infrastructure is what does exist. The state is what Terraform recorded the last time it looked, together with the address that each real object belongs to. Right after `terraform apply` all three agree. Drift is what you call it when the real infrastructure stops agreeing because someone or something changed it outside Terraform: a setting edited in a cloud console, a script that deleted a resource, another tool that added tags.',
    },
    {
      kind: 'paragraph',
      text: 'Terraform does not watch your infrastructure. It notices drift when you run `terraform plan` or `terraform apply`: the first step of both is to read every managed resource and compare what it finds with the state. During a plan this refreshed picture is kept in memory; nothing is written. Terraform then compares reality with the configuration and proposes whatever makes reality match the configuration again. In other words, an ordinary plan treats drift as something to undo.',
    },
    {
      kind: 'paragraph',
      text: 'That is often what you want, and sometimes not. If the manual change was a mistake, apply and it is reverted. If the manual change was right (an emergency fix that should stay), you have to bring the other two records to it: edit the configuration to describe the new reality, and let Terraform record the real values in state. For the second part there is a special planning mode, refresh-only, which only updates state from reality and never proposes a change to infrastructure.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  d[Plan reports a change made outside Terraform] --> q{Should the manual change stay?}
  q -->|No, it was a mistake| r[Leave the configuration alone and run terraform apply]
  r --> r2[The real resource is changed back to match the configuration]
  q -->|Yes, keep it| k[Edit the configuration so that it describes the change]
  k --> k2[Run terraform apply -refresh-only or an ordinary apply]
  k2 --> k3[State records the real values and the next plan shows no changes]`,
      caption:
        'Deciding what to do about drift. If the change made outside Terraform should not stay, leave the configuration alone and run terraform apply, which changes the real resource back. If it should stay, edit the configuration so that it describes the change, then run terraform apply -refresh-only or an ordinary apply so that state records the real values; the next plan then shows no changes.',
    },
    {
      kind: 'paragraph',
      text: 'The second half of this skill is about changing state on purpose. State tracks each object by its address, such as `aws_instance.web` or `module.network.aws_subnet.app[0]`. When an address disappears from the configuration, Terraform plans to destroy the object; when a new address appears, it plans to create one. That logic is right for adding and removing resources and wrong for three everyday jobs: renaming a resource, moving it into a module, and handing it over to someone else. For each of them Terraform has a block that you write in the configuration (`moved`, `removed`) and an older command that edits state directly (`terraform state mv`, `terraform state rm`). Prefer the blocks: they appear in a plan, go through review, and apply to every state that uses the configuration.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Do these on your own machine: the `local` and `random` providers need no account. Create a `local_file`, delete the file by hand, and run `terraform plan -refresh-only` and then `terraform plan` to see both views of the same drift. Rename a `random_pet` with and without a `moved` block. Let go of the file with a `removed` block and check that it is still on disk. Seeing the plan output yourself is worth more than reading it here.',
    },
  ],
  concepts: [
    {
      term: 'Refresh-only plan and apply',
      text: '`terraform plan -refresh-only` reads the real resources and shows how they differ from state, under the heading "Objects have changed outside of Terraform". It proposes no changes to infrastructure. `terraform apply -refresh-only` shows the same report and asks whether to update the state to reflect it; answering yes writes the detected values into state (and root outputs) and touches nothing else. Configuration files are never changed by Terraform.',
    },
    {
      term: 'terraform refresh (deprecated)',
      text: 'The older `terraform refresh` command does the same as `terraform apply -refresh-only -auto-approve`: it rewrites state from reality without showing you first. It is deprecated because that is risky. With wrong credentials, for example, Terraform may find nothing and record every resource as deleted. Use the refresh-only modes, which let you review. The opposite switch, `-refresh=false`, makes a plan skip reading real resources altogether; it is faster and blind to drift.',
    },
    {
      term: 'Forcing a replacement with -replace',
      text: 'Sometimes an object is broken although its configuration is right, so the plan shows no changes. `terraform apply -replace="<ADDRESS>"` (also available on `plan`) tells Terraform to destroy and recreate that one resource instance. The plan marks it as "will be replaced, as requested". This replaces the old `terraform taint` command, which marked the object in state for replacement at the next apply and is deprecated.',
    },
    {
      term: 'moved blocks',
      text: 'A `moved` block has two arguments: `from`, the old address, and `to`, the new one. Before planning, Terraform looks in state for an object at `from` and treats it as belonging to `to`, so nothing is destroyed. It covers renaming a resource, moving a resource into or out of a module, renaming a module call, and mapping instances when you introduce `count` or `for_each`. It cannot turn a resource into a data source or move an object into another state. Removing a `moved` block later is a breaking change for anyone who has not applied it yet, so shared modules keep them.',
    },
    {
      term: 'terraform state mv',
      text: 'The command-line predecessor: `terraform state mv <SOURCE> <DESTINATION>` changes the address an object is bound to, immediately, in the one state the working directory uses. It changes no configuration and no infrastructure, so you must rename the block yourself, in the same step, or the next plan shows a destroy and a create. It still has a place for one-off repairs, but it leaves no trace in the code and cannot reach other states.',
    },
    {
      term: 'removed blocks and terraform state rm',
      text: 'To stop managing an object without deleting it, delete its `resource` block and add a `removed` block with `from = <ADDRESS>` and `lifecycle { destroy = false }`. The plan then says the resource "will no longer be managed by Terraform, but will not be destroyed", and apply drops it from state. With `destroy = true` the object is destroyed as well. `terraform state rm <ADDRESS>` removes the binding from state directly; if the block is still in the configuration, the next plan proposes to create a new object.',
    },
    {
      term: 'ignore_changes',
      text: 'When another system legitimately owns an attribute (an autoscaler changing a capacity, an agent adding tags), every plan would try to revert it. `lifecycle { ignore_changes = [tags] }` tells Terraform not to plan updates for the listed attributes; `ignore_changes = all` ignores every attribute. The values in configuration are still used when the resource is created. Afterwards any difference in those attributes is ignored, including one you introduce yourself by editing the configuration.',
    },
    {
      term: 'terraform state pull and push',
      text: 'At recognition level. `terraform state pull` downloads the state from the backend and prints it; redirect it to a file for a backup. `terraform state push <FILE>` uploads a state file and overwrites what the backend holds. It refuses when the file has a different lineage (it belongs to another state) or when the serial of the remote state is higher (the remote has changes the file lacks). `-force` disables those checks and should almost never be used.',
    },
  ],
  examples: [
    {
      title: 'Two views of the same drift',
      goal: 'See how a refresh-only plan and an ordinary plan report a resource that was deleted outside Terraform.',
      code: text(`resource "local_file" "motd" {
  filename = "\${path.module}/motd.txt"
  content  = "Maintenance on Friday"
}

$ terraform apply -auto-approve
$ rm motd.txt                       # the change made outside Terraform

$ terraform plan -refresh-only
Note: Objects have changed outside of Terraform
  # local_file.motd has been deleted
  ...
This is a refresh-only plan, so Terraform will not take any actions to undo
these. ...

$ terraform plan
  # local_file.motd will be created
  ...
Plan: 1 to add, 0 to change, 0 to destroy.`),
      steps: [
        'After `rm`, the configuration and the state still say the file exists. Only reality has changed, and Terraform does not know until it looks.',
        'The refresh-only plan reports the difference between reality and state: the object is gone. It offers no action on infrastructure. Applying it would remove the file from state.',
        'The ordinary plan compares reality with configuration instead. The configuration declares the file, so the proposal is to create it again.',
        'Which command you apply depends on intent. To get the file back: `terraform apply`. To accept that it is gone: delete the block from the configuration too; the next apply then has nothing to create and simply drops the entry from state.',
      ],
    },
    {
      title: 'Renaming a resource without replacing it',
      goal: 'Change the name of a resource block and keep the existing object.',
      code: text(`# before
resource "random_pet" "a" {
  length = 3
}

# after
resource "random_pet" "mascot" {
  length = 3
}

moved {
  from = random_pet.a
  to   = random_pet.mascot
}

$ terraform plan
  # random_pet.a has moved to random_pet.mascot
  ...
Plan: 0 to add, 0 to change, 0 to destroy.`),
      steps: [
        'Without the `moved` block the plan would read "1 to add, 1 to destroy": the address `random_pet.a` vanished from configuration and `random_pet.mascot` is unknown to state.',
        'The block states the fact Terraform cannot guess: the object at the old address is the one now declared at the new address. `from` is always the old one.',
        'The plan shows the move and no other action. On apply, the state entry is rewritten under the new address and the pet keeps its name.',
        'The same block shape handles `from = random_pet.mascot` and `to = module.zoo.random_pet.mascot` when the resource moves into a child module, and `from = module.zoo` and `to = module.park` when a module call is renamed.',
      ],
    },
    {
      title: 'Letting go of a resource',
      goal: 'Stop managing an object with Terraform while leaving the real object in place.',
      code: text(`# the resource "local_file" "handover" block has been deleted

removed {
  from = local_file.handover

  lifecycle {
    destroy = false
  }
}

$ terraform plan
 # local_file.handover will no longer be managed by Terraform, but will not be destroyed
 ...
$ terraform apply -auto-approve
$ terraform state list | grep handover     # prints nothing
$ ls handover.txt
handover.txt`),
      steps: [
        'Deleting the `resource` block alone would make the plan say "will be destroyed". The `removed` block changes the meaning from "delete this" to "forget this".',
        '`destroy = false` is the line that keeps the real object. A reviewer should look for it in any pull request that removes a resource from management.',
        'After apply the file is no longer in state, as the empty `state list` output shows, and still on disk.',
        'The command-line alternative is `terraform state rm local_file.handover`, followed by deleting the block. It has the same end result with no plan to review, and forgetting to delete the block leads to a plan that creates the object again.',
      ],
    },
    {
      title: 'Replacing one broken object',
      goal: 'Recreate a single resource whose configuration has not changed.',
      code: text(`$ terraform plan
No changes. Your infrastructure matches the configuration.

$ terraform apply -replace="random_pet.mascot"
  # random_pet.mascot will be replaced, as requested
-/+ resource "random_pet" "mascot" {
      ~ id     = "sadly-broken-newt" -> (known after apply)
        # (2 unchanged attributes hidden)
    }

Plan: 1 to add, 0 to change, 1 to destroy.`),
      steps: [
        'Terraform has no reason to act: configuration and reality agree. Whether the object works is something only you know.',
        '`-replace` adds the reason. The address is quoted so that the shell leaves brackets and quotes of instance keys alone, as in `-replace=\'aws_instance.web["blue"]\'`.',
        'The `-/+` marker means destroy, then create. Resources that depend on the replaced one may show updates of their own in the same plan.',
        'Old instructions use `terraform taint random_pet.mascot` followed by `terraform apply`. The effect is similar, but taint changes state before you have seen a plan, which is why it is deprecated.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Believing a refresh-only apply makes the drift permanent',
      text: 'A refresh-only apply writes the new real values into state, and it is easy to think the matter is closed. But an ordinary plan compares reality with configuration, and the configuration still holds the old value, so the next plan proposes to revert the change. Accepting drift always includes editing the configuration.',
    },
    {
      title: 'Renaming a block and applying without reading the plan',
      text: 'A rename looks harmless in a diff of the code. To Terraform it is one resource deleted and another created, and for a database that means data loss. Read the plan summary: a pure refactoring must end with "0 to add, 0 to change, 0 to destroy". If it does not, a `moved` block is missing.',
      wrong: text(`resource "random_pet" "mascot" {   # renamed from "a", no moved block
  length = 3
}
# Plan: 1 to add, 0 to change, 1 to destroy.`),
      right: text(`resource "random_pet" "mascot" {
  length = 3
}

moved {
  from = random_pet.a
  to   = random_pet.mascot
}
# Plan: 0 to add, 0 to change, 0 to destroy.`),
    },
    {
      title: 'Deleting a resource block to hand the resource over',
      text: 'Removing a block from the configuration does not mean "this is no longer my business". It means "this should not exist", and apply destroys the object. To give up management, use a `removed` block with `destroy = false`, or `terraform state rm`, before or together with deleting the block.',
    },
    {
      title: 'Running state commands without a backup or a plan',
      text: '`terraform state mv`, `state rm` and `state push` take effect immediately, with no plan and no confirmation. Before using them, save a copy with `terraform state pull > backup.tfstate`, make sure nobody else is applying, and afterwards run `terraform plan` to confirm that the result is what you intended. Never edit the state file by hand.',
    },
    {
      title: 'Using ignore_changes to silence a plan you do not understand',
      text: 'Ignoring an attribute hides every future difference in it, including the ones you would want to know about and the ones you make yourself in the configuration. Use it for attributes that another system is supposed to manage, and list those attributes precisely instead of writing `all`.',
    },
  ],
  docs: [
    doc(
      'terraform plan (planning modes and options)',
      'https://developer.hashicorp.com/terraform/cli/commands/plan',
    ),
    doc(
      'Manage resource drift (tutorial)',
      'https://developer.hashicorp.com/terraform/tutorials/state/resource-drift',
    ),
    doc(
      'Refactoring with moved blocks',
      'https://developer.hashicorp.com/terraform/language/modules/develop/refactoring',
    ),
    doc('moved block reference', 'https://developer.hashicorp.com/terraform/language/block/moved'),
    doc(
      'removed block reference',
      'https://developer.hashicorp.com/terraform/language/block/removed',
    ),
    doc('terraform state mv', 'https://developer.hashicorp.com/terraform/cli/commands/state/mv'),
    doc('terraform state rm', 'https://developer.hashicorp.com/terraform/cli/commands/state/rm'),
    doc(
      'The lifecycle meta-argument',
      'https://developer.hashicorp.com/terraform/language/meta-arguments/lifecycle',
    ),
  ],
};

const hcpLesson: LessonSource = {
  skillId: 'tf-hcp-terraform',
  version: 1,
  versions: VERSIONS,
  summary:
    'What HCP Terraform adds to the Terraform you run yourself: remote runs and shared state in workspaces, three ways to start a run, projects, variables and variable sets, and the collaboration and governance features a team uses to control who changes what.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'The Terraform you download is the Community edition: a command-line program that reads configuration, keeps state in a backend you choose, and runs on whatever machine you start it on. That is enough for one person. A team needs more: one shared state, control over who may apply, and a record of every change. HCP Terraform is the hosted service from HashiCorp that provides them. It was called Terraform Cloud until 2024, and you will still meet that name in older articles. Terraform Enterprise is the same platform as a self-hosted distribution that an organization installs and operates on its own infrastructure, including networks with no internet access.',
    },
    {
      kind: 'paragraph',
      text: 'The central object is the workspace. An HCP Terraform workspace manages one collection of infrastructure and holds everything needed for that: the configuration (from a repository or uploaded), the values of variables, the state with its version history, and a record of every run. Do not confuse it with a CLI workspace, which is only an additional state file for the same configuration in one working directory. An HCP Terraform workspace is closer to a complete, separate working directory with its own settings and access permissions. Workspaces live in an organization and are grouped into projects.',
    },
    {
      kind: 'paragraph',
      text: 'By default, Terraform itself runs inside HCP Terraform: each run executes on a disposable virtual machine of the service, using the variables and state of the workspace. This is called remote operations. A run has stages. It waits in the queue of its workspace, because a workspace performs one run at a time. It plans. Optional checks then look at the plan: cost estimation, policy checks, and run tasks that ask external services. Then the run either waits for a person to confirm it or, if the workspace has auto-apply enabled, continues by itself. The apply executes exactly the plan that was checked, and the new state is stored as a new state version.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  t[Run started from VCS, CLI or API] --> p[Plan]
  p --> c[Cost estimation, policy checks, run tasks]
  c --> n{Auto-apply enabled?}
  n -->|No| w[Needs confirmation by a user]
  n -->|Yes| a[Apply]
  w --> a
  a --> s[New state version stored in the workspace]`,
      caption:
        'The stages of a run. A run is started from version control, from the CLI or through the API. It plans first. Cost estimation, policy checks and run tasks then evaluate the plan. If auto-apply is not enabled, the run waits until a user confirms it; otherwise it continues directly. The apply stage carries out the plan, and the resulting state is stored in the workspace as a new state version.',
    },
    {
      kind: 'paragraph',
      text: 'There are three ways to start runs, called run workflows. In the VCS-driven workflow the workspace is connected to a branch of a repository: a merge to that branch queues a run, and a pull request against it gets a speculative plan, a plan-only run that shows what would change and can never be applied. In the CLI-driven workflow you type `terraform plan` and `terraform apply` as usual, and the run happens remotely while its output streams to your terminal. In the API-driven workflow another program, such as a deployment pipeline, uploads configuration and creates runs through the HCP Terraform API.',
    },
    {
      kind: 'paragraph',
      text: 'A configuration is connected to HCP Terraform with a `cloud` block inside the `terraform` block. It names the organization and the workspace, either one workspace by `name` or a group of workspaces by `tags` (never both). It takes the place of a `backend` block, and a configuration cannot have both. The CLI authenticates with an API token, which `terraform login` obtains through your browser and stores in a local credentials file.',
    },
    {
      kind: 'code',
      code: text(`terraform {
  cloud {
    organization = "example-org"

    workspaces {
      name = "inventory-dev"
    }
  }
}`),
      caption:
        'The `cloud` block. `hostname` is optional and defaults to `app.terraform.io`; Terraform Enterprise users set it to the address of their own installation.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Try it yourself: install Terraform on your own machine, sign up for an HCP Terraform account, create an organization, and connect a small configuration that uses only the `random` provider, so no cloud credentials are needed. Run `terraform login`, `terraform init`, `terraform plan` and `terraform apply`, and watch the run appear in the workspace.',
    },
  ],
  concepts: [
    {
      term: 'Execution modes',
      text: 'A workspace runs Terraform in one of three ways. Remote, the default: on machines of HCP Terraform. Agent: on an HCP Terraform agent, a small program you run inside your own network that needs only outbound access to HCP Terraform, which is how runs reach private data centers without opening inbound firewall ports. Local: Terraform runs wherever you typed the command, and the workspace only stores and locks the state. In local mode, features that depend on remote runs, such as policy checks and cost estimation, do not apply.',
    },
    {
      term: 'Speculative plans and what the CLI may do',
      text: 'With the CLI-driven workflow, `terraform plan` starts a speculative plan from your local files; it works with every workspace and is a safe preview. `terraform apply` starts a run that plans, asks for approval in your terminal, and applies remotely. In a workspace connected to a VCS repository, a remote apply from the CLI is not allowed: the configuration that gets applied must come from the repository.',
    },
    {
      term: 'Projects',
      text: 'A project is a group of workspaces. Every workspace belongs to exactly one project; a workspace created without a choice lands in the default project and can be moved later. Projects exist to organize and to scope: a team can be given permissions on a project, which then apply to every workspace in it, and variable sets and policy sets can be applied to a project as well.',
    },
    {
      term: 'Workspace variables',
      text: 'A workspace variable has a category. A Terraform variable sets an input variable of the configuration, like a line in a `.tfvars` file. An environment variable is exported in the shell of the run, which is where providers look for credentials and where settings such as `TF_LOG` go. Either kind can be marked sensitive, which makes it write-only: nobody can read the value back in the UI or the API, though it can be replaced. A sensitive value can still end up in state if the configuration puts it into a resource.',
    },
    {
      term: 'Variable sets',
      text: 'A variable set is a group of variables defined once and applied to many workspaces: all of them in the organization (global), those in chosen projects, or individually chosen ones. It is the usual home for shared credentials. If a workspace defines a variable with the same key, the workspace-specific value wins, unless the variable set is marked as a priority set, in which case its values override more specific ones.',
    },
    {
      term: 'Teams and permissions',
      text: 'Users are placed in teams, and permissions are granted to teams: on the organization, on a project, or on a single workspace. That decides who may read state, queue plans, apply, or change settings. Every organization has an owners team with full control. Related features to recognize: single sign-on, team API tokens for automation, and audit records of who did what.',
    },
    {
      term: 'Policy as code: Sentinel and OPA',
      text: 'A policy is a rule that every plan in scope must satisfy, such as "no storage bucket is public". Policies are grouped in policy sets, applied to the organization, to projects or to workspaces, and are evaluated after the plan and before the apply. Two frameworks are supported: Sentinel, from HashiCorp, and Open Policy Agent (OPA) with its Rego language. Sentinel has three enforcement levels: advisory (a failure is only reported), soft mandatory (a failure stops the run, but an authorized user can override it), and hard mandatory (a failure stops the run until the cause is fixed, unless the policy set explicitly allows overrides). OPA has two: advisory and mandatory, and a mandatory failure can be overridden by a user with that permission.',
    },
    {
      term: 'Run tasks',
      text: 'A run task sends information about a run to an external service, such as a security scanner or a cost tool, and waits for pass or fail. It can be attached at four stages: pre-plan, post-plan, pre-apply and post-apply. With the mandatory enforcement level a failure blocks the run; with advisory it produces a warning. Policies are rules evaluated by HCP Terraform; run tasks delegate the decision to another product.',
    },
    {
      term: 'Health assessments and drift detection',
      text: 'With health assessments enabled, HCP Terraform periodically checks a workspace without anyone starting a run. Drift detection reports when real infrastructure no longer matches the configuration. Continuous validation re-evaluates custom conditions such as `check` blocks and reports when one starts failing. Assessments never change infrastructure: they show the result in the workspace and can notify people, who then start a run to revert the drift or update the configuration to keep it.',
    },
    {
      term: 'Private registry, dynamic credentials and other integrations',
      text: 'The private registry hosts modules and providers for the members of an organization, with versions, addressed as `app.terraform.io/<ORGANIZATION>/<NAME>/<PROVIDER>`. Dynamic provider credentials replace stored cloud keys: for each run HCP Terraform issues an OpenID Connect (OIDC) token, which the cloud platform exchanges for temporary credentials that are discarded when the run ends. Run triggers queue a run in one workspace after a successful apply in another. Notifications send run events to Slack, Microsoft Teams, email or a webhook. Cost estimation shows an estimated cost change in a run. The explorer answers questions across all workspaces, such as which module versions are in use.',
    },
  ],
  examples: [
    {
      title: 'First remote run from the command line',
      goal: 'Connect a working directory to a workspace and apply a change through the CLI-driven workflow.',
      code: text(`$ terraform login
Terraform will request an API token for app.terraform.io using your browser.
...
$ terraform init
Initializing HCP Terraform...
...
$ terraform plan
Running plan in HCP Terraform. Output will stream here. ...
Plan: 1 to add, 0 to change, 0 to destroy.

$ terraform apply
Running apply in HCP Terraform. Output will stream here. ...
Do you want to perform these actions in workspace "inventory-dev"?
  Enter a value: yes
...
Apply complete! Resources: 1 added, 0 changed, 0 destroyed.`),
      steps: [
        '`terraform login` stores an API token on your machine. Without it, init cannot talk to the organization named in the `cloud` block.',
        '`terraform init` connects the directory to the workspace. If the directory already had local state, init offers to migrate it into the workspace.',
        'The plan is a speculative plan: it ran on a machine of HCP Terraform from an upload of your local files, and it can only be looked at.',
        '`terraform apply` starts a new run. The plan and the apply both execute remotely; your terminal shows the stream and asks for the approval.',
        'Afterwards there is no `terraform.tfstate` in the directory. The state is in the workspace, where the States tab shows this version and every earlier one.',
      ],
    },
    {
      title: 'A change through the VCS-driven workflow',
      goal: 'Follow one change from a pull request to applied infrastructure in a workspace connected to a repository.',
      code: text(`workspace inventory-prod   VCS: example-org/inventory-infra, branch main   auto-apply: off

09:10  pull request #58 opened against main
09:11  HCP Terraform: speculative plan, linked in the pull request  (2 to add)
09:40  reviewer approves, pull request merged to main
09:41  HCP Terraform: run queued, plan finished  (2 to add)
09:41  policy check: 3 passed
09:41  run status: needs confirmation
10:02  a team member with apply permission confirms
10:03  apply finished, new state version stored`),
      steps: [
        'Opening the pull request triggers a speculative plan, so the reviewer sees the effect on infrastructure next to the code change. Nothing can be applied from it.',
        'The merge to the connected branch queues the real run. It plans again, because the branch may have moved since the pull request was opened.',
        'Policy checks run on that plan. A failed mandatory policy would stop the run here.',
        'Auto-apply is off, so the run waits. With auto-apply on, a run whose plan and checks succeed would be applied without anyone confirming.',
      ],
    },
    {
      title: 'Variables for forty workspaces',
      goal: 'Give every workspace of a project the same credentials and defaults while letting one workspace differ.',
      code: text(`Variable set "team-defaults"        scope: project Inventory
  ARM_CLIENT_ID          (environment)
  ARM_CLIENT_SECRET      (environment, sensitive)
  region                 = "westeurope"     (terraform)

Workspace inventory-prod            workspace-specific variables
  region                 = "northeurope"    (terraform)
  replica_count          = 3                (terraform)`),
      steps: [
        'The provider reads its credentials from the environment, so they are environment variables. The secret is marked sensitive and cannot be read back by anyone.',
        '`region` is an input variable of the configuration, so it is a Terraform variable.',
        'Applying the set to the project means every current and future workspace in it receives the three variables. Rotating the secret is one edit.',
        'In `inventory-prod` the workspace-specific `region` overrides the one from the set, so runs there use `northeurope`. Every other workspace of the project uses `westeurope`.',
      ],
    },
    {
      title: 'Reading a failed policy check',
      goal: 'Tell from the enforcement levels whether a run can continue and who has to act.',
      code: text(`Policy check: Sentinel   (policy set "baseline", overrides for the set: not allowed)
  tags-present               advisory          failed
  approved-regions           soft-mandatory    failed
  storage-not-public         hard-mandatory    passed

Run status: Policy Override`),
      steps: [
        'The advisory failure is information. Alone, it would not have stopped the run.',
        'The soft mandatory failure is what stopped it. A user with permission to override policies can let this run continue, or the author can discard the run and fix the configuration.',
        'Had `storage-not-public` failed, no override would be offered: with this policy set, a hard mandatory failure ends the run until the configuration passes.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Treating HCP Terraform workspaces like CLI workspaces',
      text: 'The shared word hides a real difference. `terraform workspace new` gives you another state for the same configuration and the same variables in the same directory. An HCP Terraform workspace has its own variables, permissions, run history and settings, and is usually one environment of one application.',
    },
    {
      title: 'Expecting a remote run to use the credentials on your laptop',
      text: 'A plan that works locally fails in HCP Terraform because the provider finds no credentials: the run executes on a machine of the service that has never seen your shell. Put provider credentials in the workspace as sensitive environment variables or a variable set, or better, configure dynamic provider credentials so that no long-lived keys are stored at all.',
    },
    {
      title: 'Keeping the backend block next to the cloud block',
      text: 'When moving a project to HCP Terraform, the old `backend` block must go. A configuration with a `cloud` block cannot include a `backend` block, and there is no such thing as a fallback state location. Remove the block, run `terraform init`, and let it migrate the state.',
      wrong: text(`terraform {
  cloud {
    organization = "example-org"
    workspaces {
      name = "inventory-dev"
    }
  }
  backend "gcs" {
    bucket = "example-team-tfstate"
  }
}`),
      right: text(`terraform {
  cloud {
    organization = "example-org"
    workspaces {
      name = "inventory-dev"
    }
  }
}`),
    },
    {
      title: 'Thinking drift detection repairs drift',
      text: 'A health assessment is an observer. It tells you that a resource has drifted or that a check now fails, in the workspace and through notifications, and it changes nothing. Someone still decides: queue a run to bring the infrastructure back to the configuration, or change the configuration to adopt what was done by hand.',
    },
  ],
  docs: [
    doc('What is HCP Terraform?', 'https://developer.hashicorp.com/terraform/cloud-docs/overview'),
    doc('Workspaces', 'https://developer.hashicorp.com/terraform/cloud-docs/workspaces'),
    doc(
      'Remote operations',
      'https://developer.hashicorp.com/terraform/cloud-docs/run/remote-operations',
    ),
    doc(
      'Connect to HCP Terraform (the cloud block)',
      'https://developer.hashicorp.com/terraform/cli/cloud/settings',
    ),
    doc('terraform login', 'https://developer.hashicorp.com/terraform/cli/commands/login'),
    doc('Projects', 'https://developer.hashicorp.com/terraform/cloud-docs/projects'),
    doc(
      'Workspace variables and variable sets',
      'https://developer.hashicorp.com/terraform/cloud-docs/workspaces/variables',
    ),
    doc(
      'Policy enforcement',
      'https://developer.hashicorp.com/terraform/cloud-docs/policy-enforcement',
    ),
    doc(
      'Health assessments',
      'https://developer.hashicorp.com/terraform/cloud-docs/workspaces/health',
    ),
    doc(
      'Dynamic provider credentials',
      'https://developer.hashicorp.com/terraform/cloud-docs/dynamic-provider-credentials',
    ),
    doc('Terraform editions', 'https://developer.hashicorp.com/terraform/intro/terraform-editions'),
  ],
};

export const modulesStateHcpLessons: readonly LessonSource[] = [
  modulesLesson,
  backendsLesson,
  driftLesson,
  hcpLesson,
];
