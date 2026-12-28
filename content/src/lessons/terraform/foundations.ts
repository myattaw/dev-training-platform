import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS =
  'Terraform 1.12 (HashiCorp Terraform Associate 004 objectives as of December 2026)';

const iacLesson: LessonSource = {
  skillId: 'tf-iac',
  version: 1,
  versions: VERSIONS,
  summary:
    'What infrastructure as code is, why describing the result beats scripting the steps, what a team gains from it, and how Terraform uses one language and one workflow for every platform that has an API.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Infrastructure is everything an application runs on: networks, servers, databases, load balancers, DNS records, and also settings in services you rent, such as a monitoring dashboard or a Git organization. For years this was created by hand, in a web console or with one-off commands. That works for one server. It stops working when there are hundreds of objects, three environments that should be alike, and several people making changes.',
    },
    {
      kind: 'paragraph',
      text: 'Infrastructure as code (IaC) means that the infrastructure is defined in text files, and a tool reads those files and creates, changes or removes real resources so that they match. The files are the source of truth. Terraform is such a tool. Its files end in `.tf` and are written in a configuration language called HCL; a directory of them is a configuration.',
    },
    {
      kind: 'paragraph',
      text: 'There are two ways to write automation. An imperative script lists steps: create a network, then create a server, then attach a disk. A declarative configuration lists results: a network, a server and a disk should exist, with these settings. Terraform is declarative. You never tell it what to do; you tell it what should exist, and it compares that with what does exist and works out the steps itself. The comparison is shown to you first as an execution plan, and nothing changes until you approve it.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  cfg[Configuration files: the desired state] --> plan[terraform plan]
  real[(Real infrastructure)] --> plan
  plan --> diff[Execution plan: what to create, update, destroy]
  diff -->|you approve| apply[terraform apply]
  apply -->|API calls through providers| real`,
      caption:
        'The Terraform loop. A plan compares the configuration files, which describe the desired state, with the real infrastructure, and produces an execution plan listing what to create, update and destroy. After you approve, apply makes those changes through API calls, and the real infrastructure then matches the files.',
    },
    {
      kind: 'paragraph',
      text: 'The core workflow has three stages. Write: you author or edit the configuration. Plan: Terraform previews the changes needed to reach it. Apply: after approval, Terraform performs them in an order that respects the dependencies between resources. You repeat the loop for every change, large or small, for the whole life of the infrastructure.',
    },
    {
      kind: 'list',
      items: [
        'Versioned: the files live in Git, so every change has an author, a date, a message and a diff, and any earlier version can be read or restored.',
        'Reviewed: a change is proposed as a pull request and its plan can be read before anything real is touched.',
        'Repeatable: the configuration that built one environment builds another one like it, today or in a year.',
        'Automated: a pipeline can run the same plan and apply that a person would, without clicking.',
        'Shared: the knowledge of how things are set up is in the repository, not in one head.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Terraform itself knows no cloud. It reaches each platform through a provider, a plugin that knows one API. There are providers for the large public clouds, for software in your own data center such as VMware vSphere, for Kubernetes, and for SaaS products from DNS to monitoring. One configuration can use several at once, and that is what multi-cloud and hybrid-cloud mean for Terraform: one language, one workflow and one plan across all of them.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Do not only read this. Install Terraform on your own machine and run every command in this lesson. You do not need a cloud account: the `local` provider manages files on your disk and the `random` provider generates values, and both go through exactly the same write, plan and apply workflow as a cloud resource.',
    },
  ],
  concepts: [
    {
      term: 'Declarative and imperative',
      text: 'Imperative means describing actions; declarative means describing the outcome. If a declarative file says four servers and three exist, the tool adds one. If an imperative script says "create four servers" and three exist, you end up with seven. The declarative style also makes the order of blocks in a file meaningless: Terraform reads all of them and derives the order from the references between them.',
    },
    {
      term: 'Idempotence',
      text: 'An operation is idempotent when doing it again gives the same result as doing it once. Applying a Terraform configuration is idempotent: if reality already matches the files, a second apply reports that there is nothing to do. This makes it safe to run Terraform repeatedly, from a pipeline, or again after a run was interrupted, where a plain script would create duplicates or fail on things that already exist.',
    },
    {
      term: 'Desired state and drift',
      text: 'The configuration is the desired state. The real infrastructure is the actual state. Drift is any difference between them that Terraform did not make, typically because someone changed a resource in a console. Terraform notices drift at the next plan and proposes to bring the resource back to what the files say. If the manual change was right, the fix is to put it in the files; Terraform never rewrites your configuration for you.',
    },
    {
      term: 'Execution plan',
      text: 'The output of `terraform plan`: a list of the resources that would be created (`+`), updated in place (`~`), destroyed (`-`) or replaced, ending with a summary line that counts them. It is a preview and changes nothing. Reading it is the main safety habit in Terraform, because a declarative tool also removes what you no longer declare.',
    },
    {
      term: 'Resource graph',
      text: 'When one resource uses a value of another, for example a subnet that needs the id of its network, Terraform records a dependency. All dependencies together form a graph. Terraform creates things in an order that satisfies it, destroys in the reverse order, and works on resources that do not depend on each other in parallel. You never write this order down.',
    },
    {
      term: 'Repeatable environments and self-service',
      text: 'Because a configuration can take input values, the same code can build development, staging and production, differing only in the inputs you chose to vary. Short-lived copies for a test become cheap: create, use, destroy. A platform team can go further and publish modules, reusable packages of configuration that encode its standards, so that product teams provision what they need themselves instead of filing a ticket.',
    },
    {
      term: 'Provisioning and configuration management',
      text: 'Terraform is a provisioning tool: it creates and changes the infrastructure objects themselves. Configuration management tools such as Ansible or Chef work inside machines that already exist: they install packages, write configuration files and keep them correct over time. The two are complementary, and many teams use Terraform to build the servers and another tool, or prebuilt images, to set up what runs on them.',
    },
    {
      term: 'Providers: one workflow, many platforms',
      text: 'A provider adds the resource types of one platform, such as `aws_instance` or `google_storage_bucket`. Resources of different providers can sit in one configuration and refer to each other, so Terraform can create a server at one vendor and then a DNS record for it at another, in one run and in the right order. This cross-platform dependency handling is something no single vendor tool offers.',
    },
    {
      term: 'What Terraform is not',
      text: 'Terraform does not make clouds interchangeable. There is no generic "virtual machine" resource: each provider has its own resource types with their own arguments, mirroring its own API. Moving a workload to another cloud means writing new resource blocks for that cloud. What stays the same is the language, the commands, the review process and the skills of the team.',
    },
  ],
  examples: [
    {
      title: 'The same goal as a script and as configuration',
      goal: 'See the difference between telling a tool what to do and telling it what should exist.',
      code: text(`# Imperative: steps (shell)
mkdir -p notes
echo "Deploy freeze starts Friday" > notes/freeze.txt

# Declarative: result (Terraform)
resource "local_file" "freeze" {
  filename = "notes/freeze.txt"
  content  = "Deploy freeze starts Friday"
}`),
      steps: [
        'The script is a sequence. It says nothing about what should be true afterwards; it only runs commands, and it would run them again on every start.',
        'The `resource` block declares one object: a file with this path and this content should exist. `local_file` is the resource type, from the `local` provider, and `freeze` is a label you choose for referring to it.',
        'Nothing in the block says "create". Whether Terraform creates, changes, or leaves the file alone depends on what it finds when it compares.',
        'For a file the difference looks small. For a network with forty dependent objects, not having to script the steps and their order is the whole point.',
      ],
    },
    {
      title: 'A first run without a cloud account',
      goal: 'Go through write, plan and apply once, and see what a second apply does.',
      code: text(`$ terraform init
$ terraform plan
  # local_file.freeze will be created
  ...
Plan: 1 to add, 0 to change, 0 to destroy.

$ terraform apply
  ...
  Enter a value: yes

Apply complete! Resources: 1 added, 0 changed, 0 destroyed.

$ terraform apply
  ...
No changes. Your infrastructure matches the configuration.`),
      steps: [
        '`terraform init` prepares the directory; among other things it downloads the provider plugin that the configuration needs. You run it once at the start and again when providers change.',
        '`terraform plan` only reports. The line starting with `#` names the resource and the action, and the summary counts one addition.',
        '`terraform apply` shows the same plan and waits for you to type `yes`. Only then is the file written.',
        'The second apply finds that the file already matches the configuration and does nothing. That is idempotence, and you should see it with your own eyes at least once.',
      ],
    },
    {
      title: 'Changing the desired state',
      goal: 'Add one resource and remove another by editing the file, and read what Terraform intends to do.',
      code: text(`# main.tf after the edit: the "freeze" block was deleted, this one added
resource "local_file" "oncall" {
  filename = "notes/oncall.txt"
  content  = "This week: Priya"
}

$ terraform plan
  # local_file.freeze will be destroyed
  # (because local_file.freeze is not in configuration)
  ...
  # local_file.oncall will be created
  ...
Plan: 1 to add, 0 to change, 1 to destroy.`),
      steps: [
        'You did not write a delete command. You removed a block, and the plan shows the consequence: the file Terraform created earlier is no longer declared, so it will be deleted.',
        'The new block has no real counterpart yet, so it will be created.',
        'The summary line is where you catch surprises. If you expected only an addition and see a destroy, stop and find out why before approving.',
        'Had someone edited `notes/freeze.txt` by hand in the meantime, Terraform would have noticed that as drift when it compared.',
      ],
    },
    {
      title: 'One configuration, two vendors',
      goal: 'Read a configuration that spans a cloud and a SaaS product and see what ties them together.',
      code: text(`resource "google_compute_address" "shop" {
  name = "shop-frontend"
}

resource "cloudflare_dns_record" "shop" {
  zone_id = var.zone_id
  name    = "shop"
  type    = "A"
  ttl     = 300
  content = google_compute_address.shop.address
}`),
      steps: [
        'The first block belongs to the Google Cloud provider, the second to the Cloudflare provider. Each resource type starts with the name of its provider.',
        'The DNS record uses `google_compute_address.shop.address`. That reference is a dependency across two vendors: the address must exist before the record can be made.',
        'One `terraform apply` creates the address, reads the value Google assigned, and creates the record with it. No script copies the value from one tool to another.',
        "The arguments of the two blocks have nothing in common. If the address moved to another cloud, the first block would be rewritten with that provider's resource type; the workflow would stay exactly the same.",
      ],
    },
  ],
  mistakes: [
    {
      title: 'Reading a configuration as a script',
      text: 'Newcomers expect blocks to run from top to bottom and to run again on every apply. Neither happens. Order comes from references, and an apply only acts on differences. If you catch yourself reordering blocks to control what happens first, add or check the reference between them instead.',
    },
    {
      title: 'Expecting one configuration to work on any cloud',
      text: '"Multi-cloud" does not mean portable resources. A block of type `aws_instance` can only ever create a server on AWS. Terraform gives you one tool for all platforms, not one description for all platforms.',
    },
    {
      title: 'Fixing things in the console and leaving the files alone',
      text: 'A manual change makes reality differ from the code. At the next apply Terraform proposes to undo it, and an unsuspecting colleague may approve that. Change the configuration first, or, after an emergency fix by hand, bring the configuration in line right away and confirm with a plan that shows no changes.',
    },
    {
      title: 'Approving a plan without reading it',
      text: 'Deleting a block, renaming something, or changing an argument that cannot be changed in place can all lead to a destroy. The plan says so before it happens, in the per-resource lines and in the summary. The preview is only a safety net if somebody looks at it.',
    },
    {
      title: 'Using Terraform to manage software inside servers',
      text: 'Terraform can create a server and hand it a startup script, but keeping packages and files inside a running machine correct over months is the job of configuration management tools or of rebuilding from fresh images. Use each kind of tool for what it was designed for.',
    },
  ],
  docs: [
    doc('What is Terraform?', 'https://developer.hashicorp.com/terraform/intro'),
    doc('Terraform use cases', 'https://developer.hashicorp.com/terraform/intro/use-cases'),
    doc(
      'The core Terraform workflow',
      'https://developer.hashicorp.com/terraform/intro/core-workflow',
    ),
    doc(
      'What is infrastructure as code with Terraform?',
      'https://developer.hashicorp.com/terraform/tutorials/aws-get-started/infrastructure-as-code',
    ),
    doc('Install Terraform', 'https://developer.hashicorp.com/terraform/install'),
  ],
};

