import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS =
  'Terraform 1.12 and HCP Terraform (HashiCorp Terraform Associate 004 objectives as of December 2026)';

const resourcesDataLesson: LessonSource = {
  skillId: 'tf-resources-data',
  version: 1,
  versions: VERSIONS,
  summary:
    'How resource and data blocks describe what Terraform manages and what it only reads, how references between them become a dependency graph that decides the order of every operation, and how the meta-arguments count, for_each, provider, depends_on and lifecycle change the way a resource is handled.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A Terraform configuration is a set of blocks, and two kinds do most of the work. A `resource` block describes an object that Terraform should create, keep up to date and eventually destroy: a server, a bucket, a DNS record, a file. A `data` block asks a provider about something that already exists, so that the answer can be used elsewhere. Terraform owns what a resource describes; it only reads what a data source returns.',
    },
    {
      kind: 'paragraph',
      text: 'A resource block has two labels and a body. The first label is the resource type, which a provider defines (`local_file` comes from the `local` provider). The second is a local name that you choose. Together they form the address of the resource, such as `local_file.motd`, and a type and name pair may be declared only once in a module. Inside the body you write arguments: the settings of the object. After the object exists it also has attributes, which include every argument plus values that only the provider can know, such as an ID. That is why a plan shows some values as `(known after apply)`.',
    },
    {
      kind: 'code',
      code: text(`resource "random_pet" "suffix" {
  length = 2
}

resource "local_file" "motd" {
  filename = "\${path.module}/motd.txt"
  content  = "Welcome to \${random_pet.suffix.id}\\n"
}`),
      caption:
        'Two resources. The file reads the `id` attribute of the pet name, so Terraform knows that the name has to exist first.',
    },
    {
      kind: 'paragraph',
      text: 'The expression `random_pet.suffix.id` is a reference, and a reference is also a statement about order: the file depends on the pet name. Terraform collects every such dependency into a graph and walks it. Objects that do not depend on each other are handled in parallel (up to ten operations at a time by default; the `-parallelism` option changes the limit), and an object waits until everything it depends on is done. The order of blocks in a file, and the split into files, mean nothing. When objects are destroyed the graph is walked backwards: whatever depends on something is removed before that thing.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  suffix[random_pet.suffix]
  port[random_integer.port]
  motd[local_file.motd]
  env[local_file.env]
  suffix --> motd
  suffix --> env
  port --> env`,
      caption:
        'A dependency graph with four resources. random_pet.suffix and random_integer.port depend on nothing and are created in parallel. local_file.motd waits for random_pet.suffix. local_file.env waits for both random_pet.suffix and random_integer.port. On destroy the arrows are followed backwards: the two files go first.',
    },
    {
      kind: 'paragraph',
      text: 'Besides the arguments of its type, every resource accepts meta-arguments, which belong to the Terraform language and not to a provider:',
    },
    {
      kind: 'list',
      items: [
        '`count`: create a number of instances, addressed by an index that starts at 0.',
        '`for_each`: create one instance for each element of a map or a set of strings, addressed by key.',
        '`provider`: use a specific provider configuration, such as one with an alias for another region.',
        '`depends_on`: declare a dependency that no reference expresses.',
        '`lifecycle`: change how Terraform plans updates, replacements and destruction for this resource.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Run the examples of this lesson with Terraform on your own machine. The `local` and `random` providers create only files and random values, so no cloud account is needed: write the blocks into `main.tf`, then run `terraform init`, `terraform plan` and `terraform apply`, change something, and read each plan before you approve it. Finish with `terraform destroy`.',
    },
  ],
  concepts: [
    {
      term: 'Data sources',
      text: 'A data block has the same shape as a resource block, but its arguments are search criteria and it changes nothing. It is referenced with a `data.` prefix: `data.local_file.release.content`. Terraform reads a data source while planning when all of its arguments are known. When an argument depends on something that does not exist yet, or the block depends on a resource that this plan will change, the read is postponed to the apply phase and the results appear in the plan as `(known after apply)`.',
    },
    {
      term: 'Addresses and references',
      text: 'Each kind of object has its own form of reference. A managed resource is `<type>.<name>`, a data source is `data.<type>.<name>`, an input variable is `var.<name>`, a local value is `local.<name>`, and an output of a child module is `module.<name>.<output>`. A module shows only its outputs: the resources inside it cannot be referenced from outside. The same addresses appear in plans and in commands such as `terraform state list`.',
    },
    {
      term: 'Implicit and explicit dependencies',
      text: 'A reference creates an implicit dependency, and that is the form to prefer, because Terraform then also knows which value matters. Sometimes one object needs another without reading anything from it: an application that expects a permission to be in place when it starts, for example. Then `depends_on = [<reference>, ...]` states the dependency explicitly. The list may only contain direct references to resources or modules, because Terraform needs it before it evaluates expressions. Use it as a last resort: it can make plans more conservative, with more values unknown until apply.',
    },
    {
      term: 'count',
      text: '`count = 3` turns a resource into a list of three instances: `random_pet.worker[0]` to `random_pet.worker[2]`. Inside the block, `count.index` is the number of the instance. The value must be known while planning. `count = var.enabled ? 1 : 0` is the usual way to create something only on a condition; with 0 the resource is an empty list. Use `count` for instances that are nearly identical.',
    },
    {
      term: 'for_each',
      text: '`for_each` takes a map or a set of strings (wrap a list in `toset`) and creates one instance per element. `each.key` is the map key or the set member, and `each.value` is the map value (for a set it equals the key). Instances are addressed by key, as in `local_file.note["build"]`, and the resource as a whole is a map of objects. Because an instance is tied to its key and not to a position, removing one element removes exactly one instance. A block cannot use both `count` and `for_each`, and the keys may not be sensitive or unknown until apply.',
    },
    {
      term: 'lifecycle',
      text: 'A nested `lifecycle` block holds four settings. `create_before_destroy = true` makes a replacement create the new object before it removes the old one (the default is the other way round). `prevent_destroy = true` makes Terraform refuse any plan that would destroy the object. `ignore_changes = [<attribute>, ...]` tells Terraform not to plan an update when the listed attributes differ, which suits values that another system manages; `all` ignores every attribute. `replace_triggered_by = [<resource or attribute>, ...]` replaces the resource when the referenced resource changes. All of them take literal values only, not variables.',
    },
    {
      term: 'The provider meta-argument',
      text: 'By default a resource uses the default configuration of the provider named by the first word of its type: `aws_instance` uses `provider "aws"`. When the same provider is configured more than once, each extra configuration has an `alias`, and a resource selects it with `provider = aws.backup`, written as a reference without quotation marks.',
    },
  ],
  examples: [
    {
      title: 'Watching the dependency order',
      goal: 'See that Terraform orders operations by references and runs independent resources at the same time.',
      code: text(`resource "local_file" "env" {
  filename = "\${path.module}/app.env"
  content  = "NAME=\${random_pet.suffix.id}\\nPORT=\${random_integer.port.result}\\n"
}

resource "random_integer" "port" {
  min = 3000
  max = 3999
}

resource "random_pet" "suffix" {}

$ terraform apply -auto-approve
random_pet.suffix: Creating...
random_integer.port: Creating...
random_pet.suffix: Creation complete after 0s [id=fit-walrus]
random_integer.port: Creation complete after 0s [id=3417]
local_file.env: Creating...
local_file.env: Creation complete after 0s [id=5d3f0c1c8a...]`),
      steps: [
        'The file is written first in the configuration but created last, because it refers to attributes of the other two resources.',
        'The two random resources depend on nothing, so both start at once. Which of the two lines is printed first can differ from run to run.',
        'Run `terraform destroy` and read the output: the file is destroyed first, then the two values it depended on.',
        'Add a third `local_file` that refers to nothing. It is created alongside the random values, not after the first file.',
      ],
    },
    {
      title: 'One block, several instances',
      goal: 'Compare how count and for_each name their instances.',
      code: text(`resource "random_pet" "worker" {
  count  = 2
  prefix = "worker-\${count.index}"
}

resource "local_file" "note" {
  for_each = {
    build  = "compile and test"
    deploy = "copy to the server"
  }

  filename = "\${path.module}/\${each.key}.txt"
  content  = each.value
}

$ terraform state list
local_file.note["build"]
local_file.note["deploy"]
random_pet.worker[0]
random_pet.worker[1]`),
      steps: [
        '`random_pet.worker` is a list. `random_pet.worker[1].id` is one name, and `random_pet.worker[*].id` is a list of both.',
        '`local_file.note` is a map. `local_file.note["deploy"].filename` is one attribute; to collect all of them write `[for n in local_file.note : n.filename]`, because the splat operator does not work on a map.',
        'Remove the `build` line and plan: only `local_file.note["build"]` is destroyed.',
        'Now imagine the same two files made with `count` over a list. Removing the first element would move `deploy` to index 0, so Terraform would plan to change instance 0 and destroy instance 1. Prefer `for_each` whenever the instances have names.',
      ],
    },
    {
      title: 'Reading with a data source, and a hidden dependency',
      goal: 'Use a file that another process wrote, and make a resource wait for something it does not reference.',
      code: text(`data "local_file" "release" {
  filename = "\${path.module}/RELEASE"
}

resource "local_file" "banner" {
  filename = "\${path.module}/banner.txt"
  content  = "Running release \${data.local_file.release.content}"
}

resource "terraform_data" "warm_cache" {
  depends_on = [local_file.banner]

  provisioner "local-exec" {
    command = "echo cache warmed"
  }
}`),
      steps: [
        'The file `RELEASE` must already exist: the data source reads it and fails if it is missing. Terraform never creates or deletes that file.',
        'The argument of the data source is a known path, so it is read during `terraform plan`, and the plan already shows the complete content of the banner.',
        '`terraform_data.warm_cache` uses no attribute of the banner, so without `depends_on` Terraform would be free to run it at the same time. The explicit dependency makes it wait.',
        'If the command printed the banner by reading `local_file.banner.content` through an expression, the reference alone would order the two and `depends_on` would be unnecessary.',
      ],
    },
    {
      title: 'Changing how a replacement happens',
      goal: 'Read a lifecycle block and predict what Terraform will and will not plan.',
      code: text(`resource "random_pet" "release" {
  keepers = {
    version = var.app_version
  }

  lifecycle {
    create_before_destroy = true
  }
}

resource "local_file" "audit_log" {
  filename = "\${path.module}/audit.log"
  content  = "created by terraform\\n"

  lifecycle {
    prevent_destroy = true
    ignore_changes  = [content]
  }
}`),
      steps: [
        'A new `app_version` forces `random_pet.release` to be replaced. With `create_before_destroy` the plan marks it `+/-` and creates the new name before deleting the old one; without it the mark is `-/+` and the old one goes first.',
        'A later edit of `content` in the configuration produces no update for the log file, because `content` is listed in `ignore_changes`. The value was still used when the file was first created.',
        '`terraform destroy` now fails with an error that names `local_file.audit_log`, and nothing is destroyed until the setting is removed.',
        'Deleting the whole `local_file.audit_log` block is different: the setting disappears with the block, and the next apply destroys the file.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Arranging blocks to control the order',
      text: 'Terraform is declarative: it reads every `.tf` file of the directory, builds the graph from references and `depends_on`, and ignores where a block is written. If something is created too early, the fix is a reference or, when there is nothing to reference, `depends_on`. Moving a block or renaming a file changes nothing.',
    },
    {
      title: 'Expecting a data block to create or protect something',
      text: 'A data source finds an existing object and fails if there is none; it never creates one. Nor does Terraform manage what it finds: `terraform destroy` leaves it alone. If the object should be created and owned by this configuration, it needs a `resource` block (or an import of the existing object into one).',
    },
    {
      title: 'Using count for a list of named things',
      text: 'With `count = length(var.names)`, each instance is known by its position. Taking a name out of the middle shifts every later position, and Terraform plans changes to instances that nobody meant to touch. Use `for_each = toset(var.names)` so that each instance keeps its own key.',
      wrong: text(`resource "local_file" "page" {
  count    = length(var.pages)
  filename = "\${var.pages[count.index]}.html"
  content  = "<h1>\${var.pages[count.index]}</h1>"
}`),
      right: text(`resource "local_file" "page" {
  for_each = toset(var.pages)
  filename = "\${each.key}.html"
  content  = "<h1>\${each.key}</h1>"
}`),
    },
    {
      title: 'Forgetting the index of a counted resource',
      text: 'Once a block has `count` or `for_each`, its plain address is a collection. `random_pet.worker.id` is an error; write `random_pet.worker[0].id` for one instance or `random_pet.worker[*].id` for all. This also applies when `count` is 1, and with `count = 0` there is no element 0 to read.',
    },
    {
      title: 'Treating prevent_destroy as a lock on the real object',
      text: 'The setting is an instruction to Terraform, read from the configuration at plan time. It does not stop anyone from deleting the object in a console, and it stops protecting the moment its block is removed from the configuration. For real protection, also use the deletion protection that the platform itself offers.',
    },
  ],
  docs: [
    doc('Resources', 'https://developer.hashicorp.com/terraform/language/v1.12.x/resources'),
    doc('Data sources', 'https://developer.hashicorp.com/terraform/language/v1.12.x/data-sources'),
    doc(
      'References to named values',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/expressions/references',
    ),
    doc(
      'Resource addressing',
      'https://developer.hashicorp.com/terraform/cli/v1.12.x/state/resource-addressing',
    ),
    doc(
      'The depends_on meta-argument',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/meta-arguments/depends_on',
    ),
    doc(
      'The for_each meta-argument',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/meta-arguments/for_each',
    ),
    doc(
      'The lifecycle meta-argument',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/meta-arguments/lifecycle',
    ),
    doc('Dependency graph', 'https://developer.hashicorp.com/terraform/internals/v1.12.x/graph'),
  ],
};

const variablesOutputsLesson: LessonSource = {
  skillId: 'tf-variables-outputs',
  version: 1,
  versions: VERSIONS,
  summary:
    'How values enter a Terraform module through input variables, get a name inside it as local values and leave it as outputs, which of several sources decides the value of a variable, and how the type system describes strings, numbers, bools, collections and structures.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A configuration with every value written into it can describe exactly one environment. To reuse it, the parts that differ are turned into parameters. Terraform has three kinds of named values for this, and it helps to think of a module as a function: input variables are its parameters, local values are its internal variables, and output values are what it returns.',
    },
    {
      kind: 'list',
      items: [
        'An input variable is declared with a `variable` block and read as `var.<name>`. Its value comes from outside the module.',
        'A local value is declared in a `locals` block and read as `local.<name>` (singular). It names an expression so that it is written once.',
        'An output value is declared with an `output` block. In the root module it is printed after `terraform apply`; in a child module it is what the caller can read, as `module.<name>.<output>`.',
      ],
    },
    {
      kind: 'code',
      code: text(`variable "service" {
  type        = string
  description = "Short name of the service"
}

variable "instances" {
  type    = number
  default = 1
}

locals {
  full_name = "\${var.service}-\${terraform.workspace}"
}

output "full_name" {
  description = "Name used for every resource of the service"
  value       = local.full_name
}`),
      caption:
        'A required variable, an optional variable with a default, a local value built from them, and an output.',
    },
    {
      kind: 'paragraph',
      text: 'A variable without a `default` is required. In the root module its value can come from several places, and when more than one place provides it, the one with the highest precedence wins. From lowest to highest: the `default`; an environment variable named `TF_VAR_` plus the variable name; the file `terraform.tfvars`; the file `terraform.tfvars.json`; files ending in `.auto.tfvars` or `.auto.tfvars.json`, in lexical order of their names; and finally `-var` and `-var-file` options on the command line, in the order in which they are written. If nothing provides a value, an interactive run asks for it.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  d[default in the variable block]
  e[TF_VAR_name in the environment]
  t[terraform.tfvars]
  j[terraform.tfvars.json]
  a[auto.tfvars files in lexical order]
  c[-var and -var-file in the order given]
  d --> e --> t --> j --> a --> c`,
      caption:
        'Sources of a variable value from lowest to highest precedence: the default in the variable block, a TF_VAR_ environment variable, terraform.tfvars, terraform.tfvars.json, files ending in .auto.tfvars in lexical order, and -var and -var-file options on the command line in the order given. A source further to the right overrides those to its left.',
    },
    {
      kind: 'paragraph',
      text: 'Every value has a type. The primitive types are `string`, `number` and `bool`. Collection types hold many values of one type: `list(...)` is ordered, `set(...)` is unordered and has no duplicates, `map(...)` is keyed by strings. Structural types combine values of different types: `object({...})` has named attributes, and `tuple([...])` has a fixed number of positions. A type constraint on a variable documents what the module expects and lets Terraform reject, or convert, what does not fit.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Try this on your own machine with Terraform installed: nothing here needs a cloud account. Put the blocks in a directory, run `terraform init`, then set one variable in several ways at once (a default, `TF_VAR_...`, `terraform.tfvars`, `-var`) and check with `terraform console` or an output which one wins. Seeing the precedence once is worth more than memorizing it.',
    },
  ],
  concepts: [
    {
      term: 'Arguments of a variable block',
      text: '`type` is the type constraint; without it any type is accepted. `default` makes the variable optional and must be a literal value: it cannot refer to another variable or resource. `description` documents the variable and is shown when Terraform asks for a value. `sensitive = true` hides the value in plan and apply output (it is still stored in state). `nullable` is `true` unless you set it, which means a caller may pass `null` on purpose and that `null` replaces the default; `nullable = false` forbids a null value. A `validation` block can add a rule of your own.',
    },
    {
      term: 'Variable files and undeclared names',
      text: 'A variable file contains plain assignments such as `instances = 3`. Only `terraform.tfvars` and `*.auto.tfvars` (and their `.json` forms) are loaded automatically; any other file has to be named with `-var-file`. Every variable must be declared: `-var` with an undeclared name is an error, an undeclared name in a variable file is a warning, and a `TF_VAR_` environment variable that matches no declaration is ignored.',
    },
    {
      term: 'Local values',
      text: 'A local value can use anything in the module: variables, resource attributes, data sources, functions and other local values. It cannot be set from outside, and it is invisible to other modules, including child modules, unless it is passed to them as an argument. Use one when an expression is repeated or deserves a name; too many of them hide where values come from.',
    },
    {
      term: 'Output values',
      text: 'An output has a required `value` and optional `description`, `sensitive` and `depends_on` arguments. Terraform stores outputs in state, which is how `terraform output` can print them later and how other configurations can read them. An output marked sensitive is shown as a placeholder in listings. An output cannot be referenced inside its own module: it is the interface towards the caller, and a module hides everything else.',
    },
    {
      term: 'Automatic conversion',
      text: 'Terraform converts a value to the required type when that is possible. Between primitives, `"42"` becomes 42 and `"true"` becomes `true`, and the other way round; a string that is not a number or not exactly `true` or `false` is rejected. In a collection, every element is converted to the element type. A list given where a set is expected loses its order and its duplicates, and a set cannot be indexed. A tuple must have exactly the declared number of elements.',
    },
    {
      term: 'Objects, maps and optional attributes',
      text: 'Choose `map(<type>)` when the keys are free and all values have one type, such as tags. Choose `object({...})` when the attribute names are fixed and the types differ. A value given for an object type must have every attribute, except those declared as `optional(<type>)` or `optional(<type>, <default>)`: a missing optional attribute becomes the default, or `null` when there is none. Attributes that the type does not mention are dropped during conversion.',
    },
    {
      term: 'Reading complex values',
      text: 'Elements of a list or tuple are read by position from 0: `var.cidrs[0]`. Elements of a map are read by key: `var.sizes["small"]`. Attributes of an object are read with a dot or with brackets: `var.site.domain` or `var.site["domain"]`. These combine for nested values, such as `var.sites["blog"].aliases[0]`.',
    },
    {
      term: 'null and any',
      text: '`null` means "no value". Assigning it to a resource argument has the same effect as leaving the argument out, which lets a variable with `default = null` make an argument optional. `any` is not a type but a placeholder that lets Terraform work out the type from the value; reserve it for data that the module only passes through.',
    },
  ],
  examples: [
    {
      title: 'One variable, four sources',
      goal: 'Predict the value of a variable when several sources set it.',
      code: text(`# variables.tf
variable "tier" {
  type    = string
  default = "bronze"
}

output "tier" {
  value = var.tier
}

# terraform.tfvars
tier = "silver"

# zz.auto.tfvars
tier = "gold"

$ export TF_VAR_tier=copper
$ terraform apply -auto-approve
...
Outputs:

tier = "gold"
$ terraform apply -auto-approve -var="tier=platinum"
...
Outputs:

tier = "platinum"`),
      steps: [
        'Four sources provide `tier` in the first run: the default, the environment, `terraform.tfvars` and an `.auto.tfvars` file.',
        'The environment variable overrides the default, `terraform.tfvars` overrides the environment, and the `.auto.tfvars` file overrides `terraform.tfvars`. The result is `gold`.',
        'In the second run the command line is added, and it is stronger than every file, so the result is `platinum`.',
        'A file called `gold.tfvars` (without `.auto`) would have been ignored in both runs unless it was passed with `-var-file="gold.tfvars"`.',
      ],
    },
    {
      title: 'Describing a structure',
      goal: 'Write a type for a set of websites, each with required and optional settings.',
      code: text(`variable "sites" {
  type = map(object({
    domain  = string
    aliases = optional(list(string), [])
    https   = optional(bool, true)
    owner   = optional(string)
  }))
}

# terraform.tfvars
sites = {
  blog = {
    domain = "blog.example.org"
  }
  shop = {
    domain  = "shop.example.org"
    aliases = ["store.example.org"]
    https   = false
    theme   = "dark"
  }
}`),
      steps: [
        'The outer type is a map, because the site names (`blog`, `shop`) are chosen freely by the caller. The inner type is an object, because each site has the same named settings with different types.',
        '`var.sites["blog"]` gets the defaults for what it leaves out: `aliases` is an empty list, `https` is `true`, and `owner`, which has no default, is `null`.',
        '`theme` is not part of the object type, so it is discarded without an error. `var.sites["shop"].theme` does not exist.',
        'The map can go straight into `for_each`. Inside that block `each.key` is the site name and `each.value.domain` its domain.',
      ],
    },
    {
      title: 'Conversions in the console',
      goal: 'Check what Terraform does to values that do not have the declared type.',
      code: text(`variable "retries" {
  type    = number
  default = "3"
}

variable "regions" {
  type    = set(string)
  default = ["north", "south", "north"]
}

variable "limits" {
  type    = map(number)
  default = { cpu = "2", memory = 512 }
}

$ terraform console
> var.retries + 1
4
> length(var.regions)
2
> var.limits["cpu"] * 2
4`),
      steps: [
        'The default of `retries` is written as a string, but the variable is a number, so arithmetic works.',
        'The list given for `regions` is converted to a set, which keeps one `north`. `var.regions[0]` would be an error, because a set has no positions.',
        'Every value of `map(number)` is converted to a number, so `"2"` can be multiplied.',
        'Change a default to something that cannot be converted, for example `retries` to `"three"`, and run `terraform validate` to read the error.',
      ],
    },
    {
      title: 'Passing a value out of a module',
      goal: 'Make an attribute of a resource inside a child module available to the root module and to the user.',
      code: text(`# modules/greeting/main.tf
variable "name" {
  type = string
}

resource "local_file" "hello" {
  filename = "\${path.root}/hello-\${var.name}.txt"
  content  = "Hello, \${var.name}!"
}

output "path" {
  value = local_file.hello.filename
}

# main.tf (root module)
module "greeting" {
  source = "./modules/greeting"
  name   = "team"
}

output "greeting_path" {
  description = "Where the greeting was written"
  value       = module.greeting.path
}`),
      steps: [
        'The root module passes `name` as an argument of the `module` block. Inside the child it is `var.name`; the child cannot see the variables or local values of the root.',
        'The root module cannot write `module.greeting.local_file.hello.filename`. The child decides what to expose, here with the output `path`.',
        'The root output `greeting_path` passes the value on to the user: it is listed after `terraform apply` and printed by `terraform output greeting_path`.',
        'Both outputs are stored in state, so the listing is available later without applying again.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting the environment to override a variable file',
      text: 'Many tools let environment variables win over files. Terraform does the opposite: `TF_VAR_` variables are the weakest source after the default, and `terraform.tfvars` overrides them. When a value "will not change", look for a variable file in the directory, and use `-var` when a single run needs a different value.',
    },
    {
      title: 'Naming a variable file freely and expecting it to load',
      text: 'Terraform only picks up `terraform.tfvars`, `terraform.tfvars.json`, `*.auto.tfvars` and `*.auto.tfvars.json`. A file such as `dev.tfvars` is a perfectly good variable file, but it is read only with `-var-file="dev.tfvars"`. This is also what makes one file per environment practical: nothing is loaded by accident.',
    },
    {
      title: 'Writing an expression as a default',
      text: 'The default of a variable must be a literal value. To derive one value from another, keep the variable simple and compute the result in a local value.',
      wrong: text(`variable "log_name" {
  type    = string
  default = "\${var.service}-logs"
}`),
      right: text(`variable "log_name" {
  type    = string
  default = null
}

locals {
  log_name = coalesce(var.log_name, "\${var.service}-logs")
}`),
    },
    {
      title: 'Using locals as the prefix',
      text: 'The block is called `locals` because it can declare several values, but each value is read as `local.<name>`. The same pattern applies to variables: the block is `variable`, the reference is `var.<name>`. Outputs have no reference form inside their own module at all.',
    },
    {
      title: 'Treating a map and an object as the same thing',
      text: 'Both are written with braces, but they behave differently. All values of a map are converted to one type, so `{ port = 8080, name = "api" }` given to `map(string)` contains the string `"8080"`. An object keeps a type per attribute and insists on the declared attribute names. Decide by asking whether the keys are data (a map) or part of the design (an object).',
    },
  ],
  docs: [
    doc(
      'Input variables',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/values/variables',
    ),
    doc(
      'The variable block',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/block/variable',
    ),
    doc('Local values', 'https://developer.hashicorp.com/terraform/language/v1.12.x/values/locals'),
    doc(
      'The output block',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/block/output',
    ),
    doc(
      'Type constraints',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/expressions/type-constraints',
    ),
    doc(
      'Tutorial: customize configuration with variables',
      'https://developer.hashicorp.com/terraform/tutorials/configuration-language/variables',
    ),
  ],
};

