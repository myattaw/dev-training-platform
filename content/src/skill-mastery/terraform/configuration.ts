import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Terraform configuration (objectives 4a to 4h of the Terraform Associate 004
 * exam): resources and data sources, variables, outputs and types, expressions
 * and custom conditions, and sensitive data. Artifacts (HCL, CLI commands and
 * their output, plan excerpts) are shown as text; nothing is run, so every key
 * is reviewed by hand against the Terraform 1.12 documentation.
 */

const resourcesData: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-resources-data-block-parts',
    1,
    'A resource block has two labels, a type and a local name, and a body of arguments. Which of them appear in an address?',
    [
      {
        key: 'address',
        question:
          'Another block in the same module needs the `arn` attribute of the bucket declared below. Which expression refers to it?',
        code: plain(`resource "aws_s3_bucket" "logs" {
  bucket = "acme-logs-2026"
}`),
        correct: '`aws_s3_bucket.logs.arn`',
        wrong: [
          '`resource.aws_s3_bucket.logs.arn`',
          '`aws_s3_bucket.acme-logs-2026.arn`',
          '`logs.aws_s3_bucket.arn`',
        ],
        why: 'A managed resource is referred to as type, dot, local name, then the attribute: `aws_s3_bucket.logs.arn`. There is no `resource.` prefix (only data sources have a prefix, `data.`). The value of the `bucket` argument is the name of the real bucket, not the name Terraform uses inside the module, and the type always comes before the local name.',
      },
      {
        key: 'argument-or-attribute',
        question:
          'The plan below is for a resource block that sets only `length = 2`. Why does `id` show `(known after apply)` while `length` shows a value?',
        code: plain(`  # random_pet.server will be created
  + resource "random_pet" "server" {
      + id        = (known after apply)
      + length    = 2
      + separator = "-"
    }`),
        correct:
          '`length` is an argument from the configuration; `id` is an attribute computed on creation',
        wrong: [
          '`id` is a meta-argument, and meta-arguments are evaluated only during apply',
          '`id` comes from a data source, and data sources are read only during apply',
          '`id` is a sensitive attribute, and the plan hides sensitive values in this way',
        ],
        why: 'Arguments are the settings you write (or leave at their default, like `separator`), so Terraform knows them while planning. Attributes such as `id` are produced by the provider when the object is created, so the plan can only say `(known after apply)`. Meta-arguments are things like `count` and `lifecycle`; no data source is involved; and a sensitive value is shown as `(sensitive value)`.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-resources-data-data-block',
    1,
    'A `data` block asks a question about something that already exists. What does asking change?',
    [
      {
        key: 'read-only',
        question: 'What does Terraform do with the block below when the configuration is applied?',
        code: plain(`data "aws_ami" "base" {
  most_recent = true
  owners      = ["self"]

  filter {
    name   = "name"
    values = ["base-image-*"]
  }
}`),
        correct: 'It looks up an existing image and exposes its attributes; nothing is created',
        wrong: [
          'It creates a new image and records it in state as a managed resource',
          'It imports the newest image into state so that Terraform manages it from now on',
          'It copies the newest image and deletes the copy on `terraform destroy`',
        ],
        why: 'A `data` block is a read-only query: the provider finds an object that matches the arguments and returns its attributes for use elsewhere. Terraform never creates, changes or destroys what a data source returns. Creating is the job of a `resource` block, and bringing an existing object under management is the job of import, not of a data source.',
      },
      {
        key: 'reference',
        difficulty: 2,
        question:
          'The network below was created by another team and is only looked up here. Which expression gives the subnet the ID of that network?',
        code: plain(`data "aws_vpc" "shared" {
  tags = {
    Name = "shared-services"
  }
}

resource "aws_subnet" "app" {
  vpc_id     = ________
  cidr_block = "10.40.8.0/24"
}`),
        correct: '`data.aws_vpc.shared.id`',
        wrong: ['`aws_vpc.shared.id`', '`data.shared.aws_vpc.id`', '`var.aws_vpc.shared.id`'],
        why: 'A data source is referred to with the `data.` prefix, then its type, its local name and the attribute: `data.aws_vpc.shared.id`. Without the prefix, `aws_vpc.shared` would mean a managed resource of that type and name, and none is declared. The type comes before the name, and `var.` is only for input variables.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-resources-data-data-read-timing',
    4,
    'Terraform reads a data source while planning if it can. What would stop it from knowing the arguments, or from being allowed to read yet?',
    [
      {
        key: 'unknown-argument',
        question:
          'Neither object below exists yet, and `terraform plan` is run for the first time. When does Terraform read the data source?',
        code: plain(`resource "aws_vpc" "main" {
  cidr_block = "10.20.0.0/16"
}

data "aws_route_tables" "all" {
  vpc_id = aws_vpc.main.id
}`),
        correct:
          'During apply, after the network exists, because its argument is unknown while planning',
        wrong: [
          'During plan, because every data source is read before the plan is drawn up',
          'During `terraform init`, when the provider that implements it is installed',
          'Never: a data source may not refer to a managed resource of the same module',
        ],
        why: 'The ID of the network is only known after it has been created, so the query cannot be sent while planning. Terraform defers the read to the apply phase and shows the results as `(known after apply)`. Data sources whose arguments are all known are read during planning; `init` installs plugins and reads nothing; and a reference from a data source to a managed resource is allowed.',
      },
      {
        key: 'depends-on',
        question:
          'This plan will change `aws_iam_role_policy.reader`. All arguments of the data source are literal values. What does the plan show for values taken from `data.aws_s3_objects.reports`?',
        code: plain(`data "aws_s3_objects" "reports" {
  bucket = "finance-reports-example"
  prefix = "2026/"

  depends_on = [aws_iam_role_policy.reader]
}`),
        correct: '`(known after apply)`: the read waits until the policy has been changed',
        wrong: [
          'The real object keys: literal arguments mean the read happens during plan',
          'An error: `depends_on` is not a valid argument inside a `data` block',
          'Empty lists: a data source with `depends_on` is skipped until the next run',
        ],
        why: '`depends_on` tells Terraform to finish its work on the dependency before reading the data source. Because the policy is going to change in this run, the read is deferred to apply and everything derived from it is unknown in the plan. Literal arguments alone would allow a read during plan; `depends_on` is supported in `data` blocks; and the read is postponed within the same run, not skipped.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-resources-data-implicit-dependency',
    2,
    'Look for expressions that read an attribute of another resource. Each one is an ordering rule.',
    [
      {
        key: 'order',
        question: 'In which order does `terraform apply` create these three resources?',
        code: plain(`resource "local_file" "greeting" {
  filename = "\${path.module}/hello.txt"
  content  = "Hello, \${random_pet.name.id}"
}

resource "random_integer" "port" {
  min = 8000
  max = 8999
}

resource "random_pet" "name" {
  length = 2
}`),
        correct:
          '`random_pet.name` before `local_file.greeting`; `random_integer.port` at any time, in parallel',
        wrong: [
          'As written: `local_file.greeting`, then `random_integer.port`, then `random_pet.name`',
          'By type name: `local_file.greeting`, then `random_integer.port`, then `random_pet.name`',
          '`local_file.greeting` first, because a local file needs no call to a remote API',
        ],
        why: 'The file reads `random_pet.name.id`, so Terraform must create the pet name first: a reference is an implicit dependency. `random_integer.port` refers to nothing and nothing refers to it, so it can be created at the same time as the others. Neither the order of the blocks nor the alphabet nor the kind of provider decides the order.',
      },
      {
        key: 'file-order',
        question:
          'A reviewer asks for the files below to be rearranged "so that the bucket is created before the policy that uses it". What needs to change?',
        code: plain(`# a-policy.tf
resource "aws_s3_bucket_policy" "site" {
  bucket = aws_s3_bucket.site.id
  policy = file("\${path.module}/policy.json")
}

# z-bucket.tf
resource "aws_s3_bucket" "site" {
  bucket = "site-assets-example"
}`),
        correct: 'Nothing: the reference to `aws_s3_bucket.site.id` already orders the two',
        wrong: [
          'Both blocks must be in one file, with the bucket block written first',
          'The files must be renamed so that the file with the bucket sorts first',
          'The policy needs `depends_on`, because references across files are not seen',
        ],
        why: 'Terraform loads every `.tf` file of the directory as one module and orders operations by the references between blocks. The policy reads the ID of the bucket, so the bucket is created first wherever the blocks are written. File names and block positions have no effect on ordering, and `depends_on` would only repeat a dependency Terraform has already found.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-resources-data-depends-on',
    3,
    '`depends_on` is for a dependency that exists in reality but is invisible in the expressions.',
    [
      {
        key: 'hidden-dependency',
        question:
          'On a first apply, the boot script of the instance sometimes fails to read its configuration because the policy is attached after the instance has started. Which change fixes the ordering?',
        code: plain(`resource "aws_iam_role_policy" "read_config" {
  role   = aws_iam_role.app.name
  policy = file("\${path.module}/read-config.json")
}

resource "aws_instance" "app" {
  ami                  = "ami-0abc12de34f567890"
  instance_type        = "t3.micro"
  iam_instance_profile = aws_iam_instance_profile.app.name
  user_data            = file("\${path.module}/boot.sh")
}`),
        correct: 'Add `depends_on = [aws_iam_role_policy.read_config]` to `aws_instance.app`',
        wrong: [
          'Add `depends_on = [aws_instance.app]` to `aws_iam_role_policy.read_config`',
          'Move the `aws_iam_role_policy` block so that it is above `aws_instance.app`',
          'Run `terraform apply -parallelism=1` so that blocks are created as written',
        ],
        why: 'The instance needs the policy to be in place but reads none of its attributes, so Terraform sees no dependency and may create both at once. `depends_on` on the instance declares the hidden dependency. Putting it on the policy reverses the order; block order means nothing; and `-parallelism=1` only limits how many operations run at a time, it does not make Terraform follow the file.',
      },
      {
        key: 'references-only',
        difficulty: 4,
        question: '`terraform validate` rejects the `depends_on` argument below. Why?',
        code: plain(`resource "aws_instance" "worker" {
  ami           = "ami-0abc12de34f567890"
  instance_type = "t3.micro"

  depends_on = [var.use_queue ? aws_sqs_queue.jobs : aws_sns_topic.jobs]
}`),
        correct: 'It takes a list of plain references to resources or modules, not expressions',
        wrong: [
          'It takes a single reference, so the square brackets around it are the error',
          'It must be written inside the `lifecycle` block of the resource, not beside it',
          'It may only name resources of the same type as the block that contains it',
        ],
        why: 'Terraform needs the dependencies before it evaluates any expression, because they shape the graph. So `depends_on` accepts only a list of direct references such as `aws_sqs_queue.jobs` or `module.queue`, never a conditional or a function call. The value is a list, the argument sits directly in the resource block, and the referenced objects can be of any type.',
      },
    ],
  ),
  ...selectFamily(
    'tf-resources-data-graph-walk',
    5,
    'Draw the arrows first: each reference and each `depends_on` is one. Independent nodes run in parallel; destroy walks the arrows backwards.',
    [
      {
        key: 'parallel-and-destroy',
        question:
          'Which statements about how Terraform orders operations on this configuration are true?',
        code: plain(`resource "random_pet" "env" {}

resource "aws_s3_bucket" "assets" {
  bucket = "assets-\${random_pet.env.id}"
}

resource "aws_s3_bucket" "logs" {
  bucket = "logs-\${random_pet.env.id}"
}

resource "aws_s3_bucket_policy" "assets" {
  bucket = aws_s3_bucket.assets.id
  policy = file("\${path.module}/assets-policy.json")
}

resource "aws_sqs_queue" "jobs" {
  name       = "jobs"
  depends_on = [aws_s3_bucket.logs]
}`),
        right: [
          'The two buckets can be created at the same time, once `random_pet.env` exists',
          'On `terraform destroy`, `aws_sqs_queue.jobs` is destroyed before `aws_s3_bucket.logs`',
        ],
        wrong: [
          '`aws_sqs_queue.jobs` can be created together with `random_pet.env`, since it reads nothing',
          '`aws_s3_bucket_policy.assets` waits for `aws_s3_bucket.logs`, as both buckets share a type',
          'On `terraform destroy`, `random_pet.env` is destroyed first, because it was created first',
        ],
        why: 'Both buckets depend only on the pet name, so after it exists they are independent of each other and are created in parallel. Destroying reverses the dependencies: the queue depends on the logs bucket, so the queue goes first, and the pet name, on which everything depends, goes last. The queue depends on the logs bucket through `depends_on`, and so indirectly on the pet name. The policy depends only on the assets bucket; sharing a type creates no dependency.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-resources-data-destroy-order',
    3,
    'What would break if the thing that others point at disappeared first?',
    [
      {
        key: 'reverse',
        question:
          'In the configuration behind this state, `aws_eip.public` sets `instance = aws_instance.web.id`. In which order does `terraform destroy` remove the two objects?',
        code: plain(`$ terraform state list
aws_eip.public
aws_instance.web`),
        correct:
          '`aws_eip.public`, then `aws_instance.web`: a dependent goes before its dependency',
        wrong: [
          '`aws_instance.web`, then `aws_eip.public`: destroying repeats the order of creation',
          'Both at the same moment: dependencies are followed only while creating objects',
          '`aws_eip.public` first, because `terraform state list` prints it on the first line',
        ],
        why: 'The address depends on the instance, so it was created after the instance and must be removed before it: destruction walks the dependency graph in reverse. Repeating the creation order would try to delete an instance that something still points at. Dependencies apply to every operation, and the alphabetical listing of `terraform state list` has nothing to do with ordering.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-resources-data-count',
    2,
    '`count` makes a list of instances. Where does a list start counting?',
    [
      {
        key: 'index',
        question: 'What is the address of the instance whose `Name` tag is `web-2`?',
        code: plain(`resource "aws_instance" "web" {
  count         = 3
  ami           = "ami-0abc12de34f567890"
  instance_type = "t3.micro"

  tags = {
    Name = "web-\${count.index}"
  }
}`),
        correct: '`aws_instance.web[2]`',
        wrong: ['`aws_instance.web[3]`', '`aws_instance.web["web-2"]`', '`aws_instance.web-2`'],
        why: '`count.index` starts at 0, so the three instances are tagged `web-0`, `web-1` and `web-2` and have the addresses `aws_instance.web[0]` to `aws_instance.web[2]`. There is no `[3]`. A string key in brackets belongs to `for_each`, not to `count`, and the tag is not part of the address.',
      },
      {
        key: 'zero',
        difficulty: 3,
        question:
          'The configuration below is applied without setting `write_debug`. What is created, and what is the value of the reference `local_file.debug`?',
        code: plain(`variable "write_debug" {
  type    = bool
  default = false
}

resource "local_file" "debug" {
  count    = var.write_debug ? 1 : 0
  filename = "\${path.module}/debug.txt"
  content  = "debug on"
}`),
        correct: 'No file is created, and `local_file.debug` is an empty list',
        wrong: [
          'One file is created, because `count` cannot be lower than 1',
          'No file is created, and `local_file.debug` is `null`',
          'The plan fails, because `count` must be a literal number',
        ],
        why: 'The condition is false, so `count` is 0 and Terraform creates no instance. A resource with `count` is always a list of instances, here a list with no elements, which is why `local_file.debug[0]` would be an error. Zero is a valid count, a counted resource is never `null`, and `count` may be any expression whose value is known while planning.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-resources-data-for-each',
    2,
    '`for_each` makes one instance per element and names each instance after its key.',
    [
      {
        key: 'map',
        question: 'Which address does the user for `raj` have, and what is its `team` tag?',
        code: plain(`resource "aws_iam_user" "member" {
  for_each = {
    ana = "dev"
    raj = "ops"
  }

  name = each.key
  tags = {
    team = each.value
  }
}`),
        correct: '`aws_iam_user.member["raj"]`, tagged `ops`',
        wrong: [
          '`aws_iam_user.member[1]`, tagged `ops`',
          '`aws_iam_user.member["ops"]`, tagged `raj`',
          '`aws_iam_user.raj`, tagged `ops`',
        ],
        why: 'With a map, `each.key` is the map key and `each.value` the value, and each instance is addressed by its key in quotes: `aws_iam_user.member["raj"]`. Numeric indexes belong to `count`. The key is `raj`, not `ops`, and the key never replaces the local name of the block.',
      },
      {
        key: 'list',
        difficulty: 3,
        question:
          '`terraform plan` rejects the `for_each` argument below. What is the smallest correct change?',
        code: plain(`variable "queues" {
  type    = list(string)
  default = ["orders", "refunds"]
}

resource "aws_sqs_queue" "q" {
  for_each = var.queues
  name     = each.value
}`),
        correct: '`for_each = toset(var.queues)`, because it takes a map or a set of strings',
        wrong: [
          '`for_each = length(var.queues)`, because it takes a number of instances',
          '`for_each = tolist(var.queues)`, because a default is not yet a real list',
          '`name = each.key`, because the elements of a list have keys but no values',
        ],
        why: '`for_each` accepts a map or a set of strings and does not convert a list on its own, so the list is wrapped in `toset`. In a set, `each.key` and `each.value` are the same string. A number of instances is what `count` takes; the variable is already a list; and changing `name` does not touch the argument that is rejected.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-resources-data-count-or-for-each',
    5,
    'How does Terraform recognize an instance from one run to the next: by its position or by its key?',
    [
      {
        key: 'count-shift',
        question:
          'After this configuration has been applied, `"alpha"` is removed from the default. What does the next plan propose?',
        code: plain(`variable "names" {
  type    = list(string)
  default = ["alpha", "bravo", "charlie"]
}

resource "aws_iam_user" "svc" {
  count = length(var.names)
  name  = var.names[count.index]
}`),
        correct: 'Change `svc[0]` to `bravo` and `svc[1]` to `charlie`, and destroy `svc[2]`',
        wrong: [
          'Destroy `svc[0]` only; `svc[1]` and `svc[2]` stay as they are under their indexes',
          'Destroy `svc[0]` and renumber the other two in state without changing them',
          'Nothing, until `terraform state rm` has removed the first instance from state',
        ],
        why: 'With `count`, an instance is identified by its index. The list now has two elements, so index 0 should be `bravo`, index 1 should be `charlie` and index 2 no longer exists: two instances change and the last one is destroyed, although only `alpha` was meant to go. Terraform does not match instances by name or renumber them, and no state command is needed for it to plan.',
      },
      {
        key: 'for-each-stable',
        difficulty: 4,
        question:
          'After this configuration has been applied, `"alpha"` is removed from the default. What does the next plan propose?',
        code: plain(`variable "names" {
  type    = set(string)
  default = ["alpha", "bravo", "charlie"]
}

resource "aws_iam_user" "svc" {
  for_each = var.names
  name     = each.key
}`),
        correct: 'Destroy `svc["alpha"]` only; the other two instances are left untouched',
        wrong: [
          'Destroy `svc["alpha"]` and give the other two new keys, changing both of them',
          'Change all three instances, because the elements of a set have no stable order',
          'Destroy and create all three again, because the value of `for_each` is different',
        ],
        why: 'With `for_each`, each instance is identified by its key. Removing `alpha` from the set removes exactly the instance `svc["alpha"]`; `svc["bravo"]` and `svc["charlie"]` keep their keys and so are not touched. The order of a set does not matter because nothing is addressed by position, and a different `for_each` value only affects the keys that were added or removed.',
      },
    ],
  ),
  ...selectFamily(
    'tf-resources-data-lifecycle-effects',
    4,
    'Each `lifecycle` setting changes one decision Terraform makes while planning, and only while the setting is in the configuration.',
    [
      {
        key: 'prevent-destroy',
        question: 'Which statements about the `lifecycle` setting below are true?',
        code: plain(`resource "aws_db_instance" "ledger" {
  identifier     = "ledger"
  engine         = "postgres"
  instance_class = "db.t3.micro"

  lifecycle {
    prevent_destroy = true
  }
}`),
        right: [
          '`terraform destroy` fails with an error for as long as the setting is present',
          'Deleting the whole `resource` block and applying still destroys the database',
        ],
        wrong: [
          'The database can also no longer be deleted from the console of the cloud provider',
          'A change that forces replacement is applied by creating the new database first',
          'The setting is kept in state and so still protects the database after the block is gone',
        ],
        why: '`prevent_destroy` makes Terraform reject any plan that would destroy the object, including `terraform destroy` and a replacement, which destroys the old object. It is read from the configuration, so removing the block removes the protection and the next apply destroys the database. It is a rule for Terraform only and does nothing in the cloud account, and creating before destroying is a different setting.',
      },
      {
        key: 'ignore-changes',
        question: 'Which statements about the `lifecycle` setting below are true?',
        code: plain(`resource "aws_instance" "batch" {
  ami           = "ami-0abc12de34f567890"
  instance_type = "t3.micro"

  tags = {
    Name = "batch"
  }

  lifecycle {
    ignore_changes = [tags]
  }
}`),
        right: [
          'The `Name` tag from the configuration is still set when the instance is created',
          'A tag added later by another tool does not make the next plan propose an update',
        ],
        wrong: [
          'A new `instance_type` in the configuration is ignored by later plans as well',
          'The list may be a variable, for example `ignore_changes = var.ignored_attributes`',
          'Terraform can no longer destroy the instance while the setting is present',
        ],
        why: '`ignore_changes` lists attributes whose differences Terraform disregards when it plans an update; they are still used to create the object. So the tag is set at creation, and later changes to `tags`, from either side, are not planned. Attributes that are not listed, such as `instance_type`, are handled as usual. `lifecycle` settings take literal values only, and destruction is not affected.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-resources-data-lifecycle-choice',
    3,
    'Name the decision that should change: the order of a replacement, whether a difference counts, or what triggers a replacement.',
    [
      {
        key: 'create-before-destroy',
        question:
          'The plan below would leave the service without an instance for a few minutes. Which `lifecycle` setting makes Terraform bring up the new instance before it removes the old one?',
        code: plain(`  # aws_instance.api must be replaced
-/+ resource "aws_instance" "api" {
      ~ ami = "ami-0aaa1111bbbb2222c" -> "ami-0ddd3333eeee4444f" # forces replacement
        # (unchanged attributes hidden)
    }

Plan: 1 to add, 0 to change, 1 to destroy.`),
        correct: '`create_before_destroy = true`',
        wrong: [
          '`prevent_destroy = true`',
          '`ignore_changes = [ami]`',
          '`replace_triggered_by = [ami]`',
        ],
        why: 'By default a replacement destroys the old object and then creates the new one. `create_before_destroy = true` reverses that order. `prevent_destroy` would make the plan fail instead of replacing; `ignore_changes = [ami]` would stop the new image from ever being rolled out; and `replace_triggered_by` adds reasons to replace, it does not change the order.',
      },
      {
        key: 'ignore-changes',
        question:
          'An autoscaler changes the number of instances during the day, and every plan wants to set it back, as below. Which change to the resource stops Terraform from proposing this?',
        code: plain(`  # aws_autoscaling_group.web will be updated in-place
  ~ resource "aws_autoscaling_group" "web" {
      ~ desired_capacity = 6 -> 2
        # (unchanged attributes hidden)
    }`),
        correct: '`lifecycle { ignore_changes = [desired_capacity] }`',
        wrong: [
          '`lifecycle { prevent_destroy = true }`',
          '`lifecycle { create_before_destroy = true }`',
          '`depends_on = [aws_autoscaling_policy.web]`',
        ],
        why: 'The attribute is managed by something outside Terraform after creation, which is exactly what `ignore_changes` is for: differences in the listed attribute no longer produce an update. `prevent_destroy` concerns destruction, `create_before_destroy` concerns the order of a replacement, and `depends_on` only orders operations; none of them makes Terraform accept a value that differs from the configuration.',
      },
      {
        key: 'replace-triggered-by',
        difficulty: 5,
        question:
          'The team wants the worker to be replaced whenever `config_revision` changes, but the configuration below is rejected. Which change achieves it?',
        code: plain(`variable "config_revision" {
  type = number
}

resource "aws_instance" "worker" {
  ami           = "ami-0abc12de34f567890"
  instance_type = "t3.micro"

  lifecycle {
    replace_triggered_by = [var.config_revision]
  }
}`),
        correct: 'Put the revision in a `terraform_data` resource and list that resource instead',
        wrong: [
          'Copy the revision into a `locals` block and list `local.config_revision` instead',
          'List the variable in `ignore_changes`, which accepts any kind of expression',
          'Add `depends_on = [var.config_revision]` so that a new value forces replacement',
        ],
        why: '`replace_triggered_by` can only refer to managed resources, their instances or their attributes, not to variables or local values. The built-in `terraform_data` resource exists for this: give it the revision as input, and a change to it replaces the worker. A local value is still a plain value; `ignore_changes` does the opposite and takes attribute names; and `depends_on` orders operations and takes references to resources or modules.',
      },
    ],
  ),
  ...selectFamily(
    'tf-resources-data-reference-forms',
    3,
    'A plain resource is one object, a counted one is a list, a `for_each` one is a map, and a module shows only its outputs.',
    [
      {
        key: 'valid',
        question:
          'The module `./modules/net` declares an output named `vpc_id`. Which expressions are valid references in the module that contains the blocks below?',
        code: plain(`module "net" {
  source = "./modules/net"
}

resource "aws_subnet" "app" {
  count      = 2
  vpc_id     = module.net.vpc_id
  cidr_block = "10.30.\${count.index}.0/24"
}

resource "aws_security_group" "tier" {
  for_each = toset(["web", "db"])
  name     = each.key
  vpc_id   = module.net.vpc_id
}`),
        right: ['`aws_security_group.tier["db"].id`', '`aws_subnet.app[1].id`'],
        wrong: [
          '`module.net.aws_vpc.main.id`',
          '`aws_subnet.app.id`',
          '`aws_security_group.tier[0].id`',
          '`net.vpc_id`',
        ],
        why: 'Instances made with `for_each` are addressed by key and instances made with `count` by a zero-based index, so `tier["db"]` and `app[1]` exist. A module exposes only its outputs, as `module.net.vpc_id`; its resources cannot be reached from outside, and the `module.` prefix is required. `aws_subnet.app` is a list and has no `id` of its own, and a `for_each` resource has no numeric index.',
      },
      {
        key: 'values',
        difficulty: 4,
        question: 'Which statements about the values of these resources are true?',
        code: plain(`resource "aws_subnet" "data" {
  count      = 2
  vpc_id     = var.vpc_id
  cidr_block = "10.50.\${count.index}.0/24"
}

resource "aws_sqs_queue" "work" {
  for_each = toset(["high", "low"])
  name     = "work-\${each.key}"
}`),
        right: [
          '`aws_subnet.data[*].id` is a list with two IDs',
          '`aws_sqs_queue.work` is a map of objects with the keys `high` and `low`',
        ],
        wrong: [
          '`aws_sqs_queue.work[*].id` is a list with two IDs',
          '`aws_subnet.data.id` is the ID of the first subnet',
          '`aws_sqs_queue.work["high"]` and `aws_sqs_queue.work[0]` are the same instance',
        ],
        why: 'A resource with `count` evaluates to a list of objects, so the splat expression collects the two IDs. A resource with `for_each` evaluates to a map of objects keyed by the elements of the set. The splat operator works on lists, sets and tuples, not on a map, so a `for` expression is needed for the queues. A list has no `id` attribute, and a map has no element 0.',
      },
    ],
  ),
  ...selectFamily(
    'tf-resources-data-provider-meta',
    3,
    'Which provider configuration does a resource get when it says nothing, and how does it ask for a different one?',
    [
      {
        key: 'alias',
        question: 'Which statements about this configuration are true?',
        code: plain(`provider "aws" {
  region = "eu-west-1"
}

provider "aws" {
  alias  = "use1"
  region = "us-east-1"
}

resource "aws_acm_certificate" "cdn" {
  provider          = aws.use1
  domain_name       = "shop.example.com"
  validation_method = "DNS"
}

resource "aws_s3_bucket" "site" {
  bucket = "shop-site-example"
}`),
        right: [
          '`aws_s3_bucket.site` uses the default `aws` configuration, for `eu-west-1`',
          '`aws_acm_certificate.cdn` is managed through the configuration with the alias `use1`',
        ],
        wrong: [
          'Both resources use `us-east-1`, because the last `provider` block replaces the first',
          '`provider` is an argument that the AWS provider defines for certificates only',
          '`aws.use1` is invalid until it is written as a quoted string, `"aws.use1"`',
        ],
        why: 'A resource without the `provider` meta-argument uses the default (unaliased) configuration of the provider named by the first word of its type. `provider = aws.use1` selects the aliased configuration for that one resource. Two `provider` blocks with different aliases exist side by side; `provider` is a meta-argument available on every resource; and the reference is written without quotation marks.',
      },
    ],
  ),
];

const variablesOutputs: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-variables-outputs-variable-block',
    1,
    'An input variable is declared once and then read through one fixed prefix.',
    [
      {
        key: 'reference',
        question: 'Which expression reads the value of the variable declared below?',
        code: plain(`variable "region" {
  type        = string
  default     = "eu-west-1"
  description = "Region for all resources"
}`),
        correct: '`var.region`',
        wrong: ['`variable.region`', '`vars.region`', '`local.region`'],
        why: 'Input variables are declared with a `variable` block and read as `var.` followed by the name. The block keyword is not the reference prefix, there is no plural form, and `local.` is the prefix for local values, which are declared in a `locals` block and are a different kind of named value.',
      },
      {
        key: 'prompt',
        difficulty: 2,
        question:
          'The directory holds only `main.tf` with the variable below, and no environment variables are set. Why does `terraform plan` stop and ask?',
        code: plain(`variable "instance_count" {
  type        = number
  description = "How many workers to run"
}

$ terraform plan
var.instance_count
  How many workers to run

  Enter a value:`),
        correct: 'The variable has no `default`, and no value was supplied in any other way',
        wrong: [
          'The variable has a `description`, which turns it into an interactive question',
          'Variables of type `number` must always be confirmed by hand before a plan',
          'The value is asked once per directory and then remembered in `.terraform`',
        ],
        why: 'A variable without a `default` is required. When no file, environment variable or command-line option gives it a value, Terraform asks for one in an interactive run and shows the description as help. The description itself does not cause the prompt, the type is irrelevant, and an entered value is not remembered for the next run.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-variables-outputs-precedence',
    3,
    'Rank the sources from weakest to strongest: default, environment, `terraform.tfvars`, `*.auto.tfvars`, command line. The strongest one that is present wins.',
    [
      {
        key: 'tfvars-over-environment',
        question: 'Which value does `var.instance_type` have in this plan?',
        code: plain(`# variables.tf
variable "instance_type" {
  type    = string
  default = "t3.micro"
}

# terraform.tfvars
instance_type = "t3.small"

$ export TF_VAR_instance_type=t3.large
$ terraform plan`),
        correct: '`t3.small`, from `terraform.tfvars`',
        wrong: [
          '`t3.large`, from the environment variable',
          '`t3.micro`, from the `default` argument',
          'None: two sources for one variable is an error',
        ],
        why: 'A value in `terraform.tfvars` takes precedence over a `TF_VAR_` environment variable, and both take precedence over the default. Several sources for one variable are normal: Terraform uses the one with the highest precedence and reports no conflict.',
      },
      {
        key: 'auto-files',
        difficulty: 5,
        question:
          'All four files below are in the working directory and each sets `size`. Which value does `var.size` have?',
        code: plain(`$ ls *.tfvars
a.auto.tfvars    # size = "xlarge"
b.auto.tfvars    # size = "large"
staging.tfvars   # size = "medium"
terraform.tfvars # size = "small"

$ terraform plan`),
        correct: '`large`: `b.auto.tfvars` is the last automatically loaded file',
        wrong: [
          '`xlarge`: `a.auto.tfvars` is the first automatically loaded file',
          '`medium`: `staging.tfvars` is the last file in alphabetical order',
          '`small`: `terraform.tfvars` always overrides other variable files',
        ],
        why: 'Terraform loads `terraform.tfvars` first and then every `*.auto.tfvars` file in lexical order of the file names, and a later source overrides an earlier one. So `a.auto.tfvars` overrides `terraform.tfvars`, and `b.auto.tfvars` overrides both. `staging.tfvars` has neither of the automatic names, so it is not read at all unless it is passed with `-var-file`.',
      },
      {
        key: 'command-line-order',
        difficulty: 4,
        question:
          '`prod.tfvars` contains `replicas = 5` and `terraform.tfvars` contains `replicas = 2`. Which value does `var.replicas` have for the command below?',
        code: plain(`$ export TF_VAR_replicas=9
$ terraform plan -var="replicas=3" -var-file="prod.tfvars"`),
        correct: '5: command-line options win, and the later option overrides the earlier one',
        wrong: [
          '3: a `-var` option is more specific than any file and always wins',
          '9: the environment of the shell overrides files and command-line options',
          '2: `terraform.tfvars` is loaded last and overrides what was given before',
        ],
        why: '`-var` and `-var-file` on the command line have the highest precedence, above `terraform.tfvars` and above `TF_VAR_` variables. Among themselves they are applied in the order given, so `-var-file="prod.tfvars"`, which comes last, overrides `-var="replicas=3"`. There is no rule that `-var` beats `-var-file`.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-variables-outputs-variable-files',
    2,
    'Terraform reads some variable files without being told and others only when asked. What do the file names and the declarations say?',
    [
      {
        key: 'not-loaded',
        question:
          '`production.tfvars` sets `environment = "production"`, yet Terraform asks for the value. Why?',
        code: plain(`$ ls
main.tf  production.tfvars  variables.tf

$ terraform plan
var.environment
  Enter a value:`),
        correct:
          'Only `terraform.tfvars` and `*.auto.tfvars` load automatically; this file needs `-var-file`',
        wrong: [
          'Variable files are only read by `terraform apply`, never by `terraform plan`',
          'Variable files are only read from a subdirectory named `vars` of the module',
          'A variable file is ignored unless the variable also has a `default` argument',
        ],
        why: 'Terraform loads `terraform.tfvars`, `terraform.tfvars.json` and files ending in `.auto.tfvars` or `.auto.tfvars.json` by itself. Any other name, such as `production.tfvars`, is read only when it is passed with `-var-file="production.tfvars"`. Plan and apply load variables in the same way, there is no special directory, and a default is not required for a file to be read.',
      },
      {
        key: 'undeclared',
        difficulty: 3,
        question:
          'The configuration declares `variable "region"` and no other variable. What does Terraform do with the command below, which contains a typing error?',
        code: plain(`$ terraform plan -var="regoin=eu-west-1"`),
        correct: 'It stops with an error, because `-var` names a variable that is not declared',
        wrong: [
          'It prints a warning about the unknown name and carries on with the plan',
          'It ignores the option without a message, as it does with unknown file names',
          'It declares `regoin` on the fly as a string variable for this one run',
        ],
        why: 'Assigning an undeclared variable with `-var` is an error. The other sources are more lenient: an undeclared name in a variable file produces a warning, and a `TF_VAR_` environment variable without a matching declaration is ignored. Terraform never declares a variable for you; every input variable needs its `variable` block.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-variables-outputs-nullable',
    4,
    'What does `null` mean when a caller passes it on purpose, and does the default still apply?',
    [
      {
        key: 'null-overrides-default',
        question:
          'A module declares the variable below, and the calling module block contains `suffix = null`. What is `var.suffix` inside the module?',
        code: plain(`variable "suffix" {
  type    = string
  default = "dev"
}`),
        correct:
          '`null`: an explicit `null` replaces the default while `nullable` is left at `true`',
        wrong: [
          '`"dev"`: passing `null` always means that the default should be used',
          '`""`: `null` is converted to the empty value of the declared type',
          'Nothing: Terraform rejects `null` for a variable that has a default',
        ],
        why: '`nullable` defaults to `true`, which lets a caller pass `null` explicitly, and that `null` then overrides the default. A module author who never wants to see `null` sets `nullable = false`. `null` is the absence of a value, not an empty string, so no conversion to `""` takes place, and passing it is not an error here.',
      },
      {
        key: 'null-argument',
        question:
          'The variable below is left at its default. What does Terraform do with the `key_name` argument of the instance?',
        code: plain(`variable "key_name" {
  type    = string
  default = null
}

resource "aws_instance" "bastion" {
  ami           = "ami-0abc12de34f567890"
  instance_type = "t3.micro"
  key_name      = var.key_name
}`),
        correct: 'It treats the argument as not set, so the default of the provider applies',
        wrong: [
          'It sends an empty string as the key name, which the provider then stores',
          'It fails the plan, because `null` is not a valid default for a string',
          'It asks for a value interactively, because `null` counts as "no default"',
        ],
        why: 'Assigning `null` to a resource argument is the same as leaving the argument out: the resource behaves as if it were not written. This is the usual way to make an argument optional through a variable. `null` is not the empty string, it is a valid default for any type, and a variable with `default = null` has a default, so Terraform does not ask.',
      },
    ],
  ),
  ...selectFamily(
    'tf-variables-outputs-variable-arguments',
    3,
    'Go through the arguments one by one: what may a `default` contain, and what happens to a value of another type?',
    [
      {
        key: 'statements',
        question: 'Which statements about this variable are true?',
        code: plain(`variable "replicas" {
  type        = number
  default     = 2
  description = "Copies of the service to run"
}`),
        right: [
          'A caller can leave `replicas` out, and its value is then 2',
          'The value `"3"`, written as a string, is accepted and becomes the number 3',
        ],
        wrong: [
          'The default could also be written as `var.base_replicas + 1`',
          'Without the `type` argument, only string values would be accepted',
          'Other modules can read the value as `variable.replicas.default`',
        ],
        why: 'A variable with a default is optional. Terraform converts between primitive types when the value allows it, so the string `"3"` becomes the number 3. A default must be a literal value and cannot refer to other objects such as another variable. Without `type` a variable accepts a value of any type, and a variable is visible only inside its own module, as `var.replicas`.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-variables-outputs-locals',
    2,
    'A local value is a name for an expression inside one module. How is it declared, and how is it read?',
    [
      {
        key: 'reference',
        question: 'Which expression gives the bucket the prefix that the block below computes?',
        code: plain(`locals {
  name_prefix = "\${var.project}-\${var.environment}"
}

resource "aws_s3_bucket" "uploads" {
  bucket = "\${________}-uploads"
}`),
        correct: '`local.name_prefix`',
        wrong: ['`locals.name_prefix`', '`var.name_prefix`', '`local.name_prefix.value`'],
        why: 'Local values are declared in a `locals` block (plural) and read with the singular prefix `local.`. `var.` reads input variables, and none is called `name_prefix`. A local value is the value itself, here a string, so there is no `.value` attribute to read from it.',
      },
    ],
  ),
  ...selectFamily(
    'tf-variables-outputs-locals-or-variables',
    3,
    'Who decides the value: the person who calls the module, or the module itself?',
    [
      {
        key: 'statements',
        question:
          'A team replaces six copies of the same expression with the local value below. Which statements about it are true?',
        code: plain(`locals {
  common_tags = merge(var.extra_tags, {
    service = var.service
    owner   = data.aws_caller_identity.current.account_id
  })
}`),
        right: [
          'Its expression may combine variables, functions and attributes of data sources',
          'Someone who calls the module cannot set `common_tags` directly from outside',
        ],
        wrong: [
          'It is listed by `terraform output` after an apply, like an output value',
          'It can be overridden for one run with `-var="common_tags=..."`',
          'A child module called from this module can read it as `local.common_tags`',
        ],
        why: 'A local value names any expression, including references to variables, resources, data sources and function calls, and it exists only inside the module that declares it. Callers influence it only through the variables it uses. It is not an output, so it is not printed; `-var` sets input variables only; and a child module sees nothing of its parent unless the value is passed in as an argument.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-variables-outputs-output-block',
    1,
    'Values leave a module through one kind of block. Where do they appear, and under which name?',
    [
      {
        key: 'apply-listing',
        question: 'Which block in the root module produced the last line of this output?',
        code: plain(`Apply complete! Resources: 1 added, 0 changed, 0 destroyed.

Outputs:

site_url = "https://shop.example.com"`),
        correct: '`output "site_url" { value = ... }`',
        wrong: [
          '`variable "site_url" { default = ... }`',
          '`locals { site_url = ... }`',
          '`data "site_url" "this" { ... }`',
        ],
        why: 'After an apply, Terraform prints the output values of the root module under `Outputs:`, each with the name of its `output` block. Variables are inputs and local values are internal names; neither is printed. A `data` block reads from a provider and needs a data source type, which `site_url` is not.',
      },
      {
        key: 'from-child-module',
        difficulty: 3,
        question:
          'The root module needs the endpoint of a database that is created inside the child module below. What makes that possible?',
        code: plain(`# root module
module "db" {
  source = "./modules/database"
}

# modules/database/main.tf
resource "aws_db_instance" "this" {
  identifier     = "orders"
  engine         = "postgres"
  instance_class = "db.t3.micro"
}`),
        correct:
          'An `output "endpoint"` block in the child, read in the root as `module.db.endpoint`',
        wrong: [
          'Nothing more: the root can read `module.db.aws_db_instance.this.endpoint`',
          'A `variable "endpoint"` block in the child, read in the root as `var.endpoint`',
          'A `locals` block in the child, read in the root as `module.db.local.endpoint`',
        ],
        why: 'A module hides its resources. The only values a caller can read are the outputs the module declares, as `module.<name>.<output>`. So the child needs an `output` block whose value is the endpoint attribute. Variables carry values into a module, not out of it, and local values are visible only inside the module that declares them.',
      },
    ],
  ),
  ...selectFamily(
    'tf-variables-outputs-output-arguments',
    4,
    'Take the arguments of the block one at a time and ask what each changes: the display, the stored value, or the order of operations.',
    [
      {
        key: 'statements',
        question: 'Which statements about this output in a root module are true?',
        code: plain(`output "db_endpoint" {
  description = "Address that applications connect to"
  value       = aws_db_instance.orders.endpoint
  sensitive   = true
}`),
        right: [
          'After an apply, the listing shows `db_endpoint` without revealing its value',
          'The value of the output is still saved in the state',
        ],
        wrong: [
          'The `description` text is printed in the listing in place of the value',
          'Other blocks of the same module can read it as `output.db_endpoint`',
          'The value is encrypted before it is saved because of `sensitive = true`',
        ],
        why: '`sensitive = true` only changes what the CLI shows: the output is listed with a placeholder. Terraform still records the value in state, in plain text, where anyone who can read the state can read it. The description documents the output and is not printed as its value, and an output cannot be referenced inside its own module: only a calling module reads it, as `module.<name>.db_endpoint`.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-variables-outputs-primitive-conversion',
    2,
    'Terraform converts between string, number and bool when the text really is a number or a bool, and not otherwise.',
    [
      {
        key: 'string-to-number',
        question: 'What does Terraform do with the value given for `port`?',
        code: plain(`# variables.tf
variable "port" {
  type = number
}

# terraform.tfvars
port = "8080"`),
        correct: 'It accepts the value and converts it to the number 8080',
        wrong: [
          'It rejects the value, because a quoted value can never be a number',
          'It accepts the value and keeps it as the string `"8080"`',
          'It accepts the value but sets `var.port` to `null`',
        ],
        why: 'The type constraint says number, and the string `"8080"` is a valid representation of a number, so Terraform converts it automatically. Inside the module `var.port` is a number, not a string. A conversion that cannot work, such as `"eighty"`, would be rejected; a failed or successful conversion never produces `null`.',
      },
      {
        key: 'string-to-bool',
        difficulty: 3,
        question: 'What does Terraform do with the value given for `public` on the command line?',
        code: plain(`variable "public" {
  type = bool
}

$ terraform plan -var="public=yes"`),
        correct: 'It rejects the value: only `true` and `false` convert to a bool',
        wrong: [
          'It accepts the value: any non-empty string converts to `true`',
          'It accepts the value: `yes`, `on` and `1` are other spellings of `true`',
          'It accepts the value and keeps it as the string `"yes"`',
        ],
        why: 'A string converts to a bool only when it is exactly `"true"` or `"false"`. `yes` is neither, so the value does not satisfy the type constraint and Terraform reports an error. There is no notion of "truthy" strings in the Terraform language, and a variable with `type = bool` never holds a string.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-variables-outputs-collections',
    3,
    'A list is ordered and may repeat values, a set is neither, and a map looks values up by a string key.',
    [
      {
        key: 'map-lookup',
        difficulty: 1,
        question: 'Which expression is the image ID for `eu-west-1`?',
        code: plain(`variable "images" {
  type = map(string)
  default = {
    "eu-west-1" = "ami-0aaa1111bbbb2222c"
    "us-east-1" = "ami-0ddd3333eeee4444f"
  }
}`),
        correct: '`var.images["eu-west-1"]`',
        wrong: [
          '`var.images[0]`',
          '`var.images("eu-west-1")`',
          '`var.images.default["eu-west-1"]`',
        ],
        why: 'An element of a map is read with its key in square brackets. A map has no numeric positions, parentheses are for function calls, and `default` is an argument of the `variable` block, not an attribute of the value: `var.images` is the map itself.',
      },
      {
        key: 'choose-set',
        question:
          'A variable holds the names of the queues to create. Each name must occur once, the order is irrelevant, and the value will be given to `for_each` as it is. Which type fits best?',
        code: plain(`resource "aws_sqs_queue" "this" {
  for_each = var.queue_names
  name     = each.key
}`),
        correct: '`set(string)`',
        wrong: ['`list(string)`', '`tuple([string])`', '`map(list(string))`'],
        why: 'A set holds unique values without an order, and `for_each` accepts a set of strings directly. A list allows duplicates and would have to be converted with `toset`. A tuple with one element type describes exactly one element. A map of lists would give `each.key` a name but adds a value nobody needs.',
      },
      {
        key: 'set-behavior',
        difficulty: 4,
        question:
          'The variable below is given the value `["b", "a", "b"]` in `terraform.tfvars`. Which statement about `var.zones` is correct?',
        code: plain(`variable "zones" {
  type = set(string)
}`),
        correct: 'It has two elements, and `var.zones[0]` is an error because a set has no index',
        wrong: [
          'It has three elements, kept in the order in which they were written',
          'It has two elements, and `var.zones[0]` is `"b"`, the first one written',
          'It is rejected, because a set may not be given a duplicate value',
        ],
        why: 'Converting a list to a set removes duplicates and discards the order, so `var.zones` contains `a` and `b`. Because a set has no positions, an index such as `[0]` is not allowed; convert with `tolist` or iterate instead. Giving a duplicate is not an error: it simply disappears in the conversion.',
      },
    ],
  ),
  ...selectFamily(
    'tf-variables-outputs-object-access',
    3,
    'An object has named attributes. Which notations read one of them by name?',
    [
      {
        key: 'attribute',
        question: 'Which expressions read the port of the database described by this variable?',
        code: plain(`variable "db" {
  type = object({
    name = string
    port = number
  })
  default = {
    name = "orders"
    port = 5432
  }
}`),
        right: ['`var.db.port`', '`var.db["port"]`'],
        wrong: ['`var.db[1]`', '`var.db.default.port`', '`var.port`', '`var.db.value.port`'],
        why: 'An attribute of an object can be read with dot notation or with its name in square brackets; both forms give 5432. Objects are not ordered, so there is no position 1. `var.db` is already the value, so neither `default` nor `value` stands between it and the attribute, and `var.port` would be a separate variable.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-variables-outputs-structural-types',
    4,
    'Ask two questions of the data: are the keys fixed or free, and do all values have the same type?',
    [
      {
        key: 'map-of-objects',
        question:
          'A variable describes any number of services by name. For each one the module reads `each.value.image` (text), `each.value.replicas` (a number) and `each.value.public` (true or false). Which type constraint describes this value?',
        code: plain(`resource "aws_ecs_service" "this" {
  for_each      = var.services
  name          = each.key
  desired_count = each.value.replicas
}`),
        correct: '`map(object({ image = string, replicas = number, public = bool }))`',
        wrong: [
          '`object({ image = string, replicas = number, public = bool })`',
          '`list(map(string))`',
          '`map(tuple([string, number, bool]))`',
        ],
        why: 'The service names are free keys and every service has the same shape, which is a map; each element has fixed attribute names with different types, which is an object. The bare object describes a single service. A list of maps of strings loses the names and turns every value into a string. A tuple is read by position, so `each.value.replicas` would not exist.',
      },
      {
        key: 'optional-attributes',
        difficulty: 5,
        question:
          'The variable below is set to `{ name = "media", owner = "web" }`. What is the value of `var.bucket` inside the module?',
        code: plain(`variable "bucket" {
  type = object({
    name       = string
    versioning = optional(bool, true)
    prefix     = optional(string)
  })
}`),
        correct: '`name = "media"`, `versioning = true`, `prefix = null`; `owner` is discarded',
        wrong: [
          '`name = "media"`, `versioning = true`, `prefix = ""`; `owner` is discarded',
          '`name = "media"`, `owner = "web"`; the optional attributes are absent',
          'Nothing: the value is rejected because `owner` is not part of the type',
        ],
        why: 'An omitted optional attribute takes its default when one is given (`true`) and is `null` otherwise, never an empty string. When a value is converted to an object type, attributes that the type does not name are dropped, so `owner` disappears without an error. The result always has exactly the attributes of the type.',
      },
      {
        key: 'element-conversion',
        question: 'With the default below, what is the value of `var.labels[1]`?',
        code: plain(`variable "labels" {
  type    = list(string)
  default = ["blue", 7, true]
}`),
        correct: 'The string `"7"`: every element of a list is converted to the element type',
        wrong: [
          'The number 7: each element of a list keeps the type it was written with',
          'The string `"blue"`: the positions in a list are counted from 1',
          'Nothing: a default with mixed types is rejected for `list(string)`',
        ],
        why: 'All elements of a list have one type, here string, and Terraform converts each element to it, so the number becomes `"7"` and the bool becomes `"true"`. Positions start at 0, so index 1 is the second element. To keep a string, a number and a bool as they are, the type would have to be a tuple such as `tuple([string, number, bool])`.',
      },
    ],
  ),
  ...selectFamily(
    'tf-variables-outputs-setting-values',
    2,
    'The environment variable has a fixed prefix followed by the exact variable name, and the command line has two options for variables.',
    [
      {
        key: 'ways',
        question:
          'The configuration declares `variable "region"` without a default. Which of these give it a value for the next run without editing any `.tf` file?',
        code: plain(`variable "region" {
  type = string
}`),
        right: ['`export TF_VAR_region=eu-west-1`', '`terraform apply -var="region=eu-west-1"`'],
        wrong: [
          '`export TF_region=eu-west-1`',
          '`export TERRAFORM_VAR_REGION=eu-west-1`',
          '`terraform apply -set region=eu-west-1`',
          'A file `variables.txt` with the line `region = "eu-west-1"`',
        ],
        why: 'Terraform reads environment variables named `TF_VAR_` followed by the variable name in the same letter case, and takes single values from `-var` on the command line. Other prefixes are not recognized, there is no `-set` option, and a file is only read automatically when it is called `terraform.tfvars` or ends in `.auto.tfvars` (or the `.json` forms of these).',
      },
    ],
  ),
  ...selectFamily(
    'tf-variables-outputs-type-conversion',
    5,
    'Convert each value to its declared type element by element, and check the two things a tuple fixes: the type of each position and the number of positions.',
    [
      {
        key: 'statements',
        question: 'Which statements about the values that these variables receive are true?',
        code: plain(`# variables.tf
variable "tags"  { type = map(string) }
variable "ports" { type = list(number) }
variable "pair"  { type = tuple([string, number]) }

# terraform.tfvars
tags  = { owner = "data", cost_center = 4410, managed = true }
ports = ["80", "443"]
pair  = ["a", 1, 2]`),
        right: [
          '`var.tags["cost_center"]` is the string `"4410"`',
          '`var.ports[0] + 1` evaluates to the number 81',
        ],
        wrong: [
          '`var.tags["managed"]` is the bool `true`',
          '`var.pair` is accepted, and its third element is discarded',
          '`var.ports` is rejected, because its elements are written in quotes',
        ],
        why: 'Every value of a `map(string)` is converted to a string, so the number becomes `"4410"` and the bool becomes `"true"`. The elements of `list(number)` are converted from strings to numbers, so arithmetic works. A tuple needs exactly as many elements as its type lists, so three elements for a two-element tuple is an error; nothing is silently dropped there.',
      },
    ],
  ),
];

const expressions: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-expressions-conditional',
    1,
    'Read it as a question: the part before `?` is tested, then one of the two values is chosen. What must be true of the two values together?',
    [
      {
        key: 'choose',
        question: 'With `environment = "staging"`, which instance type does the resource get?',
        code: plain(`variable "environment" {
  type = string
}

resource "aws_instance" "api" {
  ami           = "ami-0abc12de34f567890"
  instance_type = var.environment == "prod" ? "m5.large" : "t3.micro"
}`),
        correct: '`t3.micro`',
        wrong: ['`m5.large`', '`staging`', '`false`'],
        why: 'A conditional expression has the form condition, `?`, value if true, `:`, value if false. `"staging" == "prod"` is false, so the value after the colon is used. The result is one of the two values, never the value that was compared or the result of the comparison itself.',
      },
      {
        key: 'result-type',
        difficulty: 4,
        question: 'With `big = true`, what is the value of `local.size`?',
        code: plain(`variable "big" {
  type = bool
}

locals {
  size = var.big ? 12 : "none"
}`),
        correct: 'The string `"12"`: both results are converted to one common type',
        wrong: [
          'The number 12: the result that is chosen keeps its own type',
          'The bool `true`: the result is converted to the type of the condition',
          'Nothing: results of different types make the expression invalid',
        ],
        why: 'Both result expressions of a conditional must have the same type. When they differ, Terraform looks for a type that both can be converted to; a number converts to a string, so the result is always a string here, `"12"` when the condition is true. Writing `tostring(12)` makes that intention explicit. The type of the condition plays no part in the result.',
      },
    ],
  ),
  ...selectFamily(
    'tf-expressions-operators',
    2,
    'Multiplication binds tighter than addition, comparison tighter than `&&`, and `==` compares the type as well as the value.',
    [
      {
        key: 'console',
        question:
          'Each line below is typed into `terraform console`. Which results are stated correctly?',
        code: plain(`> 2 + 3 * 4
> "5" == 5
> 7 % 3
> true && !true
> (2 + 3) * 4`),
        right: ['`2 + 3 * 4` gives 14', '`"5" == 5` gives `false`'],
        wrong: ['`7 % 3` gives 2', '`true && !true` gives `true`', '`(2 + 3) * 4` gives 14'],
        why: 'Multiplication is evaluated before addition, so the first line is 2 + 12. Equality is true only for the same type and the same value, and a string is not a number, so the second line is `false`. `%` is the remainder of the division, 1. `!true` is `false`, and `true && false` is `false`. Parentheses change the order, so the last line is 20.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-for',
    3,
    'Square brackets build a list and braces build a map with `key => value`; an `if` at the end drops elements.',
    [
      {
        key: 'list',
        difficulty: 2,
        question: 'With the default below, what is the value of `local.shouting`?',
        code: plain(`variable "names" {
  type    = list(string)
  default = ["ana", "raj"]
}

locals {
  shouting = [for n in var.names : upper(n)]
}`),
        correct: '`["ANA", "RAJ"]`',
        wrong: ['`{ ana = "ANA", raj = "RAJ" }`', '`"ANA,RAJ"`', '`["ana", "raj", "ANA", "RAJ"]`'],
        why: 'A `for` expression in square brackets produces one result per input element, in the same order, here the upper-case form of each name. A map would need braces and `=>`, a single string would need `join`, and the input elements are transformed, not kept beside the results.',
      },
      {
        key: 'map-filter',
        question: 'What is the value of `local.active_roles` in the block below?',
        code: plain(`locals {
  users = {
    ana = { role = "admin", active = true }
    raj = { role = "viewer", active = false }
    li  = { role = "editor", active = true }
  }

  active_roles = { for name, u in local.users : name => u.role if u.active }
}`),
        correct: '`{ ana = "admin", li = "editor" }`',
        wrong: [
          '`{ ana = "admin", raj = "viewer", li = "editor" }`',
          '`["admin", "editor"]`',
          '`{ admin = "ana", editor = "li" }`',
        ],
        why: 'Braces with `name => u.role` build a map from each user name to the role, and the `if` clause keeps only the elements for which `u.active` is true, so `raj` is left out. A list would need square brackets, and the key is the expression before `=>`, here the name, not the role.',
      },
      {
        key: 'grouping',
        difficulty: 5,
        question: 'What is the value of `local.by_role` in the block below?',
        code: plain(`locals {
  roles = {
    ana = "admin"
    raj = "viewer"
    li  = "viewer"
  }

  by_role = { for name, role in local.roles : role => name... }
}`),
        correct: '`{ admin = ["ana"], viewer = ["li", "raj"] }`',
        wrong: [
          '`{ admin = "ana", viewer = "raj" }`',
          '`{ admin = ["ana"], viewer = ["raj", "li"] }`',
          'An error, because the key `viewer` is produced twice',
        ],
        why: 'The three dots after the value switch on grouping mode: values that share a key are collected into a list, so every role maps to a list of names. A map is iterated in the lexical order of its keys (`ana`, `li`, `raj`), which gives `["li", "raj"]`, not the order in which the lines were written. Without the dots, the repeated key would indeed be an error.',
      },
    ],
  ),
  ...selectFamily(
    'tf-expressions-splat-list',
    2,
    'A counted resource is a list of objects. What does asking every element for one attribute give back?',
    [
      {
        key: 'count',
        question: 'Which statements about the value of the output `private_ips` are true?',
        code: plain(`resource "aws_instance" "web" {
  count         = 3
  ami           = "ami-0abc12de34f567890"
  instance_type = "t3.micro"
}

output "private_ips" {
  value = aws_instance.web[*].private_ip
}`),
        right: [
          'It is a list with the private IP address of each of the three instances',
          'It is the same value as `[for i in aws_instance.web : i.private_ip]`',
        ],
        wrong: [
          'It is the private IP address of the instance that was created last',
          'It is a map from each instance index to the whole instance object',
          'It is one string with the three addresses separated by commas',
        ],
        why: 'A resource with `count` is a list of objects, and `[*].private_ip` takes that attribute from every element, which is exactly what the equivalent `for` expression does. The result is a list in index order: not a single element, not a map, and not a joined string (that would take `join`).',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-splat',
    4,
    '`[*]` is a short form of a `for` expression over a list. What is a `for_each` resource, if not a list?',
    [
      {
        key: 'for-each',
        question:
          'The output below is rejected. Which value for the output returns the URL of every queue?',
        code: plain(`resource "aws_sqs_queue" "work" {
  for_each = toset(["high", "low"])
  name     = "work-\${each.key}"
}

output "queue_urls" {
  value = aws_sqs_queue.work[*].url
}`),
        correct: '`[for q in aws_sqs_queue.work : q.url]`',
        wrong: [
          '`aws_sqs_queue.work.*.url`',
          '`aws_sqs_queue.work[each.key].url`',
          '`aws_sqs_queue.work[0].url`',
        ],
        why: 'A resource with `for_each` is a map of objects, and the splat operator only works on lists, sets and tuples. A `for` expression iterates over the values of the map and collects each URL. The older `.*` form is also a splat and has the same limit, `each.key` exists only inside the block that has the `for_each`, and a map has no element 0.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-string-templates',
    1,
    'Inside a string, `${ ... }` inserts a value and `%{ ... }` controls which text is produced.',
    [
      {
        key: 'interpolation',
        question: 'With `project = "atlas"` and `environment = "qa"`, what is the bucket called?',
        code: plain(`resource "aws_s3_bucket" "web" {
  bucket = "\${var.project}-\${var.environment}-web"
}`),
        correct: '`atlas-qa-web`',
        wrong: ['`${var.project}-${var.environment}-web`', '`atlasqaweb`', '`atlas-qa`'],
        why: 'Each `${ ... }` sequence is replaced by the value of the expression inside it, and everything else in the string, here the hyphens and `-web`, is kept as written. The sequences are not left in the result, and literal text between and after them is not removed.',
      },
      {
        key: 'directive',
        difficulty: 3,
        question:
          'With `tls = false` and `host = "api.example.com"`, what is the value of `local.url`?',
        code: plain(`locals {
  url = "%{ if var.tls }https%{ else }http%{ endif }://\${var.host}"
}`),
        correct: '`http://api.example.com`',
        wrong: [
          '`https://api.example.com`',
          '`httpshttp://api.example.com`',
          '`false://api.example.com`',
        ],
        why: 'A `%{ if }` directive produces the text up to `%{ else }` when its condition is true and the text between `%{ else }` and `%{ endif }` when it is false. `var.tls` is false, so only `http` is produced, followed by the literal `://` and the interpolated host. The directive never prints both branches or the condition.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-collection-functions',
    3,
    'Work from the inside out, and for a function of several maps or a function with a fallback, ask which argument has the last word.',
    [
      {
        key: 'merge',
        question: 'What does this call of `merge` in `terraform console` evaluate to?',
        code: plain(`> merge({ env = "dev", team = "core" }, { env = "prod" })`),
        correct: '`{ env = "prod", team = "core" }`',
        wrong: [
          '`{ env = "dev", team = "core" }`',
          '`{ env = ["dev", "prod"], team = "core" }`',
          'An error, because the key `env` occurs in both maps',
        ],
        why: '`merge` combines its arguments into one map, and when a key occurs more than once the argument that comes later wins. So `env` takes the value from the second map and `team` is carried over. Values are not collected into lists, and a repeated key is exactly what `merge` is designed to handle.',
      },
      {
        key: 'element',
        difficulty: 4,
        question:
          'A module spreads instances over zones with the expression below. What is its value when `count.index` is 4?',
        code: plain(`locals {
  zones = ["a", "b", "c"]
}

resource "aws_instance" "node" {
  count             = 5
  ami               = "ami-0abc12de34f567890"
  instance_type     = "t3.micro"
  availability_zone = "eu-west-1\${element(local.zones, count.index)}"
}`),
        correct: '`eu-west-1b`: `element` wraps around, and 4 modulo 3 is 1',
        wrong: [
          '`eu-west-1c`: an index past the end gives the last element',
          '`eu-west-1a`: an index past the end starts again at the first element',
          'An error: index 4 does not exist in a list of three elements',
        ],
        why: '`element` takes the index modulo the length of the list, so index 4 in a list of three is index 1, which is `b`. This wrap-around is the reason to use `element`; the plain index syntax `local.zones[4]` would be an error. Wrapping does not mean clamping to the last element, and index 3, not index 4, is the one that lands on `a` again.',
      },
    ],
  ),
  ...selectFamily(
    'tf-expressions-function-results',
    3,
    'For each call, say what type comes back before you work out the value.',
    [
      {
        key: 'console',
        question:
          'Each line below is typed into `terraform console`. Which results are stated correctly?',
        code: plain(`> coalesce("", "fallback")
> length(toset(["x", "x", "y"]))
> concat(["a"], ["b"])
> contains(["a", "b"], "c")
> keys({ b = 1, a = 2 })`),
        right: [
          '`coalesce("", "fallback")` gives `"fallback"`',
          '`length(toset(["x", "x", "y"]))` gives 2',
        ],
        wrong: [
          '`concat(["a"], ["b"])` gives `"ab"`',
          '`contains(["a", "b"], "c")` gives an error',
          '`keys({ b = 1, a = 2 })` gives `["b", "a"]`',
        ],
        why: '`coalesce` returns its first argument that is neither null nor an empty string. `toset` removes the duplicate, so the set has two elements. `concat` joins lists into one list, `["a", "b"]`; joining strings is `join`. `contains` answers with a bool, here `false`. `keys` returns the keys in lexical order, `["a", "b"]`.',
      },
    ],
  ),
  ...selectFamily(
    'tf-expressions-templatefile',
    3,
    'One function returns the bytes of a file as they are; the other treats the file as a template and fills it in.',
    [
      {
        key: 'render',
        question:
          'The instance below starts with the literal text `${port}` in its script. Which statements about fixing this are true?',
        code: plain(`# init.tftpl
#!/bin/sh
exec /opt/app/server --listen \${port}

# main.tf
resource "aws_instance" "app" {
  ami           = "ami-0abc12de34f567890"
  instance_type = "t3.micro"
  user_data     = file("\${path.module}/init.tftpl")
}`),
        right: [
          '`templatefile("${path.module}/init.tftpl", { port = var.port })` renders the script',
          'Inside the template the value is written `${port}`, without a `var.` prefix',
        ],
        wrong: [
          '`file` renders the template once the file is renamed to `init.tf`',
          '`file("${path.module}/init.tftpl", { port = var.port })` renders the script',
          'The template file may be created by a `local_file` resource in the same apply',
        ],
        why: '`file` returns the content of a file unchanged, whatever its name, and takes no second argument. `templatefile` reads the file as a template and replaces `${ ... }` sequences with the values of the object passed as its second argument; those keys are used directly by name. Functions are evaluated before any resource is created, so the file must already exist on disk.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-cidrsubnet',
    4,
    'The second argument makes the prefix longer; the third numbers the networks of that new size, starting at 0.',
    [
      {
        key: 'third-subnet',
        question: 'What does this call of `cidrsubnet` in `terraform console` evaluate to?',
        code: plain(`> cidrsubnet("10.0.0.0/16", 8, 2)`),
        correct: '`"10.0.2.0/24"`',
        wrong: ['`"10.0.0.2/24"`', '`"10.2.0.0/24"`', '`"10.0.2.0/8"`'],
        why: '`cidrsubnet(prefix, newbits, netnum)` adds `newbits` to the prefix length, so a /16 becomes a /24, and `netnum` selects one of the networks of that size: number 2 is `10.0.2.0/24`. The 8 is added to the prefix length, it does not replace it, and the network number goes into the new bits, the third octet here, not into the host part.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-try-can',
    4,
    '`try` and `can` deal with expressions that fail while they are being evaluated. Which mistakes does Terraform find before it evaluates anything?',
    [
      {
        key: 'fallback',
        question:
          '`settings.json` contains `{"retries": 3}`. What is the value of `local.timeout`?',
        code: plain(`locals {
  settings = jsondecode(file("\${path.module}/settings.json"))
  timeout  = try(local.settings.timeout, 30)
}`),
        correct: '30: reading the missing attribute fails, so `try` returns its next argument',
        wrong: [
          '`null`: a missing attribute of decoded JSON is read as `null`',
          '3: `try` returns the first attribute that the object does contain',
          'Nothing: the plan fails because the object has no `timeout`',
        ],
        why: '`try` evaluates its arguments in order and returns the first one that does not produce an error. The decoded object has no `timeout` attribute, so the first argument fails and the fallback 30 is returned. Reading a missing attribute is an error, not `null`, and `try` exists so that such an error does not stop the plan.',
      },
      {
        key: 'validation',
        question:
          'The variable below is given the value `img-4410`. What does `can(...)` return, and what follows?',
        code: plain(`variable "image_id" {
  type = string

  validation {
    condition     = can(regex("^ami-", var.image_id))
    error_message = "The image ID must start with ami-."
  }
}`),
        correct: '`false`, because `regex` fails without a match, so the value is rejected',
        wrong: [
          '`true`, because the expression is valid Terraform, so the value is accepted',
          'An error from `regex`, which `can` passes on, so the message is not shown',
          '`null`, which a validation treats in the same way as a passing condition',
        ],
        why: '`regex` raises an error when the pattern does not match, and `can` turns "this expression raised an error" into `false` and success into `true`. The condition is therefore false, and Terraform stops with the `error_message` of the validation. `can` never passes the error on and never returns `null`.',
      },
      {
        key: 'static-error',
        difficulty: 5,
        question:
          'The author meant `local.settings` but typed the name below, and no local value called `setings` is declared. What does Terraform do?',
        code: plain(`locals {
  settings = jsondecode(file("\${path.module}/settings.json"))
  timeout  = try(local.setings.timeout, 30)
}`),
        correct: 'It reports an error: a reference to an undeclared object is not caught by `try`',
        wrong: [
          'It sets `local.timeout` to 30, because the first argument cannot be evaluated',
          'It sets `local.timeout` to `null`, because an undeclared local value is `null`',
          'It sets `local.timeout` to 30 and prints a warning about the unknown name',
        ],
        why: '`try` only catches errors that arise while an expression is evaluated, such as a missing attribute in data whose shape is not known beforehand. A reference to a local value that does not exist is wrong whatever the data is, and Terraform reports it as an error before evaluation. That is deliberate: `try` should not hide a typing mistake.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-functions-and-console',
    2,
    'Ask where the function comes from: the language itself, a provider, or nowhere at all.',
    [
      {
        key: 'console',
        difficulty: 1,
        question: 'What is the command in this session for?',
        code: plain(`$ terraform console
> max(5, 12, 9)
12
> upper("web")
"WEB"`),
        correct:
          'Trying out expressions against the configuration and state, without changing anything',
        wrong: [
          'Running the functions of a configuration file against the real infrastructure',
          'Opening a shell on a server that the configuration has created',
          'Rewriting the expressions of a configuration file into the standard format',
        ],
        why: '`terraform console` is an interactive prompt that evaluates expressions, with the variables, resources and state of the current directory available. It is the quickest way to learn what a function returns. It creates and changes no infrastructure, it is not a remote shell, and formatting files is the job of `terraform fmt`.',
      },
      {
        key: 'user-defined',
        question:
          'A team wants to write its naming rule once and call it in twelve places, and tries the block below. What does Terraform make of it?',
        code: plain(`function "resource_name" {
  params = [service, environment]
  result = "\${service}-\${environment}"
}`),
        correct:
          'It is rejected: the language has built-in functions but no way to define your own',
        wrong: [
          'It is accepted in any `.tf` file and called as `resource_name("api", "qa")`',
          'It is accepted only in a file named `functions.tf` in the root module',
          'It is accepted once `terraform init` has registered the new function',
        ],
        why: 'The Terraform language cannot define functions in configuration: there is no `function` block. Reuse comes from local values, which name an expression, and from modules. Functions that are not built in can only come from a provider, which is separate software, not from a file name or from `terraform init`.',
      },
      {
        key: 'provider-defined',
        difficulty: 3,
        question:
          'A company publishes an in-house provider, declared below. What kind of function does the local value call?',
        code: plain(`terraform {
  required_providers {
    naming = {
      source = "example-corp/naming"
    }
  }
}

locals {
  bucket_name = provider::naming::slug(var.service_title)
}`),
        correct: 'A function supplied by the provider whose local name is `naming`',
        wrong: [
          'A built-in function that only works on resources of the `naming` provider',
          'A function that the module author defined in a block named `provider`',
          'An output of a child module named `naming`, called like a function',
        ],
        why: 'Providers can expose functions, and they are called as `provider::<local name>::<function>`, where the local name is the key in `required_providers`. Built-in functions have no prefix, the language has no blocks for defining functions, and module outputs are read as `module.<name>.<output>` and are values, not functions.',
      },
    ],
  ),
  ...selectFamily(
    'tf-expressions-dynamic-basics',
    3,
    'The label of a `dynamic` block names the nested block to produce and, unless told otherwise, the variable that holds the current element.',
    [
      {
        key: 'ports',
        question:
          'With `ports = [80, 443, 8080]`, which statements about this configuration are true?',
        code: plain(`variable "ports" {
  type = list(number)
}

resource "aws_security_group" "web" {
  name = "web"

  dynamic "ingress" {
    for_each = var.ports

    content {
      from_port   = ingress.value
      to_port     = ingress.value
      protocol    = "tcp"
      cidr_blocks = ["0.0.0.0/0"]
    }
  }
}`),
        right: [
          'Three `ingress` blocks are generated inside the one security group',
          'In `content`, `ingress.value` is the port of the block being generated',
        ],
        wrong: [
          'Three security groups are created, each with a single `ingress` block',
          'In `content`, `ingress.key` is the port of the block being generated',
          '`for_each` must be a map or a set of strings here, as it must on a resource',
        ],
        why: 'A `dynamic` block generates one nested block of the type named by its label for each element of `for_each`, inside the same resource. The current element is available under the name of the label: `.value` is the element and, for a list, `.key` is its index. Unlike the `for_each` meta-argument of a resource, this one accepts any collection, including a list.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-dynamic-details',
    4,
    'What name does the current element have inside `content`, and which blocks does Terraform need to read before it can evaluate any expression?',
    [
      {
        key: 'iterator',
        question:
          'Terraform rejects the references inside `content`. Which change makes the block valid?',
        code: plain(`dynamic "ingress" {
  for_each = var.rules
  iterator = rule

  content {
    from_port   = ingress.value.port
    to_port     = ingress.value.port
    protocol    = ingress.value.protocol
    cidr_blocks = ingress.value.sources
  }
}`),
        correct: 'Write `rule.value` in place of `ingress.value` inside `content`',
        wrong: [
          'Write `each.value` in place of `ingress.value` inside `content`',
          'Write `var.rules.value` in place of `ingress.value` inside `content`',
          'Put the `iterator` argument inside the `content` block',
        ],
        why: 'The `iterator` argument renames the variable for the current element. Without it the name is the label, `ingress`; with `iterator = rule` only `rule.key` and `rule.value` exist. `each.value` belongs to the `for_each` meta-argument of resources and modules, `var.rules` is the whole collection, and `iterator` is an argument of the `dynamic` block itself.',
      },
      {
        key: 'meta-argument-blocks',
        difficulty: 5,
        question:
          'To protect the bucket only in production, a team writes the block below. Why can this approach not work?',
        code: plain(`resource "aws_s3_bucket" "archive" {
  bucket = "archive-example"

  dynamic "lifecycle" {
    for_each = var.environment == "prod" ? [1] : []

    content {
      prevent_destroy = true
    }
  }
}`),
        correct:
          'A `dynamic` block cannot generate `lifecycle`, which Terraform reads before any expression',
        wrong: [
          'A `dynamic` block needs a map for `for_each`, and both results here are lists',
          'A `dynamic` block must generate at least one block, and here it may generate none',
          'A `dynamic` block cannot use a conditional expression in its `for_each` argument',
        ],
        why: '`dynamic` generates only the nested blocks that belong to the resource type. Blocks for meta-arguments, such as `lifecycle`, are processed before Terraform evaluates expressions, so they cannot be generated, and `lifecycle` settings must be literal values anyway. The rest of the block is fine: `for_each` accepts a list, an empty collection simply generates nothing, and a conditional is an ordinary expression.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-variable-validation',
    2,
    'A validation belongs to one input variable. When can Terraform check an input, compared with a resource?',
    [
      {
        key: 'rejected-value',
        question: 'What happens when the command below is run?',
        code: plain(`variable "environment" {
  type = string

  validation {
    condition     = contains(["dev", "staging", "prod"], var.environment)
    error_message = "The environment must be dev, staging or prod."
  }
}

$ terraform plan -var="environment=qa"`),
        correct: 'Terraform stops with the error message before it produces a plan',
        wrong: [
          'Terraform prints the message as a warning and then shows the plan',
          'Terraform shows the plan, and the error appears when it is applied',
          'Terraform replaces the value with `dev`, the first allowed value',
        ],
        why: '`contains` returns false for `qa`, so the condition fails. Variable validations are evaluated first, before a plan is generated, and a failure is an error that stops the operation and shows `error_message`. It is not a warning, it does not wait for apply, and Terraform never substitutes another value.',
      },
    ],
  ),
  ...selectFamily(
    'tf-expressions-validation-parts',
    3,
    'A custom condition is a pair: an expression that must be true, and what to tell the user when it is not.',
    [
      {
        key: 'statements',
        question: 'Which statements about the block below are true?',
        code: plain(`variable "replicas" {
  type = number

  validation {
    condition     = var.replicas >= 1 && var.replicas <= 10
    error_message = "The number of replicas must be between 1 and 10."
  }
}`),
        right: [
          'A value is accepted only if `condition` evaluates to `true` for it',
          'With the value 12, the operation stops and `error_message` is shown',
        ],
        wrong: [
          'With the value 12, a warning is shown and 10 replicas are created',
          'The condition is evaluated after the resources that use the variable exist',
          'The `validation` block may also be written beside the `variable` block',
        ],
        why: 'A `validation` block sits inside the `variable` block it checks. Its `condition` must be true for the value to be accepted; otherwise Terraform reports an error with the `error_message` and stops, before any plan is made and long before a resource exists. A failed validation is never downgraded to a warning, and the value is never adjusted.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-conditions-on-resources',
    4,
    'Is the rule an assumption that must hold before the object is made, or a guarantee about the object afterwards? And must a failure stop the run?',
    [
      {
        key: 'precondition',
        question:
          'The instance type below only runs images built for `x86_64`. The team wants Terraform to stop with a clear message, before it creates the instance, if the image that was found has another architecture. Where does the rule belong?',
        code: plain(`data "aws_ami" "app" {
  most_recent = true
  owners      = ["self"]
}

resource "aws_instance" "app" {
  ami           = data.aws_ami.app.id
  instance_type = "t3.micro"
}`),
        correct: 'In a `precondition` block inside `lifecycle` of `aws_instance.app`',
        wrong: [
          'In a `check` block with an `assert` on `data.aws_ami.app.architecture`',
          'In a `validation` block of a new variable named `architecture`',
          'In a `postcondition` block inside `lifecycle` of `aws_instance.app`',
        ],
        why: 'A precondition states an assumption the resource makes and is evaluated before the resource is created; if it fails, Terraform reports the error and does not create the instance. A `check` block only warns and does not block. A variable validation can test an input, but the architecture comes from a data source. A postcondition on the instance runs after the instance exists.',
      },
      {
        key: 'postcondition',
        difficulty: 5,
        question:
          'During `terraform apply`, the postcondition below fails. `aws_route53_record.app` refers to `aws_instance.app.public_dns`. What is the situation after the run?',
        code: plain(`resource "aws_instance" "app" {
  ami           = "ami-0abc12de34f567890"
  instance_type = "t3.micro"

  lifecycle {
    postcondition {
      condition     = self.public_dns != ""
      error_message = "The instance must have a public DNS name."
    }
  }
}`),
        correct: 'The instance exists, the run ended with an error, and the record was not created',
        wrong: [
          'The instance was destroyed again, because a failed condition rolls the change back',
          'The instance and the record exist, and the message was shown as a warning',
          'Neither exists, because a postcondition is evaluated before its resource is created',
        ],
        why: 'A postcondition is evaluated after its resource has been created or changed, and `self` is that resource. A failure is an error, so Terraform does not continue to objects that depend on the resource, such as the record. It does not undo what has already been done: the instance stays and is in state. Only a `check` block reports a failure as a warning.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-expressions-check-warning',
    3,
    'Read the first word of the message and the last line of the output together.',
    [
      {
        key: 'apply-continues',
        question: 'What does this output say about the apply?',
        code: plain(`aws_instance.app: Creation complete after 34s [id=i-0abc12de34f567890]

Warning: Check block assertion failed

  on main.tf line 41, in check "health":

The service did not answer with status 200.

Apply complete! Resources: 1 added, 0 changed, 0 destroyed.`),
        correct:
          'The change was applied; the failed assertion of the `check` block is only reported',
        wrong: [
          'The change was rolled back, because an assertion of a `check` block failed',
          'The change is on hold until the `check` block passes on a second apply',
          'The instance is marked for replacement on the next apply because of the failure',
        ],
        why: 'A `check` block verifies something about the infrastructure as a whole, and a failed assertion produces a warning, not an error. The operation is not blocked: the apply completes and the resources are created. Nothing is rolled back, put on hold or marked for replacement. Use a precondition or postcondition when a failure must stop the run.',
      },
    ],
  ),
  ...selectFamily(
    'tf-expressions-check-block',
    4,
    'A `check` block stands outside every resource. What does that say about when it runs, what it may contain, and how serious a failure is?',
    [
      {
        key: 'statements',
        question: 'Which statements about this block are true?',
        code: plain(`check "health" {
  data "http" "probe" {
    url = "https://\${aws_lb.app.dns_name}/healthz"
  }

  assert {
    condition     = data.http.probe.status_code == 200
    error_message = "The service did not answer with status 200."
  }
}`),
        right: [
          'It is evaluated as the last step of a plan or an apply',
          'A failed assertion is shown as a warning and does not stop the operation',
        ],
        wrong: [
          'Resources elsewhere in the module can refer to `data.http.probe`',
          'It is evaluated only when `terraform validate` is run',
          'A failed assertion makes Terraform replace `aws_lb.app` on the next apply',
        ],
        why: 'Terraform evaluates `check` blocks at the end of every plan and apply, and reports a failed assertion as a warning without blocking anything. A data source declared inside a `check` block is scoped to that block and cannot be used outside it. `terraform validate` checks the configuration without reaching any remote service, and a check never changes what Terraform plans for a resource.',
      },
    ],
  ),
];

const sensitiveData: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-sensitive-data-sensitive-marking',
    1,
    'Marking a value sensitive changes what Terraform prints. Does it change what Terraform stores?',
    [
      {
        key: 'plan-placeholder',
        question:
          'The resource sets `prefix = var.team_code`. Which argument in the `variable "team_code"` block makes the plan show the placeholder below?',
        code: plain(`  # random_pet.name will be created
  + resource "random_pet" "name" {
      + id        = (known after apply)
      + length    = 2
      + prefix    = (sensitive value)
      + separator = "-"
    }`),
        correct: '`sensitive = true`',
        wrong: ['`nullable = false`', '`ephemeral = true`', '`description = "secret"`'],
        why: 'A variable declared with `sensitive = true` is redacted wherever the CLI would print it, so the plan shows `(sensitive value)` for the argument that uses it. `nullable` controls whether `null` may be passed, a description is only documentation, and an ephemeral variable could not be assigned to an ordinary resource argument at all.',
      },
      {
        key: 'output-placeholder',
        question: 'What does the placeholder in the last line of this output mean?',
        code: plain(`Apply complete! Resources: 2 added, 0 changed, 0 destroyed.

Outputs:

db_host     = "orders.db.internal"
db_password = <sensitive>`),
        correct: 'The output is marked sensitive, so the CLI hides its value in this listing',
        wrong: [
          'The output has no value yet and is filled in by the next apply',
          'The output was deleted from state as soon as the apply had finished',
          'The output is encrypted, and the placeholder is its encrypted form',
        ],
        why: 'An output declared with `sensitive = true` is listed with a placeholder so that the value does not appear on the screen or in a log. The value exists and is stored in state like every other output; it is neither missing, removed nor encrypted. Hiding in the display is all that the marking does.',
      },
      {
        key: 'state-plain-text',
        difficulty: 2,
        question:
          'The variable behind this value is declared with `sensitive = true`, and the plan showed `(sensitive value)`. Why can the value be read with the command below?',
        code: plain(`$ grep -n "admin_password" terraform.tfstate
47:            "admin_password": "correct-horse-example",`),
        correct: 'The marking only redacts CLI output; state stores the value in plain text',
        wrong: [
          'The marking stops working once the first apply has completed',
          'The state shows a hash of the value, which only looks like the password',
          'The `grep` command decrypts the state with the credentials of the user',
        ],
        why: 'Terraform has to record the real values of resource attributes in state in order to compare them later, and `sensitive` does not change that: it hides the value in plan, apply and output listings only. The local state file is plain JSON, with no hashing or encryption, so anyone who can read the file can read the secret. This is why the state itself must be protected.',
      },
    ],
  ),
  ...selectFamily(
    'tf-sensitive-data-output-error',
    3,
    'Terraform refuses to print a sensitive value by accident. Which changes tell it that the author has made a decision?',
    [
      {
        key: 'two-ways',
        question:
          '`db_password` is declared with `sensitive = true`, and the root module contains the output below. Which changes would each make Terraform accept the configuration?',
        code: plain(`output "connection" {
  value = "postgres://app:\${var.db_password}@db.internal/orders"
}

Error: Output refers to sensitive values

  on outputs.tf line 1:
   1: output "connection" {`),
        right: [
          'Add `sensitive = true` to the output block',
          'Wrap the value of the output in `nonsensitive(...)`',
        ],
        wrong: [
          'Add `ephemeral = true` to the output block',
          'Add `description = "contains a secret"` to the output block',
          'Move the output block into a file named `secrets.tf`',
        ],
        why: 'A value built from a sensitive variable is itself sensitive, and a root output may only carry it when the output is marked `sensitive = true`, which also hides it in listings. `nonsensitive` removes the marking, so the error goes too, but the password is then printed, which is rarely what is wanted. A root module output cannot be ephemeral, and a description or a file name changes nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-propagation',
    4,
    'Terraform tracks where a sensitive value flows. What can it know about the parts of a string built from one?',
    [
      {
        key: 'derived-string',
        question:
          'Only `db_password` is declared sensitive. What does the plan show for the `value` argument of the parameter?',
        code: plain(`locals {
  connection = "postgres://\${var.db_user}:\${var.db_password}@\${var.db_host}/orders"
}

resource "aws_ssm_parameter" "connection" {
  name  = "/orders/connection"
  type  = "String"
  value = local.connection
}`),
        correct:
          '`(sensitive value)`: a value derived from a sensitive one is sensitive as a whole',
        wrong: [
          'The string with only the password part replaced by asterisks',
          'The complete string: a local value does not keep the marking',
          'An error: a sensitive value cannot be interpolated into a string',
        ],
        why: 'The marking follows the value through expressions. A string that was built from a sensitive variable is sensitive in its entirety, because Terraform cannot tell which characters came from the secret, so the plan redacts the whole argument. Local values keep the marking, and using a sensitive value in an expression is allowed.',
      },
      {
        key: 'for-each',
        question:
          'The variable below is declared sensitive, and Terraform rejects the `for_each` argument. Why?',
        code: plain(`variable "api_keys" {
  type      = map(string)
  sensitive = true
}

resource "aws_ssm_parameter" "key" {
  for_each = var.api_keys
  name     = "/keys/\${each.key}"
  type     = "SecureString"
  value    = each.value
}`),
        correct: 'The keys of `for_each` become part of resource addresses, which are always shown',
        wrong: [
          'A sensitive variable can be read in `provider` blocks only, not in resources',
          'A sensitive map cannot be converted to the set that `for_each` requires',
          'A sensitive variable must also be ephemeral before a resource can use it',
        ],
        why: 'Terraform identifies each instance by its `for_each` key and prints that key in every plan and in state addresses, so it cannot keep it hidden; a sensitive value is therefore not allowed as the `for_each` argument. Sensitive variables can be used in resource arguments, `for_each` accepts maps as well as sets, and an ephemeral value could not be used here either.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-nonsensitive',
    3,
    'The function makes a claim on behalf of the author: this particular value is safe to show.',
    [
      {
        key: 'hash',
        question:
          '`deploy_token` is a sensitive variable. What does `nonsensitive` change in this output?',
        code: plain(`output "deploy_token_fingerprint" {
  value = nonsensitive(sha256(var.deploy_token))
}`),
        correct: 'It removes the sensitive marking, so the fingerprint is printed in plain text',
        wrong: [
          'It encrypts the fingerprint before the value is written to state',
          'It keeps the fingerprint out of state while still printing it',
          'It hides the fingerprint in state as well as in CLI output',
        ],
        why: 'The hash is derived from a sensitive variable, so Terraform treats it as sensitive too. `nonsensitive` returns the same value without the marking, which lets the output be shown without `sensitive = true`. The author is responsible for the judgment that a hash reveals nothing useful. The function has no effect on what is stored in state and encrypts nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-output-command',
    3,
    'The listing of all outputs protects a sensitive value. Which forms of the command are meant for programs and for a single value?',
    [
      {
        key: 'json',
        question:
          'After the listing below, a script runs `terraform output -json`. What does it receive for `db_password`?',
        code: plain(`$ terraform output
db_host = "orders.db.internal"
db_password = <sensitive>`),
        correct: 'The real password in plain text, together with a flag that it is sensitive',
        wrong: [
          'The same placeholder, `<sensitive>`, as a JSON string',
          'Nothing: sensitive outputs are left out of the JSON document',
          'A hash of the password that can be compared but not reversed',
        ],
        why: 'The redaction applies to the human-readable listing of all outputs. With `-json` or `-raw`, and when a single output is requested by name, Terraform prints sensitive values in plain text, because these forms exist to hand values to other programs. A script must therefore treat that output as a secret and keep it out of logs.',
      },
    ],
  ),
  ...selectFamily(
    'tf-sensitive-data-pipeline-leak',
    4,
    'Go through the commands and ask of each: does it redact sensitive values, or does it exist to hand values over?',
    [
      {
        key: 'log',
        question:
          'Both the variable `db_password` and the output `db_password` are marked sensitive, and the pipeline log is readable by the whole company. Which steps write the password into that log?',
        code: plain(`steps:
  - terraform plan -out=tfplan
  - terraform apply tfplan
  - terraform output
  - terraform output db_password
  - terraform output -json`),
        right: ['`terraform output db_password`', '`terraform output -json`'],
        wrong: ['`terraform plan -out=tfplan`', '`terraform apply tfplan`', '`terraform output`'],
        why: 'Plan and apply print `(sensitive value)` for sensitive values, and the plain `terraform output` listing prints `<sensitive>`. Asking for one output by name, or using `-json` or `-raw`, prints the value in plain text, so these two steps put the password into the log. The saved plan file also contains the secret, but it is a file, not log output.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-saved-plan',
    3,
    'A saved plan must contain everything that apply needs in order to carry it out later.',
    [
      {
        key: 'artifact',
        question:
          'The configuration takes a database password from a sensitive variable. A pipeline publishes the file from the first step as a build artifact that every employee can download. What is the risk?',
        code: plain(`$ terraform plan -out=tfplan
$ terraform show tfplan
  + password = (sensitive value)`),
        correct:
          'The plan file holds the password in readable form, even though the display redacts it',
        wrong: [
          'None: a saved plan stores only resource addresses and no argument values',
          'None: a saved plan is encrypted with a key that is kept in the state',
          'The plan file holds the cloud credentials of the provider, but not the password',
        ],
        why: 'A saved plan records the planned values of every argument so that apply can use them, and that includes sensitive ones. Redaction happens only when Terraform renders the plan for people. Terraform does not encrypt plan files, so a plan file has to be handled like state: stored privately and removed after use.',
      },
    ],
  ),
  ...selectFamily(
    'tf-sensitive-data-protect-state',
    3,
    'If secrets end up in state, the state is the thing to guard: where it lives, how it is stored, and who can open it.',
    [
      {
        key: 'measures',
        question:
          'The state of the configuration below contains a database password. Which measures protect that password?',
        code: plain(`$ ls -a
.git  .terraform  main.tf  terraform.tfstate  terraform.tfstate.backup

$ git status --short
?? terraform.tfstate
?? terraform.tfstate.backup`),
        right: [
          'Moving state to a remote backend that encrypts it at rest',
          'Limiting who may read the state with access controls on the backend',
        ],
        wrong: [
          'Committing both state files to the private Git repository of the team',
          'Marking every variable of the configuration with `sensitive = true`',
          'Encoding the password with `base64encode` before it is used',
        ],
        why: 'State holds secrets in plain text, so it should live in a remote backend with encryption at rest and be readable only by the people and pipelines that need it. A Git repository keeps every version forever and copies it to every clone. `sensitive` affects only what the CLI prints, and Base64 is an encoding that anyone can reverse, not protection.',
      },
    ],
  ),
  ...selectFamily(
    'tf-sensitive-data-gitignore',
    2,
    'Which files hold real values, and which file does the team need to share so that everyone installs the same providers?',
    [
      {
        key: 'patterns',
        question:
          '`secret.auto.tfvars` holds an API key. Which entries belong in `.gitignore` so that no secret is committed from this directory?',
        code: plain(`$ git status --short
?? .terraform.lock.hcl
?? main.tf
?? secret.auto.tfvars
?? terraform.tfstate
?? variables.tf`),
        right: ['`*.tfstate` and `*.tfstate.*`', '`secret.auto.tfvars`'],
        wrong: ['`.terraform.lock.hcl`', '`main.tf`', '`variables.tf`'],
        why: 'State files and their backups contain the real attribute values of every resource, including secrets, and a variable file with a key in it is a secret by definition; both stay out of version control. The configuration files are what the repository is for, and the dependency lock file should be committed so that everyone uses the same provider versions.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-hard-coded',
    2,
    'Follow the literal: in which files, and in whose hands, does it end up?',
    [
      {
        key: 'environment-variable',
        question:
          'The file below is committed to Git. Which change keeps the password out of the repository while the configuration still works?',
        code: plain(`resource "aws_db_instance" "orders" {
  identifier     = "orders"
  engine         = "postgres"
  instance_class = "db.t3.micro"
  username       = "app"
  password       = "Winter-2026-example"
}`),
        correct:
          'A sensitive variable for the password, set through `TF_VAR_db_password` at run time',
        wrong: [
          'A sensitive variable for the password, with the literal as its `default`',
          'A local value for the password, declared in a separate file `locals.tf`',
          'The same literal, wrapped as `sensitive("Winter-2026-example")`',
        ],
        why: 'The secret must come from outside the configuration: declare a variable (marked sensitive so it is not printed) and supply its value from the environment, a secrets manager or the variable store of the pipeline. A default, a local value in another file or a function call around the literal all leave the password in a file that is committed.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-ephemeral-variable',
    3,
    'Sensitive hides a value from the screen. Ephemeral promises more, and in return limits where the value may be used.',
    [
      {
        key: 'declaration',
        question:
          'An auditor requires that a short-lived token, which is only used to configure a provider, is never written to state or to a saved plan, and never printed. Which declaration meets this?',
        code: plain(`provider "vault" {
  address = "https://vault.example.com:8200"
  token   = var.vault_token
}`),
        correct: 'A variable with `sensitive = true` and `ephemeral = true`',
        wrong: [
          'A variable with `sensitive = true` and `nullable = false`',
          'A variable with `sensitive = true` and a `validation` block',
          'A local value that reads the token with `file("token.txt")`',
        ],
        why: '`ephemeral = true` makes Terraform omit the variable from state and plan files, and `sensitive = true` redacts it in CLI output; together they meet both requirements. `sensitive` alone still allows the value into state and plan files. `nullable` and `validation` are about which values are accepted, and a local value that reads a file is neither redacted nor ephemeral.',
      },
      {
        key: 'contexts',
        difficulty: 4,
        question: 'The variable below is used in two places. What does Terraform make of them?',
        code: plain(`variable "vault_token" {
  type      = string
  sensitive = true
  ephemeral = true
}

provider "vault" {
  token = var.vault_token
}

resource "local_file" "token_copy" {
  filename = "\${path.module}/token.txt"
  content  = var.vault_token
}`),
        correct: 'The `provider` block is valid; the `local_file` argument is rejected',
        wrong: [
          'Both are valid, and the value is redacted wherever it is stored',
          'Both are rejected: an ephemeral variable may only feed an output',
          'The `local_file` argument is valid; the `provider` block is rejected',
        ],
        why: 'An ephemeral value may only be used where nothing is persisted: in provider configuration, in write-only arguments, in ephemeral resources, in local values and in other ephemeral variables and child module outputs. An ordinary resource argument is saved in state and in the plan, so Terraform refuses the reference in `local_file`. Configuring a provider is the typical use.',
      },
      {
        key: 'root-output',
        difficulty: 5,
        question:
          'A team moves the output below from a child module, where it worked, into the root module, where Terraform rejects it. Why?',
        code: plain(`output "session_token" {
  value     = var.session_token
  sensitive = true
  ephemeral = true
}`),
        correct: 'Outputs may be ephemeral only in child modules, to pass a value between modules',
        wrong: [
          'An output may be sensitive or ephemeral, but never both at the same time',
          'An ephemeral output must take its value from a resource, not from a variable',
          'A root module may declare ephemeral outputs only when state is stored remotely',
        ],
        why: 'An ephemeral output exists to hand a value from a child module to its caller without it being stored. Root module outputs are saved in state and shown to the user, which contradicts being ephemeral, so the argument is not allowed there. Combining `sensitive` and `ephemeral` is valid and common, an ephemeral variable is a valid source, and the backend makes no difference.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-ephemeral-resource',
    4,
    'An `ephemeral` block lives only for the duration of one operation. Where could its result still be at the end?',
    [
      {
        key: 'not-stored',
        question:
          'After `terraform apply` has created the database below, where has Terraform stored the generated password?',
        code: plain(`ephemeral "random_password" "db" {
  length = 24
}

resource "aws_db_instance" "orders" {
  identifier          = "orders"
  engine              = "postgres"
  instance_class      = "db.t3.micro"
  username            = "app"
  password_wo         = ephemeral.random_password.db.result
  password_wo_version = 1
}`),
        correct: 'Nowhere: it was passed to the provider and is in neither state nor plan',
        wrong: [
          'In state, where it is marked as a sensitive attribute of the database',
          'In state, encrypted with `password_wo_version` as part of the key',
          'In the `.terraform` directory, from where the next plan reads it',
        ],
        why: 'An ephemeral resource is not recorded in state or plan files, and a write-only argument (by convention ending in `_wo`) is sent to the provider during the operation and then discarded. The password therefore exists only in the database. If people or applications need it, the configuration must also put it somewhere, for example in a secrets manager.',
      },
    ],
  ),
  ...selectFamily(
    'tf-sensitive-data-ephemeral-statements',
    4,
    'Check each statement against two facts: an ephemeral value is never persisted, and it may only flow to places that do not persist it.',
    [
      {
        key: 'statements',
        question: 'Which statements about the `ephemeral` block below are true?',
        code: plain(`ephemeral "vault_kv_secret_v2" "smtp" {
  mount = "kv"
  name  = "mail/smtp"
}`),
        right: [
          'Other expressions refer to it as `ephemeral.vault_kv_secret_v2.smtp`',
          'Its result may be given to a write-only argument of a managed resource',
        ],
        wrong: [
          'Its result is saved in state so that later plans need not read it again',
          'Its result may be assigned to any argument that the provider marks sensitive',
          'A root module output can return its result when it sets `ephemeral = true`',
        ],
        why: 'Ephemeral resources are referenced with the `ephemeral.` prefix, are read anew in every operation and are never written to state or plan files. Their results can only be used in ephemeral contexts such as write-only arguments and provider configuration. A sensitive argument is still stored in state, so it does not qualify, and root module outputs cannot be ephemeral.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-write-only-version',
    5,
    'Terraform keeps no copy of a write-only value, so it cannot see whether the value has changed. What can it compare instead?',
    [
      {
        key: 'rotate',
        question:
          'The secret in Vault has been rotated, and the database should receive the new password without being replaced. `terraform plan` reports no changes. What makes Terraform send the new value?',
        code: plain(`ephemeral "vault_kv_secret_v2" "db" {
  mount = "kv"
  name  = "orders/db"
}

resource "aws_db_instance" "orders" {
  identifier          = "orders"
  engine              = "postgres"
  instance_class      = "db.t3.micro"
  username            = "app"
  password_wo         = ephemeral.vault_kv_secret_v2.db.data["password"]
  password_wo_version = 1
}`),
        correct: 'Changing `password_wo_version`, for example to 2, and applying',
        wrong: [
          'Running `terraform apply -refresh-only` to read the new secret into state',
          'Nothing: the next plan compares the write-only value with the one in state',
          'Adding `lifecycle { ignore_changes = [password_wo] }` to the database',
        ],
        why: 'A write-only value is never stored, so Terraform has nothing to compare it with and cannot detect that the secret changed. The companion `_wo_version` argument is an ordinary stored value: changing it is the signal to send the write-only value again. A refresh cannot read what is not in state, and `ignore_changes` would only suppress updates further.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-vault-read',
    3,
    'The Vault provider fetches the secret at run time. What Terraform then does with it depends on the kind of block that fetched it.',
    [
      {
        key: 'source',
        difficulty: 2,
        question:
          'Where does the password of the database come from when this configuration is planned?',
        code: plain(`data "vault_kv_secret_v2" "db" {
  mount = "kv"
  name  = "billing/db"
}

resource "aws_db_instance" "billing" {
  identifier     = "billing"
  engine         = "postgres"
  instance_class = "db.t3.micro"
  username       = "app"
  password       = data.vault_kv_secret_v2.db.data["password"]
}`),
        correct: 'Terraform reads it from Vault through the Vault provider during the run',
        wrong: [
          'Terraform reads it from a variable file named `vault.auto.tfvars`',
          'Terraform generates it and writes it to Vault under `billing/db`',
          'Terraform takes it from the lock file, where `init` recorded it',
        ],
        why: 'The Vault provider lets Terraform read secrets from Vault (and configure Vault). A `data` block queries the secret each time Terraform plans, so the password never has to appear in the configuration or in a variable file. A data source only reads; it generates and writes nothing, and the lock file records provider versions and checksums, not secrets.',
      },
      {
        key: 'in-state',
        question:
          'A reviewer asks whether the password read by the block below ends up in the Terraform state. What is the answer?',
        code: plain(`data "vault_kv_secret_v2" "smtp" {
  mount = "kv"
  name  = "mail/smtp"
}

output "smtp_user" {
  value = nonsensitive(data.vault_kv_secret_v2.smtp.data["username"])
}`),
        correct: 'Yes: everything a data source returns is saved in state, in plain text',
        wrong: [
          'No: the Vault provider never lets a secret reach the state',
          'No: only values that are used in an output are saved in state',
          'Yes, but encrypted with the Vault token that was used to read it',
        ],
        why: 'Terraform stores the result of every data source in state, and the Vault provider cannot prevent that: the whole secret, including the password that no expression uses, is written there in clear text. Reading secrets through Vault removes them from configuration and version control, not from state, so the state must still be encrypted and access to it restricted.',
      },
      {
        key: 'out-of-state',
        difficulty: 4,
        question:
          'The password must no longer be written to state. The Vault provider offers `vault_kv_secret_v2` as an ephemeral resource too, and the database resource has the write-only argument `password_wo`. Which change achieves the goal?',
        code: plain(`data "vault_kv_secret_v2" "db" {
  mount = "kv"
  name  = "billing/db"
}

resource "aws_db_instance" "billing" {
  identifier     = "billing"
  engine         = "postgres"
  instance_class = "db.t3.micro"
  username       = "app"
  password       = data.vault_kv_secret_v2.db.data["password"]
}`),
        correct: 'Read the secret with an `ephemeral` block and assign it to `password_wo`',
        wrong: [
          'Keep the `data` block and wrap the reference to it in `sensitive(...)`',
          'Keep the `data` block and add `lifecycle { ignore_changes = [password] }`',
          'Read the secret with an `ephemeral` block and assign it to `password`',
        ],
        why: 'Two places would store the secret: the data source result and the `password` argument. An `ephemeral` block is not saved, and a write-only argument is not saved either, so the combination keeps the password out of state and plan files. `sensitive` only affects display, `ignore_changes` only affects planning, and an ephemeral value may not be assigned to an ordinary argument such as `password`.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-vault-dynamic',
    3,
    'A dynamic credential is created on request and dies with its lease. What does that change if it leaks, and what if a run takes long?',
    [
      {
        key: 'advantage',
        question:
          'A pipeline used one AWS access key, stored as a pipeline secret for two years. It now gets its credentials as below, from a Vault AWS secrets engine. What is the main security gain?',
        code: plain(`data "vault_aws_access_credentials" "deploy" {
  backend = "aws-deploy"
  role    = "deployer"
}

provider "aws" {
  region     = "eu-west-1"
  access_key = data.vault_aws_access_credentials.deploy.access_key
  secret_key = data.vault_aws_access_credentials.deploy.secret_key
}`),
        correct: 'Each run gets a new credential that Vault revokes when its short lease ends',
        wrong: [
          'The credential never expires, so the pipeline no longer has to rotate it',
          'The credential is kept in the configuration, where reviewers can audit it',
          'Terraform needs no credential of any kind to work with AWS any more',
        ],
        why: 'A secrets engine generates a credential on request, scoped to the Vault role and valid for a short lease, after which Vault revokes it. A leaked credential is useless soon afterwards, and there is no long-lived key to store, share or rotate. The credential still exists and is still needed; it is short-lived instead of permanent, and it is not written in the configuration.',
      },
      {
        key: 'lease-expired',
        difficulty: 5,
        question:
          'Credentials are read from the engine below through a data source. An engineer runs `terraform apply`, reads the plan and answers the approval prompt nine minutes later. The first AWS call then fails with an authentication error. What is the most likely cause?',
        code: plain(`resource "vault_aws_secret_backend" "deploy" {
  path                      = "aws-deploy"
  default_lease_ttl_seconds = 120
  max_lease_ttl_seconds     = 240
}`),
        correct: 'The credential issued while planning passed its lease and was revoked by Vault',
        wrong: [
          'The credential was written to state, and the state was locked during the wait',
          'A dynamic credential can be used for planning but never for applying changes',
          'The approval prompt removed `VAULT_TOKEN` from the environment of the process',
        ],
        why: 'Terraform obtains the credential when it reads the data source, during the plan phase of the apply. With a two-minute lease it has expired, and Vault has revoked it, long before the approval arrives nine minutes later. The cure is a lease long enough for the whole run, or an apply that does not wait for a person. Short leases limit exposure but must cover the run.',
      },
    ],
  ),
  ...selectFamily(
    'tf-sensitive-data-vault-benefits',
    4,
    'Separate what dynamic credentials improve (lifetime, central control) from what they leave unchanged (where Terraform records values).',
    [
      {
        key: 'statements',
        question:
          'A platform team replaces static cloud keys with credentials that Terraform reads from a Vault secrets engine through a data source. Which statements about the result are true?',
        code: plain(`data "vault_aws_access_credentials" "run" {
  backend = "aws-platform"
  role    = "network-admin"
}`),
        right: [
          'A credential that leaks stops working when its lease ends',
          'Permissions are changed in one place, the Vault role, with no keys to redistribute',
        ],
        wrong: [
          'The credentials never appear in the Terraform state',
          'The state file no longer needs encryption or access control',
          'Every engineer stores a personal long-lived key in Vault for Terraform to use',
        ],
        why: 'Dynamic credentials are short-lived and are issued according to a Vault role, so a leak has a short window and a change of permissions is made centrally. Because they are read through a data source, they are still saved in state, so the state needs the same protection as before. The point of the design is that nobody holds a long-lived key at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-sensitive-data-hcp-variables',
    2,
    'In HCP Terraform, marking a variable sensitive is a one-way decision about reading it back.',
    [
      {
        key: 'write-only',
        question:
          'A workspace in HCP Terraform (formerly Terraform Cloud) has the Terraform variable below, saved with the Sensitive option. What can a user with access to the workspace variables do with it afterwards?',
        code: plain(`Key:       db_password
Category:  Terraform variable
Sensitive: yes`),
        correct: 'Set a new value, but not view the current one in the UI or through the API',
        wrong: [
          'View the current value, but only as an owner of the organization',
          'View the current value once, by running `terraform output` locally',
          'Neither view nor change it: a sensitive variable is fixed for good',
        ],
        why: 'A sensitive variable in HCP Terraform is write-only: after saving, nobody can read its value in the UI or through the variables API, although a new value can be set. Runs still receive the value, so it can still reach state through a resource argument. No role lifts the restriction, and `terraform output` shows outputs, not workspace variables.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const configurationQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'tf-resources-data': resourcesData,
  'tf-variables-outputs': variablesOutputs,
  'tf-expressions': expressions,
  'tf-sensitive-data': sensitiveData,
};