const providersLesson: LessonSource = {
  skillId: 'tf-providers',
  version: 1,
  versions: VERSIONS,
  summary:
    'How Terraform uses providers, separately released plugins that talk to APIs: how to require, install, pin and upgrade them, how to read the dependency lock file, and how to configure one provider several times with aliases.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'The `terraform` program is called Terraform Core. It reads configuration, keeps track of what it manages, builds the dependency graph and works out plans. It contains no knowledge of any platform. Everything platform-specific lives in providers: plugins, each a separate executable, that Core starts and talks to. A provider defines resource types and data sources and turns "create this" into calls to an API. No provider, no infrastructure.',
    },
    {
      kind: 'paragraph',
      text: 'Providers are released separately from Terraform, by different teams, each with its own version numbers and its own schedule. Most are published in the Terraform Registry at `registry.terraform.io`, the public directory of providers and modules. The registry shows who stands behind each one: official providers are owned and maintained by HashiCorp, partner providers by a technology company for its own product, and community providers by individual maintainers or groups.',
    },
    {
      kind: 'paragraph',
      text: 'Using a provider takes three steps. You require it: in the `terraform` block, `required_providers` says where it comes from and which versions are acceptable. You install it: `terraform init` downloads it. And, where the provider needs settings such as a region or an endpoint, you configure it in a `provider` block.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  cfg[required_providers in the configuration] --> init[terraform init]
  reg[(Terraform Registry)] -->|download| init
  init --> dir[.terraform/providers: the plugins]
  init --> lock[.terraform.lock.hcl: selected versions and checksums]
  core[Terraform Core] -->|starts and calls| dir
  dir -->|API requests| api[(Platform API)]`,
      caption:
        'How a provider gets from the registry to an API call. terraform init reads required_providers in the configuration, downloads matching plugins from the Terraform Registry into the .terraform/providers directory, and records the selected versions and checksums in .terraform.lock.hcl. During plan and apply, Terraform Core starts those plugins, and the plugins send the requests to the platform API.',
    },
    {
      kind: 'paragraph',
      text: 'A provider is identified by a source address of up to three parts: hostname, namespace and type, as in `registry.terraform.io/hashicorp/random`. The hostname may be left out, and then the public registry is meant, so `hashicorp/random` is the same provider. The namespace is the publisher. The type is the short name of the provider, and by convention it is also the first word of its resource types: `random_pet` belongs to `random`.',
    },
    {
      kind: 'paragraph',
      text: 'After a successful init there are two new entries in the directory, and they are treated in opposite ways. `.terraform` is a working directory that holds the downloaded plugins; it is specific to your machine, can be recreated at any time, and stays out of version control. `.terraform.lock.hcl` is the dependency lock file: the record of exactly which provider versions were selected. It is committed, so that colleagues and pipelines install the same versions.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Try all of this on your own machine with Terraform installed. The `random` and `local` providers need no account and no credentials: require them, run `terraform init`, open `.terraform.lock.hcl`, look inside `.terraform/providers`, then change a version constraint and watch what `terraform init` and `terraform init -upgrade` each do.',
    },
  ],
  concepts: [
    {
      term: 'required_providers',
      text: 'A block inside `terraform { }` with one entry per provider. The key is the local name, the name this module uses for the provider, normally the same as its type. `source` is the source address and `version` a version constraint. If `source` is left out, Terraform assumes the `hashicorp` namespace on the public registry, which is wrong for every provider published by anyone else, so always write it.',
      code: text(`terraform {
  required_version = ">= 1.12"

  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}`),
    },
    {
      term: 'Version constraints',
      text: 'A constraint is a string of conditions separated by commas, all of which must hold. `=` (or no operator) means exactly that version; `!=` excludes one version; `>`, `>=`, `<` and `<=` compare. `~>` is the pessimistic operator: only the rightmost number you wrote may increase. `~> 2.4` accepts 2.4, 2.5 and 2.11 but not 3.0. `~> 2.4.3` accepts 2.4.3 and 2.4.9 but not 2.5.0. When nothing is recorded yet, Terraform picks the newest version that satisfies every constraint, including constraints declared by child modules.',
    },
    {
      term: 'required_version',
      text: 'A setting in the `terraform` block that uses the same constraint syntax but applies to Terraform itself, not to any provider. If the CLI that runs the configuration does not satisfy it, Terraform reports an error and stops before doing anything. Teams use it to make sure nobody applies with a CLI that is too old for the configuration.',
    },
    {
      term: 'Dependency lock file',
      text: '`.terraform.lock.hcl` is written by `terraform init`. For each provider it records the exact `version` selected, the `constraints` that were in force, and `hashes`, checksums of the provider packages. On later runs, init installs the recorded version again even if newer ones would satisfy the constraint, and checks the download against the recorded checksums. It tracks providers only, not modules. Commit it; do not edit it by hand.',
    },
    {
      term: 'terraform init and -upgrade',
      text: 'Init installs what the configuration requires and is safe to run as often as you like. Run it in a new or freshly cloned directory and whenever you add, remove or change a provider requirement. A plain init respects the lock file. `terraform init -upgrade` sets the recorded selections aside, chooses the newest versions that the constraints allow, and updates the lock file, a change you then review and commit. If you edit a constraint so that the locked version no longer fits, plain init refuses and `-upgrade` is the way forward.',
    },
    {
      term: 'Provider configuration',
      text: 'A `provider "name" { }` block sets arguments that the provider defines: a region, a project, an endpoint. A provider that needs no settings needs no block. Version constraints do not belong here; an older `version` argument inside a `provider` block is deprecated in favor of `required_providers`. Provider blocks are written in the root module.',
    },
    {
      term: 'Default and aliased configurations',
      text: 'A provider block without `alias` is the default configuration, used by every resource of that provider that does not say otherwise. To use the same provider with different settings, for example a second region, add another block with `alias = "..."` and select it in a resource with the meta-argument `provider = <name>.<alias>`. Both configurations use the same plugin and the same single entry in `required_providers`. A module call can hand configurations to a child module with `providers = { aws = aws.tokyo }`: inside the module, plain `aws` then means the configuration aliased `tokyo` in the caller.',
    },
    {
      term: 'Inspecting providers',
      text: '`terraform version` prints the Terraform version, the platform, and the providers installed for the current directory with their versions. `terraform providers` prints the provider requirements of the configuration as a tree, showing which module each requirement comes from, which is the quickest way to find out why a certain version is or is not allowed.',
    },
  ],
  examples: [
    {
      title: 'Requiring and installing a provider',
      goal: 'Declare two providers that need no account, initialize the directory, and read what init reports.',
      code: text(`# versions.tf
terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
    local = {
      source  = "hashicorp/local"
      version = ">= 2.5.0, < 3.0.0"
    }
  }
}