const expressionsLesson: LessonSource = {
  skillId: 'tf-expressions',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to compute values in Terraform with operators, conditionals, for and splat expressions, string templates and built-in functions, how to generate repeated nested blocks with dynamic blocks, and how to make a configuration check its own inputs and results with validations, preconditions, postconditions and check blocks.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Wherever a Terraform argument takes a value, it takes an expression. A literal such as `"t3.micro"` is the simplest one, and a reference such as `var.size` is the next. Expressions let one configuration adapt to its inputs: choose a value on a condition, transform a list, build a name, or read a file. The language has no statements and no loops in the usual sense; everything is an expression that produces a value.',
    },
    {
      kind: 'list',
      items: [
        'Operators: arithmetic (`+ - * / %`), comparison (`< <= > >=`), equality (`== !=`) and logic (`&& || !`). Multiplication binds tighter than addition, and `==` is true only for the same type and value, so `"1" == 1` is false.',
        'Conditional: `condition ? value_if_true : value_if_false`. Both results must have the same type; if they differ Terraform converts them to a common one.',
        '`for` expression: builds a list with `[for x in xs : f(x)]` or a map with `{for k, v in m : k => f(v)}`. An `if` at the end filters.',
        'Splat: `xs[*].name` is short for `[for x in xs : x.name]`. It works on lists, sets and tuples, not on maps.',
        'String template: `"${...}"` inserts a value, and `%{ if ... }`, `%{ else }`, `%{ endif }`, `%{ for ... }`, `%{ endfor }` control the text.',
        'Function call: `name(arguments)`. Terraform has many built-in functions and no way to write your own in configuration.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'The fastest way to learn what an expression does is `terraform console`: an interactive prompt that evaluates whatever you type, with the variables and state of the current directory available. It changes no infrastructure. Leave it with `exit`.',
    },
    {
      kind: 'code',
      code: text(`$ terraform console
> 10 - 2 * 3
4
> length("terraform")
9
> 3 > 2 ? "yes" : "no"
"yes"
> exit`),
      caption:
        'A console session. Each line after the prompt is an expression, and the next line is its value.',
    },
    {
      kind: 'paragraph',
      text: 'Expressions also let a configuration defend itself. A custom condition is an expression that must be true, with an error message for when it is not. There are four places to put one, and they differ in when Terraform evaluates them and in what a failure does.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  v[variable validation]
  p[precondition]
  c[create or change the object]
  q[postcondition]
  k[check block]
  v -->|before the plan| p
  p -->|before the object| c
  c --> q
  q -->|end of plan or apply| k`,
      caption:
        'The order in which custom conditions are evaluated. Variable validations run first, before a plan is made. A precondition runs before its object is created or changed. A postcondition runs after its object has been created, changed or read. Check blocks run last, at the end of a plan or apply. The first three stop the operation with an error when they fail; a failed check block only produces a warning.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Type the expressions of this lesson into `terraform console` on your own machine, and change them until a result surprises you. An empty directory is enough for functions and operators, and the `local` and `random` providers let you apply every example here without a cloud account.',
    },
  ],
  concepts: [
    {
      term: 'for expressions in detail',
      text: 'With two names, a `for` over a list gives the index and the element (`for i, v in list`), and over a map the key and the value (`for k, v in map`). A map is visited in the lexical order of its keys, whatever order it was written in. In the map form the key must be unique, unless three dots follow the value (`k => v...`), which groups all values with the same key into a list.',
    },
    {
      term: 'Functions for collections and strings',
      text: '`length` counts elements or characters. `concat` joins lists, `merge` joins maps (a later argument wins for a repeated key), `keys` and `values` take a map apart, and `contains(list, value)` answers true or false. `lookup(map, key, default)` reads a key with a fallback. `element(list, index)` reads a position and wraps around past the end, unlike `list[index]`. `toset`, `tolist` and `tomap` convert between types. For strings there are `join`, `split`, `upper`, `lower` and `format("%s-%03d", name, number)`.',
    },
    {
      term: 'Functions for files, encodings and networks',
      text: '`file(path)` returns the content of a file as it is. `templatefile(path, vars)` renders the file as a template, replacing `${name}` with the values of the object in its second argument; a `.tftpl` extension is the convention. Both need a file that exists before Terraform runs. `jsonencode` and `jsondecode` convert between Terraform values and JSON text, which is safer than writing JSON by hand in a heredoc. `cidrsubnet(prefix, newbits, netnum)` computes a subnet address inside a network.',
    },
    {
      term: 'Handling missing data: coalesce, try and can',
      text: '`coalesce(a, b, ...)` returns the first argument that is neither `null` nor an empty string. `try(a, b, ...)` returns the first argument that can be evaluated without an error, which suits data whose shape is not known in advance, such as decoded JSON. `can(expression)` returns `true` or `false` for the same question and is mostly used in conditions. Neither hides a mistake that Terraform can see without evaluating, such as a reference to something undeclared.',
    },
    {
      term: 'Where functions come from',
      text: 'Built-in functions are part of Terraform and are called by their plain name. A provider can also supply functions, called as `provider::<local name>::<function>`, where the local name is the one in `required_providers`. You cannot define a function in configuration; name an expression with a local value, or package configuration in a module, to reuse it.',
    },
    {
      term: 'Heredocs',
      text: 'A multi-line string starts with `<<EOT` and ends with a line containing only `EOT` (any identifier works). With `<<-EOT` the text may be indented along with the surrounding code: Terraform removes the indentation that all lines share. Interpolation and directives work inside a heredoc, and a `~` inside a sequence, as in `%{ endfor ~}`, strips the whitespace next to it.',
    },
    {
      term: 'Dynamic blocks',
      text: 'Some resources contain nested blocks that may be repeated, and a `for` expression cannot produce blocks. A `dynamic "<block type>"` block does: it generates one nested block per element of its `for_each`, with the body given in `content`. The current element is available under the name of the block type, as `<name>.key` and `<name>.value`; the `iterator` argument chooses another name. Its `for_each` accepts any collection. It cannot generate meta-argument blocks such as `lifecycle`.',
    },
    {
      term: 'The four custom conditions',
      text: 'A `validation` block inside a `variable` checks an input before anything is planned. A `precondition` inside the `lifecycle` block of a resource or data source (or directly inside an output) states an assumption, and a `postcondition` states a guarantee about the result; in a postcondition, `self` is the object itself. A top-level `check` block holds one or more `assert` blocks, may contain its own data source, and reports a failure as a warning without blocking. Each condition has a `condition` and an `error_message`.',
    },
  ],
  examples: [
    {
      title: 'Transforming collections',
      goal: 'Derive several values from one map of people with for expressions and functions.',
      code: text(`locals {
  staff = {
    mira  = { team = "web", on_call = true }
    otto  = { team = "data", on_call = false }
    pilar = { team = "web", on_call = false }
  }

  names    = keys(local.staff)
  on_call  = [for name, p in local.staff : name if p.on_call]
  teams    = { for name, p in local.staff : name => upper(p.team) }
  by_team  = { for name, p in local.staff : p.team => name... }
  greeting = "On call: \${join(", ", local.on_call)}"
}

# names    => ["mira", "otto", "pilar"]
# on_call  => ["mira"]
# teams    => { mira = "WEB", otto = "DATA", pilar = "WEB" }
# by_team  => { data = ["otto"], web = ["mira", "pilar"] }
# greeting => "On call: mira"`),
      steps: [
        '`keys` returns the keys in lexical order. A `for` over the same map visits its elements in that order too.',
        'Square brackets make `on_call` a list, and the `if` clause keeps only the people whose `on_call` attribute is true.',
        'Braces with `=>` make `teams` a map with the same keys and transformed values.',
        'Two people share the team `web`, so `by_team` needs the three dots: they collect the names per team. Without them Terraform reports a duplicate key.',
        'Type `local.by_team` into `terraform console` in the directory of this file to see the values for yourself.',
      ],
    },
    {
      title: 'A template for a configuration file',
      goal: 'Render a text file from a template with a loop and a condition.',
      code: text(`# hosts.tftpl
%{ for name, address in hosts ~}
\${address} \${name}%{ if name == primary } # primary%{ endif }
%{ endfor ~}

# main.tf
resource "local_file" "hosts" {
  filename = "\${path.module}/hosts.txt"
  content = templatefile("\${path.module}/hosts.tftpl", {
    primary = "db1"
    hosts = {
      db1 = "10.8.0.11"
      db2 = "10.8.0.12"
    }
  })
}

# hosts.txt after terraform apply
10.8.0.11 db1 # primary
10.8.0.12 db2`),
      steps: [
        'Inside the template, the keys of the object are plain names: `hosts` and `primary`, not `var.hosts`.',
        'The `%{ for }` directive repeats the line between it and `%{ endfor }` for each element of the map, and `${...}` inserts the values.',
        'The `%{ if }` directive adds the comment only for the host whose name equals `primary`.',
        'The `~` before each closing brace removes the line break after the directive; without it the output would contain empty lines.',
        '`file("${path.module}/hosts.tftpl")` would have returned the template text unchanged, directives included.',
      ],
    },
    {
      title: 'Generating nested blocks',
      goal: 'Create one nested block per element of a variable instead of copying the block.',
      code: text(`variable "volumes" {
  type = map(object({
    size = number
    type = optional(string, "gp3")
  }))
  default = {
    "/dev/sdf" = { size = 50 }
    "/dev/sdg" = { size = 200, type = "st1" }
  }
}

resource "aws_instance" "store" {
  ami           = "ami-0123456789abcdef0"
  instance_type = "t3.small"

  dynamic "ebs_block_device" {
    for_each = var.volumes
    iterator = vol

    content {
      device_name = vol.key
      volume_size = vol.value.size
      volume_type = vol.value.type
    }
  }
}`),
      steps: [
        'The label `"ebs_block_device"` is the type of nested block to generate. With two elements in the map, the instance gets two such blocks.',
        '`iterator = vol` names the current element. Without that line it would be called `ebs_block_device`, and the references would be `ebs_block_device.key` and `ebs_block_device.value`.',
        'For a map, `.key` is the map key and `.value` the object; for a list, `.key` would be the position.',
        'An empty map generates no block at all, which makes a nested block optional: `for_each = var.enabled ? [1] : []` is a common idiom.',
        'This example needs an AWS account to apply, so only read it, or run `terraform validate` after `terraform init`.',
      ],
    },
    {
      title: 'A configuration that checks itself',
      goal: 'Reject a bad input early, verify a result, and report a health problem without blocking.',
      code: text(`variable "lines" {
  type = number

  validation {
    condition     = var.lines > 0 && var.lines <= 20
    error_message = "Choose between 1 and 20 lines."
  }
}

resource "local_file" "report" {
  filename = "\${path.module}/report.txt"
  content  = join("\\n", [for i in range(var.lines) : "line \${i + 1}"])

  lifecycle {
    postcondition {
      condition     = length(self.content) < 500
      error_message = "The report must stay under 500 characters."
    }
  }
}

check "report_is_short" {
  assert {
    condition     = var.lines <= 10
    error_message = "Reports longer than 10 lines are rarely read."
  }
}`),
      steps: [
        '`terraform plan -var="lines=0"` fails at once with the first message. No plan is produced, because variable validations run before planning.',
        '`terraform apply -var="lines=15"` succeeds, and ends with a warning that contains the message of the check block. The file is written anyway.',
        'The postcondition uses `self` to inspect the file resource it belongs to. If it failed, Terraform would stop with an error and would not continue to resources that depend on the file, but it would not delete the file either.',
        'To require something of another object before a resource is created, such as a property of a data source, use a `precondition` in the `lifecycle` block of the resource that makes the assumption.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Using a splat on a for_each resource',
      text: 'A resource with `for_each` is a map of instances, and `[*]` only goes through lists, sets and tuples. Write `[for q in aws_sqs_queue.jobs : q.arn]`, or take the values first with `values(aws_sqs_queue.jobs)[*].arn`. For a resource with `count`, which is a list, the splat works directly.',
    },
    {
      title: 'Expecting try to forgive a typing mistake',
      text: '`try(local.confg.port, 8080)` does not return 8080 when `confg` is not declared. A reference to an object that does not exist is an error that Terraform finds before it evaluates anything, and `try` only catches errors that depend on the data. Keep `try` for attribute lookups in values of unknown shape.',
    },
    {
      title: 'Choosing a check block for a rule that must hold',
      text: 'A failed `check` assertion is a warning: the plan or apply carries on and completes. That is right for observations about running infrastructure, such as "the endpoint answers", and wrong for rules such as "never use this image". A rule that has to stop the run belongs in a variable validation, a precondition or a postcondition.',
    },
    {
      title: 'Building JSON by hand',
      text: 'A heredoc with braces, quotes and interpolations is easy to get subtly wrong, and Terraform will not notice. Build the value as a Terraform object and let `jsonencode` produce the text; the quoting and escaping are then always correct.',
      wrong: text(`locals {
  policy = <<-EOT
    {"service": "\${var.service}", "ports": [\${join(",", var.ports)}]}
  EOT
}`),
      right: text(`locals {
  policy = jsonencode({
    service = var.service
    ports   = var.ports
  })
}`),
    },
    {
      title: 'Reaching for dynamic blocks everywhere',
      text: 'A `dynamic` block is harder to read than the blocks it replaces, because the reader has to evaluate it in their head. Use one when the number of nested blocks really depends on input, typically inside a reusable module. When a resource always has the same two blocks, write the two blocks.',
    },
  ],
  docs: [
    doc(
      'Built-in functions',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/functions',
    ),
    doc(
      'for expressions',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/expressions/for',
    ),
    doc(
      'Splat expressions',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/expressions/splat',
    ),
    doc(
      'Strings and templates',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/expressions/strings',
    ),
    doc(
      'Dynamic blocks',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/expressions/dynamic-blocks',
    ),
    doc(
      'Validate your configuration',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/validate',
    ),
    doc(
      'The terraform console command',
      'https://developer.hashicorp.com/terraform/cli/v1.12.x/commands/console',
    ),
  ],
};

