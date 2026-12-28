import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Modules, backends and locking, drift and state changes, and HCP Terraform
 * (Terraform Associate 004 objectives 5a-5d, 6a-6d, 8a-8d). Artifacts (HCL,
 * CLI commands with their output, plan excerpts, directory listings) are
 * shown as text; nothing is run, so every key is reviewed by hand against the
 * Terraform 1.12 and HCP Terraform documentation.
 */

const modules: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-modules-root-child',
    1,
    'Ask which directory Terraform was started in, and which directories are only reached through a `module` block.',
    [
      {
        key: 'which-is-root',
        question:
          'An engineer runs `terraform plan` inside the `shop` directory shown below. `main.tf` in `shop` contains one `module` block whose source is `./modules/queue`. Which statement names the root module?',
        code: plain(`shop/
├── main.tf
├── variables.tf
├── outputs.tf
└── modules/
    └── queue/
        ├── main.tf
        ├── variables.tf
        └── outputs.tf`),
        correct: 'The `.tf` files in `shop`, the directory where Terraform was run',
        wrong: [
          'The `.tf` files in `shop/modules/queue`, because they are called first',
          'Only `shop/main.tf`, because a root module is always a single file',
          'The `.terraform` directory that `terraform init` creates in `shop`',
        ],
        why: 'The root module is the set of `.tf` files in the working directory where Terraform commands run, here `shop`. The files under `modules/queue` form a child module because the root calls them with a `module` block. A module is a directory of files, not one file, and `.terraform` is only a cache of installed plugins and modules.',
      },
      {
        key: 'no-module-blocks',
        question:
          'A directory holds the single file below and nothing else. A colleague says the project "does not use modules yet". How does Terraform itself see this configuration?',
        code: plain(`# main.tf
resource "random_pet" "name" {
  length = 2
}

output "name" {
  value = random_pet.name.id
}`),
        correct: 'As a root module with no child modules: every configuration has a root module',
        wrong: [
          'As a configuration without any module, until a `module` block is added',
          'As a child module that cannot be applied until some root module calls it',
          'As an invalid configuration, because `variables.tf` and `outputs.tf` are missing',
        ],
        why: 'Any directory of Terraform files is a module, and the one Terraform is run in is the root module, so every configuration has exactly one root module even with no `module` blocks. It can be applied as it is. File names such as `variables.tf` are a convention and Terraform does not require them.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-source-kinds',
    2,
    'The shape of the `source` string tells Terraform where to look: a path, three name parts, a host name in front, or a prefix such as `git::`.',
    [
      {
        key: 'public-registry',
        question:
          'Where does `terraform init` fetch the code of the module called below, given that nothing else in the configuration mentions it?',
        code: plain(`module "network" {
  source  = "acme-labs/network/aws"
  version = "4.1.0"

  cidr_block = "10.20.0.0/16"
}`),
        correct: 'From the public Terraform Registry, as `namespace/name/provider`',
        wrong: [
          'From the local directory `acme-labs/network/aws` next to the root module',
          'From a GitHub repository named `acme-labs/network` on the branch `aws`',
          'From the AWS provider plugin, which bundles the modules of its vendor',
        ],
        why: 'A source with three parts and no host name, `namespace/name/provider`, is an address in the public Terraform Registry. A local path must start with `./` or `../`, so this is not a directory. A GitHub source starts with `github.com/`. Providers are plugins that talk to APIs and do not ship modules.',
      },
      {
        key: 'git-ref',
        question:
          'What is the effect of the `?ref=v2.3.0` part of the `source` argument in this module call?',
        code: plain(`module "ledger_db" {
  source = "git::https://git.example.com/platform/terraform-db.git?ref=v2.3.0"

  storage_gb = 50
}`),
        correct: 'Terraform checks out that tag (a branch or commit also works) of the repository',
        wrong: [
          'Terraform asks the registry for the newest release that is at least `v2.3.0`',
          'Terraform passes `ref` to the module as an input variable named `ref`',
          'Terraform verifies the checksum `v2.3.0` of the downloaded repository',
        ],
        why: 'For a Git source, the `ref` query parameter selects what to check out: a tag, a branch or a commit hash. Without it Terraform uses the default branch. It is not a version constraint: only registry sources support the `version` argument and ranges. It is also not an input variable; inputs are the other arguments of the block.',
      },
      {
        key: 'private-registry',
        difficulty: 3,
        question:
          'A team shares internal modules through the private registry of its HCP Terraform organization `acme-labs`. Which reading of this module call is correct?',
        code: plain(`module "queue" {
  source  = "app.terraform.io/acme-labs/queue/aws"
  version = "~> 1.4"

  name = "orders"
}`),
        correct:
          'A private registry address: host name, then organization, module name and provider',
        wrong: [
          'A plain HTTPS download of an archive, so the `version` argument is ignored',
          'A public registry address whose namespace happens to be `app.terraform.io`',
          'A Git repository on `app.terraform.io` that Terraform clones at tag `1.4`',
        ],
        why: 'A private registry source has four parts: the host name of the registry followed by `namespace/name/provider`. For HCP Terraform the host is `app.terraform.io` and the namespace is the organization. Because it is a registry source, `version` constraints work. A public registry address has three parts and no host name, and an HTTP archive would be a full URL.',
      },
    ],
  ),
  ...selectFamily(
    'tf-modules-source-recognition',
    3,
    'Sort the sources by their first characters: `./` and `../` are already on disk, everything else has to be fetched from somewhere.',
    [
      {
        key: 'fetched-or-local',
        question:
          'A root module contains the five module calls below. For which of them does `terraform init` download code from a remote location?',
        code: plain(`module "a" { source = "./modules/cache" }
module "b" { source = "../shared/tags" }
module "c" { source = "github.com/acme-labs/terraform-acme-alerts" }
module "d" { source = "https://files.example.com/modules/dns.zip" }
module "e" { source = "acme-labs/bucket/aws" }`),
        right: ['Module `c`', 'Module `d`', 'Module `e`'],
        wrong: ['Module `a`', 'Module `b`'],
        why: 'Sources that start with `./` or `../` are local paths: the files are already on disk and nothing is downloaded. A `github.com/...` source is cloned with Git, an HTTPS URL that ends in an archive extension such as `.zip` is downloaded and unpacked, and a three-part `namespace/name/provider` address is fetched from the public Terraform Registry.',
      },
      {
        key: 'subdir-and-buckets',
        difficulty: 4,
        question: 'Which statements about the three module sources below are correct?',
        code: plain(`module "x" {
  source = "git::https://git.example.com/infra/network.git//modules/subnets?ref=1f3c9ab"
}

module "y" {
  source = "s3::https://s3.amazonaws.com/acme-modules/queue.zip"
}

module "z" {
  source  = "acme-labs/network/aws//modules/peering"
  version = "4.1.0"
}`),
        right: [
          'In `x` and `z`, the part after `//` selects a subdirectory of the package',
          '`y` downloads an archive from an S3 bucket, marked by the `s3::` prefix',
          '`x` is fixed to one commit, so a new commit in the repository changes nothing',
        ],
        wrong: [
          '`y` could be pinned to a release by adding `version = "1.0.0"` to the block',
          '`z` is invalid: a registry address cannot be combined with `version` and `//`',
          'In `x`, the double slash is a typing error that Terraform silently corrects',
        ],
        why: 'A double slash separates the package from a subdirectory inside it, for Git, archive and registry sources alike, and query parameters such as `ref` come after it. The `s3::` prefix marks an archive in an S3 bucket (`gcs::` does the same for Google Cloud Storage). `ref` with a commit hash pins the module. `version` applies only to registry sources, so it works for `z` and not for `y`.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-install',
    2,
    'Calling a module and having its code available are two steps. Ask which command fetches code and where it puts it.',
    [
      {
        key: 'not-installed',
        question:
          'A working directory was initialized last week. Today an engineer adds the `module "alerts"` block below and runs `terraform plan`, which stops with an error that the module is not installed. What must be run first?',
        code: plain(`module "alerts" {
  source  = "acme-labs/alerts/aws"
  version = "2.0.3"

  topic_name = "ops-pager"
}`),
        correct: '`terraform init`, which installs the modules the configuration calls',
        wrong: [
          '`terraform validate`, which downloads modules while it checks the syntax',
          '`terraform apply`, which installs modules before it creates resources',
          '`terraform fmt`, which rewrites the block so that the module can be found',
        ],
        why: 'Module code is installed by `terraform init` (or by `terraform get`, which installs modules only). After adding a module call or changing its `source` or `version`, init has to run again. `validate`, `plan` and `apply` only use what is already installed and fail when a module is missing, and `fmt` changes nothing but layout.',
      },
      {
        key: 'where-installed',
        difficulty: 1,
        question:
          'After the command below succeeds, in which place does the working directory hold the downloaded code of the module `cdn`?',
        code: plain(`$ terraform init

Initializing the backend...
Initializing modules...
Downloading registry.terraform.io/acme-labs/cdn/aws 1.8.2 for cdn...
- cdn in .terraform/modules/cdn

Initializing provider plugins...
...
Terraform has been successfully initialized!`),
        correct: 'Under `.terraform/modules`, inside the working directory',
        wrong: [
          'In `terraform.tfstate`, next to the resources of the module',
          'In `.terraform.lock.hcl`, together with the provider checksums',
          'In a `modules` directory that init adds next to `main.tf`',
        ],
        why: 'Init downloads remote modules into the hidden `.terraform` directory, in `.terraform/modules`, as the output line shows. That directory is a local cache and is not committed. The state file records resources, not module code, and the dependency lock file records provider selections only.',
      },
      {
        key: 'local-edit',
        difficulty: 3,
        question:
          'The root module calls a module in the same repository, as shown, and the directory is initialized. An engineer edits a resource argument inside `./modules/cache/main.tf` and changes nothing else. What is needed before `terraform plan` shows the effect?',
        code: plain(`module "cache" {
  source = "./modules/cache"

  node_count = 2
}`),
        correct: 'Nothing: a local path is read in place, so the next plan sees the edit',
        wrong: [
          '`terraform init -upgrade`, because the installed copy is otherwise kept',
          '`terraform get -update`, because local modules are copied when installed',
          'A new `version` argument, because Terraform caches a module by version',
        ],
        why: 'A module with a local path is not downloaded: Terraform reads the directory itself, so an edit to its files is picked up by the next plan. Init must run again only when a module call is added or its `source` changes. `-upgrade` and `get -update` matter for remote modules, and `version` is not allowed for local paths at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-version-registry-only',
    3,
    'The `version` argument is a question put to a registry. Ask whether the source is one.',
    [
      {
        key: 'version-on-local',
        question:
          'An engineer wants to "pin" a module that lives in the same repository and writes the block below. `terraform init` fails on this block. Why?',
        code: plain(`module "tags" {
  source  = "../shared/tags"
  version = "1.0.0"

  team = "payments"
}`),
        correct: 'The `version` argument is only supported for modules from a registry',
        wrong: [
          'A local path may start with `./` but never with `../`',
          'The version must be written as a constraint such as `~> 1.0`',
          'The module needs a `versions.tf` file that declares `1.0.0`',
        ],
        why: 'Only registry sources (public or private) understand versions, so `version` on a local path is an error. A local module always is whatever the directory contains, and it is versioned together with the repository. Both `./` and `../` are valid local prefixes, and an exact version is a valid constraint where versions apply.',
      },
      {
        key: 'pin-git',
        question:
          'A module is fetched straight from a Git repository, as shown. The team wants every run to use release tag `v3.0.1` until someone deliberately changes it. Which change achieves that?',
        code: plain(`module "gateway" {
  source = "git::https://git.example.com/platform/terraform-gateway.git"

  listener_port = 8443
}`),
        correct: 'Append `?ref=v3.0.1` to the `source` string',
        wrong: [
          'Add the argument `version = "3.0.1"` to the block',
          'Add the argument `ref = "v3.0.1"` to the block',
          'Run `terraform init -upgrade` once and commit `.terraform`',
        ],
        why: 'A Git source is pinned with the `ref` query parameter in the source address; without it, Terraform uses the default branch, whatever it contains at install time. `version` works only with registries. A `ref` argument would be treated as an input variable of the module. The `.terraform` directory is a local cache and is not committed.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-version-constraints',
    3,
    'With `~>`, only the right-most number that you wrote may grow. Then take the newest version that still fits.',
    [
      {
        key: 'pessimistic-minor',
        question:
          'The registry offers the versions listed in the comment. Nothing is installed yet. Which version does `terraform init` install for this module call?',
        code: plain(`# published versions: 3.1.0, 3.2.4, 3.9.1, 4.0.0
module "network" {
  source  = "acme-labs/network/aws"
  version = "~> 3.2"
}`),
        correct: '`3.9.1`',
        wrong: ['`3.2.4`', '`4.0.0`', '`3.1.0`'],
        why: 'The constraint `~> 3.2` lets only the last component written, the minor number, increase: any 3.x release from 3.2 on, but not 4.0. Terraform installs the newest version that satisfies the constraint, which is 3.9.1. Version 3.2.4 would be the answer for `~> 3.2.0`, and 4.0.0 is excluded.',
      },
      {
        key: 'pessimistic-patch',
        difficulty: 4,
        question:
          'The registry offers the versions listed in the comment and nothing is installed yet. A reviewer asks which releases this constraint can ever select. Which answer is correct?',
        code: plain(`# published versions: 3.1.0, 3.2.0, 3.2.4, 3.9.1, 4.0.0
module "network" {
  source  = "acme-labs/network/aws"
  version = "~> 3.2.0"
}`),
        correct: 'Only 3.2.x releases, so `3.2.4` is installed now',
        wrong: [
          'Any 3.x release from 3.2 on, so `3.9.1` is installed now',
          'Exactly 3.2.0, so `3.2.0` is installed now',
          'Any release from 3.2.0 on, so `4.0.0` is installed now',
        ],
        why: 'With three components written, `~>` lets only the patch number grow: at least 3.2.0 and below 3.3.0. The newest match is 3.2.4. The two-component form `~> 3.2` would allow 3.9.1, an exact pin needs `= 3.2.0` or a bare `3.2.0`, and `>= 3.2.0` would be the constraint that admits 4.0.0.',
      },
      {
        key: 'no-version',
        difficulty: 2,
        question:
          'A registry module is called without a `version` argument, as shown, in a directory that has never been initialized. What does `terraform init` do, and what is the consequence?',
        code: plain(`module "bucket" {
  source = "acme-labs/bucket/aws"

  name = "invoice-archive"
}`),
        correct:
          'It installs the newest published version, so a later init elsewhere may get another',
        wrong: [
          'It fails, because a registry module cannot be called without a version',
          'It installs version 1.0.0, the default when no version is requested',
          'It installs the oldest published version, which is the most stable one',
        ],
        why: 'Without a constraint every version is acceptable, and Terraform installs the newest one available at that moment. A fresh checkout initialized after a new release therefore gets different code, possibly with breaking changes. That is why a `version` constraint is recommended for every registry module. The argument is optional, not required.',
      },
    ],
  ),
  ...selectFamily(
    'tf-modules-upgrade',
    5,
    'Separate three things: what the constraint allows, what is already installed in this directory, and what a brand-new checkout would install.',
    [
      {
        key: 'installed-vs-newest',
        question:
          'A directory was initialized in March, when the newest release of the module below was 3.2.4. Today the registry also offers 3.9.1 and 4.0.0. The configuration and `.terraform.lock.hcl` are committed; `.terraform` is not. Which statements are correct?',
        code: plain(`module "network" {
  source  = "acme-labs/network/aws"
  version = "~> 3.2"
}`),
        right: [
          'Running `terraform init` again in the March directory keeps 3.2.4',
          'Running `terraform init -upgrade` in the March directory installs 3.9.1',
          'A colleague who clones the repository today and runs init gets 3.9.1',
        ],
        wrong: [
          'The lock file records 3.2.4, so every checkout installs exactly 3.2.4',
          'Running `terraform init -upgrade` installs 4.0.0, the newest release',
          'Running `terraform plan` notices the newer release and installs it',
        ],
        why: 'Init does not touch a module that is already installed and still satisfies its constraint; `-upgrade` makes it select the newest allowed version, 3.9.1, because `~> 3.2` excludes 4.0.0. The dependency lock file tracks providers only, not modules, so a fresh checkout also resolves to the newest match. Plan never installs anything. An exact version is the way to get identical module code everywhere.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-input-scope',
    2,
    'A child module is a closed box: the only values that get in are the arguments written in the `module` block, and each needs a `variable` block inside.',
    [
      {
        key: 'undeclared-in-child',
        question:
          'The root module declares `variable "environment"`. The child module `./modules/queue` uses it as shown but has no `variable` block of that name. `terraform validate` reports a reference to an undeclared input variable in the child. Why?',
        code: plain(`# modules/queue/main.tf
resource "aws_sqs_queue" "this" {
  name = "orders-\${var.environment}"
}

# main.tf (root)
variable "environment" {
  type = string
}

module "queue" {
  source = "./modules/queue"
}`),
        correct: 'A child module sees only its own variables; root variables are not inherited',
        wrong: [
          'Root variables are inherited only when they have a `default` value',
          'The child must refer to the value as `root.var.environment` instead',
          'String interpolation of variables is not allowed inside a child module',
        ],
        why: 'Variables are scoped to the module that declares them. The child needs its own `variable "environment"` block, and the root must pass a value with `environment = var.environment` in the `module` block. Nothing is inherited implicitly, with or without a default, and there is no `root.` prefix for reaching into the caller.',
      },
      {
        key: 'parent-resource',
        difficulty: 3,
        question:
          'The author of the child module below wants its instance to be placed in a subnet that the root module creates as `aws_subnet.app`. As written, the configuration is invalid. What is the correct way to give the child the subnet ID?',
        code: plain(`# modules/worker/main.tf
resource "aws_instance" "worker" {
  ami           = var.ami_id
  instance_type = "t3.micro"
  subnet_id     = aws_subnet.app.id   # declared in the root module
}`),
        correct:
          'Declare a variable in the child and set it in the `module` block to `aws_subnet.app.id`',
        wrong: [
          'Write `module.root.aws_subnet.app.id`, the full address of the resource',
          'Add `depends_on = [aws_subnet.app]` to the `module` block so the child can see it',
          'Move the `resource "aws_subnet" "app"` block below the `module` block in the root',
        ],
        why: 'A module can refer only to resources declared in itself. Values from the caller come in through input variables: the child declares, say, `variable "subnet_id"` and uses `var.subnet_id`, and the root passes `subnet_id = aws_subnet.app.id`. `depends_on` only orders operations, the order of blocks in a file has no meaning, and there is no `module.root` address.',
      },
      {
        key: 'missing-required',
        question:
          'The child module declares the two variables shown. The root calls it with the `module` block below. What happens when `terraform validate` runs?',
        code: plain(`# modules/queue/variables.tf
variable "name" {
  type = string
}

variable "retention_days" {
  type    = number
  default = 4
}

# main.tf (root)
module "queue" {
  source = "./modules/queue"

  retention_days = 7
}`),
        correct: 'It fails: `name` has no default, so the `module` block must set it',
        wrong: [
          'It passes, and Terraform prompts for `name` when the plan is created',
          'It passes, and `name` is `null` inside the child module',
          'It fails: `retention_days` has a default and cannot be overridden',
        ],
        why: 'A variable without a default is a required input of the module, and the caller must set it as an argument of the `module` block; validation reports a missing required argument. Interactive prompts and `-var` exist only for variables of the root module. A variable with a default is optional and can be overridden, as `retention_days` is here.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-output-scope',
    3,
    'From outside, a module shows only what it declares in `output` blocks, and each level of nesting has to hand a value up by itself.',
    [
      {
        key: 'reach-into-child',
        question:
          'The root module wants the ID of a subnet that the child module `network` creates as `aws_subnet.app`. The expression below is rejected. The child has no `output` blocks. What makes the value available to the root?',
        code: plain(`# main.tf (root)
resource "aws_instance" "api" {
  ami           = var.ami_id
  instance_type = "t3.small"
  subnet_id     = module.network.aws_subnet.app.id
}`),
        correct:
          'An `output "subnet_id"` in the child, read in the root as `module.network.subnet_id`',
        wrong: [
          'A `data "aws_subnet"` block in the root that names `module.network` as its source',
          'The address `network.aws_subnet.app.id`, without the `module.` prefix',
          'A `variable "subnet_id"` in the root whose default is `aws_subnet.app.id`',
        ],
        why: 'The resources of a child module are hidden from its caller. The child chooses what to expose with `output` blocks, and the caller reads them as `module.<name>.<output>`. Dropping the prefix does not open the box, a variable default cannot refer to a resource, and a data source would look the subnet up again instead of using the value the module already has.',
      },
      {
        key: 'two-levels',
        difficulty: 4,
        question:
          'The root calls module `platform`, which itself calls module `database`. The `database` module declares `output "endpoint"`. The root needs that endpoint. Given the files below, what is missing?',
        code: plain(`# modules/platform/main.tf
module "database" {
  source = "../database"
  name   = var.name
}

# modules/platform/outputs.tf
# (empty)

# main.tf (root)
module "platform" {
  source = "./modules/platform"
  name   = "ledger"
}

output "db_endpoint" {
  value = module.platform.endpoint
}`),
        correct: 'An output in `platform` with the value `module.database.endpoint`, to pass it up',
        wrong: [
          'Nothing in `platform`: the root should read `module.platform.module.database.endpoint`',
          'Nothing in `platform`: the root should read `module.database.endpoint` directly',
          'A `terraform_remote_state` data source in the root that reads the state of `platform`',
        ],
        why: 'Each module sees only the outputs of the modules it calls directly. The root calls `platform`, so `platform` must declare `output "endpoint" { value = module.database.endpoint }` to hand the value one level up. There is no expression that reaches through two levels, and `terraform_remote_state` reads the outputs of a different configuration, not of a child module.',
      },
    ],
  ),
  ...selectFamily(
    'tf-modules-wiring',
    4,
    'Follow one value on its way: out of the module that knows it, through the root, into the module that needs it.',
    [
      {
        key: 'module-to-module',
        question:
          'The `app` module must place its servers in the subnets that the `network` module creates. Neither module has any `variable` or `output` blocks for subnets yet. Which changes are needed so that the root can connect the two?',
        code: plain(`# main.tf (root)
module "network" {
  source = "./modules/network"
}

module "app" {
  source = "./modules/app"
}`),
        right: [
          'An `output "subnet_ids"` in the `network` module',
          'A `variable "subnet_ids"` in the `app` module',
          'The argument `subnet_ids = module.network.subnet_ids` in `module "app"`',
        ],
        wrong: [
          'A `depends_on = [module.network]` in `module "app"`, to share the subnets',
          'The same `variable "subnet_ids"` in the root module, to make it global',
          'A `providers` argument in `module "app"` that points at `module.network`',
        ],
        why: 'Sibling modules cannot see each other. The value leaves `network` through an output, the root passes it on as an argument of the `module "app"` block, and `app` receives it in a variable. The reference also gives Terraform the dependency, so `depends_on` is unnecessary, and it never shares data. Root variables are not global, and `providers` passes provider configurations, not values.',
      },
      {
        key: 'what-the-reference-does',
        difficulty: 4,
        question:
          'Which statements about the configuration below are correct, given that `network` declares `output "subnet_ids"` and `app` declares `variable "subnet_ids"`?',
        code: plain(`# main.tf (root)
module "app" {
  source     = "./modules/app"
  subnet_ids = module.network.subnet_ids
}

module "network" {
  source = "./modules/network"
}

output "app_url" {
  value = module.app.url
}`),
        right: [
          'Terraform creates the subnets before the resources in `app` that use them',
          '`terraform apply` prints `app_url`, because the root module declares that output',
        ],
        wrong: [
          'The plan fails, because `module "network"` is written below `module "app"`',
          '`terraform apply` also prints `subnet_ids`, because a child declares it',
          'Inside `app`, the subnets can also be read as `module.network.subnet_ids`',
          'The `app` module is planned first, because its block comes first in the file',
        ],
        why: 'The reference `module.network.subnet_ids` tells Terraform that `app` depends on those subnets, so they are created first; the order of blocks in a file is irrelevant. Only outputs of the root module are printed after apply and shown by `terraform output`; child outputs appear only if the root re-exports them. Inside `app` the value exists only as `var.subnet_ids`.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-providers',
    3,
    'Provider configurations are the one thing a child gets without asking, but only the default one of each provider.',
    [
      {
        key: 'inherited-default',
        question:
          'The child module `./modules/bucket` contains `aws_s3_bucket` resources and a `required_providers` entry for `aws`, but no `provider` block. Given the root module below, which provider configuration do its resources use?',
        code: plain(`# main.tf (root)
provider "aws" {
  region = "eu-west-1"
}

module "bucket" {
  source = "./modules/bucket"
  name   = "report-exports"
}`),
        correct: 'The default `aws` configuration of the root, inherited automatically',
        wrong: [
          'None: the plan fails until the child declares its own `provider "aws"` block',
          'None: the root must pass `region` to the child as an input variable first',
          'A separate unconfigured `aws` provider that takes its region from the environment',
        ],
        why: 'Unlike variables and resources, default (unaliased) provider configurations are inherited by child modules, so the bucket is created with the root configuration for `eu-west-1`. A reusable module should declare which providers it requires but should not contain `provider` blocks of its own; configuring providers is the job of the root module.',
      },
      {
        key: 'aliased',
        difficulty: 4,
        question:
          'The root module has two configurations of the `aws` provider. The `replica` module, which has no `provider` blocks, must create its resources with the `west` configuration. Which line belongs in place of the comment?',
        code: plain(`provider "aws" {
  region = "eu-west-1"
}

provider "aws" {
  alias  = "west"
  region = "us-west-2"
}

module "replica" {
  source = "./modules/bucket"
  name   = "report-exports-replica"
  # ?
}`),
        correct: '`providers = { aws = aws.west }`',
        wrong: ['`provider = aws.west`', '`region = "us-west-2"`', '`alias = "west"`'],
        why: 'Only the default configuration is inherited. To give a child module another one, the `module` block uses the `providers` meta-argument, a map from the provider name inside the child to a configuration of the caller. `provider = aws.west` is the meta-argument of a `resource` block, not of a module. `region` and `alias` would be treated as input variables of the module.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-count-foreach',
    3,
    'A module block with `for_each` or `count` produces several instances of the whole module, and each instance has a key or an index in its address.',
    [
      {
        key: 'foreach-output',
        question:
          'The module `bucket` declares `output "arn"`. With the call below, which expression gives the ARN of the bucket created for logs?',
        code: plain(`module "bucket" {
  source   = "./modules/bucket"
  for_each = toset(["logs", "exports"])

  name = "acme-\${each.key}"
}`),
        correct: '`module.bucket["logs"].arn`',
        wrong: [
          '`module.bucket.logs.arn`',
          '`module.bucket.arn["logs"]`',
          '`module.bucket[0].arn`',
        ],
        why: 'With `for_each`, `module.bucket` is a map of module instances keyed by the `for_each` keys, so one instance is `module.bucket["logs"]` and its output is `.arn` after that. Numeric indexes belong to `count`. The output is an attribute of each instance, not a map on the module as a whole.',
      },
      {
        key: 'count-address',
        difficulty: 2,
        question:
          'The plan excerpt below belongs to a root module with a single `module "worker"` block. What does the address tell you about that block and the resource?',
        code: plain(`  # module.worker[1].random_pet.name will be created
  + resource "random_pet" "name" {
      + id        = (known after apply)
      + length    = 2
      + separator = "-"
    }`),
        correct: 'The module is called with `count`; this resource is inside its second instance',
        wrong: [
          'The resource uses `count` inside the module; this is its second pet',
          'The module is called twice with two separate blocks named `worker`',
          'The module is installed at version 1 and the resource is new in it',
        ],
        why: 'The index follows the module name, so it is the module call that has several instances: `module.worker[1]` is the second one (indexes start at 0). If the resource itself used `count`, the index would follow the resource name, as in `module.worker.random_pet.name[1]`. Two `module` blocks cannot share a name.',
      },
      {
        key: 'provider-inside',
        difficulty: 5,
        question:
          'A module downloaded from an old internal repository contains its own `provider "aws"` block. A team calls it as shown to create one copy per region, and Terraform reports that the module cannot be used with `for_each`. Which change follows the recommended design and makes the call valid?',
        code: plain(`module "regional" {
  source   = "git::https://git.example.com/legacy/terraform-regional.git?ref=v0.9.0"
  for_each = toset(["eu-west-1", "us-west-2"])

  region = each.key
}`),
        correct:
          'Remove the `provider` block from the module and configure the providers in the root',
        wrong: [
          'Replace `for_each` with `count = 2`, which modules with providers do support',
          'Add `depends_on` to the `module` block so the provider is configured first',
          'Add a `version` argument so that Terraform can resolve the provider of the module',
        ],
        why: 'A module that contains its own provider configuration cannot be used with `for_each`, `count` or `depends_on`. Reusable modules are meant to receive provider configurations from the root module, by inheritance or through `providers`. The fix is to take the `provider` block out of the module and define the configurations (here one per region, with aliases) in the root.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-structure',
    1,
    'The standard structure is a convention for humans and tooling. Ask what Terraform itself requires of a directory.',
    [
      {
        key: 'variables-file',
        question:
          'A reusable module follows the standard module structure shown below. In which file does a reader expect to find the declarations of its inputs?',
        code: plain(`terraform-acme-queue/
├── README.md
├── main.tf
├── variables.tf
└── outputs.tf`),
        correct: '`variables.tf`',
        wrong: ['`outputs.tf`', '`README.md`', '`main.tf`'],
        why: 'In the standard module structure `variables.tf` holds the `variable` blocks (the inputs), `outputs.tf` the `output` blocks, and `main.tf` is the main entry point with the resources. The README describes what the module is for; it is documentation and declares nothing.',
      },
      {
        key: 'names-are-convention',
        difficulty: 2,
        question:
          'A contributor moves every `variable` block of a module from `variables.tf` into `main.tf` and deletes the now empty file. Nothing else changes. What is the effect on callers of the module?',
        code: plain(`# before                 # after
main.tf                  main.tf      (resources + variables)
variables.tf             outputs.tf
outputs.tf`),
        correct: 'None: Terraform loads all `.tf` files of a directory as one module',
        wrong: [
          'Callers fail, because inputs are only read from a file named `variables.tf`',
          'Callers must run `terraform init -upgrade` to register the moved inputs',
          'The inputs become private to the module and can no longer be set by callers',
        ],
        why: 'Terraform reads every `.tf` file in a module directory and treats them as one document, so file names carry no meaning for it. `main.tf`, `variables.tf` and `outputs.tf` are a convention that makes modules predictable for people and for tools such as the registry, which is why the standard structure recommends them.',
      },
    ],
  ),
  ...selectFamily(
    'tf-modules-structure-select',
    2,
    'Think about what a stranger who finds the module needs: an entry point, the inputs and outputs, an explanation, and usage samples.',
    [
      {
        key: 'standard-layout',
        question:
          'A team is preparing the repository below for reuse by other teams. Which statements describe the standard module structure?',
        code: plain(`terraform-acme-network/
├── README.md
├── main.tf
├── variables.tf
├── outputs.tf
├── modules/
│   └── peering/
└── examples/
    └── two-tier/`),
        right: [
          'Nested modules that the root of the repository calls live under `modules/`',
          'Runnable usage samples for callers live under `examples/`',
          'Variables and outputs should each carry a `description`',
        ],
        wrong: [
          'Terraform refuses to load a module that has no `README.md`',
          'Each resource type must be written in a file named after it',
          'The `examples/` directory is applied together with the module',
        ],
        why: 'The standard structure recommends `main.tf`, `variables.tf` and `outputs.tf` in the repository root with a README, nested modules under `modules/`, and usage examples under `examples/`. Descriptions on variables and outputs feed generated documentation. None of this is enforced by Terraform: a README is not required to load a module, and examples are separate configurations that run only when someone applies them.',
      },
    ],
  ),
  ...selectFamily(
    'tf-modules-publish',
    3,
    'The public registry finds a module through its repository: where it is hosted, what it is called, and how its releases are marked.',
    [
      {
        key: 'public-registry-requirements',
        question:
          'A team wants to publish the module below on the public Terraform Registry. Which conditions must the repository meet?',
        code: plain(`repository:   example-org/queue-module        (private, on a self-hosted Git server)
tags:         release-1, release-2
files:        README.md  main.tf  variables.tf  outputs.tf`),
        right: [
          'It must be a public repository on GitHub',
          'It must be named `terraform-<PROVIDER>-<NAME>`, such as `terraform-aws-queue`',
          'Releases must be tagged with semantic versions such as `v1.0.0`',
        ],
        wrong: [
          'It must contain a `.terraform.lock.hcl` file for every supported platform',
          'It must declare a `backend` block so the registry can store its state',
          'It must be uploaded as a `.zip` archive with `terraform publish`',
        ],
        why: 'The public registry reads modules from public GitHub repositories whose names follow `terraform-<PROVIDER>-<NAME>`, expects the standard module structure, and detects releases from tags that are semantic versions (an optional `v` prefix is allowed). A reusable module has no backend and no state of its own, lock files belong to root modules, and there is no `terraform publish` command.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-rename-call',
    4,
    'Resource addresses include the name of the module call. Ask what Terraform concludes when the addresses in state no longer exist in configuration.',
    [
      {
        key: 'label-changed',
        question:
          'A module call was renamed from `module "net"` to `module "network"`; nothing else changed, and no other block was added. The next plan ends with the summary below. Why does Terraform plan to destroy and create?',
        code: plain(`  # module.net.aws_subnet.app[0] will be destroyed
  ...
  # module.network.aws_subnet.app[0] will be created
  ...

Plan: 4 to add, 0 to change, 4 to destroy.`),
        correct:
          'State tracks resources by address, and every address inside the module has changed',
        wrong: [
          'A renamed module call is always downloaded again, which replaces its resources',
          'The module source changed with the name, so its resources are a different type',
          'Terraform replaces all resources of a module whenever its `module` block is edited',
        ],
        why: 'The label of a `module` block is part of the address of every resource in it. After the rename, state holds objects at `module.net...` that configuration no longer declares, and configuration declares `module.network...` objects that state does not know, so Terraform plans to delete the first and create the second. Editing other arguments of the block does not do this, and a `moved` block from the old to the new address avoids it.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-modules-root-inputs',
    2,
    'Command-line values and variable files feed the root module only. Ask how a value then gets one level further down.',
    [
      {
        key: 'var-flag',
        difficulty: 3,
        question:
          'Both the root module and the child module `queue` declare `variable "retention_days"`. The child gives it a default of 4; the root variable has no default. An engineer runs the command below. Which value does the queue get?',
        code: plain(`# main.tf (root)
variable "retention_days" {
  type = number
}

module "queue" {
  source = "./modules/queue"
  name   = "orders"
}

$ terraform apply -var="retention_days=14"`),
        correct: '4: `-var` sets the root variable, and the root does not pass it to the module',
        wrong: [
          '14: `-var` sets every variable of that name in all modules',
          '14: a child variable takes the value of the root variable with the same name',
          'None: the apply fails because two modules declare the same variable name',
        ],
        why: 'The `-var` flag, variable files and `TF_VAR_` environment variables set variables of the root module only. A child module receives values only through the arguments of its `module` block, and this block does not set `retention_days`, so the default of the child applies. Equal names in different modules are unrelated. The fix is `retention_days = var.retention_days` in the block.',
      },
      {
        key: 'unexpected-argument',
        question:
          'The child module `./modules/queue` declares exactly one variable, `name`. What happens with the root module below?',
        code: plain(`module "queue" {
  source = "./modules/queue"

  name       = "orders"
  fifo_queue = true
}`),
        correct: 'Validation fails: `fifo_queue` is not an argument this module accepts',
        wrong: [
          'It works: unknown arguments are passed through to the resources of the module',
          'It works: Terraform creates the missing variable in the child automatically',
          'It works, with a warning that `fifo_queue` is ignored by the module',
        ],
        why: 'The arguments of a `module` block, apart from meta-arguments such as `source` and `version`, must match variables that the child declares. An argument without a matching `variable` block is an error, not a warning. To make the setting configurable, the module author adds a `variable "fifo_queue"` block and uses it in the resource.',
      },
    ],
  ),
  ...selectFamily(
    'tf-modules-design',
    5,
    'Check each proposal against all the stated requirements at once: identical code everywhere, private to the company, and no secrets or provider settings baked in.',
    [
      {
        key: 'share-and-pin',
        question:
          'A platform team maintains a networking module that twelve application teams must use. Requirements: the code must not be public; each team decides when to move to a new release; and a routine `terraform init` on a new CI runner must never bring in a release that the team has not chosen. Which practices meet these requirements?',
        code: plain(`# today, in every application repository
module "network" {
  source = "git::https://git.example.com/platform/terraform-network.git"
}`),
        right: [
          'Publish the module in a private registry and call it with an exact `version`',
          'Keep the Git source but add `?ref=` with a release tag or commit hash',
        ],
        wrong: [
          'Keep the source as it is and commit `.terraform.lock.hcl` in each repository',
          'Publish the module in a private registry and call it with `version = ">= 1.0"`',
          'Keep the source as it is and run `terraform get -update` in every pipeline',
          'Publish the module on the public registry and call it with `version = "~> 1.0"`',
        ],
        why: 'An exact registry version or a Git `ref` that names a tag or commit fixes the code each team runs until the team edits the call. The unpinned Git source follows the default branch, and the lock file records providers only, so it does not freeze modules. A `>=` or `~>` constraint lets a new runner install a newer release, `get -update` actively fetches the newest code, and the public registry is not private.',
      },
      {
        key: 'reusable-module-review',
        question:
          'A reviewer reads the child module below, which three teams in different regions want to reuse. Which review comments are correct?',
        code: plain(`# modules/reports/main.tf
provider "aws" {
  region = "eu-west-1"
}

resource "aws_s3_bucket" "reports" {
  bucket = "\${var.team}-reports"
}

resource "aws_sns_topic" "alerts" {
  name = "\${var.environment}-report-alerts"   # environment is declared in the root
}`),
        right: [
          'Remove the `provider` block; let callers supply the provider configuration',
          'Declare `variable "environment"` in the module and have callers pass it',
          'Add an `output` for each value callers will need, such as the bucket name',
        ],
        wrong: [
          'Keep the `provider` block; a child module cannot use providers of the root',
          'Leave `var.environment` as it is; the module reads it from the root at plan time',
          'Callers can read `module.reports.aws_s3_bucket.reports.bucket` when needed',
        ],
        why: 'A reusable module should not configure providers: it inherits the default configuration of its caller or receives one through `providers`, which lets each team choose a region. Every variable it uses must be declared inside it and set by the caller, since nothing is inherited from the root. Callers can read only declared outputs, never the resources inside the module.',
      },
    ],
  ),
];

const backends: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-backends-locking-local-default',
    1,
    'With no backend configured, Terraform uses the simplest one. Ask where a program that knows only the current directory would keep a file.',
    [
      {
        key: 'no-backend-block',
        question:
          'The configuration below is the only file in a directory. After `terraform init` and `terraform apply`, where is the state of this configuration stored?',
        code: plain(`terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.7"
    }
  }
}

resource "random_pet" "name" {
  length = 2
}`),
        correct: 'In `terraform.tfstate` in the working directory, by the default `local` backend',
        wrong: [
          'In `.terraform.lock.hcl` in the working directory, next to the provider versions',
          'In the HCP Terraform account of the user, which is the default backend',
          'Nowhere: without a `backend` block Terraform keeps state in memory only',
        ],
        why: 'A configuration with no `backend` block uses the `local` backend, which writes state to the file `terraform.tfstate` in the working directory and runs operations on the same machine. The lock file `.terraform.lock.hcl` records provider selections, not state. Nothing is sent to HCP Terraform unless the configuration is connected to it.',
      },
      {
        key: 'backup-file',
        question:
          'A directory that uses the default backend looks as shown after the second `terraform apply`. What is the file `terraform.tfstate.backup`?',
        code: plain(`$ ls -a
.  ..  .terraform  .terraform.lock.hcl  main.tf  terraform.tfstate  terraform.tfstate.backup`),
        correct: 'A copy of the previous state, written before the state file was replaced',
        wrong: [
          'A copy of the configuration as it was when the state was last written',
          'The lock that stops a second Terraform process from writing the state',
          'A saved plan that `terraform apply` can use to undo the last change',
        ],
        why: 'When the local backend writes a new state, it keeps the state that was there before as `terraform.tfstate.backup`. It is a plain earlier state file, useful for recovery, and holds the same sensitive data as the state. It is neither a lock nor a plan, and it contains no configuration.',
      },
    ],
  ),
  ...selectFamily(
    'tf-backends-locking-local-facts',
    2,
    'List what one laptop with one file can and cannot give a team: where the file is, who can reach it, and what protects it.',
    [
      {
        key: 'local-properties',
        question:
          'A two-person team keeps using the default backend, shown by the listing below, and commits everything except `.terraform` to Git. Which statements about this setup are correct?',
        code: plain(`$ ls
main.tf  outputs.tf  terraform.tfstate  terraform.tfstate.backup  terraform.tfstate.d`),
        right: [
          'State is a file on the disk of whoever ran Terraform last',
          'Plans and applies are executed on the local machine',
          '`terraform.tfstate.d` holds the state of non-default CLI workspaces',
        ],
        wrong: [
          'The lock taken during an apply also blocks the other engineer on their laptop',
          'Committing the state to Git encrypts the secrets that it contains',
          '`terraform.tfstate.d` holds one state backup per day',
        ],
        why: 'The local backend stores state on the local filesystem, locks it with operating system mechanisms on that machine only, and performs operations locally. States of workspaces other than `default` go under `terraform.tfstate.d`. A local lock cannot protect a file that another person has copied through Git, and Git stores state, including any secrets in it, as readable text.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-backends-locking-workspace-dir',
    2,
    'The local backend keeps one state per CLI workspace. Ask where the ones that are not `default` go.',
    [
      {
        key: 'tfstate-d',
        question:
          'An engineer runs the commands below in a directory that uses the default backend. Which file now holds the state of the resources that were just created?',
        code: plain(`$ terraform workspace new staging
Created and switched to workspace "staging"!
...
$ terraform apply -auto-approve
...
Apply complete! Resources: 2 added, 0 changed, 0 destroyed.`),
        correct: '`terraform.tfstate.d/staging/terraform.tfstate`',
        wrong: [
          '`terraform.tfstate`, in a section named `staging`',
          '`.terraform/staging.tfstate`',
          '`staging/terraform.tfstate.backup`',
        ],
        why: 'With the local backend, the `default` workspace uses `terraform.tfstate` in the working directory, and every other workspace gets its own state file in a directory named after it under `terraform.tfstate.d`. The states are separate files, not sections of one file, and `.terraform` holds plugins, modules and backend settings.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-backends-locking-purpose',
    1,
    'Imagine two people pressing Enter on `terraform apply` within the same second. What would each of them be working from?',
    [
      {
        key: 'what-lock-prevents',
        question:
          'Two engineers share one remote state. The terminal of the second engineer shows the excerpt below while the first one is in the middle of an apply. What is this mechanism for?',
        code: plain(`$ terraform apply
Acquiring state lock. This may take a few moments...`),
        correct: 'It stops two operations from writing the same state at the same time',
        wrong: [
          'It encrypts the state so that the second engineer cannot read it',
          'It reserves the cloud resources so that nobody can change them in a console',
          'It checks that both engineers use the same version of each provider',
        ],
        why: 'State locking gives one operation at a time the right to write a state. Without it, two concurrent runs could both read the same state, change infrastructure, and overwrite each other, leaving state corrupted or out of step with reality. A lock does not encrypt anything, does not protect the real resources from other tools, and has nothing to do with provider versions.',
      },
    ],
  ),
  ...selectFamily(
    'tf-backends-locking-operations',
    3,
    'A lock is taken by anything that could write state. Ask which commands only read files in the working directory.',
    [
      {
        key: 'which-commands-lock',
        question:
          'A remote backend with locking is configured. An engineer plans to run the commands below over the afternoon. Which of them acquire the state lock?',
        code: plain(`terraform fmt -recursive
terraform validate
terraform apply
terraform state rm aws_instance.legacy
terraform destroy
terraform version`),
        right: [
          '`terraform apply`',
          '`terraform state rm aws_instance.legacy`',
          '`terraform destroy`',
        ],
        wrong: ['`terraform fmt -recursive`', '`terraform validate`', '`terraform version`'],
        why: 'Terraform locks state automatically for every operation that could write it: `apply` and `destroy` change resources and state, and `state rm` edits state directly. `fmt` only rewrites configuration files, `validate` checks configuration without touching state or remote services, and `version` prints version numbers, so none of them needs a lock.',
      },
    ],
  ),
  ...selectFamily(
    'tf-backends-locking-support',
    2,
    'Ask who does the locking and when: the engineer with a command, or Terraform by itself whenever the backend is able to.',
    [
      {
        key: 'automatic-if-supported',
        question:
          'A newcomer reads the note below in a team wiki and asks how locking is switched on. Which statements are correct?',
        code: plain(`State for all projects: remote backend, one state per project.
"Remember: only one apply at a time per project!"`),
        right: [
          'Terraform locks automatically when the backend supports locking',
          'Not every backend supports locking; the documentation of each one says',
        ],
        wrong: [
          'Locking must be requested with `-lock=true` on every command',
          'A lock is taken with `terraform lock` before the first apply of a day',
          'A lock stays in place until someone runs `terraform force-unlock`',
          'Locking is a feature of the provider, set in the `provider` block',
        ],
        why: 'When a backend supports locking, Terraform acquires the lock by itself at the start of any operation that could write state and releases it at the end; there is nothing to switch on, and `-lock` already defaults to true. Some backends cannot lock at all, which the documentation of each backend states. `force-unlock` is only for a lock that was left behind by a failed process.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-backends-locking-held',
    3,
    'Read the lock information: who holds it, for which operation, and since when. Then ask whether that operation is still alive.',
    [
      {
        key: 'colleague-running',
        difficulty: 2,
        question:
          'An engineer gets the error below. A message in the team chat from two minutes ago says that Dana has just started an apply. What should the engineer do?',
        code: plain(`$ terraform plan
╷
│ Error: Error acquiring the state lock
│
│ Lock Info:
│   ID:        6f2a9c1e-0b7d-4e55-9a31-c4d8e2f0b7aa
│   Path:      acme-tfstate/shop/terraform.tfstate
│   Operation: OperationTypeApply
│   Who:       dana@build-07
│   Version:   1.12.2
│   Created:   2026-11-03 09:14:52.317 +0000 UTC
╵`),
        correct: 'Wait for the apply of Dana to finish, then run the plan again',
        wrong: [
          'Run `terraform force-unlock` with the ID shown, then run the plan again',
          'Run `terraform plan -lock=false` so that both operations can proceed',
          'Run `terraform init -reconfigure` to get a new lock for this session',
        ],
        why: 'The lock belongs to a live operation, which is exactly the case locking exists for: the right move is to wait (or retry with `-lock-timeout`). Forcing the lock away while the apply runs allows two writers. `-lock=false` ignores the protection and can produce a plan from a state that is about to change. Re-initializing does not create a second lock.',
      },
      {
        key: 'lock-timeout',
        question:
          'A CI pipeline runs the command below. Another pipeline holds the state lock for about two minutes at that moment. What does the flag change?',
        code: plain(`$ terraform apply -auto-approve -lock-timeout=5m`),
        correct: 'Terraform keeps retrying to get the lock for up to five minutes before failing',
        wrong: [
          'Terraform releases its own lock after five minutes, even if the apply still runs',
          'Terraform takes over the lock of the other pipeline once five minutes have passed',
          'Terraform skips locking when the apply needs less than five minutes',
        ],
        why: 'By default Terraform fails at once when the lock is held. `-lock-timeout` makes it retry for the given duration, so here the apply starts when the other pipeline releases the lock after two minutes. The flag never breaks a lock that someone else holds and puts no limit on how long the operation itself may keep its lock.',
      },
      {
        key: 'lock-false',
        question:
          'A script that several people run against a shared remote state contains the line below "to avoid lock errors". What is the risk?',
        code: plain(`terraform apply -auto-approve -lock=false`),
        correct: 'Two runs can write the state at once and leave it wrong or corrupted',
        wrong: [
          'The state is written without encryption while the lock is disabled',
          'The apply ignores the state and creates every resource a second time',
          'The backend deletes the state when it receives an unlocked write',
        ],
        why: '`-lock=false` tells Terraform not to take the state lock, which removes the only guard against concurrent writers. Two runs may then overwrite each other, so state no longer matches what exists. The state is still read and written as usual, and encryption is unrelated to locking. The right fix for lock errors is `-lock-timeout` or running the operations one after another.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-backends-locking-force-unlock',
    4,
    'Before removing a lock by hand, establish two facts: whose lock it is, and whether the process that took it can still be running.',
    [
      {
        key: 'own-stale-lock',
        difficulty: 3,
        question:
          'The laptop of an engineer lost power in the middle of `terraform apply`. After the restart, every command fails with the lock information below. No other person or pipeline uses this state today. Which command resolves the situation?',
        code: plain(`Lock Info:
  ID:        b81d7e40-55c2-4c0a-8e9f-2a6d1c3f9e10
  Path:      acme-tfstate/billing/terraform.tfstate
  Operation: OperationTypeApply
  Who:       sam@laptop-sam
  Version:   1.12.2
  Created:   2026-11-03 13:02:11.648 +0000 UTC`),
        correct: '`terraform force-unlock b81d7e40-55c2-4c0a-8e9f-2a6d1c3f9e10`',
        wrong: [
          '`terraform apply -lock=false`, repeated for each later run',
          '`terraform state rm b81d7e40-55c2-4c0a-8e9f-2a6d1c3f9e10`',
          '`terraform init -migrate-state`, which creates a fresh lock',
        ],
        why: 'The process that took the lock is dead, and the lock is the own lock of the engineer, so removing it by hand is appropriate: `terraform force-unlock` with the lock ID from the message. Disabling locking on later runs leaves the stale lock and removes protection, `state rm` removes resources from state, and migrating state has nothing to do with locks. A plan afterwards shows what the interrupted apply left behind.',
      },
      {
        key: 'someone-elses-lock',
        question:
          'It is 16:05 UTC. A plan fails with the lock information below. The engineer is in a hurry and knows the `force-unlock` command. What should happen first?',
        code: plain(`Lock Info:
  ID:        0c44a2f7-91de-4b3a-a6f0-7e52d9b1c8d3
  Path:      acme-tfstate/shop/terraform.tfstate
  Operation: OperationTypeApply
  Who:       ci-runner@pipeline-4411
  Version:   1.12.2
  Created:   2026-11-03 16:01:37.092 +0000 UTC`),
        correct: 'Find out whether pipeline 4411 is still running before touching the lock',
        wrong: [
          'Run `terraform force-unlock` at once; the pipeline will take a new lock',
          'Delete the state object in the bucket so that the lock disappears with it',
          'Run `terraform force-unlock -force` so the pipeline is stopped safely',
        ],
        why: 'The lock is four minutes old and belongs to a pipeline, so it is probably a live apply. Force-unlocking a lock that someone else holds can lead to two writers on one state. `force-unlock` only removes the lock; it does not stop the other process, and `-force` merely skips the confirmation prompt. The command is for a lock that is known to be stale. Deleting state would lose the record of everything managed.',
      },
      {
        key: 'what-it-changes',
        question: 'What does the command below change when the engineer confirms it?',
        code: plain(`$ terraform force-unlock 3e9b6d52-7a10-4f8c-b2e4-915c0ad7f6b1
Do you really want to force-unlock?
  Terraform will remove the lock on the remote state.
  This will allow local Terraform commands to modify this state, even though it
  may still be in use. Only 'yes' will be accepted to confirm.

  Enter a value:`),
        correct: 'Only the lock: neither the infrastructure nor the stored state is modified',
        wrong: [
          'The lock and the state: the state is rolled back to the last complete version',
          'The lock and the infrastructure: changes of the interrupted run are undone',
          'The lock and the plan: the interrupted run is resumed where it had stopped',
        ],
        why: '`terraform force-unlock` removes the lock on the state of the current configuration and does nothing else. It does not modify infrastructure, does not roll back or repair state, and cannot resume a run. If an apply was interrupted, the next `terraform plan` compares state with reality and shows what remains to be done.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-backends-locking-backend-block',
    2,
    'The backend is read during `terraform init`, before variables, locals or any other value exists.',
    [
      {
        key: 'where-it-goes',
        question:
          'A team wants its state in a Google Cloud Storage bucket. Where in the configuration does the `backend "gcs"` block belong?',
        code: plain(`backend "gcs" {
  bucket = "acme-tfstate"
  prefix = "shop/prod"
}`),
        correct: 'Nested inside the top-level `terraform` block of the root module',
        wrong: [
          'Nested inside the `provider "google"` block of the root module',
          'At the top level of any file, next to the `resource` blocks',
          'Inside a `variable` block, so that it can be changed per environment',
        ],
        why: 'A backend is configured with a `backend` block nested in the `terraform` block of the root module, and a configuration can have only one. The provider block configures how resources are managed, which is separate from where state is stored, even when both happen to use the same cloud.',
      },
      {
        key: 'no-variables',
        difficulty: 3,
        question:
          'To reuse one configuration for several environments, an engineer writes the backend block below. `terraform init` rejects it. Why?',
        code: plain(`variable "environment" {
  type = string
}

terraform {
  backend "s3" {
    bucket = "acme-tfstate"
    key    = "shop/\${var.environment}/terraform.tfstate"
    region = "eu-west-1"
  }
}`),
        correct: 'A `backend` block cannot refer to variables, locals or other named values',
        wrong: [
          'A `backend` block may use variables only if they have a default value',
          'The `key` argument of a backend must be the fixed name `terraform.tfstate`',
          'The `variable` block must be written below the `terraform` block',
        ],
        why: 'Terraform reads the backend configuration during init, before it evaluates any variables, locals or data sources, so a `backend` block must contain literal values only. Settings that differ per environment are supplied with a partial configuration: leave the argument out of the block and pass it with `-backend-config` at init. Defaults and block order make no difference.',
      },
    ],
  ),
  ...selectFamily(
    'tf-backends-locking-s3-reading',
    4,
    'Read the block as three answers: where the state object is, how concurrent writers are kept apart, and what Terraform expects to exist already.',
    [
      {
        key: 's3-with-lockfile',
        question:
          'A team moves to the backend below with Terraform 1.12. Which statements about it are correct?',
        code: plain(`terraform {
  backend "s3" {
    bucket       = "acme-tfstate"
    key          = "shop/prod/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}`),
        right: [
          'State is stored as the object `shop/prod/terraform.tfstate` in the bucket',
          'Locking uses a lock file in the same bucket; no DynamoDB table is needed',
          'Locking through the `dynamodb_table` argument still works but is deprecated',
        ],
        wrong: [
          'Without `dynamodb_table`, this backend cannot lock state at all',
          'The block also configures the region in which the resources are created',
          'With `use_lockfile` left out, locking in S3 would be enabled by default',
        ],
        why: 'The `s3` backend stores state at `key` in `bucket`. Setting `use_lockfile = true` turns on S3-native locking with a lock file next to the state; it defaults to `false`. The older DynamoDB-based locking, configured with `dynamodb_table`, is deprecated and will be removed in a future minor version. A backend block says where state lives; where resources go is decided by provider configuration.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-backends-locking-partial',
    3,
    'Whatever is left out of the `backend` block has to arrive at `terraform init` some other way. Ask which way leaves no secret in a file that is committed.',
    [
      {
        key: 'backend-config-file',
        question:
          'The repository contains the two files below. Which command initializes the working directory so that state for production goes to the bucket named in the second file?',
        code: plain(`# backend.tf
terraform {
  backend "s3" {}
}

# prod.s3.tfbackend
bucket       = "acme-tfstate-prod"
key          = "shop/terraform.tfstate"
region       = "eu-west-1"
use_lockfile = true`),
        correct: '`terraform init -backend-config=prod.s3.tfbackend`',
        wrong: [
          '`terraform init -var-file=prod.s3.tfbackend`',
          '`terraform plan -backend-config=prod.s3.tfbackend`',
          '`terraform init -backend=prod.s3.tfbackend`',
        ],
        why: 'An empty or incomplete `backend` block is a partial configuration, and the missing arguments are supplied at init with `-backend-config`, either as a file of settings or as single `KEY=VALUE` pairs. `-var-file` sets input variables, which a backend cannot use. The backend is set up by `init`, not `plan`, and `-backend=false` is a switch that skips backend setup.',
      },
      {
        key: 'where-credentials-go',
        difficulty: 4,
        question:
          'A reviewer finds the backend block below in a pull request. Which change is the recommended way to deal with the two credential arguments?',
        code: plain(`terraform {
  backend "s3" {
    bucket     = "acme-tfstate"
    key        = "shop/terraform.tfstate"
    region     = "eu-west-1"
    access_key = "AKIAIOSFODNN7EXAMPLE"
    secret_key = "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY"
  }
}`),
        correct: 'Delete them from the block and supply credentials through environment variables',
        wrong: [
          'Replace the literal values with `var.access_key` and `var.secret_key`',
          'Keep them, and mark the `backend` block with `sensitive = true`',
          'Move them into a `locals` block and refer to them from the backend',
        ],
        why: 'Credentials in a `backend` block end up in version control, and Terraform also writes the backend configuration in plain text into the `.terraform` directory and into saved plan files. The recommended way is to leave them out and let the backend find credentials in the environment. A backend cannot refer to variables or locals, and there is no `sensitive` argument for it.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-backends-locking-change',
    4,
    'After the `backend` block changes, Terraform needs to be told what to do with the state it already has: take it along, or start from what the new place holds.',
    [
      {
        key: 'first-remote',
        difficulty: 3,
        question:
          'A project has used local state for a month and manages nine resources. An engineer adds the block below and wants the existing state to be copied to the new backend. Which command does that?',
        code: plain(`terraform {
  backend "azurerm" {
    resource_group_name  = "rg-tfstate"
    storage_account_name = "acmetfstate"
    container_name       = "tfstate"
    key                  = "shop.terraform.tfstate"
  }
}`),
        correct: '`terraform init -migrate-state`',
        wrong: [
          '`terraform apply -refresh-only`',
          '`terraform state push`',
          '`terraform init -reconfigure`',
        ],
        why: 'A changed backend configuration takes effect at `terraform init`. With `-migrate-state`, init copies the existing state to the newly configured backend. `-reconfigure` sets up the new backend and deliberately ignores the existing state. A refresh-only apply updates state from real infrastructure and cannot run before the backend is initialized, and `state push` is a manual tool for repairs, not the migration path.',
      },
      {
        key: 'plan-without-init',
        difficulty: 2,
        question:
          'An engineer changes the bucket name in an existing `backend "gcs"` block and immediately runs the command below, which fails. What does Terraform require?',
        code: plain(`$ terraform plan
╷
│ Error: Backend initialization required, please run "terraform init"
...`),
        correct: 'Running `terraform init` again, because the backend configuration changed',
        wrong: [
          'Running `terraform validate` first, which applies backend changes',
          'Deleting `.terraform.lock.hcl`, which caches the old backend settings',
          'Running `terraform plan -refresh=false`, which skips the backend',
        ],
        why: 'Init is the command that reads the `backend` block and connects the working directory to it. Any change to that block means the directory must be initialized again; until then plan, apply and the other state commands refuse to run. The dependency lock file holds provider selections, not backend settings, and no plan option bypasses the backend.',
      },
      {
        key: 'reconfigure-consequence',
        difficulty: 5,
        question:
          'A project with twelve resources in local state gets a new, empty remote backend. The engineer runs the command below, answers nothing else, and then runs `terraform plan`. What does the plan propose, and why?',
        code: plain(`$ terraform init -reconfigure

Initializing the backend...

Successfully configured the backend "s3"! Terraform will automatically
use this backend unless the backend configuration changes.`),
        correct:
          'To create twelve resources: the new backend has no state, and the old one was not copied',
        wrong: [
          'No changes: `-reconfigure` copies the local state to the new backend without asking',
          'To destroy twelve resources: the local state is treated as orphaned infrastructure',
          'No changes: Terraform reads both the local file and the remote state when planning',
        ],
        why: '`-reconfigure` sets up the backend from scratch and disregards any existing configuration and state, so nothing is migrated. The new backend is empty, which to Terraform means that nothing is managed yet, and the plan proposes to create everything again while the real resources still exist. When existing state must be kept, the option to use is `-migrate-state`. Terraform never reads two backends at once.',
      },
      {
        key: 'back-to-local',
        question:
          'A training project should stop using its remote backend. The engineer deletes the whole `backend "s3"` block from the configuration. What is the next step, and what does it offer?',
        code: plain(`terraform {
  required_version = ">= 1.12"
  # backend "s3" { ... }   <- deleted
}`),
        correct: 'Run `terraform init`, which offers to migrate the state to the `local` backend',
        wrong: [
          'Run `terraform destroy`, because state cannot leave a remote backend',
          'Nothing: Terraform keeps using the remote backend recorded in `.terraform`',
          'Run `terraform state pull`, which switches the directory to local state',
        ],
        why: 'Removing the `backend` block means the configuration now asks for the default `local` backend, which is a backend change like any other: Terraform requires init again, and init can migrate the existing state to a local `terraform.tfstate`. `state pull` only prints the state and changes no settings, and no resources need to be destroyed to move state.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-backends-locking-remote-state',
    3,
    'The data source reads what another configuration chose to publish from its root module, and it needs to read that whole state to do so.',
    [
      {
        key: 'read-output',
        difficulty: 2,
        question:
          'The networking configuration stores its state in the bucket shown and declares a root output named `subnet_id`. Which expression reads that value in the application configuration below?',
        code: plain(`data "terraform_remote_state" "network" {
  backend = "s3"

  config = {
    bucket = "acme-tfstate"
    key    = "network/terraform.tfstate"
    region = "eu-west-1"
  }
}`),
        correct: '`data.terraform_remote_state.network.outputs.subnet_id`',
        wrong: [
          '`data.terraform_remote_state.network.subnet_id`',
          '`terraform_remote_state.network.outputs.subnet_id`',
          '`module.network.subnet_id`',
        ],
        why: 'The `terraform_remote_state` data source exposes the root-level outputs of the other state under its `outputs` attribute, and a data source is addressed with the `data.` prefix. `module.network` would be a child module of this configuration, which the networking configuration is not: it is a separate configuration with its own state.',
      },
      {
        key: 'not-resources',
        difficulty: 4,
        question:
          'With the data source below, an application configuration tries to read `data.terraform_remote_state.network.outputs.vpc_id` and gets an error that the attribute does not exist. The state of the networking configuration does contain a resource `aws_vpc.main`. What has to change?',
        code: plain(`data "terraform_remote_state" "network" {
  backend = "gcs"

  config = {
    bucket = "acme-tfstate"
    prefix = "network"
  }
}`),
        correct: 'The networking configuration must declare a root output `vpc_id` and apply it',
        wrong: [
          'The expression must become `...network.resources.aws_vpc.main.id`',
          'The data source needs the argument `workspace = "aws_vpc.main"`',
          'The application must run `terraform init -upgrade` to reload the state',
        ],
        why: 'Only root-level output values of the other state are exposed. Resources in that state cannot be read through the data source, however they are addressed. The owning configuration has to publish the value with an `output` block in its root module and apply, so that the output is written to state. `workspace` selects a workspace of the backend, and init does not load remote outputs.',
      },
      {
        key: 'nested-and-access',
        difficulty: 5,
        question:
          'A platform team stores database settings in a state that also contains passwords. Its root module calls a child module `db` that declares `output "endpoint"`. An application team with read access to that state bucket wants only the endpoint, through `terraform_remote_state`. Which statement is accurate?',
        code: plain(`# platform configuration, root module
module "db" {
  source = "./modules/db"
}

# no output blocks in the root module`),
        correct:
          'The root must re-export the endpoint, and readers still need access to the whole state',
        wrong: [
          'The endpoint is readable as `outputs.db.endpoint`, and the passwords stay hidden',
          'The root must re-export the endpoint, after which only that one value is readable',
          'Child outputs are exposed automatically, but sensitive values are filtered out',
        ],
        why: 'Outputs of nested modules are not exposed: the root module needs its own `output` that passes `module.db.endpoint` on. And the data source works by reading the entire state snapshot, so whoever uses it must be able to read the whole state, passwords included. Where that is unacceptable, publish the value somewhere else or, on HCP Terraform, use the `tfe_outputs` data source.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-backends-locking-cloud-block',
    3,
    'A configuration has exactly one place where its state lives. Count the blocks that claim to decide it.',
    [
      {
        key: 'cloud-and-backend',
        question:
          'While moving a project to HCP Terraform, an engineer leaves the old backend in place "as a fallback". What happens at `terraform init`?',
        code: plain(`terraform {
  cloud {
    organization = "acme-labs"

    workspaces {
      name = "shop-prod"
    }
  }

  backend "s3" {
    bucket = "acme-tfstate"
    key    = "shop/terraform.tfstate"
    region = "eu-west-1"
  }
}`),
        correct:
          'It fails: a configuration with a `cloud` block cannot also have a `backend` block',
        wrong: [
          'It succeeds: state is written to both places so that either can be used',
          'It succeeds: the `backend` block wins because it is written last',
          'It succeeds: the S3 bucket is used whenever HCP Terraform is unreachable',
        ],
        why: 'The `cloud` block connects a configuration to HCP Terraform, which then stores the state, so it takes the place of a backend. A configuration that includes a `cloud` block cannot include a `backend` block, and Terraform has no notion of a fallback or mirrored state. The old block is removed, and init migrates the existing state to the workspace.',
      },
    ],
  ),
  ...selectFamily(
    'tf-backends-locking-credentials',
    5,
    'Follow each secret to every place it would be written: the repository, the shell history, the `.terraform` directory, a saved plan.',
    [
      {
        key: 'pipeline-setup',
        question:
          'A pipeline initializes the same configuration for three environments. Requirements: the bucket name differs per environment; no credential may appear in the repository, in the shell history of the runner or in files under `.terraform`. Which practices satisfy the requirements?',
        code: plain(`terraform {
  backend "s3" {
    key          = "shop/terraform.tfstate"
    region       = "eu-west-1"
    use_lockfile = true
  }
}`),
        right: [
          'Pass the bucket with `-backend-config="bucket=..."` or a per-environment settings file',
          'Give the runner its credentials through environment variables or its own identity',
        ],
        wrong: [
          'Pass the secret key with `-backend-config="secret_key=..."` in the init command',
          'Declare `variable "bucket"` and use `var.bucket` in the `backend` block',
          'Commit one settings file per environment that includes the access keys',
          'Store the keys in `terraform.tfvars`, which the backend reads at init',
        ],
        why: 'A partial configuration lets non-secret settings such as the bucket arrive at init through `-backend-config`. Credentials should come from the environment: values given in the block or with `-backend-config` are written in plain text under `.terraform` and into plan files, and command-line values also land in shell history. Backends cannot use variables, and `terraform.tfvars` sets input variables, which the backend never sees.',
      },
    ],
  ),
  ...selectFamily(
    'tf-backends-locking-team-choice',
    5,
    'Name the two separate problems first, one about where the single copy of state is and one about simultaneous writes, and check that each is solved.',
    [
      {
        key: 'state-in-git',
        question:
          'Four engineers commit `terraform.tfstate` to Git and pull before each apply. Twice this month two of them applied within the same minute, and the merge conflict in the state file had to be resolved by hand. A database password in the state is also visible to everyone with repository access. Which changes address these problems?',
        code: plain(`$ git log --oneline -3 -- terraform.tfstate
9d1c2ab Merge branch 'main' (fix tfstate conflict by hand)
4e7f0c3 apply: add cache cluster
a02b9de apply: resize api instances`),
        right: [
          'Configure a remote backend that supports locking, and migrate the state to it',
          'Stop committing state, and restrict and encrypt the place where it is stored',
        ],
        wrong: [
          'Keep state in Git but require `-lock-timeout=10m` on every apply',
          'Keep state in Git but mark the password variable as `sensitive`',
          'Give each engineer a CLI workspace, so that each has a state of their own',
          'Add `terraform.tfstate.backup` to the repository as a second copy',
        ],
        why: 'A remote backend gives the team one shared copy of state, and with locking only one apply can write at a time. State contains secrets in plain text, so it belongs in storage with access control and encryption, not in a repository. A local lock on one laptop never blocks another laptop, `sensitive` only hides values in CLI output, and separate workspaces would mean four different states for one set of infrastructure.',
      },
    ],
  ),
];

const drift: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-drift-state-definition',
    1,
    'Three things can disagree: the configuration files, the state, and what really exists. Ask which one changed and who changed it.',
    [
      {
        key: 'console-change',
        question:
          'Nobody has edited the configuration or run Terraform since last week. Today a refresh-only plan prints the excerpt below. What is the name for what happened to this bucket?',
        code: plain(`Note: Objects have changed outside of Terraform

Terraform detected the following changes made outside of Terraform since the
last "terraform apply":

  # aws_s3_bucket.exports has changed
  ~ resource "aws_s3_bucket" "exports" {
        id     = "acme-exports"
      ~ tags   = {
          + "owner" = "finance"
        }
    }`),
        correct: 'Drift: the real resource was changed by something other than Terraform',
        wrong: [
          'Tainting: Terraform marked the resource as damaged and will replace it',
          'Import: an existing resource was brought under Terraform management',
          'Locking: another Terraform run currently holds the state of the bucket',
        ],
        why: 'Drift is a difference between the real infrastructure and what Terraform last recorded, caused by a change made outside Terraform: in a console, by a script, or by another tool. Here someone added a tag. Tainting and import are things Terraform users do on purpose, and a lock would stop the command instead of producing this report.',
      },
      {
        key: 'three-records',
        question:
          'An operator stops using Terraform for one change and resizes a disk in the cloud console from 50 to 80 GB. Immediately afterwards, before any Terraform command runs, which of the records below is out of date?',
        code: plain(`configuration:   size_gb = 50
state:           size_gb = 50
real disk:       80 GB`),
        correct: 'Both configuration and state: neither knows about the 80 GB',
        wrong: [
          'Only the state: the configuration is updated by the console',
          'Only the configuration: the state follows the real disk automatically',
          'Neither: Terraform is notified by the provider when a resource changes',
        ],
        why: 'A change made outside Terraform touches only the real resource. State is a snapshot from the last Terraform operation and is not updated in the background, and configuration files change only when someone edits them. Terraform notices the difference the next time it reads the resource, which happens during plan and apply.',
      },
    ],
  ),
  ...selectFamily(
    'tf-drift-state-drift-examples',
    1,
    'For each event, ask who made the change to the real resource: a Terraform run with this configuration, or anything else.',
    [
      {
        key: 'which-events',
        question:
          'The change log below lists what happened to one environment during a week. Which entries cause drift for the Terraform configuration that manages it?',
        code: plain(`Mon  engineer edits main.tf and runs terraform apply
Tue  support engineer raises a disk size in the cloud console
Wed  a cleanup script deletes an unused security group that Terraform created
Thu  engineer runs terraform plan and closes the terminal
Fri  engineer runs terraform fmt and commits the result`),
        right: ['The change on Tuesday', 'The change on Wednesday'],
        wrong: ['The change on Monday', 'The command on Thursday', 'The command on Friday'],
        why: 'Drift arises when a managed resource is changed or deleted by anything other than Terraform working from this configuration: the console edit and the cleanup script both qualify. An apply changes configuration, state and reality together, so they stay in step. A plan changes nothing at all, and `fmt` only rewrites the layout of configuration files.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-drift-state-default-plan',
    2,
    'A normal plan has one goal: make reality match the configuration. Ask what that means for a change the configuration does not contain.',
    [
      {
        key: 'revert-proposed',
        question:
          'The configuration sets `instance_type = "t3.small"`. Someone changed the instance to `t3.large` in the console. The configuration is unchanged. What does an ordinary `terraform plan` propose, as the excerpt shows?',
        code: plain(`  # aws_instance.api will be updated in-place
  ~ resource "aws_instance" "api" {
        id            = "i-0a1b2c3d4e5f67890"
      ~ instance_type = "t3.large" -> "t3.small"
        # (31 unchanged attributes hidden)
    }

Plan: 0 to add, 1 to change, 0 to destroy.`),
        correct: 'To change the instance back to `t3.small`, the value in configuration',
        wrong: [
          'To rewrite the configuration so that it says `t3.large`',
          'To update only the state to `t3.large` and leave the instance alone',
          'To replace the instance, because it was modified by another tool',
        ],
        why: 'A normal plan first reads the real resources, then compares them with the configuration, which is the desired state. The instance is `t3.large`, the configuration says `t3.small`, so Terraform proposes an in-place update back to `t3.small`. Terraform never edits configuration files, and recording the new size without changing anything is what a refresh-only plan is for.',
      },
      {
        key: 'deleted-outside',
        difficulty: 3,
        question:
          'A queue that Terraform manages was deleted by hand in the cloud console. Its `resource` block is still in the configuration and nothing else changed. What does the next ordinary `terraform plan` propose for it?',
        code: plain(`$ terraform state list
aws_sqs_queue.orders
aws_sns_topic.alerts`),
        correct: 'To create the queue again, because configuration still declares it',
        wrong: [
          'To remove the queue from configuration, because it no longer exists',
          'Nothing, because state still lists the queue as existing',
          'An error, until `terraform state rm` is run for the queue',
        ],
        why: 'During planning Terraform reads each resource in state and finds that the queue is gone. Since the configuration still declares it, the difference between desired and real is a missing queue, and the plan proposes to create it. Terraform does not trust the stale state entry, does not edit configuration, and needs no manual state command for this.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-drift-state-refresh-only',
    3,
    'Refresh-only mode asks one question only: what is true out there now? Then ask what it leaves untouched.',
    [
      {
        key: 'what-plan-does',
        difficulty: 2,
        question:
          'What does the command below do when a managed security group was edited by hand since the last apply?',
        code: plain(`$ terraform plan -refresh-only`),
        correct: 'It shows how real resources differ from state and changes nothing',
        wrong: [
          'It updates the state file with the new values and changes nothing else',
          'It shows which configuration edits are needed and writes them to a file',
          'It reverts the manual edit so that the group matches the configuration',
        ],
        why: 'A refresh-only plan reads the real resources and reports what changed outside Terraform compared with state. Like every plan it is a proposal: state is written only if the result is applied, with `terraform apply -refresh-only`. It never proposes changes to infrastructure and never touches configuration files.',
      },
      {
        key: 'what-apply-does',
        question:
          'An engineer answers `yes` to the prompt below. What has changed when the command finishes?',
        code: plain(`$ terraform apply -refresh-only
...
  # aws_security_group.web has changed
  ~ resource "aws_security_group" "web" {
      ~ description = "web" -> "web tier (edited in console)"
        id          = "sg-0f1e2d3c4b5a69788"
    }

This is a refresh-only plan, so Terraform will not take any actions to undo
these. ...

Would you like to update the Terraform state to reflect these detected changes?`),
        correct: 'Only the state: it now records the description that really exists',
        wrong: [
          'The state and the configuration: both now contain the new description',
          'The security group: its description is set back to the value in state',
          'Nothing: `-refresh-only` is a dry run, even after answering `yes`',
        ],
        why: 'Applying a refresh-only plan writes the detected values into state and updates root outputs that depend on them. No real resource is modified, and the configuration files are never edited by Terraform. It is the way to accept what exists into state; whether the configuration should then be changed to agree is a separate decision for the engineer.',
      },
      {
        key: 'config-still-old',
        difficulty: 4,
        question:
          'After a manual change, state was updated with a refresh-only apply, as the output below shows. The configuration still contains the old value `retention_days = 7`; the real log group and the state now say 30. What does an ordinary `terraform plan` propose next?',
        code: plain(`$ terraform apply -refresh-only -auto-approve
...
Apply complete! Resources: 0 added, 0 changed, 0 destroyed.`),
        correct: 'To set retention back to 7, because configuration is still the desired state',
        wrong: [
          'No changes, because state and the real log group now agree',
          'To set retention to 30 in configuration, completing the refresh',
          'To replace the log group, because it was refreshed outside a normal apply',
        ],
        why: 'A refresh-only apply makes state match reality, but a normal plan compares reality with configuration. The configuration still asks for 7 days, so Terraform proposes to change the log group back. To keep the manual change, the configuration must be edited to 30 as well; then the plan reports no changes.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-drift-state-refresh-command',
    2,
    'One of the two commands shows what it found and asks before it writes state. Ask why that matters when credentials point at the wrong account.',
    [
      {
        key: 'deprecated-refresh',
        question:
          'An old runbook contains the first command below. Which statement about it is correct for Terraform 1.12?',
        code: plain(`$ terraform refresh                 # in the runbook
$ terraform apply -refresh-only     # suggested by a reviewer`),
        correct: 'It is deprecated: it writes state without review; the second one asks first',
        wrong: [
          'It was removed: Terraform 1.12 answers with an unknown command error',
          'It is the safer one: it only reads, while the second one changes resources',
          'It is the same as `terraform plan`, so it never writes anything',
        ],
        why: '`terraform refresh` still exists but is deprecated. It behaves like `terraform apply -refresh-only -auto-approve`: it updates state from real infrastructure without showing the changes first. That is risky, for example with wrong credentials Terraform could conclude that everything was deleted. The refresh-only apply shows what it found and waits for confirmation. Neither modifies real resources.',
      },
    ],
  ),
  ...selectFamily(
    'tf-drift-state-accept-or-revert',
    4,
    'Decide first which side is right, the manual change or the configuration, and then make the other two records agree with it.',
    [
      {
        key: 'keep-the-change',
        question:
          'During an incident an operator raised `max_connections` of a managed database from 100 to 400 in the console. The team decides that 400 is correct and must stay. The configuration says 100. Which actions lead to a state in which `terraform plan` reports no changes and the database keeps 400?',
        code: plain(`  # aws_db_parameter_group.ledger has changed
  ~ parameter {
        name  = "max_connections"
      ~ value = "100" -> "400"
    }`),
        right: [
          'Edit the configuration so that it sets the value to 400',
          'Run `terraform apply -refresh-only` to record the real value in state',
        ],
        wrong: [
          'Run an ordinary `terraform apply` with the configuration left at 100',
          'Run `terraform apply -replace` for the parameter group',
          'Run `terraform state rm` for the parameter group and plan again',
          'Run `terraform plan -refresh=false` so that the difference is not seen',
        ],
        why: 'To accept drift, the configuration is changed to the new value, and a refresh-only apply (or the next normal apply) records the real value in state; then all three records agree. An ordinary apply with the old configuration reverts the change, `-replace` recreates the resource, `state rm` makes Terraform forget it and plan a duplicate, and skipping the refresh only hides the difference.',
      },
      {
        key: 'undo-the-change',
        difficulty: 3,
        question:
          'Someone opened port 22 to the internet on a managed security group by hand. The configuration does not contain that rule, and the team wants it gone. Which statements describe a correct way to handle it?',
        code: plain(`  # aws_security_group.bastion will be updated in-place
  ~ resource "aws_security_group" "bastion" {
      ~ ingress = [
          - {
              - cidr_blocks = ["0.0.0.0/0"]
              - from_port   = 22
              - to_port     = 22
                # (2 unchanged attributes hidden)
            },
            # (1 unchanged element hidden)
        ]
    }`),
        right: [
          'Leave the configuration as it is and run an ordinary `terraform apply`',
          'Review the plan first: it should show the removal of exactly that rule',
        ],
        wrong: [
          'Run `terraform apply -refresh-only`, which removes rules that are not in configuration',
          'Add the rule to the configuration and apply, so that Terraform can then delete it',
          'Run `terraform state rm` for the group, which deletes its unmanaged rules',
          'Run `terraform force-unlock`, which resets the group to its last applied form',
        ],
        why: 'The configuration already describes the wanted result, so an ordinary plan proposes to remove the extra rule and an ordinary apply does it. A refresh-only apply would do the opposite of what is wanted: record the open port in state and keep it. Adding the rule to configuration would make it permanent. `state rm` and `force-unlock` change bookkeeping, not resources.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-drift-state-replace',
    3,
    'The configuration is fine and the object is not. Ask which option tells a plan to recreate one address even though nothing in the files changed.',
    [
      {
        key: 'broken-instance',
        difficulty: 2,
        question:
          'A virtual machine managed as `aws_instance.worker` has a corrupted disk. Its configuration is correct and unchanged, so `terraform plan` reports no changes. Which command makes Terraform destroy and recreate just this instance?',
        code: plain(`$ terraform plan
...
No changes. Your infrastructure matches the configuration.`),
        correct: '`terraform apply -replace="aws_instance.worker"`',
        wrong: [
          '`terraform apply -refresh-only -target="aws_instance.worker"`',
          '`terraform state rm aws_instance.worker`',
          '`terraform apply -auto-approve -lock=false`',
        ],
        why: 'The `-replace` option of plan and apply forces a replacement of the given resource instance even though its configuration did not change, and the plan shows it for review before anything happens. A refresh-only run changes no infrastructure, `state rm` would leave the broken machine running unmanaged, and disabling the lock changes nothing about what is planned.',
      },
      {
        key: 'taint-runbook',
        question:
          'A runbook written for an old Terraform version says to run the first two commands below. What is the current, recommended equivalent?',
        code: plain(`$ terraform taint aws_instance.worker
$ terraform apply`),
        correct: '`terraform apply -replace="aws_instance.worker"`, since `taint` is deprecated',
        wrong: [
          '`terraform apply -taint="aws_instance.worker"`, since `taint` became a flag',
          '`terraform destroy -target="aws_instance.worker"`, since `taint` was removed',
          '`terraform apply -refresh-only`, since tainting is now detected automatically',
        ],
        why: '`terraform taint` marked an object in state so that the next plan would replace it. It is deprecated in favor of `-replace`, which shows the replacement in a plan before state is touched and needs no separate command. There is no `-taint` flag, a targeted destroy only removes the instance, and a refresh-only apply never replaces anything.',
      },
      {
        key: 'read-replace-plan',
        question:
          'The plan below was produced without any change to the configuration. What explains the action, and what will apply do?',
        code: plain(`  # random_pet.session will be replaced, as requested
-/+ resource "random_pet" "session" {
      ~ id        = "calm-otter" -> (known after apply)
        # (2 unchanged attributes hidden)
    }

Plan: 1 to add, 0 to change, 1 to destroy.`),
        correct: 'The plan was run with `-replace`; apply destroys the pet and creates a new one',
        wrong: [
          'The pet drifted; apply updates it in place to match the configuration',
          'The plan was run with `-refresh-only`; apply only rewrites the state',
          'The pet was removed from configuration; apply deletes it and its state entry',
        ],
        why: 'The words "as requested" and the `-/+` symbol show a replacement that the operator asked for with `-replace`: the object is destroyed and a new one created, which the summary counts as one to add and one to destroy. Drift on an attribute would show an in-place update, a refresh-only plan proposes no actions, and a removed resource would be destroyed only.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-drift-state-moved',
    3,
    'State knows each object by its address. Ask how Terraform can tell a rename from "delete this one and create that one".',
    [
      {
        key: 'rename-without-moved',
        question:
          'An engineer renames a resource block from `aws_s3_bucket.data` to `aws_s3_bucket.exports` to tidy up and changes nothing else. What does the next plan show?',
        code: plain(`# before
resource "aws_s3_bucket" "data" {
  bucket = "acme-exports"
}

# after
resource "aws_s3_bucket" "exports" {
  bucket = "acme-exports"
}`),
        correct: 'One bucket to destroy and one to create: the address in state no longer matches',
        wrong: [
          'No changes: Terraform recognizes the bucket by its `bucket` argument',
          'One in-place update: only the name of the block is rewritten in state',
          'An error: a resource block cannot be renamed once it has been applied',
        ],
        why: 'State binds the real bucket to the address `aws_s3_bucket.data`. After the rename that address is absent from configuration, which reads as "delete it", and the new address has no object, which reads as "create it". Terraform does not match objects by their arguments. A `moved` block from the old address to the new one tells it that the two are the same object.',
      },
      {
        key: 'moved-direction',
        question:
          'The block `resource "random_pet" "old"` was renamed to `resource "random_pet" "session"`. Which block, added to the configuration, makes the next plan report the rename and no destroy or create?',
        code: plain(`  # random_pet.old has moved to random_pet.session
    resource "random_pet" "session" {
        id        = "calm-otter"
        # (2 unchanged attributes hidden)
    }

Plan: 0 to add, 0 to change, 0 to destroy.`),
        correct: 'A `moved` block with `from = random_pet.old` and `to = random_pet.session`',
        wrong: [
          'A `moved` block with `from = random_pet.session` and `to = random_pet.old`',
          'A `removed` block with `from = random_pet.old`, next to the renamed block',
          'An `import` block with `to = random_pet.session` and `id = "calm-otter"`',
        ],
        why: 'In a `moved` block, `from` is the previous address and `to` is the address the object has now. Terraform then updates the address in state during the next apply and plans nothing else. Reversing the two points at an address that does not exist in state, a `removed` block makes Terraform let go of the object, and `import` is for objects that state does not track yet.',
      },
      {
        key: 'count-to-foreach',
        difficulty: 4,
        question:
          'Two existing instances were created with `count = 2`. The resource is rewritten with `for_each`, as shown, and the first instance should become `"blue"` and the second `"green"` without being recreated. What is needed?',
        code: plain(`# before
resource "aws_instance" "web" {
  count = 2
  # ...
}

# after
resource "aws_instance" "web" {
  for_each = toset(["blue", "green"])
  # ...
}`),
        correct: 'Two `moved` blocks: `web[0]` to `web["blue"]` and `web[1]` to `web["green"]`',
        wrong: [
          'Nothing: Terraform maps indexes to keys in the order of the set',
          'One `moved` block from `aws_instance.web` to `aws_instance.web`',
          'A `lifecycle { ignore_changes = all }` block on the new resource',
        ],
        why: 'Switching from `count` to `for_each` changes the instance addresses from indexes to keys, and Terraform cannot guess which index should become which key, so it would destroy two instances and create two. A `moved` block per instance, from `aws_instance.web[0]` to `aws_instance.web["blue"]` and so on, records the mapping. `ignore_changes` affects attribute updates, not addresses.',
      },
    ],
  ),
  ...selectFamily(
    'tf-drift-state-moved-scope',
    4,
    'A `moved` block renames an address inside one state. Ask whether each proposal is only a new address for the same kind of object.',
    [
      {
        key: 'what-moved-can-record',
        question:
          'A team plans the refactorings below and hopes to cover each with a `moved` block. For which of them is a `moved` block the right tool?',
        code: plain(`a) resource "aws_instance" "app"  ->  resource "aws_instance" "api"
b) aws_instance.api  ->  the same resource, now declared inside module "compute"
c) module "net"  ->  module "network" (same source, same inputs)
d) resource "aws_ami" "base"  ->  data "aws_ami" "base"
e) aws_s3_bucket.logs  ->  managed by a different configuration with its own state`),
        right: ['Refactoring a', 'Refactoring b', 'Refactoring c'],
        wrong: ['Refactoring d', 'Refactoring e'],
        why: 'A `moved` block gives an existing object a new address within the same configuration and state: renaming a resource, moving it into a child module, and renaming a module call are all supported. It cannot turn a managed resource into a data source, and it cannot hand an object to another state. Moving between configurations is done with a `removed` block in one and an `import` block in the other.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-drift-state-moved-vs-mv',
    4,
    'One way edits a single state right now from a terminal; the other travels with the configuration to every state that applies it.',
    [
      {
        key: 'many-states',
        question:
          'A module used by fifteen separate configurations, each with its own state, renames one of its resources in a new release. The maintainers want no consumer to see a destroy and create, and they cannot run commands against the states of the consumers. Which approach fits?',
        code: plain(`# modules/queue/main.tf, release 2.0.0
resource "aws_sqs_queue" "main" {   # was: resource "aws_sqs_queue" "this"
  name = var.name
}`),
        correct: 'Ship a `moved` block from the old to the new address inside the module',
        wrong: [
          'Ask every consumer to delete the old address with `terraform state rm`',
          'Ship a `removed` block for the old address inside the module',
          'Add `lifecycle { create_before_destroy = true }` to the renamed resource',
        ],
        why: 'A `moved` block is part of the configuration: every consumer that upgrades gets it, sees the move in its own plan, and has its own state updated on apply. `terraform state mv` would have to be run by hand against each of the fifteen states. `state rm` or a `removed` block would make Terraform forget the queue and then try to create a second one, and `create_before_destroy` still replaces it.',
      },
      {
        key: 'state-mv-effect',
        question:
          'An engineer runs the command below against a remote state and does not edit any `.tf` file. The configuration still contains `resource "aws_instance" "worker"`. What does the next `terraform plan` propose?',
        code: plain(`$ terraform state mv aws_instance.worker aws_instance.helper
Move "aws_instance.worker" to "aws_instance.helper"
Successfully moved 1 object(s).`),
        correct: 'To destroy `aws_instance.helper` and to create `aws_instance.worker`',
        wrong: [
          'No changes, because the command also renames the block in configuration',
          'To rename the real instance in the cloud so that it is called `helper`',
          'No changes, because state addresses are not compared with configuration',
        ],
        why: '`terraform state mv` changes only which address the existing object is bound to in state. It edits no configuration and touches no real resource. State now has an object at `aws_instance.helper`, which configuration does not declare, and configuration declares `aws_instance.worker`, which state lacks, so the plan is a destroy and a create. The block has to be renamed to match, which a `moved` block handles in one reviewed step.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-drift-state-removed',
    3,
    'Deleting a block from configuration means "I no longer want this to exist". Ask how to say "I no longer want to manage this" instead.',
    [
      {
        key: 'delete-block-only',
        difficulty: 2,
        question:
          'A team hands a database over to another department that manages it with its own tooling. An engineer simply deletes the `resource "aws_db_instance" "ledger"` block and runs a plan. What does the plan propose?',
        code: plain(`$ terraform state list
aws_db_instance.ledger
aws_security_group.ledger`),
        correct: 'To destroy the database, because state has it and configuration no longer does',
        wrong: [
          'To keep the database and drop it from state, because the block is gone',
          'Nothing, because resources without a block are ignored by the plan',
          'To move the database into the state of the other department',
        ],
        why: 'An object that is in state but no longer declared in configuration is something Terraform is asked to stop having, so the plan proposes to destroy it. To give up management without deleting the real database, the block is replaced with a `removed` block that sets `destroy = false`, or the binding is removed with `terraform state rm`.',
      },
      {
        key: 'removed-block',
        question:
          'The `resource "aws_db_instance" "ledger"` block has been deleted from the configuration and the block below added. What does `terraform apply` do?',
        code: plain(`removed {
  from = aws_db_instance.ledger

  lifecycle {
    destroy = false
  }
}`),
        correct: 'It removes the database from state and leaves the real database running',
        wrong: [
          'It destroys the database and then removes it from state',
          'It keeps the database in state but stops reading it during plans',
          'It moves the database to a new address named `removed`',
        ],
        why: 'A `removed` block with `destroy = false` tells Terraform to forget the resource: the plan says it will no longer be managed but will not be destroyed, and apply drops it from state. The real database is untouched and can be managed by someone else. The change goes through the normal plan and review, which is why it is preferred over `terraform state rm`.',
      },
      {
        key: 'destroy-true',
        difficulty: 4,
        question:
          'A reviewer compares two pull requests that both delete the resource block for a queue. The first adds the `removed` block below; the second adds the same block with `destroy = false`. Both are applied to different environments. What is the difference in outcome?',
        code: plain(`removed {
  from = aws_sqs_queue.orders

  lifecycle {
    destroy = true
  }
}`),
        correct: 'The first deletes the real queue; the second only stops managing it',
        wrong: [
          'The first only stops managing the queue; the second deletes the real queue',
          'There is none: a `removed` block never deletes real infrastructure',
          'There is none: both delete the queue, but the second keeps a state backup',
        ],
        why: 'The `destroy` argument of a `removed` block decides what happens to the real object. With `true`, Terraform removes the resource from state and destroys it, the same result as just deleting the block. With `false`, it removes the resource from state and leaves the object in place. Reading that one line is what separates a handover from a deletion.',
      },
    ],
  ),
  ...selectFamily(
    'tf-drift-state-state-rm',
    4,
    'After Terraform forgets an object, ask what each remaining record says: the configuration, the state, and the cloud.',
    [
      {
        key: 'forgotten-but-declared',
        question:
          'An engineer runs the command below. The `resource "aws_s3_bucket" "exports"` block stays in the configuration. Which statements are correct?',
        code: plain(`$ terraform state rm aws_s3_bucket.exports
Removed aws_s3_bucket.exports
Successfully removed 1 resource instance(s).`),
        right: [
          'The real bucket still exists and is no longer managed by Terraform',
          'The next plan proposes to create a bucket for `aws_s3_bucket.exports`',
          'That creation may fail, because a bucket with the same name already exists',
        ],
        wrong: [
          'The real bucket was deleted together with its entry in state',
          'The next plan proposes to destroy the bucket, because it is unmanaged',
          'The next plan reports no changes until the block is edited',
        ],
        why: '`terraform state rm` removes the binding between an address and a real object without destroying the object. Since configuration still declares the resource and state no longer has it, Terraform plans to create a new one, which can collide with the existing object. To let go of the bucket for good, the block has to be removed as well; a `removed` block with `destroy = false` does both in one reviewed change.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-drift-state-ignore-changes',
    3,
    'Some differences are expected because another system owns that attribute. Ask how to tell Terraform to stop planning updates for one attribute only.',
    [
      {
        key: 'external-tags',
        question:
          'A cost-tracking agent adds and changes tags on every instance each night. Every morning the plan proposes to set the tags back, as below. The team wants Terraform to keep managing everything else about the instance. Which change fits?',
        code: plain(`  # aws_instance.api will be updated in-place
  ~ resource "aws_instance" "api" {
      ~ tags = {
          - "cost-center" = "4411" -> null
            "Name"        = "api"
        }
    }`),
        correct: 'Add `lifecycle { ignore_changes = [tags] }` to the resource block',
        wrong: [
          'Add `lifecycle { prevent_destroy = true }` to the resource block',
          'Run `terraform apply -refresh-only` from a nightly scheduled job',
          'Remove the instance from state with `terraform state rm` each morning',
        ],
        why: '`ignore_changes` lists attributes that Terraform should not plan updates for, which suits attributes that another process manages. Differences in `tags` are then ignored while every other attribute is still managed. `prevent_destroy` only blocks destruction, a refresh-only apply records the tags in state but the next plan still wants to revert them, and removing the instance from state gives up managing it.',
      },
      {
        key: 'also-ignores-config',
        difficulty: 5,
        question:
          'The resource below was created months ago with `desired_capacity = 2`. An autoscaling policy has since moved it to 6. Today an engineer edits the configuration to `desired_capacity = 4` and applies. What happens to the real group?',
        code: plain(`resource "aws_autoscaling_group" "workers" {
  name             = "workers"
  min_size         = 2
  max_size         = 10
  desired_capacity = 4   # was 2

  lifecycle {
    ignore_changes = [desired_capacity]
  }
}`),
        correct: 'Nothing: it stays at 6, since updates to an ignored attribute are never planned',
        wrong: [
          'It is set to 4: `ignore_changes` ignores drift but not edits to the configuration',
          'It is set to 2: Terraform restores the value from the time of creation',
          'It is replaced: changing an ignored attribute forces a new resource',
        ],
        why: '`ignore_changes` makes Terraform disregard an attribute whenever it plans an update to an existing object, whatever the source of the difference, so an edit in configuration is ignored just like drift. The argument is used only when the resource is created. To push the new value once, the attribute has to be taken out of `ignore_changes` for that apply.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-drift-state-pull-push',
    2,
    'One command reads the state from wherever it lives and prints it; the other overwrites what is stored there. Ask which one needs safety checks.',
    [
      {
        key: 'pull-backup',
        question:
          'Before a risky refactoring of a project that uses a remote backend, an engineer runs the command below. What does it do?',
        code: plain(`$ terraform state pull > before-refactor.tfstate`),
        correct: 'It downloads the current state and writes it to a local file as a backup',
        wrong: [
          'It moves the state from the remote backend to the local backend',
          'It refreshes the state from real infrastructure and saves the result',
          'It locks the remote state until the file is pushed back again',
        ],
        why: '`terraform state pull` fetches the state from the configured backend and prints it to standard output; redirecting it creates a local copy. The backend keeps the state and the working directory keeps using it. Nothing is refreshed and no lock is left behind. A copy like this contains every secret in the state and must be protected like the state.',
      },
      {
        key: 'push-refused',
        difficulty: 5,
        question:
          "After a failed experiment, an engineer tries to restore yesterday's backup file and Terraform refuses, reporting that the serial of the remote state is higher than that of the file. Two applies by colleagues have succeeded since the backup was taken. What does adding `-force` to the command below do?",
        code: plain(`$ terraform state push before-refactor.tfstate`),
        correct: 'It overwrites the remote state, discarding the record of the two later applies',
        wrong: [
          'It merges the backup with the remote state, keeping the newer entry of each resource',
          'It undoes the two later applies in the cloud and then restores the state',
          'It uploads the backup as a second state version without changing the current one',
        ],
        why: '`terraform state push` checks that the file has the same lineage as the remote state and not a lower serial, because a higher serial at the destination means it contains changes the file does not know. `-force` disables these checks and replaces the remote state as it is. Resources created by the two later applies would then exist without being tracked. There is no merge, and state commands never change infrastructure.',
      },
    ],
  ),
  ...selectFamily(
    'tf-drift-state-surgery-precautions',
    3,
    'A state command takes effect at once, with no plan to review. Ask what would let the team undo it and what keeps others out of the way.',
    [
      {
        key: 'before-state-commands',
        question:
          'A team member is about to run several commands like the one below against a shared remote state. Which precautions are appropriate?',
        code: plain(`$ terraform state mv aws_instance.worker module.compute.aws_instance.worker`),
        right: [
          'Save a copy of the state first, for example with `terraform state pull`',
          'Make sure nobody else applies changes to this state in the meantime',
          'Run `terraform plan` afterwards and expect it to report no changes',
        ],
        wrong: [
          'Add `-lock=false` so that the commands do not block colleagues',
          'Edit the state file in a text editor instead, which is easier to review',
          'Run `terraform destroy` first, so that the state is small and simple',
        ],
        why: 'State commands change state immediately and without a reviewable plan, so a backup is the way back, coordination prevents a colleague from planning against a half-finished refactoring, and a plan with no changes afterwards proves that configuration and state agree. Disabling the lock removes protection, hand-editing the file risks corrupting it, and destroying infrastructure defeats the purpose.',
      },
    ],
  ),
  ...selectFamily(
    'tf-drift-state-choose-tool',
    5,
    'For each goal, name what must change: the real resource, the address in state, the fact that Terraform manages it, or only what Terraform chooses to compare.',
    [
      {
        key: 'four-goals',
        question:
          'A team lists the four goals below for one release and wants each handled in configuration, visible in a plan and reviewed in a pull request, with no state commands run by hand. Which proposals achieve their goal under that rule?',
        code: plain(`1. aws_instance.web is renamed to aws_instance.frontend; keep the same machine
2. aws_s3_bucket.audit moves to the security team; the bucket must keep existing
3. aws_instance.batch has a broken disk; recreate it with unchanged configuration
4. an external agent rewrites the tags of aws_instance.frontend every night`),
        right: [
          'Goal 1: a `moved` block from `aws_instance.web` to `aws_instance.frontend`',
          'Goal 2: delete the resource block and add a `removed` block with `destroy = false`',
          'Goal 4: `ignore_changes = [tags]` in the `lifecycle` block of the instance',
        ],
        wrong: [
          'Goal 1: `terraform state mv aws_instance.web aws_instance.frontend`',
          'Goal 2: delete the resource block and let the next apply clean up',
          'Goal 3: a `moved` block from `aws_instance.batch` to itself',
        ],
        why: 'A `moved` block records a rename, a `removed` block with `destroy = false` gives up management without deleting, and `ignore_changes` stops plans from reverting an attribute that someone else owns; all three live in configuration and show up in a plan. `state mv` works but is a manual state command, which the rule excludes. Deleting only the block destroys the bucket. A forced recreation is requested with `-replace` at plan or apply time, not with a `moved` block.',
      },
    ],
  ),
];

const hcp: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-hcp-terraform-what-it-is',
    1,
    'Separate the tool you download from the service that runs it for a team, and the hosted service from the one a company installs itself.',
    [
      {
        key: 'service-definition',
        question:
          'A team lead reads the comparison below and asks what the second line is. Which description of HCP Terraform is accurate?',
        code: plain(`Terraform CLI      a program you download and run on your own machine
HCP Terraform      ?`),
        correct: 'A hosted service that runs Terraform remotely and stores state for a team',
        wrong: [
          'A newer configuration language that replaces HCL in cloud projects',
          'A provider plugin that lets Terraform manage HashiCorp products',
          'A graphical editor that generates `.tf` files from diagrams',
        ],
        why: 'HCP Terraform is the managed service from HashiCorp: it runs Terraform plans and applies on its own machines, keeps the state of each workspace, and adds collaboration and governance features around the same Terraform workflow. The language stays the same, it is not a provider, and configuration is still written as `.tf` files.',
      },
      {
        key: 'names',
        question:
          'An older wiki page of a company uses the names below. Which statement matches them to the current products correctly?',
        code: plain(`"Terraform Cloud workspace: shop-prod"
"Terraform Enterprise (in our own data center)"
"terraform CLI on laptops"`),
        correct:
          'Terraform Cloud is now HCP Terraform; Terraform Enterprise is its self-hosted distribution',
        wrong: [
          'Terraform Cloud is now Terraform Enterprise; HCP Terraform is the name of the CLI',
          'Terraform Cloud and Terraform Enterprise were both merged into the Terraform CLI',
          'Terraform Enterprise is now HCP Terraform; Terraform Cloud is the Community edition',
        ],
        why: 'The hosted service that used to be called Terraform Cloud is named HCP Terraform today. Terraform Enterprise is the distribution of the same platform that an organization installs and operates on its own infrastructure, for example for strict compliance or air-gapped networks. The freely downloadable command-line tool is the Community edition.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-cloud-block',
    2,
    'Read the block as an address: which organization, and which workspace or group of workspaces in it.',
    [
      {
        key: 'what-it-connects',
        question:
          'What does the block below do for the working directory that contains it, once `terraform init` has run?',
        code: plain(`terraform {
  cloud {
    organization = "acme-labs"

    workspaces {
      name = "shop-prod"
    }
  }
}`),
        correct: 'It connects it to the workspace `shop-prod` in the organization `acme-labs`',
        wrong: [
          'It creates an organization `acme-labs` with a project named `shop-prod`',
          'It downloads the provider `acme-labs/shop-prod` from the private registry',
          'It selects the CLI workspace `shop-prod` in the local `terraform.tfstate.d`',
        ],
        why: 'The `cloud` block, nested in the `terraform` block, links a working directory to HCP Terraform: `organization` names the organization and `workspaces` the workspace to use. State is then stored in that workspace, and plans and applies run there by default. The organization must already exist, and the block has nothing to do with providers or with local CLI workspaces.',
      },
      {
        key: 'name-or-tags',
        difficulty: 3,
        question:
          'An engineer wants one working directory to work with several existing HCP Terraform workspaces of the same application and to switch between them with `terraform workspace select`. Which statement about the block below is correct?',
        code: plain(`terraform {
  cloud {
    organization = "acme-labs"

    workspaces {
      name = "shop-dev"
      tags = ["shop"]
    }
  }
}`),
        correct: 'It is invalid: use `tags` alone to map the directory to all matching workspaces',
        wrong: [
          'It is valid: `name` is the default workspace and `tags` adds the others',
          'It is invalid: use `name` alone with a wildcard such as `shop-*`',
          'It is valid: `tags` are labels that Terraform attaches to `shop-dev`',
        ],
        why: 'Inside `workspaces`, `name` and `tags` cannot be combined. `name` ties the directory to exactly one workspace. `tags` ties it to every workspace in the organization that carries the tags, and `terraform workspace select` then chooses among them by their full names. Workspace names in the block are literal; there are no wildcards.',
      },
      {
        key: 'needs-token',
        question:
          'On a new laptop, `terraform init` with the block below fails because Terraform has no credentials for `app.terraform.io`. Which command is the intended way to fix this for an interactive user?',
        code: plain(`terraform {
  cloud {
    organization = "acme-labs"
    workspaces {
      name = "billing-dev"
    }
  }
}`),
        correct: '`terraform login`',
        wrong: [
          '`terraform init -reconfigure`',
          '`terraform providers lock`',
          '`terraform workspace new billing-dev`',
        ],
        why: '`terraform login` opens a browser to obtain an API token for HCP Terraform (the default host is `app.terraform.io`) and saves it in a local credentials file, after which init can reach the workspace. Re-running init changes nothing about authentication, `providers lock` records provider checksums, and creating a CLI workspace also requires credentials.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-login',
    2,
    'The command gets something from the service and keeps it on the machine. Ask what that something is and how carefully the file should be treated.',
    [
      {
        key: 'what-login-stores',
        question: 'What is the result of completing the command below?',
        code: plain(`$ terraform login
Terraform will request an API token for app.terraform.io using your browser.
...`),
        correct: 'An API token for the host is saved in plain text in a local credentials file',
        wrong: [
          'The cloud provider credentials of the user are uploaded to the workspace',
          'The local state file is uploaded to the default organization of the user',
          'A `cloud` block for the default organization is written into `main.tf`',
        ],
        why: '`terraform login` requests an API token for HCP Terraform or another Terraform service host and stores it on the local machine, by default in plain text in the file `credentials.tfrc.json`. Later commands use it to authenticate. It does not change configuration, upload state, or handle credentials for cloud providers, which are set in the workspace.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-remote-run',
    3,
    'With the integration configured, ask two things about a command typed on a laptop: on which machine does Terraform actually execute, and can the result be applied?',
    [
      {
        key: 'where-apply-runs',
        difficulty: 2,
        question:
          'A configuration with a `cloud` block points to a workspace that uses the default execution mode and has no VCS connection. An engineer runs the command below on a laptop. Where is the plan computed and the change applied?',
        code: plain(`$ terraform apply

Running apply in HCP Terraform. Output will stream here. Pressing Ctrl-C
will cancel the remote apply if it's still pending. ...`),
        correct: 'On machines of HCP Terraform; the terminal only shows the streamed output',
        wrong: [
          'On the laptop; HCP Terraform only receives a copy of the log afterwards',
          'On the laptop for the plan, and in HCP Terraform for the apply',
          'In the cloud account of the provider, where Terraform is installed per region',
        ],
        why: 'With the CLI-driven workflow and remote execution, `terraform apply` uploads the configuration, and HCP Terraform performs the plan and the apply on its own disposable virtual machines, using the variables and state of the workspace. The output is streamed back, and the approval prompt appears in the terminal. Provider credentials therefore have to be available in the workspace, not on the laptop.',
      },
      {
        key: 'speculative-plan',
        question:
          'In the same kind of workspace, an engineer runs `terraform plan` from a laptop and sees the plan in the terminal. A colleague asks whether this run can now be confirmed and applied from the HCP Terraform UI. What is the answer?',
        code: plain(`$ terraform plan

Running plan in HCP Terraform. Output will stream here. ...

Plan: 2 to add, 0 to change, 0 to destroy.`),
        correct: 'No: it is a speculative plan, which shows changes but can never be applied',
        wrong: [
          'Yes: every plan in a workspace waits for confirmation for up to a day',
          'Yes: the plan is saved to the state of the workspace until it is applied',
          'No: the plan ran on the laptop, so HCP Terraform has no record of it',
        ],
        why: 'A plain `terraform plan` through the CLI integration starts a speculative plan in HCP Terraform: a plan-only run that shows what would change and cannot be applied. Because it cannot change anything, it does not have to wait for other runs. To change infrastructure, the engineer runs `terraform apply`, which makes a new plan and asks for approval.',
      },
      {
        key: 'local-execution',
        difficulty: 4,
        question:
          'A workspace has its execution mode set to Local. Its configuration has a `cloud` block. An engineer runs `terraform apply` on a laptop and is surprised that the Sentinel policies of the organization were not evaluated. What explains it?',
        code: plain(`Workspace: ledger-dev
  Execution mode:  Local
  VCS connection:  none`),
        correct: 'Terraform ran on the laptop; the workspace only stored the state for this run',
        wrong: [
          'Policies are evaluated only for runs that a VCS commit has started',
          'Policies are evaluated only after an apply, as part of the state upload',
          'Terraform ran in HCP Terraform, but local mode skips the plan phase',
        ],
        why: 'In local execution mode, HCP Terraform is used only to store and lock the state of the workspace, and Terraform itself runs wherever the command was typed. Features that depend on runs happening inside HCP Terraform, such as policy enforcement, cost estimation and run notifications, are therefore not available. Remote or agent execution is needed for them.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-run-workflows',
    3,
    'Ask what starts a run: a merge in a repository, a command in a terminal, or a call from another program.',
    [
      {
        key: 'vcs-driven',
        question:
          'A workspace is connected to the `main` branch of a repository. A developer opens a pull request against `main`, and later a maintainer merges it. With default settings, what does HCP Terraform do at these two moments?',
        code: plain(`Workspace: shop-prod
  VCS repository:  acme-labs/shop-infra
  VCS branch:      main
  Auto-apply:      off`),
        correct:
          'A speculative plan for the pull request; after the merge, a run that waits for approval',
        wrong: [
          'A full run with apply for the pull request; after the merge, nothing more',
          'Nothing for the pull request; after the merge, a run that applies without approval',
          'A speculative plan for the pull request; after the merge, a second speculative plan',
        ],
        why: 'In the VCS-driven workflow, a pull request against the connected branch gets a speculative plan, linked from the pull request, so reviewers see the effect before merging. A merge to the branch queues a real run: plan, then apply after a user confirms, because auto-apply is off. With auto-apply on, a successful plan would be applied without waiting.',
      },
      {
        key: 'cli-apply-on-vcs-workspace',
        difficulty: 4,
        question:
          'The workspace below is connected to a repository. An engineer with a matching `cloud` block has an urgent local edit and runs first `terraform plan` and then `terraform apply` from a laptop. What happens?',
        code: plain(`Workspace: shop-prod
  VCS repository:  acme-labs/shop-infra
  VCS branch:      main
  Execution mode:  Remote`),
        correct:
          'The plan runs as a speculative plan; the apply is refused, as changes must come from VCS',
        wrong: [
          'Both run remotely; the local edit is applied and later overwritten by the next merge',
          'Both are refused; a VCS-connected workspace accepts no commands from the CLI',
          'The plan is refused; the apply runs with the configuration of the `main` branch',
        ],
        why: 'A workspace linked to a VCS repository takes the configuration it applies only from that repository, so a remote apply from the CLI is not allowed. Speculative plans from the CLI work with every workspace, which lets the engineer preview a local edit. To change the infrastructure, the edit has to be committed and merged to the connected branch.',
      },
      {
        key: 'api-driven',
        question:
          'A company already has a deployment tool that builds an artifact, and it wants that tool to upload a configuration and start a Terraform run in HCP Terraform as one step of its own pipeline, without a repository connection on the workspace. Which run workflow is this?',
        code: plain(`deploy-tool pipeline
  1. build artifact
  2. upload configuration version, create run     <- ?
  3. wait for run result
  4. smoke tests`),
        correct:
          'The API-driven workflow: an external tool creates runs through the HCP Terraform API',
        wrong: [
          'The VCS-driven workflow: runs start whenever the artifact is built',
          'The CLI-driven workflow: the workspace executes `terraform apply` by itself',
          'A run trigger: the pipeline is registered as a source workspace',
        ],
        why: 'HCP Terraform has three run workflows. In the API-driven one, another program uploads configuration and creates runs through the API, which is the most flexible and needs some tooling. The VCS-driven workflow reacts to commits in a connected repository, the CLI-driven one to `terraform` commands typed by a person or script, and run triggers connect workspaces to each other, not to pipelines.',
      },
    ],
  ),
  ...selectFamily(
    'tf-hcp-terraform-run-stages',
    4,
    'Follow one run from the queue to the end and ask at each step what could stop it and who has to act.',
    [
      {
        key: 'run-facts',
        question:
          'The run below is shown in a workspace with remote execution and auto-apply turned off. Which statements about runs in HCP Terraform are correct?',
        code: plain(`Run run-7Qk2 (triggered from VCS)
  Plan            finished    2 to add, 1 to change, 0 to destroy
  Cost estimate   finished
  Policy check    passed
  Apply           pending     Needs Confirmation`),
        right: [
          'The apply starts only after a user with permission confirms the run',
          'The apply will execute the plan that was produced and checked in this run',
          'Another run that could apply in this workspace waits until this one ends',
        ],
        wrong: [
          'The policy check ran before the plan, on the configuration files alone',
          'The run used the variables of whoever opened the workspace page last',
          'A speculative plan in this workspace also has to wait for this run',
        ],
        why: 'A run plans first; policy checks and cost estimation work on that plan; then, without auto-apply, the run pauses until someone confirms, and the apply carries out exactly that plan. A workspace processes one applicable run at a time, so later ones queue, while speculative plans may proceed at any time because they change nothing. Variables come from the workspace and its variable sets, fixed when the run starts.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-workspaces',
    2,
    'The same word names two different things. Ask whether each one is a whole separate working context or just another state in the same directory.',
    [
      {
        key: 'hcp-vs-cli',
        question:
          'A developer who has used the commands below says: "An HCP Terraform workspace is the same thing, just stored online." Which correction is accurate?',
        code: plain(`$ terraform workspace new staging
$ terraform workspace select default`),
        correct:
          'An HCP Terraform workspace also has its own variables, settings, permissions and run history',
        wrong: [
          'An HCP Terraform workspace shares one state with all workspaces of its project',
          'An HCP Terraform workspace is optional; runs can also happen directly in a project',
          'An HCP Terraform workspace can hold several configurations but only one variable',
        ],
        why: 'CLI workspaces are separate state files for one configuration in one working directory. An HCP Terraform workspace behaves like a complete, separate working directory: it has its own configuration source, variables, state with version history, run history, settings and access permissions. HCP Terraform cannot manage anything without at least one workspace, and each workspace has its own state.',
      },
      {
        key: 'state-versions',
        difficulty: 3,
        question:
          'After a faulty apply, an engineer opens the States tab of a workspace and sees the list below. What does this list show about how HCP Terraform keeps state?',
        code: plain(`States - shop-prod
  sv-8Hd3   run-7Qk2   2026-11-03 16:12   (current)
  sv-51Fa   run-6Zp9   2026-10-28 09:40
  sv-2Kc7   run-5Yb1   2026-10-21 14:05`),
        correct: 'Each workspace keeps the current state and earlier versions of it',
        wrong: [
          'Each run writes its state to a different workspace, listed here',
          'The workspace keeps one state per CLI workspace of the engineer',
          'Only the newest entry is real; older rows are plans awaiting approval',
        ],
        why: 'HCP Terraform stores the state of each workspace remotely and keeps previous state versions as history, each linked to the run that produced it. That history helps with tracing what changed and with recovery. The versions belong to one workspace; they are neither other workspaces nor pending plans.',
      },
    ],
  ),
  ...selectFamily(
    'tf-hcp-terraform-workspace-contents',
    2,
    'Think of what a run needs in order to start without asking anybody anything.',
    [
      {
        key: 'what-a-workspace-holds',
        question:
          'A new team member opens the workspace overview below. Which of the following does an HCP Terraform workspace hold?',
        code: plain(`Workspace: billing-prod        Project: Finance
  Resources: 42       Terraform v1.12.2       Execution mode: Remote`),
        right: [
          'The Terraform state of its infrastructure, with earlier versions',
          'The values of variables used by its runs, including sensitive ones',
          'A history of its runs with their plans and logs',
        ],
        wrong: [
          'The source code of the providers its configuration uses',
          'The states of all other workspaces in the same project',
          'The personal API tokens of the users who may start runs',
        ],
        why: 'A workspace contains what Terraform needs to manage one collection of infrastructure: the configuration (from VCS or uploaded), the variable values, the state with its version history, and a record of runs. Providers are downloaded for each run, every workspace has its own separate state, and user tokens belong to user accounts, not to workspaces.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-projects',
    2,
    'Ask what sits one level above a workspace, and what an administrator can attach to that level once instead of to forty workspaces.',
    [
      {
        key: 'group-and-scope',
        question:
          'An organization has the workspaces below. The payments team should be able to manage the three `pay-` workspaces, including ones added later, and nothing else. What is the feature designed for this?',
        code: plain(`pay-api-dev      pay-api-prod      pay-ledger-prod
shop-web-dev     shop-web-prod     shared-network`),
        correct: 'A project that contains the `pay-` workspaces, with team access granted on it',
        wrong: [
          'A variable set that contains the `pay-` workspaces, shared with the team',
          'A run trigger from `shared-network` to each of the `pay-` workspaces',
          'A CLI workspace named `pay`, selected by every member of the team',
        ],
        why: 'Projects group workspaces, and permissions granted to a team on a project apply to all workspaces in it, including ones created there later. That lets an organization hand a team its own area. Variable sets share variable values, run triggers chain runs between workspaces, and CLI workspaces are a local concept with no access control.',
      },
      {
        key: 'one-project',
        difficulty: 3,
        question:
          'An administrator creates the workspace below without choosing a project and later wants it to be in both the `Finance` and the `Platform` project. Which statement is correct?',
        code: plain(`Organization: acme-labs
  Projects:    Default Project, Finance, Platform
  New workspace: tax-reports      (no project chosen at creation)`),
        correct:
          'It starts in the default project and can be moved, but it is in exactly one project',
        wrong: [
          'It starts outside any project and can then be added to as many as needed',
          'It starts in the default project and can be linked to a second one read-only',
          'It starts in a project named after the workspace, which cannot be changed',
        ],
        why: 'Every workspace belongs to exactly one project. A workspace created without a choice goes to the default project of the organization, and it can be moved to another project later. There is no membership in several projects; sharing across projects is done with other features, such as variable sets or state sharing settings.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-variables',
    3,
    'Ask who reads the value: the Terraform configuration as `var.something`, or the shell in which Terraform and its providers run.',
    [
      {
        key: 'category-for-credentials',
        question:
          'Runs in a workspace fail because the provider finds no credentials. The provider reads them from the environment. An administrator is about to add the two values in the workspace. Which settings are appropriate?',
        code: plain(`Key:        AWS_SECRET_ACCESS_KEY
Value:      ********
Category:   ( ) Terraform variable   ( ) Environment variable
Sensitive:  [ ]`),
        correct: 'Category environment variable, marked sensitive',
        wrong: [
          'Category Terraform variable, marked sensitive',
          'Category environment variable, with the HCL option enabled',
          'Category Terraform variable, not sensitive, so that runs can read it',
        ],
        why: 'A workspace variable is either a Terraform variable, which sets an input variable of the configuration, or an environment variable, which is exported in the shell of the run. Providers pick up credentials from the environment, so that is the category, and marking it sensitive hides the value. The HCL option applies to Terraform variables only, and sensitive values remain usable by runs.',
      },
      {
        key: 'sensitive-write-only',
        difficulty: 2,
        question:
          'A month after saving the variable below, an administrator wants to look up its value in the workspace. What is possible?',
        code: plain(`Key              Value            Category
db_password      Sensitive - write only      terraform`),
        correct: 'Setting a new value, but not viewing the stored one in the UI or the API',
        wrong: [
          'Viewing the value after confirming with the password of the account',
          'Viewing the value through the API with an organization owner token',
          'Neither viewing nor changing it; the variable must stay as it is forever',
        ],
        why: 'A sensitive workspace variable is write-only: after saving, nobody can read its value in the UI or through the variables API, not even its author, but a user with permission can overwrite it. Runs still receive the value. Note that a secret passed into resources can still end up in the state, so access to state needs protecting as well.',
      },
      {
        key: 'workspace-over-set',
        difficulty: 4,
        question:
          'A workspace receives the variable set below, which is not marked as a priority set, and also defines a workspace-specific Terraform variable with the same key. Which value does a run in this workspace use for `instance_type`?',
        code: plain(`Variable set "defaults" (applied to project Shop)
  instance_type = "t3.micro"       terraform

Workspace shop-prod, workspace variables
  instance_type = "m6i.large"      terraform`),
        correct: '`m6i.large`: a workspace-specific variable overrides a variable set',
        wrong: [
          '`t3.micro`: a variable set always overrides workspace variables',
          'Neither: the run fails because the key is defined twice',
          '`t3.micro`: the value that was created first is kept',
        ],
        why: 'When a workspace-specific variable and a variable from a variable set have the same key and category, the workspace-specific one wins, and the UI marks the other as overwritten. That lets a set carry defaults while single workspaces deviate. The exception is a variable set marked as priority, whose values override more specific ones.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-variable-sets',
    2,
    'One value, many workspaces. Ask where it can be defined once and how widely that definition should reach.',
    [
      {
        key: 'reuse-credentials',
        question:
          'The same two provider credentials are entered by hand in each of the 40 workspaces of an organization, and every rotation means 40 edits. Which feature removes the duplication?',
        code: plain(`workspace           AWS_ACCESS_KEY_ID     AWS_SECRET_ACCESS_KEY
shop-web-dev        set by hand           set by hand
shop-web-prod       set by hand           set by hand
... 38 more ...`),
        correct: 'A variable set that holds the two variables and is applied to the workspaces',
        wrong: [
          'A run trigger that copies the two variables from one workspace to the others',
          'A policy set that requires the two variables to exist in each workspace',
          'A `terraform.tfvars` file with the two values, committed to each repository',
        ],
        why: 'A variable set is a group of variables defined once and applied to many workspaces: globally to the organization, to chosen projects, or to chosen workspaces. Rotating a value then means one edit. Run triggers start runs, policy sets check plans, and committing credentials to repositories is exactly what should be avoided.',
      },
      {
        key: 'priority-set',
        difficulty: 5,
        question:
          'A security team must guarantee that every run in the organization uses its value for the Terraform variable `log_bucket`, even if a workspace defines a variable with that key or an engineer passes `-var` from the CLI. Which setup does that with variables, and what gap remains?',
        code: plain(`Variable set "security-baseline"
  Scope:      all workspaces in the organization (global)
  log_bucket = "acme-central-logs"      terraform`),
        correct:
          'Mark the set as priority; a configuration that hard-codes a value is still not prevented',
        wrong: [
          'Leave it global; global sets already override workspace and CLI values, with no gap',
          'Mark the variable sensitive; sensitive values cannot be overridden anywhere',
          'Apply the set to each project instead; project scope outranks every other value',
        ],
        why: 'Normally more specific values win: workspace variables over variable sets, and run-specific `-var` values over both. A priority variable set reverses that, so its values override workspace-specific and command-line values with the same key. Variables cannot stop someone from editing the configuration so that it ignores the variable, which is why policies or run tasks are recommended when enforcement must be strict.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-policy',
    3,
    'A policy inspects the plan of a run. Ask what a failure is allowed to do at each enforcement level, and who may let the run continue anyway.',
    [
      {
        key: 'advisory',
        question:
          'The policy check of a run shows the result below. The policy set does not block anything beyond what the levels imply. What happens to the run?',
        code: plain(`Policy check: Sentinel
  require-cost-center-tag      advisory      failed
  restrict-instance-types      advisory      passed`),
        correct: 'It continues; the failure is reported as a warning for people to see',
        wrong: [
          'It stops until an organization owner overrides the failed policy',
          'It stops and cannot be applied until the configuration is fixed',
          'It continues, and the missing tag is added to the resources automatically',
        ],
        why: 'An advisory policy never interrupts a run: a failure is shown in the run so that people notice it, and the run goes on. It suits rules that are being introduced or are only recommendations. Stopping a run is what the mandatory levels do, and policies only evaluate plans; they do not change configuration or resources.',
      },
      {
        key: 'soft-vs-hard',
        difficulty: 4,
        question:
          'A run fails the Sentinel policy check as shown. The policy set does not have overrides enabled for the set as a whole. A team lead who has permission to override policies wants to let this one run through because of an emergency. Is that possible?',
        code: plain(`Policy check: Sentinel
  no-public-buckets            hard-mandatory     failed
  require-encryption           soft-mandatory     passed`),
        correct:
          'No: a hard mandatory failure must be fixed; only soft mandatory can be overridden',
        wrong: [
          'Yes: any mandatory failure can be overridden by a user with that permission',
          'Yes: hard mandatory failures become advisory once one policy in the set passes',
          'No: Sentinel failures of any level end a run, including advisory ones',
        ],
        why: 'Sentinel has three enforcement levels. Advisory failures only inform. A soft mandatory failure stops the run, but a user with the override permission may let it continue. A hard mandatory failure stops the run until the cause is fixed, unless the policy set has been configured to allow overrides, which the stem rules out. Here the failed policy is hard mandatory.',
      },
      {
        key: 'opa-levels',
        difficulty: 5,
        question:
          'A platform team rewrites its rules from Sentinel to OPA and wants to keep its three-level scheme, as planned below. Which review comment is correct?',
        code: plain(`Policy set "baseline" (framework: OPA, language: Rego)
  tag-rules.rego          advisory
  region-rules.rego       soft-mandatory
  bucket-rules.rego       hard-mandatory`),
        correct:
          'OPA policies have two levels, advisory and mandatory; a mandatory failure can be overridden',
        wrong: [
          'OPA policies have the same three levels, but hard mandatory needs a Sentinel wrapper',
          'OPA policies have no levels: every failed OPA policy only prints a warning',
          'OPA and Sentinel policies should be mixed in this one policy set to keep three levels',
        ],
        why: 'OPA policies in HCP Terraform use two enforcement levels: advisory, which never interrupts a run, and mandatory, which stops the run unless a user with permission to manage policy overrides lets it continue. The soft and hard mandatory levels exist for Sentinel only. A policy set contains policies of a single framework, although several sets of different frameworks can apply to one workspace.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-run-tasks',
    3,
    "Ask whether the check is a rule evaluated inside HCP Terraform or a question sent to somebody else's service at a fixed point of the run.",
    [
      {
        key: 'third-party-scanner',
        question:
          'A company uses an external security scanning service and wants every run to send its plan to that service after planning, and to stop if the service reports a failure. Which HCP Terraform feature is designed for this, and how is it configured?',
        code: plain(`run
  plan ............ finished
  ? ............... external scanner evaluates the plan
  apply ........... only if the scanner passes`),
        correct: 'A run task at the post-plan stage with the mandatory enforcement level',
        wrong: [
          'A notification to the scanner, which cancels the run by replying to it',
          'A run trigger whose source workspace is the scanner',
          'A variable set that contains the address of the scanner',
        ],
        why: 'Run tasks integrate third-party tools at defined stages of a run: pre-plan, post-plan, pre-apply and post-apply. The external service returns pass or fail, and with the mandatory enforcement level a failure blocks the run, while advisory only warns. Notifications report events and cannot gate a run, and run triggers link workspaces to each other.',
      },
    ],
  ),
  ...selectFamily(
    'tf-hcp-terraform-governance-pick',
    4,
    'Match each need to the feature built for it: who may do what, which code is approved, which plans are acceptable, what happened and when.',
    [
      {
        key: 'needs-to-features',
        question:
          'An organization writes down the needs below before adopting HCP Terraform. Which pairings of a need with a feature are correct?',
        code: plain(`A. only the network team may apply to network workspaces
B. teams should reuse vetted internal modules, with versions
C. no plan may create a database without encryption
D. be told when real infrastructure no longer matches configuration`),
        right: [
          'Need A: teams with permissions on the workspaces or their project',
          'Need B: the private registry of the organization',
          'Need C: a mandatory policy written in Sentinel or OPA',
        ],
        wrong: [
          'Need D: speculative plans on pull requests',
          'Need B: a variable set applied to all workspaces',
          'Need A: a sensitive variable that holds the names of the team',
        ],
        why: 'Access is managed by putting users in teams and granting the teams permissions on workspaces or projects. The private registry hosts internal modules and providers with versions. Policy as code checks every plan and can stop a run. Need D is met by health assessments with drift detection; a speculative plan runs only when someone opens a pull request, and variables carry values, not access rules.',
      },
      {
        key: 'review-claims',
        difficulty: 5,
        question:
          'A consultant makes the claims below about a workspace with remote execution, a mandatory Sentinel policy set, cost estimation, and Slack notifications. Which claims are correct?',
        code: plain(`1. "The policy is checked against the plan, before anything is applied."
2. "Cost estimation tells you the exact amount of next month's invoice."
3. "A run with a failed soft mandatory policy stops until someone overrides it."
4. "Notifications can stop a run when the Slack channel rejects it."
5. "A user can only start runs if a team gives them that permission."`),
        right: ['Claim 1', 'Claim 3', 'Claim 5'],
        wrong: ['Claim 2', 'Claim 4'],
        why: 'Policies are evaluated against the plan of a run, after planning and before apply, and a failed soft mandatory policy pauses the run until an authorized user overrides it or the run is discarded. Permissions come from team membership. Cost estimation gives an estimate of cost and of its change for supported resources, not an invoice, and notifications only inform external systems about run events.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-health',
    3,
    'An assessment looks and reports. Ask what it compares, and who decides what happens after it finds a difference.',
    [
      {
        key: 'drift-detected',
        question:
          'Health assessments are enabled for a workspace. Overnight, someone changes a firewall rule by hand. The next morning the workspace shows the status below. What has HCP Terraform done about the rule?',
        code: plain(`Workspace: shop-prod
  Health:   Drift detected  (1 resource)
  Last assessment: 2026-11-04 03:10 UTC`),
        correct:
          'Nothing yet: it detected and reported the drift; a person chooses how to resolve it',
        wrong: [
          'It reverted the rule during the assessment, which is why drift is listed',
          'It rewrote the configuration in the repository to contain the new rule',
          'It locked the workspace so that no run can start until the drift is fixed',
        ],
        why: 'Drift detection is part of health assessments: HCP Terraform periodically checks whether real infrastructure still matches the configuration, shows the result in the workspace and can send notifications. An assessment never modifies infrastructure. The team then either starts a run to overwrite the drift or updates the configuration so that the change is kept.',
      },
      {
        key: 'continuous-validation',
        difficulty: 4,
        question:
          'A configuration contains the `check` block below, and the last apply succeeded. Two weeks later the certificate of the site expires, with no Terraform run in between. Which HCP Terraform feature reports this without anyone starting a run?',
        code: plain(`check "site_health" {
  data "http" "home" {
    url = "https://shop.example.com/health"
  }

  assert {
    condition     = data.http.home.status_code == 200
    error_message = "The shop does not answer with 200."
  }
}`),
        correct: 'Continuous validation, the part of health assessments that re-evaluates checks',
        wrong: [
          'Drift detection, which compares each attribute of resources with state',
          'A speculative plan, which HCP Terraform starts whenever a check fails',
          'A Sentinel policy, which evaluates `check` blocks every night',
        ],
        why: 'Health assessments have two parts. Drift detection finds differences between real resources and the configuration. Continuous validation re-evaluates the custom conditions of the configuration, such as `check` blocks, after provisioning and reports when one stops passing. A failing health endpoint is not an attribute difference of a managed resource, and policies run only as part of a run.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-registry',
    2,
    'Ask where a team finds a module that must not be public but should still have versions and a searchable page.',
    [
      {
        key: 'private-modules',
        question:
          'Application teams should call an internal module as shown, with versions, without the code being visible outside the company. Which HCP Terraform feature provides this?',
        code: plain(`module "queue" {
  source  = "app.terraform.io/acme-labs/queue/aws"
  version = "2.1.0"
}`),
        correct: 'The private registry of the organization',
        wrong: [
          'A variable set that is shared with all projects',
          'The state version history of a shared workspace',
          'A run trigger from the workspace of the module',
        ],
        why: 'The private registry of an HCP Terraform organization works like the public Terraform Registry but is only available to members of the organization: it hosts internal modules and providers, with versions and a searchable list. Modules are addressed with the host name and the organization as namespace. The other features share variables, keep state history, or chain runs.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-credentials-agents',
    4,
    'Two different problems: how a run proves who it is without a stored secret, and how a run reaches systems that the public service cannot connect to.',
    [
      {
        key: 'dynamic-credentials',
        difficulty: 3,
        question:
          'A security review flags the workspace variables below: the keys never expire and are stored in every workspace. Which HCP Terraform feature removes long-lived provider credentials from workspaces?',
        code: plain(`AWS_ACCESS_KEY_ID          AKIAIOSFODNN7EXAMPLE       env
AWS_SECRET_ACCESS_KEY      Sensitive - write only     env      (created 2023-02-11)`),
        correct: 'Dynamic provider credentials: each run gets temporary credentials through OIDC',
        wrong: [
          'Sensitive variables: the keys are rotated automatically when marked sensitive',
          'Health assessments: expired keys are detected and replaced each night',
          'Speculative plans: plans that cannot apply do not need any credentials',
        ],
        why: 'With dynamic provider credentials, HCP Terraform issues a workload identity token that follows the OpenID Connect standard for each plan and apply. The cloud platform, set up to trust HCP Terraform, exchanges it for temporary credentials that are discarded when the run ends, so no static keys are stored. Marking a variable sensitive hides it but neither rotates nor shortens its life.',
      },
      {
        key: 'agents',
        question:
          'A workspace must manage virtual machines in a data center whose API is not reachable from the internet. The security team will not open any inbound firewall port. Which approach lets HCP Terraform run plans and applies for it?',
        code: plain(`HCP Terraform  --X-->  vcenter.dc1.example.internal   (no inbound access)
data center    ----->  internet                        (outbound allowed)`),
        correct:
          'An HCP Terraform agent in the data center, with the workspace in agent execution mode',
        wrong: [
          'Dynamic provider credentials, which tunnel API calls into the data center',
          'A run trigger from a workspace that has network access to the data center',
          'A private registry module that contains the address of the internal API',
        ],
        why: 'HCP Terraform agents are lightweight programs deployed inside a private network. They need only outbound connectivity to HCP Terraform, pick up the runs of workspaces set to agent execution mode and execute them where the private APIs are reachable. Dynamic credentials are about authentication, not network reach, and neither run triggers nor modules create a network path.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-hcp-terraform-run-triggers',
    3,
    'One workspace produces something another one builds on. Ask how the second learns that the first has just changed.',
    [
      {
        key: 'chain-workspaces',
        question:
          'The workspace `shop-app` reads the outputs of the workspace `shared-network`. Whenever the network changes, someone has to remember to start a run in `shop-app`. Which setting automates this?',
        code: plain(`shared-network   apply finished 14:02
shop-app         last run: 9 days ago      <- uses outputs of shared-network`),
        correct: 'A run trigger on `shop-app` with `shared-network` as its source workspace',
        wrong: [
          'A variable set that is applied to `shared-network` and `shop-app`',
          'A VCS connection from `shop-app` to the repository of `shared-network`',
          'A health assessment on `shop-app` that watches `shared-network`',
        ],
        why: 'A run trigger connects a workspace to one or more source workspaces in the same organization: each successful apply in a source queues a run in the connected workspace. That fits workspaces that depend on infrastructure or outputs of another. Such a run is applied automatically only if auto-apply for run triggers is enabled. Variable sets share values, not events.',
      },
    ],
  ),
  ...selectFamily(
    'tf-hcp-terraform-editions',
    3,
    'Start from what the downloadable CLI does alone on one machine, and list what a shared service has to add for a team.',
    [
      {
        key: 'beyond-community',
        question:
          'A team has used only the Community edition, as below, and evaluates HCP Terraform. Which capabilities does HCP Terraform (and Terraform Enterprise) add that the Community edition does not have by itself?',
        code: plain(`$ terraform version
Terraform v1.12.2
on linux_amd64

$ terraform apply          # runs on this laptop, state in ./terraform.tfstate`),
        right: [
          'Remote runs on managed machines, started from VCS, the CLI or the API',
          'Policy enforcement on every plan with Sentinel or OPA',
          'A private registry and team-based access control for workspaces',
        ],
        wrong: [
          'The `plan` and `apply` commands and the dependency lock file',
          'Support for modules, input variables and output values',
          'The ability to use providers for more than one cloud',
        ],
        why: 'The Community edition is the command-line tool: the language, providers, modules, plan and apply, and state in a backend you choose are all part of it. HCP Terraform and Terraform Enterprise add a platform around it: remote execution, managed state with history, VCS-driven runs, a private registry, teams and permissions, policy as code, run tasks, drift detection and audit records.',
      },
      {
        key: 'enterprise-or-hcp',
        difficulty: 5,
        question:
          'A bank must run its Terraform platform inside its own network with no connection to the internet, on infrastructure that its own staff operate, and wants the same workspaces, policies and private registry that HCP Terraform offers. Which statements are correct?',
        code: plain(`requirements
  - no outbound or inbound internet connectivity (air-gapped)
  - installed and operated by the bank itself
  - workspaces, remote runs, Sentinel policies, private registry`),
        right: [
          'Terraform Enterprise fits: it is the self-hosted distribution of HCP Terraform',
          'HCP Terraform with agents does not fit: agents still need outbound access to the service',
        ],
        wrong: [
          'The Community edition fits: it includes Sentinel policies and a private registry',
          'HCP Terraform fits as it is: it can be installed inside a private network',
          'Terraform Enterprise does not fit: it runs only on infrastructure of HashiCorp',
          'HCP Terraform in local execution mode fits: no data leaves the bank that way',
        ],
        why: 'Terraform Enterprise is a self-hosted distribution of HCP Terraform that an organization installs and operates itself, including in air-gapped environments, with the platform features such as workspaces, policies and a private registry. HCP Terraform is a hosted service; agents and local execution mode still depend on reaching it, and state is stored there. The Community edition has none of the platform features.',
      },
    ],
  ),
  ...selectFamily(
    'tf-hcp-terraform-state-sharing',
    4,
    'A workspace keeps its state to itself unless told otherwise. Ask what has to be allowed, and how little of the state a consumer really needs to see.',
    [
      {
        key: 'outputs-across-workspaces',
        question:
          'A new workspace `shop-app` contains the data source below and fails because it may not read the state of `shared-network`. Both workspaces are in the same organization. Which statements are correct?',
        code: plain(`data "terraform_remote_state" "network" {
  backend = "remote"

  config = {
    organization = "acme-labs"
    workspaces = {
      name = "shared-network"
    }
  }
}`),
        right: [
          'By default, a workspace does not let other workspaces read its state',
          '`shared-network` can be set to share its state with `shop-app` specifically',
          'The `tfe_outputs` data source reads outputs without full access to the state',
        ],
        wrong: [
          'Workspaces in one organization can always read the states of each other',
          'The data source would also expose the resources of `shared-network`, once allowed',
          'A run trigger between the two workspaces grants this access automatically',
        ],
        why: 'New HCP Terraform workspaces do not allow other workspaces to access their state. The owner of `shared-network` can share it with the whole organization, with its project, or with specific workspaces. Even then `terraform_remote_state` exposes root outputs only, while requiring access to the full state; the `tfe_outputs` data source is the recommended, narrower way to read outputs. Run triggers only queue runs.',
      },
    ],
  ),
  ...selectFamily(
    'tf-hcp-terraform-visibility',
    3,
    'Ask which feature watches, which one informs, and which one keeps a record that can be read later.',
    [
      {
        key: 'see-and-tell',
        question:
          'An operations lead lists the wishes below. Which pairings of a wish with an HCP Terraform feature are correct?',
        code: plain(`1. post a message in a chat channel when a run needs attention or fails
2. see, across all workspaces, which module and provider versions are in use
3. see an approximate monthly cost change before a run is applied`),
        right: [
          'Wish 1: workspace notifications to a chat tool, email or a webhook',
          'Wish 2: the explorer, which queries data across workspaces',
          'Wish 3: cost estimation, shown in the run after the plan',
        ],
        wrong: [
          'Wish 1: a hard mandatory policy that names the chat channel',
          'Wish 2: the state version history of the default project',
          'Wish 3: a health assessment with continuous validation',
        ],
        why: 'Notifications send run events to destinations such as Slack, Microsoft Teams, email or a generic webhook. The explorer gives an organization-wide view of workspaces, modules, providers and Terraform versions. Cost estimation adds an estimate of cost and its change to a run after the plan. Policies gate runs, state history belongs to single workspaces, and health assessments watch for drift and failing checks.',
      },
    ],
  ),
  ...selectFamily(
    'tf-hcp-terraform-migrate',
    4,
    'Moving a project to the service changes where state lives and where runs happen. Ask what each of those needs before the first remote run can succeed.',
    [
      {
        key: 'from-local-state',
        question:
          'A project with local state should move to HCP Terraform with remote runs. The engineer has an account in the organization `acme-labs`. The provider needs credentials that today come from environment variables on the laptop. Which steps are part of a correct migration?',
        code: plain(`$ ls
main.tf  outputs.tf  terraform.tfstate  terraform.tfstate.backup  variables.tf`),
        right: [
          'Add a `cloud` block with the organization and workspace, and run `terraform login`',
          'Run `terraform init` and let it migrate the existing state to the workspace',
          'Make the provider credentials available to runs in the workspace',
        ],
        wrong: [
          'Keep a `backend "local"` block next to the `cloud` block as a fallback',
          'Run `terraform destroy` first, because existing state cannot be uploaded',
          'Copy `terraform.tfstate` into the repository so that remote runs can find it',
        ],
        why: 'The `cloud` block tells Terraform which organization and workspace to use, `terraform login` provides the API token, and `terraform init` then offers to migrate the existing state into the workspace. Because remote runs execute on machines of HCP Terraform, credentials on the laptop no longer help; they must be set in the workspace or supplied through dynamic credentials. A `cloud` block excludes a `backend` block, and state does not belong in a repository.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const modulesStateHcpQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'tf-modules': modules,
  'tf-backends-locking': backends,
  'tf-drift-state': drift,
  'tf-hcp-terraform': hcp,
};