$ terraform init
Initializing the backend...
Initializing provider plugins...
- Finding hashicorp/local versions matching ">= 2.5.0, < 3.0.0"...
- Finding hashicorp/random versions matching "~> 3.6"...
- Installing hashicorp/local v2.5.3...
- Installed hashicorp/local v2.5.3 (signed by HashiCorp)
- Installing hashicorp/random v3.7.2...
- Installed hashicorp/random v3.7.2 (signed by HashiCorp)

Terraform has created a lock file .terraform.lock.hcl to record the provider
selections it made above. Include this file in your version control repository
so that Terraform can guarantee to make the same selections by default when
you run "terraform init" in the future.

Terraform has been successfully initialized!`),
      steps: [
        'For each entry init looks up the versions that match the constraint and, since nothing is recorded yet, takes the newest of them. The exact version numbers you see depend on what has been published when you run it.',
        'Each provider is a separate download. The plugins are placed under `.terraform/providers`, in a path made of hostname, namespace, type, version and platform.',
        'The message near the end is the lock file being created, with the advice to commit it.',
        'No `provider` block was needed, because neither of these providers requires any settings.',
      ],
    },
    {
      title: 'Reading the lock file, then upgrading on purpose',
      goal: 'Understand what is recorded for a provider and how a recorded version is moved forward.',
      code: text(`# .terraform.lock.hcl