const sensitiveDataLesson: LessonSource = {
  skillId: 'tf-sensitive-data',
  version: 1,
  versions: VERSIONS,
  summary:
    'Where secrets can leak in a Terraform workflow (configuration, version control, CLI output, plan files and state), what marking a value sensitive does and does not protect, how ephemeral values and write-only arguments keep a secret out of state, how to protect the state itself, and how Vault supplies secrets and short-lived credentials.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Terraform needs secrets to do its work: credentials for the platforms it manages, and passwords, keys and tokens that it sets on the resources it creates. A secret can leak in five places, and good practice is a matter of closing them one at a time: the configuration files, the version control system that stores them, the output that Terraform prints, saved plan files, and the state.',
    },
    {
      kind: 'paragraph',
      text: 'The first rule is that a secret is never written in a `.tf` file. A literal password in configuration ends up in the repository, in every clone and in the history for good. Declare a variable and supply the value at run time: from an environment variable (`TF_VAR_<name>`), from a variable file that is not committed, from the variable store of a pipeline, or from a secrets manager. Keep `*.tfstate`, `*.tfstate.*` and variable files that hold secrets in `.gitignore`.',
    },
    {
      kind: 'paragraph',
      text: 'The second rule concerns what is printed. A variable or an output with `sensitive = true` is redacted: plans show `(sensitive value)` and output listings show `<sensitive>`. The marking travels with the value, so anything computed from a sensitive value is sensitive as well. But the marking protects the screen and the log only. Terraform must remember the attributes of every resource in order to compare them on the next run, so the real value is written to the state, and to a saved plan file, in plain text.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  src[Secret from the environment or Vault]
  run[Terraform run]
  out[CLI output]
  plan[Saved plan file]
  state[State]
  api[Provider and its API]
  src --> run
  run -->|redacted when sensitive| out
  run -->|omitted only when ephemeral| plan
  run -->|omitted only when ephemeral| state
  run --> api`,
      caption:
        'Where a secret travels. It enters a Terraform run from the environment or from Vault. From the run it reaches the CLI output, where it is redacted if it is marked sensitive; a saved plan file and the state, where it is stored in plain text unless the value is ephemeral; and the provider, which sends it to the API of the platform.',
    },
    {
      kind: 'paragraph',
      text: 'Two conclusions follow. State must be treated as a secret: keep it in a remote backend that encrypts it at rest and in transit, restrict who can read it, and never commit it. And for secrets that should not be stored at all, Terraform has ephemeral values (since version 1.10) and write-only arguments (since 1.11): values that exist during one operation and are left out of both state and plan files.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Do the first worked example on your own machine: it uses only the `local` provider, so Terraform is all you need. Seeing your "secret" in `terraform.tfstate` after the plan carefully hid it is the quickest way to understand what `sensitive` means. Delete the directory afterwards.',
    },
  ],
  concepts: [
    {
      term: 'sensitive on variables and outputs',
      text: '`sensitive = true` on a variable redacts it, and everything derived from it, in plan and apply output. An output whose value contains something sensitive must itself be declared `sensitive = true`; otherwise Terraform stops with an error instead of printing a secret by accident. Providers also mark some attributes, such as passwords, as sensitive on their own. A sensitive value cannot be used for `for_each`, because the keys become part of resource addresses.',
    },
    {
      term: 'What sensitive does not hide',
      text: 'The state and saved plans contain the value. `terraform output <name>`, `terraform output -json` and `terraform output -raw <name>` print it in plain text, because their purpose is to hand values to scripts; only the listing of all outputs shows a placeholder. The function `nonsensitive(value)` removes the marking, for the rare case where a derived value, such as a hash, is safe to show. It is the author who vouches for that.',
    },
    {
      term: 'Protecting state',
      text: 'With the default local backend, `terraform.tfstate` is a readable JSON file next to the configuration. For anything shared, store state remotely, in a backend that encrypts at rest, uses TLS in transit and has access control and audit logs. HCP Terraform does this by default; an object storage backend can do it when encryption is switched on and access to the bucket is limited. The same care applies to files written by `terraform plan -out`.',
    },
    {
      term: 'Ephemeral variables and outputs',
      text: 'A variable with `ephemeral = true` is left out of state and plan files. In exchange it may only be used where nothing is saved: in a `provider` block, in a write-only argument, in an `ephemeral` block, in local values, and in other ephemeral variables or ephemeral outputs of child modules. Assigning it to an ordinary resource argument is an error. An output can be ephemeral only in a child module, to pass a value to its caller; outputs of the root module cannot. Add `sensitive = true` as well to keep the value off the screen.',
    },
    {
      term: 'Ephemeral resources and write-only arguments',
      text: 'An `ephemeral "<type>" "<name>"` block asks a provider for something temporary, such as a generated password or a secret fetched from a store, on every run, and is referenced as `ephemeral.<type>.<name>`. Nothing about it is stored. A write-only argument of a managed resource, by convention ending in `_wo`, accepts such a value, passes it to the provider and forgets it. Because Terraform cannot compare a value it never kept, a companion argument ending in `_wo_version` tells it when to send the value again. Providers decide which of these they offer.',
    },
    {
      term: 'Vault and the Vault provider',
      text: 'HashiCorp Vault is a secrets manager: it stores secrets, controls who may read them, and records access. The Vault provider lets Terraform configure Vault and read from it, with the server address and a token usually taken from `VAULT_ADDR` and `VAULT_TOKEN`. A secret read with a `data` block stays out of configuration and version control, but data source results are saved in state. An `ephemeral` block of the Vault provider reads the secret without storing it.',
    },
    {
      term: 'Dynamic credentials',
      text: 'Vault secrets engines can create credentials on request: a cloud access key, a database login. Each has a lease, a lifetime after which Vault revokes it. Terraform asks for one at the start of a run and uses it to configure another provider. Compared with a static key, nothing long-lived is stored anywhere, a leaked credential expires soon, each run is separately identifiable, and permissions are changed in one place, the Vault role. The lease has to be long enough for the whole run, including any wait for approval.',
    },
    {
      term: 'Sensitive variables in HCP Terraform',
      text: 'HCP Terraform (formerly Terraform Cloud) stores the variables of a workspace. A variable saved as sensitive becomes write-only: its value can be replaced but never viewed again, in the UI or through the API. Runs still receive it, so it can still end up in state if a resource argument uses it.',
    },
  ],
  examples: [
    {
      title: 'What sensitive hides, and what it does not',
      goal: 'Follow one secret through the plan, the output listing and the state.',
      code: text(`variable "pin" {
  type      = string
  sensitive = true
}

resource "local_file" "card" {
  filename = "\${path.module}/card.txt"
  content  = "PIN: \${var.pin}"
}

output "pin" {
  value     = var.pin
  sensitive = true
}

$ export TF_VAR_pin=4071
$ terraform apply -auto-approve
  + content = (sensitive value)
...
Outputs:

pin = <sensitive>
$ terraform output -raw pin
4071
$ grep 4071 terraform.tfstate
      "value": "4071",
            "content": "PIN: 4071",`),
      steps: [
        'The value comes from the environment, so it is in no file of the configuration.',
        'The plan redacts `content` completely, although only part of the string is secret: a value built from a sensitive one is sensitive as a whole.',
        'Without `sensitive = true` on the output, Terraform would refuse to continue and say that the output refers to sensitive values.',
        '`terraform output -raw pin` prints the secret. That is intended, and a reason to keep such commands out of shared logs.',
        'The state contains the value twice, once in the output and once in the resource, as ordinary readable text. Protecting the state is the only protection there is.',
      ],
    },
    {
      title: 'Keeping secrets out of the repository',
      goal: 'Set up a working directory so that neither state nor secret values can be committed.',
      code: text(`# .gitignore
.terraform/
*.tfstate
*.tfstate.*
*.tfvars
*.tfvars.json
crash.log

$ git status --short
?? .gitignore
?? .terraform.lock.hcl
?? main.tf
?? variables.tf

$ export TF_VAR_registry_token="$(pass show ci/registry-token)"
$ terraform plan`),
      steps: [
        'State files and their backups match the second and third patterns. Variable files are ignored altogether here, which is the safe default when some of them hold secrets.',
        '`.terraform/` holds downloaded providers and is rebuilt by `terraform init`; it does not belong in the repository either.',
        '`.terraform.lock.hcl` is not ignored. It contains provider versions and checksums, no secrets, and it should be committed.',
        'The token is fetched from a password manager into an environment variable for this shell only, so it appears in no file.',
        'Ignoring files is a safety net, not a design. A team should move the state to a remote backend and the secrets to a secrets manager.',
      ],
    },
    {
      title: 'A password that is never stored',
      goal: 'Generate a password, give it to a database and keep a copy in a secrets manager, without the password reaching state or plan.',
      code: text(`ephemeral "random_password" "reports_db" {
  length = 32
}

resource "aws_secretsmanager_secret" "reports_db" {
  name = "reports/db-password"
}

resource "aws_secretsmanager_secret_version" "reports_db" {
  secret_id                = aws_secretsmanager_secret.reports_db.id
  secret_string_wo         = ephemeral.random_password.reports_db.result
  secret_string_wo_version = 1
}

resource "aws_db_instance" "reports" {
  identifier          = "reports"
  engine              = "postgres"
  instance_class      = "db.t4g.micro"
  allocated_storage   = 20
  username            = "reports"
  password_wo         = ephemeral.random_password.reports_db.result
  password_wo_version = 1
}`),
      steps: [
        'The `ephemeral` block produces a password that exists only while Terraform runs. It is referenced with the `ephemeral.` prefix.',
        'Both uses are write-only arguments (`secret_string_wo`, `password_wo`), which is one of the few places where an ephemeral value is allowed. Assigning it to an ordinary argument such as `password` would be rejected.',
        'After the apply, the state describes the database and the secret, but contains no password. The copy in the secrets manager is what applications read.',
        'To rotate, change both `_wo_version` values to 2 and apply. Without that change Terraform would see nothing to do, since it has no stored password to compare.',
        'This example needs an AWS account and Terraform 1.11 or later. Read it; the pattern is the same for other providers that offer write-only arguments.',
      ],
    },
    {
      title: 'Short-lived cloud credentials from Vault',
      goal: 'Let each Terraform run obtain its own temporary credentials instead of sharing a permanent key.',
      code: text(`# Environment of the run: VAULT_ADDR and VAULT_TOKEN, nothing for AWS

provider "vault" {}

data "vault_aws_access_credentials" "run" {
  backend = "aws"
  role    = "terraform-network"
}

provider "aws" {
  region     = "eu-central-1"
  access_key = data.vault_aws_access_credentials.run.access_key
  secret_key = data.vault_aws_access_credentials.run.secret_key
}

resource "aws_vpc" "main" {
  cidr_block = "10.60.0.0/16"
}`),
      steps: [
        'A Vault administrator has enabled the AWS secrets engine at the path `aws` and defined the role `terraform-network` with the permissions a network run needs.',
        'When Terraform reads the data source, Vault creates a new AWS credential for this run and attaches a lease to it.',
        'The `aws` provider is configured with that credential. Nobody on the team has, or needs, a permanent AWS key.',
        'When the lease ends, Vault revokes the credential. If someone copied it from a log or from the state, it no longer works.',
        'The credential was read through a data source, so it is in the state while it is valid. State still needs protection, and a very short lease can expire before a slow apply finishes.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Believing that sensitive means encrypted',
      text: 'The word suggests more than it delivers. `sensitive = true` changes what Terraform displays, and nothing about what it stores: the state and saved plans contain the value as plain text. Anyone with read access to the state has the secret. Use the marking to keep logs clean, and protect the state with a suitable backend.',
    },
    {
      title: 'Moving a hard-coded secret into a default or a committed variable file',
      text: 'Replacing a literal in a resource with `var.password` helps only if the value then comes from outside the repository. A `default` in the variable block, or a `terraform.tfvars` that is committed, is the same secret in the same repository.',
      wrong: text(`variable "smtp_password" {
  type      = string
  sensitive = true
  default   = "example-Passw0rd"
}`),
      right: text(`variable "smtp_password" {
  type      = string
  sensitive = true
}

# supplied at run time, for example:
# export TF_VAR_smtp_password=...`),
    },
    {
      title: 'Sharing saved plans and state as build artifacts',
      text: 'A file written by `terraform plan -out=tfplan` contains the planned values of all arguments, including sensitive ones, even though `terraform show tfplan` redacts them. Uploading it where many people can download it publishes those values. Keep plan files private to the job that applies them and delete them afterwards.',
    },
    {
      title: 'Assuming that reading from Vault keeps a secret out of state',
      text: 'Vault removes secrets from configuration and gives central control over them. But whatever a `data` block returns is saved in state, and the Vault provider cannot change that. Use an `ephemeral` block where the provider offers one, prefer dynamic credentials with short leases, and protect the state in any case.',
    },
    {
      title: 'Using an ephemeral value in an ordinary argument',
      text: 'Ephemeral variables and ephemeral resources are not a stronger kind of `sensitive` that works everywhere. Terraform rejects them in any place that would be saved: normal resource arguments, root module outputs, `for_each` keys. They fit provider configuration and write-only arguments. If a resource has no write-only argument for the secret, the value will be in state, and state protection is the answer.',
    },
  ],
  docs: [
    doc(
      'Manage sensitive data in your configuration',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/manage-sensitive-data',
    ),
    doc(
      'Ephemeral resources and write-only arguments',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/resources/ephemeral',
    ),
    doc(
      'The nonsensitive function',
      'https://developer.hashicorp.com/terraform/language/v1.12.x/functions/nonsensitive',
    ),
    doc(
      'The terraform output command',
      'https://developer.hashicorp.com/terraform/cli/v1.12.x/commands/output',
    ),
    doc(
      'Tutorial: protect sensitive input variables',
      'https://developer.hashicorp.com/terraform/tutorials/configuration-language/sensitive-variables',
    ),
    doc(
      'Tutorial: inject secrets into Terraform using the Vault provider',
      'https://developer.hashicorp.com/terraform/tutorials/secrets/secrets-vault',
    ),
    doc('Vault: AWS secrets engine', 'https://developer.hashicorp.com/vault/docs/secrets/aws'),
    doc(
      'Managing variables in HCP Terraform',
      'https://developer.hashicorp.com/terraform/cloud-docs/workspaces/variables/managing-variables',
    ),
  ],
};

export const configurationLessons: readonly LessonSource[] = [
  resourcesDataLesson,
  variablesOutputsLesson,
  expressionsLesson,
  sensitiveDataLesson,
];