provider "registry.terraform.io/hashicorp/local" {
  version     = "2.5.1"
  constraints = ">= 2.5.0, < 3.0.0"
  hashes = [
    "h1:...",
    "zh:...",
  ]
}

$ terraform init
- Reusing previous version of hashicorp/local from the dependency lock file
- Installing hashicorp/local v2.5.1...

$ terraform init -upgrade
- Finding hashicorp/local versions matching ">= 2.5.0, < 3.0.0"...
- Installing hashicorp/local v2.5.3...

Terraform has made some changes to the provider dependency selections recorded
in the .terraform.lock.hcl file. Review those changes and commit them to your
version control system if they represent changes you intended to make.`),
      steps: [
        'The entry names the provider by its full address and records one exact version, 2.5.1, although the constraint would also accept later 2.x releases.',
        'A plain `terraform init`, for example in a fresh clone, reuses that selection. This is why two machines with the same lock file run the same plugin.',
        '`-upgrade` looks at the registry again, picks the newest version inside the constraint, and rewrites the `version` and `hashes` of the entry.',
        'The upgrade shows up as a diff of the lock file in your next commit, where a reviewer can see it. Run a plan before committing: a new provider version can change behavior.',
      ],
    },
    {
      title: 'One provider, two configurations',
      goal: 'Create resources in two regions of one cloud from a single configuration.',
      code: text(`provider "aws" {
  region = "us-east-1"
}

provider "aws" {
  alias  = "tokyo"
  region = "ap-northeast-1"
}

resource "aws_sns_topic" "alerts" {
  name = "ops-alerts"
}

resource "aws_sns_topic" "alerts_tokyo" {
  provider = aws.tokyo
  name     = "ops-alerts"
}

module "tokyo_network" {
  source = "./modules/network"

  providers = {
    aws = aws.tokyo
  }
}`),
      steps: [
        'The first block has no alias, so it is the default configuration for the `aws` provider.',
        '`aws_sns_topic.alerts` names no provider and therefore uses the default: it is created in `us-east-1`.',
        '`aws_sns_topic.alerts_tokyo` selects the second configuration with `provider = aws.tokyo`. The value is a reference, written without quotes.',
        "The module call passes `aws.tokyo` in as the module's `aws`. Resources inside `./modules/network` do not mention a provider at all and still land in Tokyo.",
        'There is still exactly one `aws` entry in `required_providers` and one plugin on disk.',
      ],
    },
    {
      title: 'Finding out which providers a directory uses',
      goal: 'Inspect requirements and installed versions without opening any file.',
      code: text(`$ terraform providers

Providers required by configuration:
.
├── provider[registry.terraform.io/hashicorp/local] >= 2.5.0, < 3.0.0
├── provider[registry.terraform.io/hashicorp/random] ~> 3.6
└── module.naming
    └── provider[registry.terraform.io/hashicorp/random] >= 3.0.0

$ terraform version
Terraform v1.12.2
on darwin_arm64
+ provider registry.terraform.io/hashicorp/local v2.5.3
+ provider registry.terraform.io/hashicorp/random v3.7.2`),
      steps: [
        'The tree starts at the root module (the dot) and lists each requirement with its constraint. The child module `naming` has a requirement of its own for `random`.',
        'Only one version of `random` is installed for the whole configuration, and it has to satisfy the root constraint and the module constraint together.',
        '`terraform version` shows the outcome: the CLI version, the platform, and the version of each installed provider.',
        'Three different providers or thirty, the pattern is the same: one requirement, one lock file entry and, if needed, one `provider` block each.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Putting the lock file in .gitignore, or committing .terraform',
      text: 'The two hidden entries are easy to mix up. Ignoring `.terraform.lock.hcl` means every fresh checkout may select a different provider version, which is the classic cause of "it works on my machine but not in the pipeline". Committing `.terraform` adds large, platform-specific binaries to the repository for no benefit. Commit the lock file; ignore the directory.',
    },
    {
      title: 'Believing that ~> allows the next major version',
      text: 'The pessimistic operator is an upper bound as well as a lower one. With `~> 4.2` you will never receive 5.0, however long you wait and however often you upgrade. Moving to a new major version is a deliberate edit of the constraint, followed by `terraform init -upgrade`.',
    },
    {
      title: 'Expecting a plain init to pick up new releases',
      text: 'Once a version is in the lock file, `terraform init` keeps installing it. People wait for a bug fix that was published weeks ago and wonder why they never get it. Newer versions arrive only with `terraform init -upgrade`.',
    },
    {
      title: 'Confusing the version of Terraform with provider versions',
      text: '`required_version` constrains the CLI. It does not pin providers, and upgrading the CLI does not upgrade them. Each provider is constrained by its own `version` in `required_providers` and fixed by the lock file.',
      wrong: text(`terraform {
  required_version = "~> 3.6" # meant for the random provider
}`),
      right: text(`terraform {
  required_version = ">= 1.12"

  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}`),
    },
    {
      title: 'Giving every provider block an alias',
      text: 'If all blocks of a provider have an alias, there is no default configuration that you wrote. Resources without a `provider` argument do not fall back to the first alias; Terraform assumes an empty default configuration, and a provider that needs settings then fails. Keep one block without an alias, or name a configuration in every resource.',
    },
  ],
  docs: [
    doc('Providers', 'https://developer.hashicorp.com/terraform/language/providers'),
    doc(
      'Provider requirements',
      'https://developer.hashicorp.com/terraform/language/providers/requirements',
    ),
    doc(
      'Version constraints',
      'https://developer.hashicorp.com/terraform/language/expressions/version-constraints',
    ),
    doc(
      'Dependency lock file',
      'https://developer.hashicorp.com/terraform/language/files/dependency-lock',
    ),
    doc(
      'Provider block reference',
      'https://developer.hashicorp.com/terraform/language/block/provider',
    ),
    doc('terraform init command', 'https://developer.hashicorp.com/terraform/cli/commands/init'),
    doc(
      'Lock and upgrade provider versions',
      'https://developer.hashicorp.com/terraform/tutorials/configuration-language/provider-versioning',
    ),
    doc(
      'Providers in the Terraform Registry',
      'https://developer.hashicorp.com/terraform/registry/providers',
    ),
  ],
};

const statePurposeLesson: LessonSource = {
  skillId: 'tf-state-purpose',
  version: 1,
  versions: VERSIONS,
  summary:
    'Why Terraform keeps a record of what it manages, what that record contains, how it is used in every plan, and why it has to be protected, shared and never edited by hand.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A configuration says that a resource called `aws_instance.app` should exist. The cloud knows nothing about that name; it knows a server with an identifier it chose itself. Something has to remember that this block and that server are the same thing, or Terraform could never update or delete what it created. That memory is the state.',
    },
    {
      kind: 'paragraph',
      text: 'By default the state is a file named `terraform.tfstate` in the working directory, written after the first apply. It is a JSON document. Every plan and apply reads it, and every change to the infrastructure updates it. When Terraform writes a new version of a local state, the previous one is kept beside it as `terraform.tfstate.backup`.',
    },
    {
      kind: 'paragraph',
      text: 'It helps to think of three separate things. The configuration is what you want. The real infrastructure is what exists. The state is what Terraform remembers about the real infrastructure and how it connects to the configuration. A plan uses all three: it reads the state to learn which real objects it manages, refreshes that knowledge by asking the providers what those objects look like now, and compares the result with the configuration.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  cfg[Configuration: what should exist] --> plan[terraform plan]
  state[State: what Terraform manages and its last known attributes] --> plan
  real[(Real infrastructure)] -->|refresh through providers| plan
  plan --> actions[Planned actions]
  actions -->|terraform apply| real
  actions -->|after apply| state`,
      caption:
        'The three things a plan compares. Terraform reads the configuration, which says what should exist, and the state, which says what it manages and the last known attributes. It refreshes the state by querying the real infrastructure through the providers. From the differences it derives the planned actions. Applying them changes the real infrastructure and then updates the state.',
    },
    {
      kind: 'list',
      items: [
        'Mapping: for each resource address in the configuration, the identifier of the real object bound to it. This is the reason state exists.',
        'Metadata: facts the configuration cannot supply once a block is gone, such as what a resource depended on and which provider configuration managed it.',
        'Performance: a cache of every attribute of every managed object, so that Terraform does not have to rediscover everything from nothing.',
        'Collaboration: one shared record lets several people and pipelines act on the same real objects instead of each building their own.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Two properties follow from this and shape how state must be handled. State contains every attribute, including passwords and keys, in plain text, so it is sensitive. And Terraform believes it: if the state is lost or wrong, Terraform acts on a false picture of the world. This lesson stays with what state is and why; where to store it, how it is locked and the commands for inspecting and repairing it are topics of later skills.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: "Run these experiments yourself with Terraform on your own machine, in a scratch directory. The `local` and `random` providers need no cloud account. Apply a small configuration, open `terraform.tfstate` in a viewer, delete a managed file behind Terraform's back and plan again, then move the state file away and plan once more. Seeing each plan change teaches more than any description.",
    },
  ],
  concepts: [
    {
      term: 'Mapping to real objects',
      text: 'Each entry in state binds a resource address, such as `local_file.banner`, to one real object by its identifier. Terraform finds its objects through this binding only, never by searching for a matching name or tag. Tags were considered as an alternative in early designs and rejected: not every resource type or platform has them. An object that is not in state is invisible to Terraform, even if it looks exactly like something in the configuration.',
    },
    {
      term: 'One address, one object',
      text: 'Terraform assumes that every real object is bound to exactly one resource instance and the other way round. It guarantees this for objects it creates. When bindings are added or removed by other means, the person doing so has to keep the rule intact, because one object claimed by two resources leads to plans that fight each other.',
    },
    {
      term: 'Metadata',
      text: 'While a resource is in the configuration, Terraform reads its dependencies from the references there. Once you delete the block, that information is gone from the files, yet Terraform still has to destroy things in a safe order. So state keeps the most recent dependencies of each resource. It also records which provider configuration last managed each resource, which matters when a provider is configured several times with aliases.',
    },
    {
      term: 'Attribute cache and refresh',
      text: 'State stores the attributes each object had when Terraform last looked. Before a plan, Terraform refreshes: it asks the provider for the current attributes of every object in state, which is the stream of `Refreshing state...` lines you see. For very large configurations this can take long, and the option `-refresh=false` makes a plan use the cached values as they are, trading accuracy for speed.',
    },
    {
      term: 'Inside terraform.tfstate',
      text: 'The file starts with a few fields about itself: `version` (the format), `terraform_version` (the CLI that wrote it), `serial` and `lineage`. Then come `outputs` and a `resources` list. Each resource has a `mode` (`managed` for a resource, `data` for a data source), a `type`, a `name`, its `provider`, and `instances` with the `attributes` and `dependencies` of each real object.',
    },
    {
      term: 'serial and lineage',
      text: '`lineage` is an identifier given to a state when it is first created and kept for its whole life; two files with different lineages are unrelated states. `serial` is a counter that goes up as the state is updated, so of two snapshots with the same lineage, the one with the higher serial is the newer. Terraform uses both to avoid replacing a state with an unrelated or older one.',
    },
    {
      term: 'Sensitive values',
      text: 'Whatever a resource holds, state holds: an initial database password, a generated key, a token. Marking a variable or output as `sensitive` only hides the value in the output of commands; it is still stored in state as plain text. Treat the state as a secret: restrict who can read it, keep it out of version control, and store it somewhere that encrypts it at rest, such as HCP Terraform (formerly named Terraform Cloud) or a suitable remote backend.',
    },
    {
      term: 'Hands off the file',
      text: 'State is readable, and that tempts people to fix things in an editor. Do not. The format is internal to Terraform, there is no validation of what you typed, and Terraform will act on it without question. State changes through normal plan and apply runs and, for the rare surgery, through the `terraform state` family of commands.',
    },
  ],
  examples: [
    {
      title: 'Looking at the state after an apply',
      goal: 'Apply two small resources and find them in the state file.',
      code: text(`# main.tf
resource "random_pet" "host" {
  length = 2
}

resource "local_file" "banner" {
  filename = "banner.txt"
  content  = "Welcome to \${random_pet.host.id}"
}

# terraform.tfstate (shortened)
{
  "version": 4,
  "terraform_version": "1.12.2",
  "serial": 2,
  "lineage": "b41c7e90-5d2a-4f68-8c13-9e0a6d2f7b35",
  "resources": [
    {
      "mode": "managed",
      "type": "local_file",
      "name": "banner",
      "instances": [
        {
          "attributes": {
            "content": "Welcome to rapid-heron",
            "filename": "banner.txt"
          },
          "dependencies": ["random_pet.host"]
        }
      ]
    }
  ]
}`),
      steps: [
        '`type` and `name` together are the resource address from the configuration: `local_file.banner`.',
        'The `attributes` are the real values, not the expressions you wrote. The configuration says `random_pet.host.id`; the state says `rapid-heron`, the name that was actually generated.',
        '`dependencies` records that the file was built from the pet name. If you later delete both blocks, this is how Terraform still knows their relationship.',
        'The generated name exists nowhere else. It is not in your `.tf` files, and without state Terraform would have no idea which name it had picked.',
      ],
    },
    {
      title: 'Reality changes behind the back of Terraform',
      goal: 'Delete a managed object by hand and see how the next plan reacts.',
      code: text(`$ rm banner.txt
$ terraform plan
random_pet.host: Refreshing state... [id=rapid-heron]
local_file.banner: Refreshing state... [id=...]

  # local_file.banner will be created
  ...
Plan: 1 to add, 0 to change, 0 to destroy.`),
      steps: [
        'After the `rm`, the state still claims that `banner.txt` exists. State and reality disagree.',
        'The refresh at the start of the plan asks the provider about each recorded object and finds the file missing.',
        'The configuration still declares the file, so the plan proposes to create it again. The pet name is untouched: it is still in state and still valid.',
        'Terraform trusted reality over its record here. The record is a memory to be checked, not an authority.',
      ],
    },
    {
      title: 'Losing the state',
      goal: 'See what Terraform proposes when the record is gone but the objects are not.',
      code: text(`$ mv terraform.tfstate /tmp/saved.tfstate
$ terraform plan

  # local_file.banner will be created
  ...
  # random_pet.host will be created
  ...
Plan: 2 to add, 0 to change, 0 to destroy.

$ mv /tmp/saved.tfstate terraform.tfstate
$ terraform plan
...
No changes. Your infrastructure matches the configuration.`),
      steps: [
        'With no state, Terraform manages nothing. Both resources look new, although `banner.txt` is still on disk.',
        'Applying this plan would generate a different pet name and write a file for it. On a cloud the equivalent is a second set of servers, or a wall of "already exists" errors, while the first set carries on unmanaged.',
        'Nothing in the configuration could have told Terraform that the old objects were its own. Only the state could.',
        'Putting the file back restores the binding, and the plan is empty again. In real work you do not rely on a spare copy in `/tmp`: you store state where it cannot be lost.',
      ],
    },
    {
      title: 'A secret that is hidden on screen but not in state',
      goal: 'Generate a password and compare what the commands show with what the state stores.',
      code: text(`resource "random_password" "db" {
  length = 20
}

output "db_password" {
  value     = random_password.db.result
  sensitive = true
}

$ terraform apply
...
Outputs:

db_password = <sensitive>

# terraform.tfstate (excerpt)
"attributes": {
  "length": 20,
  "result": "p#8Wz!e2Lq@x7Rm4Kd9s",
  ...
}`),
      steps: [
        'In the terminal the value is replaced by `<sensitive>`. That is all `sensitive` does: it redacts display.',
        'The state has to contain the real value, because Terraform must know it to manage the resource and to pass it on to other resources.',
        'Anyone who can open this file can read the password. The same is true of `terraform.tfstate.backup`, which is just the previous state.',
        'This is why the state file is kept out of Git and why teams store state remotely with access control and encryption.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Thinking the state is a cache that can be thrown away',
      text: 'Part of the state is a cache, but the binding between your configuration and real objects is not reproducible from anything else. Delete it and Terraform forgets that it owns anything: it will try to create everything again and can no longer destroy what it made. Recovering means binding every object back by hand, one by one.',
    },
    {
      title: 'Committing terraform.tfstate to Git',
      text: 'It looks like the simple way to share state. It publishes every secret in the file to everyone with repository access, forever, since history keeps old versions. It also gives no protection against two people applying at the same time from different copies. Add `*.tfstate` and `*.tfstate.*` to `.gitignore` and store state in a place built for it.',
    },
    {
      title: 'Believing sensitive = true protects the value',
      text: 'It protects the terminal and the logs. The value is in the state in clear text, and in saved plan files too. Protection of the value at rest comes from where you store the state and who may read it.',
    },
    {
      title: 'Repairing the state in a text editor',
      text: 'A changed identifier makes Terraform manage a different object without any warning; a typing mistake can make the file unreadable. If the state does not match reality, let a plan refresh it, or use the state commands that exist for moving and removing entries.',
    },
    {
      title: 'Copying a directory, state included, to start a new environment',
      text: 'The copy carries the bindings to the original objects. The "new" environment is then the old one under another name, and a change or destroy in the copy hits the original infrastructure. A new environment starts with the same configuration and no state at all.',
    },
  ],
  docs: [
    doc('State', 'https://developer.hashicorp.com/terraform/language/state'),
    doc(
      'Purpose of Terraform state',
      'https://developer.hashicorp.com/terraform/language/state/purpose',
    ),
    doc(
      'Manage sensitive data in your configuration',
      'https://developer.hashicorp.com/terraform/language/manage-sensitive-data',
    ),
    doc(
      'Manage resources in Terraform state (tutorial)',
      'https://developer.hashicorp.com/terraform/tutorials/state/state-cli',
    ),
    doc('Local backend', 'https://developer.hashicorp.com/terraform/language/backend/local'),
  ],
};

export const foundationsLessons: readonly LessonSource[] = [
  iacLesson,
  providersLesson,
  statePurposeLesson,
];
