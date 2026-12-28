import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { configBlankFamily, scenarioFamily, selectFamily } from './builders';

/*
 * Infrastructure as code and Terraform fundamentals: what IaC is and what
 * Terraform adds, providers, and why Terraform keeps state. Artifacts (HCL
 * configuration, commands with their output, plan excerpts, lock files, state
 * excerpts) are shown as text; nothing is run, so every key is reviewed by
 * hand against the Terraform 1.12 documentation.
 */

const iac: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-iac-definition',
    1,
    'Ask where the description of the infrastructure lives and what can be done with it once it is there.',
    [
      {
        key: 'what-it-is',
        question:
          'A team says it has adopted infrastructure as code. Which description matches what that term means?',
        correct: 'Infrastructure is defined in files that a tool reads to create and change it',
        wrong: [
          'Infrastructure is created in a web console and documented in a wiki page',
          'Application code is packaged together with the servers that it runs on',
          'Infrastructure is rented from a cloud vendor and no longer owned by the team',
        ],
        why: 'Infrastructure as code means managing infrastructure through configuration files instead of through a graphical interface: a tool reads the files and makes the real resources match. A console plus a wiki is the manual practice IaC replaces, packaging an application describes images or containers, and renting capacity is cloud computing in general, which can be done with or without code.',
      },
      {
        key: 'repository-listing',
        question:
          'A new engineer clones the repository below and can read exactly which networks, servers and DNS records the company runs, and how each is configured. Which practice makes that possible?',
        code: plain(`$ ls platform-infra
dns.tf  main.tf  network.tf  outputs.tf  variables.tf  README.md
$ git log --oneline | head -3
4be21c0 Open port 443 on the public load balancer
9a07d3e Add a second subnet for the reporting database
c51f8aa Initial network and web servers`),
        correct: 'Infrastructure as code: the infrastructure is described in versioned files',
        wrong: [
          'Configuration drift: the infrastructure is copied into files after each change',
          'Platform as a service: the vendor publishes the files for its customers',
          'Immutable images: every server is rebuilt from the files at each login',
        ],
        why: 'The `.tf` files are Terraform configuration: the description of the infrastructure itself, kept in version control like application code. That is infrastructure as code. Drift is the name for reality differing from the files, not a practice. A platform as a service hides infrastructure instead of describing it, and image building is a different technique that says nothing about networks or DNS.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-declarative-vs-imperative',
    2,
    'One style lists the steps to perform; the other states the result that should exist and leaves the steps to the tool.',
    [
      {
        key: 'script-vs-config',
        question:
          'Two engineers want the same storage bucket. Listing A is a shell script and listing B is Terraform configuration. Which statement describes the difference between them?',
        code: plain(`# A
aws s3api create-bucket --bucket acme-invoices-archive
aws s3api put-bucket-versioning --bucket acme-invoices-archive \\
  --versioning-configuration Status=Enabled

# B
resource "aws_s3_bucket" "invoices" {
  bucket = "acme-invoices-archive"
}

resource "aws_s3_bucket_versioning" "invoices" {
  bucket = aws_s3_bucket.invoices.id
  versioning_configuration {
    status = "Enabled"
  }
}`),
        correct:
          'A is imperative, a list of commands; B is declarative, a description of the result',
        wrong: [
          'A is declarative, because each command names a bucket; B is imperative code',
          'Both are imperative, because both are executed from top to bottom in order',
          'Both are declarative, because both end with the same bucket in the account',
        ],
        why: 'The script is imperative: it tells the machine which commands to run, in which order. The configuration is declarative: it states which objects should exist and how they are set up, and Terraform works out the API calls. Ending in the same bucket does not make the script declarative, and Terraform does not execute blocks from top to bottom.',
      },
      {
        key: 'block-order',
        difficulty: 3,
        question:
          'In the file below the subnet is written before the network it belongs to. What happens when this configuration is applied to an empty account?',
        code: plain(`resource "aws_subnet" "app" {
  vpc_id     = aws_vpc.main.id
  cidr_block = "10.20.1.0/24"
}

resource "aws_vpc" "main" {
  cidr_block = "10.20.0.0/16"
}`),
        correct: 'Terraform creates the network first, because the subnet refers to it',
        wrong: [
          'Terraform creates the subnet first, because it is written first in the file',
          'Terraform reports an error, because a block is used before it is declared',
          'Terraform creates both at once, because the order of blocks has no meaning',
        ],
        why: 'A declarative configuration describes what should exist, not a sequence. Terraform reads every block, sees that the subnet uses an attribute of the network, and orders the operations from that reference, so the network is created first. The position of a block in a file is irrelevant, and referring to a block that appears later is not an error. The order of operations still matters; it is derived, not written.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-idempotence',
    2,
    'Think about what is left to do when the real infrastructure already equals what the files describe.',
    [
      {
        key: 'second-apply',
        question:
          'An engineer applies a configuration successfully and, without changing any file or any real resource, runs the command below a minute later. What does Terraform report?',
        code: plain(`$ terraform apply

Apply complete! Resources: 4 added, 0 changed, 0 destroyed.

$ terraform apply`),
        correct: 'That there are no changes, because the infrastructure matches the configuration',
        wrong: [
          'That four more resources were added, because apply always creates what is declared',
          'That four resources were replaced, because apply rebuilds what it manages each time',
          'That the resources already exist, as an error that stops the second run',
        ],
        why: 'Applying the same configuration again is idempotent: Terraform compares the configuration with what it already manages, finds no difference and changes nothing. It neither creates a second set nor rebuilds the first, and an existing resource that Terraform itself created is not an error. This is what makes repeated runs safe.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-desired-count',
    3,
    'The number in the file is the total that should exist afterwards, not a number of things to add.',
    [
      {
        key: 'three-to-five',
        question:
          'The last apply of this configuration created three workers. The only edit since then is the one marked in the comment, and nobody touched the real servers. What does the next plan propose?',
        code: plain(`resource "aws_instance" "worker" {
  count         = 5 # was 3
  ami           = "ami-0a1b2c3d4e5f67890"
  instance_type = "t3.micro"
}`),
        correct: 'Creating two workers, so that five exist in total',
        wrong: [
          'Creating five workers, so that eight exist in total',
          'Replacing the three workers with five new ones',
          'Nothing, until the three workers are destroyed by hand',
        ],
        why: 'The configuration declares the desired end state: five workers. Terraform already manages three, so the difference is two to add and the existing ones are left alone. Creating five more is what an imperative script that says "create five" would do. Nothing in the edit changes the existing three, so there is no reason to replace them.',
      },
    ],
  ),
  ...selectFamily(
    'tf-iac-benefits',
    2,
    'Separate what follows from infrastructure being text in a repository from things no tool can promise.',
    [
      {
        key: 'what-code-gives',
        question:
          'A company moves from creating infrastructure in a web console to Terraform configuration kept in Git. Which advantages does that change bring?',
        right: [
          'Every change to the infrastructure has an author, a date and a diff',
          'The same files can build an identical second environment',
        ],
        wrong: [
          'Cloud resources become cheaper per hour than when made in a console',
          'Resources can no longer be changed by anyone outside of Terraform',
          'The cloud provider guarantees a higher availability for the resources',
        ],
        why: 'Files in version control give history and review for free, and a configuration that built one environment can build another one like it. Prices and availability are set by the provider and do not depend on how a resource was created. Terraform also does not lock the console: people with access can still change resources by hand, which is what causes drift.',
      },
      {
        key: 'which-problems',
        difficulty: 3,
        question:
          'An operations lead lists the problems below. Which of them does keeping the infrastructure as reviewed code in a repository address directly?',
        code: plain(`1. Staging was built by hand a year ago and nobody knows how it differs from production.
2. A firewall rule was opened last month; nobody can say who did it or why.
3. The database is slow when the monthly report runs.
4. The cloud bill doubled because traffic doubled.
5. One engineer is the only person who can change the load balancers.`),
        right: [
          'Problem 1, because both environments are built from the same files',
          'Problem 2, because each change is a commit with an author and a message',
          'Problem 5, because the configuration can be read and changed by the team',
        ],
        wrong: [
          'Problem 3, because code makes the provisioned database faster',
          'Problem 4, because code lowers the price of each resource',
        ],
        why: 'Repeatable environments, an audit trail and shared knowledge are direct results of describing infrastructure in versioned files. A slow query and a bill that follows traffic are capacity and design matters: code can make it easy to resize a database, but the practice itself neither speeds up a resource nor makes it cheaper.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-version-control',
    2,
    'A repository records who changed which line, when and why, and can show any earlier version of a file.',
    [
      {
        key: 'review-diff',
        question:
          'A teammate opens a pull request with the change below to the Terraform configuration. What does the team gain by handling the change this way instead of editing the rule in the cloud console?',
        code: plain(`   ingress {
     from_port   = 22
     to_port     = 22
     protocol    = "tcp"
-    cidr_blocks = ["10.0.0.0/8"]
+    cidr_blocks = ["0.0.0.0/0"]
   }`),
        correct: 'Others can see and question the change before it reaches real infrastructure',
        wrong: [
          'The change is applied to real infrastructure as soon as the request is opened',
          'The cloud provider rejects the rule automatically because it is insecure',
          'The console is updated first, so the diff only documents a finished change',
        ],
        why: 'With infrastructure as code a change is a diff that goes through review like any code change: a reviewer can spot that SSH is being opened to the whole internet before anything is applied. Opening a pull request applies nothing by itself, the provider does not judge the rule, and the point of the workflow is that the file changes first and reality follows.',
      },
      {
        key: 'bad-change-recovery',
        difficulty: 4,
        question:
          'Commit `7d2e9b1` was applied on Friday and broke the routing of the staging network. Nobody changed anything by hand. The team wants the previous routing back with the least risk of mistakes. Which approach uses what infrastructure as code offers?',
        code: plain(`$ git log --oneline -3 -- network.tf
7d2e9b1 Route staging traffic through the new NAT gateway
e44a0c7 Add private subnets for staging
1b9f6d3 Create the staging network`),
        correct:
          'Revert the commit, review the plan Terraform produces from it, and apply that plan',
        wrong: [
          'Restore the routes in the console from memory, then leave the files as they are',
          'Delete the staging network in the console, so the next apply starts from nothing',
          'Check out commit `1b9f6d3` and apply it, since the oldest version is the safest',
        ],
        why: 'The repository holds the exact previous definition, so reverting the faulty commit and applying brings back the known-good routing, with a plan to check first. Fixing it by hand relies on memory and leaves files and reality disagreeing. Deleting the network destroys far more than the fault, and going back to the first commit would also remove the private subnets added in between.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-repeatable-environments',
    3,
    'Look at what is shared between the environments and what is allowed to differ.',
    [
      {
        key: 'same-code-two-environments',
        question:
          'A team applies the same configuration directory twice, once with each of the variable files below, each time with its own state. What is the main benefit of building the two environments this way?',
        code: plain(`# staging.tfvars
environment    = "staging"
instance_count = 1

# production.tfvars
environment    = "production"
instance_count = 6`),
        correct:
          'Both have the same structure and differ only in the values that were chosen to differ',
        wrong: [
          'Both share their servers, so staging costs nothing while production is running',
          'Changes applied to staging are copied to production automatically afterwards',
          'Production cannot be changed until staging has run the same change for a day',
        ],
        why: 'Building several environments from one configuration makes them consistent: same networks, same rules, same wiring, with only the declared inputs (here a name and a size) differing. They are separate sets of resources and share nothing at run time. Terraform does not promote changes between environments or enforce a waiting period; a team builds that process around it.',
      },
    ],
  ),
  ...selectFamily(
    'tf-iac-disposable-environments',
    4,
    'A configuration can be applied and destroyed as often as needed; ask what that makes cheap and what it does not change.',
    [
      {
        key: 'short-lived-test-environment',
        question:
          'A QA team needs a full copy of the application infrastructure for two days before each release, and nothing in between. The infrastructure is defined in Terraform. Which statements about this plan are correct?',
        right: [
          'The copy can be created from the existing configuration with its own state',
          'Destroying the copy after the test stops the cost of keeping it running',
          'Each new copy starts from the files, not from leftovers of the previous test',
        ],
        wrong: [
          'The copy shares the production state file, so both are updated together',
          'The copy must be kept running, because a destroyed one cannot be rebuilt',
          'The copy has to be clicked together once before Terraform can repeat it',
        ],
        why: 'Because the infrastructure is code, a parallel environment is one apply away and one destroy from gone, which is cheaper than keeping it forever, and each build is fresh. It needs its own state: sharing the production state would make Terraform treat production resources as the copy. Nothing has to exist beforehand; rebuilding from the files is the point.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-drift',
    3,
    'The files say one thing and the real resource now says another. Which of the two does Terraform treat as the goal?',
    [
      {
        key: 'console-edit',
        question:
          'During an incident somebody changed a tag of a server in the cloud console. The configuration was not touched. The next plan contains the excerpt below. What is Terraform proposing?',
        code: plain(`  # aws_instance.api will be updated in-place
  ~ resource "aws_instance" "api" {
        id   = "i-0f3a9c2e7b1d48a60"
      ~ tags = {
          ~ "owner" = "night-shift" -> "platform"
            # (2 unchanged elements hidden)
        }
        # (31 unchanged attributes hidden)
    }

Plan: 0 to add, 1 to change, 0 to destroy.`),
        correct: 'To set the tag back to `platform`, the value written in the configuration',
        wrong: [
          'To write `night-shift` into the configuration, so that the file matches',
          'To destroy the server and create a new one with the tag `platform`',
          'To keep `night-shift`, because the newest change always takes priority',
        ],
        why: 'The real resource has drifted from the configuration. Terraform treats the configuration as the desired state, so it plans to change the real tag from the current value on the left of the arrow to the configured value on the right. It never edits `.tf` files, the header says the update is in place and not a replacement, and a manual change has no priority.',
      },
      {
        key: 'keep-manual-change',
        difficulty: 4,
        question:
          'A database was resized by hand in the console during a traffic peak, and the team decides the larger size should stay. The configuration still declares the old size. Which course of action keeps the infrastructure as code trustworthy?',
        correct: 'Change the size in the configuration, then confirm that a plan shows no changes',
        wrong: [
          'Leave the files alone, because Terraform ignores what was changed by hand',
          'Stop running plans for this database, so the manual size is never reverted',
          'Apply the configuration as it is, because apply records the manual size',
        ],
        why: 'The configuration is the declared desired state, so a manual change that should last must be written into it; a plan with no changes then proves files and reality agree. Left alone, the next apply would propose shrinking the database again. Avoiding plans only hides the drift, and applying the unchanged file reverts the size instead of recording it.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-self-service',
    3,
    'Who has to act for a product team to get standard infrastructure, and what guarantees that it is standard?',
    [
      {
        key: 'module-catalog',
        question:
          'A central operations team is flooded with tickets asking for "a queue and a database like the others". It publishes the module below and lets product teams apply it themselves. What does this arrangement achieve?',
        code: plain(`module "orders_backend" {
  source  = "app.terraform.io/acme-platform/service-backend/aws"
  version = "~> 2.1"

  service_name = "orders"
  environment  = "staging"
}`),
        correct:
          'Teams provision for themselves, and the module keeps what they build to the standard',
        wrong: [
          'Teams still wait for operations, because only module authors may run Terraform',
          'Teams get unrestricted console access, since modules replace access control',
          'Teams must copy the module code into their repository and maintain their own fork',
        ],
        why: 'This is the self-service pattern: the platform team encodes its standards once in a reusable module, and product teams call it with a few inputs instead of filing tickets. Using a module requires no special role in Terraform, it grants no console permissions, and a versioned module from a registry is referenced, not copied.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-provisioning-vs-configuration',
    2,
    'One family of tools creates the machines, networks and services; another keeps the software inside existing machines in shape.',
    [
      {
        key: 'what-terraform-is-for',
        question:
          'Tools such as Ansible and Chef are usually called configuration management tools. Terraform is usually put in a different category. Which task is the core job of Terraform?',
        correct: 'Provisioning: creating and changing networks, servers, databases and services',
        wrong: [
          'Configuration management: installing and updating packages inside servers',
          'Monitoring: collecting metrics and alerting when a server becomes unhealthy',
          'Continuous integration: compiling and testing application code on each commit',
        ],
        why: 'Terraform is a provisioning tool: it creates, changes and removes infrastructure objects through the APIs of platforms. Configuration management tools work inside machines that already exist, installing packages and maintaining settings over time. Monitoring and continuous integration are other jobs; Terraform can create the resources those systems use, but it does not do their work.',
      },
      {
        key: 'split-the-work',
        difficulty: 4,
        question:
          'A team has the two needs below and wants each handled by the kind of tool designed for it. Which split fits?',
        code: plain(`Need 1: a network, six virtual machines, a load balancer and a DNS record,
        created the same way in three regions.
Need 2: on those machines, keep the web server package, its configuration
        files and local user accounts correct week after week.`),
        correct: 'Terraform for need 1; a configuration management tool for need 2',
        wrong: [
          'A configuration management tool for need 1; Terraform for need 2',
          'Terraform for both, since it logs in to each machine during every plan',
          'A shell script for need 1, since Terraform cannot repeat work across regions',
        ],
        why: 'Creating networks, machines, load balancers and DNS records is provisioning, which is what Terraform is built for, and one configuration can be applied per region. Keeping packages, files and users right inside running machines is the ongoing work of configuration management. Terraform does not log in to machines when it plans, and repeating infrastructure is exactly what it is good at.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-one-workflow',
    2,
    'Count the languages and the command sequences an engineer needs for the platforms in the file.',
    [
      {
        key: 'two-clouds-one-directory',
        question:
          'The configuration below declares resources on two clouds. How does an engineer create both of them?',
        code: plain(`resource "aws_s3_bucket" "exports" {
  bucket = "acme-exports-eu"
}

resource "azurerm_resource_group" "analytics" {
  name     = "rg-analytics"
  location = "westeurope"
}`),
        correct: 'With one `terraform plan` and `terraform apply` for the whole directory',
        wrong: [
          'With a separate Terraform binary for each cloud, run one after the other',
          'With the command-line tool of each cloud, which Terraform only wraps',
          'With two directories, because one configuration can address only one cloud',
        ],
        why: 'Terraform uses one language and one workflow for every platform: a configuration can hold resources of several providers, and a single plan and apply covers them all. There is one Terraform binary; what differs per platform is the provider plugin, which calls the platform API directly and not its command-line tool.',
      },
    ],
  ),
  ...selectFamily(
    'tf-iac-multi-cloud-facts',
    3,
    'Separate what stays the same across platforms (language, commands, state, review) from what is specific to each platform.',
    [
      {
        key: 'hybrid-estate',
        question:
          'A company runs workloads on AWS, on Google Cloud and on VMware vSphere in its own data center, and manages all three with Terraform. Which statements are correct?',
        right: [
          'The same write, plan and apply workflow is used for all three platforms',
          'Each platform is reached through its own provider plugin',
          'A resource on one platform can use a value from a resource on another',
        ],
        wrong: [
          'One generic `server` resource type creates a machine on any of the three',
          'The data center needs a different tool, since Terraform manages public clouds only',
          'Each platform needs its own configuration language inside the `.tf` files',
        ],
        why: 'Terraform gives one language and one workflow, reaches each platform through a provider, and lets references cross providers, which is how it handles dependencies between platforms. It does not abstract the platforms away: each provider has its own resource types with its own arguments. On-premises systems with an API, such as vSphere, are managed the same way as public clouds.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-not-cloud-agnostic',
    4,
    'The workflow and the language are shared between platforms. Check whether the resource types and their arguments are.',
    [
      {
        key: 'move-to-another-cloud',
        question:
          'A team decides to move the server below from AWS to Azure and hopes to do it by changing only the provider. What does the move require in the Terraform configuration?',
        code: plain(`resource "aws_instance" "reports" {
  ami           = "ami-0a1b2c3d4e5f67890"
  instance_type = "t3.small"
  subnet_id     = aws_subnet.private.id
}`),
        correct: 'Rewriting it with the resource types and arguments of the Azure provider',
        wrong: [
          'Changing the prefix `aws_` to `azurerm_` and keeping every argument',
          'Adding an Azure `provider` block, after which `aws_instance` deploys to Azure',
          'Nothing in the file, because Terraform translates resources between clouds',
        ],
        why: 'Terraform is not a common abstraction over clouds. Every resource type belongs to one provider and mirrors that platform: an AWS instance takes an AMI and an AWS subnet, and the Azure equivalent is a different resource type with different arguments and supporting resources. What carries over is the language, the workflow and the skills, not the resource blocks.',
      },
      {
        key: 'vendor-claim',
        difficulty: 5,
        question:
          'An architect writes the note below to justify adopting Terraform. Which part of the note is wrong?',
        code: plain(`a) One team can manage AWS, Azure and our SaaS tools with the same commands.
b) The configuration for all of them is written in the same language.
c) A module written for AWS load balancers will deploy Azure load balancers
   when we point it at the Azure provider.
d) A DNS record at one vendor can refer to an address created at another.`),
        correct: 'Claim c: a module is tied to the resource types of the providers it uses',
        wrong: [
          'Claim a: each platform has to be planned and applied with its own commands',
          'Claim b: each provider defines a configuration language of its own',
          'Claim d: references between resources of different providers are not allowed',
        ],
        why: 'Multi-cloud with Terraform means one workflow, one language and cross-provider references, so claims a, b and d hold. Claim c assumes portability that does not exist: a module contains concrete resource types, and AWS load balancer resources cannot be created by the Azure provider. Supporting a second cloud means writing a second implementation, possibly behind the same module inputs.',
      },
    ],
  ),
  ...selectFamily(
    'tf-iac-beyond-cloud',
    2,
    'A provider can exist for anything that offers an API. Ask which of the listed things has one.',
    [
      {
        key: 'what-terraform-can-manage',
        question:
          'A team already uses Terraform for its cloud servers. Which of the following can it also manage with Terraform, given that a provider for each exists?',
        right: [
          'Repositories and team permissions in a hosted Git service',
          'DNS records at a domain registrar that offers an API',
          'Namespaces and deployments inside a Kubernetes cluster',
        ],
        wrong: [
          'The source code changes that developers commit to those repositories',
          'The physical cabling between racks in a data center',
        ],
        why: 'Terraform manages whatever a provider exposes through an API: cloud infrastructure, but also SaaS settings, DNS and objects inside platforms such as Kubernetes. It does not write application code, and it cannot act where there is no API to call, such as physical work in a data center.',
      },
      {
        key: 'read-the-providers',
        difficulty: 3,
        question:
          'The block below is from the configuration of a monitoring team. What can be concluded from it about how the team uses Terraform?',
        code: plain(`terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    datadog = {
      source  = "DataDog/datadog"
      version = "~> 3.60"
    }
    github = {
      source  = "integrations/github"
      version = "~> 6.4"
    }
  }
}`),
        right: [
          'One configuration manages a cloud, a monitoring service and a Git service',
          'The three plugins are published by different organizations',
        ],
        wrong: [
          'The Datadog and GitHub providers run inside the AWS account',
          'Three separate state files are needed, one for each provider',
          'Only the AWS resources go through plan and apply; the others are scripts',
        ],
        why: 'A configuration may require any number of providers, here a cloud and two SaaS products, and the namespaces in the source addresses (`hashicorp`, `DataDog`, `integrations`) show three different publishers. All resources of all providers go through the same plan and apply and are recorded in the same state. Providers run on the machine that runs Terraform, not inside a cloud account.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-cross-provider-dependency',
    4,
    'Follow the reference from one block to the other and ask what must exist before the value is known.',
    [
      {
        key: 'dns-points-at-server',
        question:
          'The server below is on AWS and the DNS record is in an Azure DNS zone. Both are new. How does Terraform handle the two when the configuration is applied?',
        code: plain(`resource "aws_instance" "portal" {
  ami           = "ami-0a1b2c3d4e5f67890"
  instance_type = "t3.small"
}

resource "azurerm_dns_a_record" "portal" {
  name                = "portal"
  zone_name           = "acme-example.com"
  resource_group_name = "rg-dns"
  ttl                 = 300
  records             = [aws_instance.portal.public_ip]
}`),
        correct: 'It creates the server first and passes its address to the record in the same run',
        wrong: [
          'It rejects the configuration, because a reference cannot cross two providers',
          'It creates both at the same time and fills in the address on the next apply',
          'It needs two runs, one per cloud, with the address copied over by hand',
        ],
        why: 'Dependencies are derived from references, whichever providers the resources belong to. The record needs the public address of the server, so Terraform creates the server, learns the address, and then creates the record, all in one apply. This handling of cross-platform dependencies is a main reason to manage several platforms from one configuration.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-execution-plan',
    1,
    'One step of the workflow only shows what would happen; another one makes it happen.',
    [
      {
        key: 'what-a-plan-is',
        question:
          'Before changing anything, Terraform can show an execution plan. What does the plan tell the engineer?',
        correct: 'Which resources would be created, changed or destroyed if it were applied',
        wrong: [
          'Which resources were created, changed or destroyed by the last apply',
          'Which engineers are allowed to create, change or destroy resources',
          'Which resources the cloud provider recommends to create or to destroy',
        ],
        why: 'A plan is a preview: Terraform compares the configuration with what exists and lists the actions it would take, so a human can check them before approving. It is not a history of past runs, it says nothing about permissions, and it contains no recommendations: it is purely the difference between desired and current state.',
      },
      {
        key: 'read-the-summary',
        difficulty: 3,
        question:
          'An engineer edits one argument of a server and runs `terraform plan`, expecting a small in-place change. The plan ends with the line below. Nothing has been approved yet. What should the engineer conclude?',
        code: plain(`Plan: 1 to add, 0 to change, 1 to destroy.`),
        correct:
          'Applying would remove one object and create one, so the plan needs a closer look first',
        wrong: [
          'One object was removed and one was created while the plan was being computed',
          'Applying would change one object in place, which Terraform counts as add and destroy',
          'The plan is invalid, because one run cannot contain both an add and a destroy',
        ],
        why: 'The summary counts what would happen, not what has happened: one object to create and one to destroy, which for a single edited resource usually means a replacement rather than the in-place update the engineer expected. In-place updates are counted under "to change". Being able to see this before anything is touched is the safety the plan step provides.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-manual-provisioning',
    1,
    'Imagine having to do the same forty clicks again next month, exactly the same way, by somebody else.',
    [
      {
        key: 'console-weakness',
        question:
          'A company creates all of its infrastructure by clicking through a cloud web console. Which weakness of this approach does infrastructure as code remove?',
        correct: 'The steps are not recorded, so the result is hard to repeat exactly',
        wrong: [
          'The console is slower to load than a command-line tool on most networks',
          'The console can only create resources in one region of the provider',
          'The resources made in a console are less reliable than those made by tools',
        ],
        why: 'Manual provisioning leaves no precise record: repeating it depends on memory and screenshots, so environments diverge and mistakes creep in. Code makes the steps explicit and repeatable. The console is not limited to a region, and a resource is the same resource however it was created: reliability does not depend on the tool that made the API call.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-core-workflow',
    1,
    'The preview has to come after there is something to preview and before anything real is changed.',
    [
      {
        key: 'three-stages',
        question:
          'Terraform describes its core workflow as three stages. In which order do they happen?',
        correct: 'Write the configuration, plan the changes, apply the changes',
        wrong: [
          'Plan the changes, write the configuration, apply the changes',
          'Apply the changes, plan the changes, write the configuration',
          'Write the configuration, apply the changes, plan the changes',
        ],
        why: 'First you write (or edit) the configuration that describes the infrastructure. Then Terraform plans: it works out what must be created, updated or destroyed. Finally, after approval, it applies those actions in an order that respects dependencies. A plan before there is configuration has nothing to compare, and a plan after apply would preview nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-resource-graph',
    4,
    'Draw an arrow for each reference between blocks. Blocks without an arrow between them do not have to wait for each other.',
    [
      {
        key: 'parallel-and-ordered',
        question:
          'All four resources below are new. Which statement describes how Terraform carries out the apply?',
        code: plain(`resource "aws_vpc" "main" {
  cidr_block = "10.40.0.0/16"
}

resource "aws_subnet" "web" {
  vpc_id     = aws_vpc.main.id
  cidr_block = "10.40.1.0/24"
}

resource "aws_subnet" "data" {
  vpc_id     = aws_vpc.main.id
  cidr_block = "10.40.2.0/24"
}

resource "aws_s3_bucket" "logs" {
  bucket = "acme-platform-logs"
}`),
        correct:
          'The network comes before both subnets; the bucket and the two subnets need not wait for each other',
        wrong: [
          'The four are created strictly one at a time, in the order they appear in the file',
          'The four are created at the same moment, and failed references are retried afterwards',
          'The bucket comes last, because resources without references are handled at the end',
        ],
        why: 'Terraform builds a graph from the references: both subnets depend on the network, so it is created first. The two subnets do not depend on each other, and the bucket depends on nothing, so those operations can run in parallel. File order plays no role, references are never guessed and retried, and independent resources are not postponed.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-removed-block',
    3,
    'The configuration is the complete list of what should exist. Ask what it says about something that is no longer in it.',
    [
      {
        key: 'delete-a-block',
        question:
          'A queue was created by Terraform months ago. An engineer deletes its `resource` block from the configuration, changes nothing else, and runs `terraform plan`. What does the plan propose for the queue?',
        correct: 'Destroying it, because it is managed but no longer declared',
        wrong: [
          'Keeping it, because Terraform only ever adds and updates resources',
          'Nothing, because a resource without a block is invisible to Terraform',
          'Recreating it, because a missing block resets the queue to its defaults',
        ],
        why: 'The configuration declares everything that should exist. Terraform still has a record of the queue it created, sees that the configuration no longer asks for it, and plans to destroy it. This is the declarative model working as designed, and the reason to read a plan before approving: removing lines from a file removes real infrastructure.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-iac-interrupted-run',
    5,
    'Compare what each tool knows about the work that was already finished when the run stopped.',
    [
      {
        key: 'script-versus-terraform',
        question:
          'Two teams build the same environment: a network, then four servers, then a DNS record. Team A uses the script described in the note, team B a Terraform configuration. Both runs stop at the third server because a quota is reached. The quota is raised and both teams simply start the same run again. What happens?',
        code: plain(`Team A: build.sh    create-network; create-server x4; create-dns-record
                    (plain create commands, no checks for existing objects)
Team B: main.tf     one network, four servers (count = 4), one DNS record
                    first run ended with an error after two servers`),
        correct:
          'A tries to create the network and the first servers again; B creates only what is still missing',
        wrong: [
          'A continues at the third server; B destroys the two servers and starts over',
          'A and B both continue at the third server, since both tools remember progress',
          'A and B both create everything again, since a failed run leaves nothing behind',
        ],
        why: 'A plain script has no memory: started again, it repeats every command from the top, producing duplicates or errors for the objects that exist. Terraform recorded the network and the two finished servers when they were created, does not roll them back after the error, and on the next apply compares the configuration with that record and creates the two remaining servers and the record.',
      },
    ],
  ),
  ...selectFamily(
    'tf-iac-adoption-case',
    5,
    'Check each statement against two things: what one tool with many providers gives, and what stays specific to each platform.',
    [
      {
        key: 'three-platforms-one-team',
        question:
          'A company has the requirements below and is choosing between Terraform and the native template tool of each platform. Which arguments for Terraform are correct?',
        code: plain(`- Workloads on two public clouds and a VMware cluster on premises
- DNS and monitoring are bought as SaaS from two further vendors
- Every infrastructure change must be reviewed before it is applied
- A server on one cloud must be registered in the DNS service automatically`),
        right: [
          'One plan can show the changes to all five systems for a single review',
          'The DNS record can take the address of the server directly, in one run',
          'Engineers learn one language and workflow instead of one per vendor',
        ],
        wrong: [
          'The same resource blocks can be reused unchanged on either public cloud',
          'Terraform replaces the vendor APIs, so no vendor credentials are needed',
          'The VMware cluster is managed through the provider of one of the clouds',
        ],
        why: 'One configuration can span every platform that has a provider, so a single plan is reviewed, references connect resources across vendors, and the team learns one tool. The limits matter as much: resource types are specific to each provider and are not portable between clouds, each platform is reached by its own provider, and providers call the vendor APIs with credentials you supply.',
      },
    ],
  ),
  ...selectFamily(
    'tf-iac-declarative-facts',
    4,
    'For each statement ask: does the engineer write the steps, or the end result?',
    [
      {
        key: 'what-declarative-implies',
        question:
          'A developer who has only written deployment scripts reads the configuration below for the first time. Which statements about how Terraform treats it are correct?',
        code: plain(`resource "random_pet" "suffix" {
  length = 2
}

resource "local_file" "greeting" {
  filename = "greeting-\${random_pet.suffix.id}.txt"
  content  = "hello"
}`),
        right: [
          'Terraform decides the order of operations from the reference between the blocks',
          'Applying it again without edits leaves both objects as they are',
          'Removing the second block later makes Terraform plan to delete that file',
        ],
        wrong: [
          'Each apply runs both blocks again and produces a new name and a new file',
          'The blocks must be listed in the order in which they should be executed',
          'Changing `content` later adds a second file next to the first one',
        ],
        why: 'The file describes two objects that should exist. Terraform orders the work from the reference, changes nothing when reality already matches, and removes what is no longer declared. It does not re-run blocks like script lines: the name stays the same across applies, file order is irrelevant, and an edited argument leads to a change of the one managed file, never to a second file beside it.',
      },
    ],
  ),
];

const providers: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-providers-what-a-provider-is',
    1,
    'Terraform itself knows the language and the workflow. Ask which piece knows the API of a particular platform.',
    [
      {
        key: 'who-talks-to-the-api',
        question:
          'Terraform reads the block below and has to create a real bucket. Which component knows how to call the storage API that creates it?',
        code: plain(`resource "aws_s3_bucket" "uploads" {
  bucket = "acme-customer-uploads"
}`),
        correct: 'The AWS provider, a plugin that Terraform installs and runs',
        wrong: [
          'The Terraform binary, which contains the API of every platform',
          'The state file, which stores the API calls for each resource type',
          'The lock file, which lists the endpoints that Terraform may call',
        ],
        why: 'Terraform does not contain knowledge of any platform. A provider is a plugin that defines resource types such as `aws_s3_bucket` and translates what Terraform asks for into API calls. Without a provider Terraform can manage nothing. State records what exists and the lock file records provider versions; neither holds API logic.',
      },
      {
        key: 'where-it-comes-from',
        question:
          'The configuration names the provider only as `hashicorp/random`. Judging by the output below, where did Terraform get the plugin?',
        code: plain(`$ terraform init
Initializing the backend...
Initializing provider plugins...
- Finding hashicorp/random versions matching "~> 3.6"...
- Installing hashicorp/random v3.7.2...
- Installed hashicorp/random v3.7.2 (signed by HashiCorp)

Terraform has been successfully initialized!`),
        correct: 'From the public Terraform Registry, the default source of providers',
        wrong: [
          'From the Terraform binary, which unpacks the plugins it ships with',
          'From the package manager of the operating system on this machine',
          'From the cloud account, which hosts the plugins for its own services',
        ],
        why: 'Providers are distributed separately from Terraform. `terraform init` downloads those the configuration requires, and a source address without a hostname refers to the public Terraform Registry at `registry.terraform.io`. Nothing is bundled in the binary (apart from one small built-in provider), and neither the operating system nor a cloud account supplies plugins.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-source-address',
    2,
    'A source address has up to three parts separated by slashes: where it is hosted, who publishes it, and what it is called.',
    [
      {
        key: 'short-form',
        question:
          'What is the full address of the provider that this entry asks Terraform to install?',
        code: plain(`terraform {
  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}`),
        correct: '`registry.terraform.io/hashicorp/random`',
        wrong: [
          '`github.com/hashicorp/random`',
          '`hashicorp.com/random/random`',
          '`registry.terraform.io/random/hashicorp`',
        ],
        why: 'A source address is hostname, namespace and type. When the hostname is left out, Terraform uses `registry.terraform.io`, the public Terraform Registry. `hashicorp` is the namespace (the publisher) and `random` is the type. The key `random` on the left is only the local name used inside this module.',
      },
      {
        key: 'private-host',
        difficulty: 3,
        question:
          'A company distributes an in-house provider and declares it as shown. How does Terraform read the source address?',
        code: plain(`terraform {
  required_providers {
    inventory = {
      source  = "terraform.acme-example.com/platform/inventory"
      version = ">= 1.2.0"
    }
  }
}`),
        correct:
          'Host `terraform.acme-example.com`, namespace `platform`, provider type `inventory`',
        wrong: [
          'Public registry, namespace `terraform.acme-example.com`, module `platform/inventory`',
          'Host `terraform.acme-example.com`, provider type `platform`, version `inventory`',
          'Public registry, provider type `inventory`, mirrored from a site named `platform`',
        ],
        why: 'With three parts the first is the hostname of the registry that distributes the provider, the second the namespace within that registry (usually the publishing organization) and the third the provider type. The public registry is only assumed when the hostname is omitted. Versions are never part of a source address; they are given in `version`.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-implied-source',
    4,
    'When `source` is missing, Terraform still has to decide on a hostname and a namespace. Which ones does it assume?',
    [
      {
        key: 'missing-source',
        question:
          'A company publishes its own provider as `acme-platform/inventory` on the public registry. A module declares it as below, without `source`. Which provider does `terraform init` look for?',
        code: plain(`terraform {
  required_providers {
    inventory = {
      version = "~> 2.0"
    }
  }
}

resource "inventory_asset" "rack_12" {
  label = "rack-12"
}`),
        correct: '`registry.terraform.io/hashicorp/inventory`, which is not the company provider',
        wrong: [
          '`registry.terraform.io/acme-platform/inventory`, found by searching for the type',
          '`registry.terraform.io/inventory/inventory`, built from the local name twice',
          'No provider at all, since the entry is ignored when `source` is missing',
        ],
        why: 'An entry without `source` gets an implied address: the public registry, the `hashicorp` namespace and the local name as the type. Terraform does not search the registry for a matching type name, so a provider published under another namespace is not found this way. Always writing `source` avoids the problem.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-version-constraints',
    2,
    'For `~>`, only the last number that is written may grow. Then check every condition in the string, not just the first.',
    [
      {
        key: 'pessimistic-minor',
        question:
          'No lock file exists yet. Which of these published versions can `terraform init` select for the constraint below?',
        code: plain(`aws = {
  source  = "hashicorp/aws"
  version = "~> 5.2"
}`),
        correct: '`5.9.1`',
        wrong: ['`6.0.0`', '`5.1.8`', '`4.67.0`'],
        why: '`~> 5.2` lets only the rightmost written component increase: 5.2, 5.3 and so on up to, but not including, 6.0. So `5.9.1` qualifies. `6.0.0` is a new major version, and `5.1.8` and `4.67.0` are below the lower bound of 5.2.',
      },
      {
        key: 'pessimistic-patch',
        difficulty: 3,
        question:
          'A root module pins a provider as shown to accept bug fixes only. Which published version satisfies the constraint?',
        code: plain(`dns = {
  source  = "hashicorp/dns"
  version = "~> 3.4.1"
}`),
        correct: '`3.4.6`',
        wrong: ['`3.5.0`', '`3.4.0`', '`4.4.1`'],
        why: 'With three components written, `~> 3.4.1` allows only the patch number to grow: 3.4.1 and later 3.4.x releases, but not 3.5.0. `3.4.0` is lower than the stated minimum, and `4.4.1` differs in the major version. Compare with `~> 3.4`, which would also accept 3.5.0.',
      },
      {
        key: 'combined-conditions',
        difficulty: 4,
        question:
          'The registry offers versions 3.0.5, 3.3.2, 3.4.0, 4.0.0 and 4.1.0 of a provider. There is no lock file. Which version does `terraform init` install for this constraint?',
        code: plain(`tls = {
  source  = "hashicorp/tls"
  version = ">= 3.1.0, != 3.4.0, < 4.0.0"
}`),
        correct: '`3.3.2`',
        wrong: ['`3.4.0`', '`4.1.0`', '`3.0.5`'],
        why: 'Conditions separated by commas must all hold, and without a recorded selection Terraform takes the newest version that satisfies them. `4.0.0` and `4.1.0` fail `< 4.0.0`, `3.4.0` is excluded by `!=`, and `3.0.5` is below `>= 3.1.0`. The newest version left is `3.3.2`.',
      },
    ],
  ),
  ...selectFamily(
    'tf-providers-constraint-matches',
    3,
    'Write down the lowest version the constraint allows and the first version it no longer allows, then test each option.',
    [
      {
        key: 'patch-range',
        question: 'Which versions satisfy the version constraint in this entry?',
        code: plain(`archive = {
  source  = "hashicorp/archive"
  version = "~> 2.3.0"
}`),
        right: ['`2.3.0`', '`2.3.14`'],
        wrong: ['`2.4.0`', '`2.2.9`', '`3.0.0`'],
        why: '`~> 2.3.0` means at least 2.3.0 with only the last written component free to rise, so every 2.3.x release matches, including 2.3.0 itself and 2.3.14. `2.4.0` and `3.0.0` change a component to the left of the patch number, and `2.2.9` is below the minimum.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-required-version',
    2,
    'One setting is about the `terraform` program itself; plugins have their own settings elsewhere.',
    [
      {
        key: 'what-it-constrains',
        question: 'What does the `required_version` line in this block restrict?',
        code: plain(`terraform {
  required_version = ">= 1.12.0"

  required_providers {
    random = {
      source  = "hashicorp/random"
      version = "~> 3.6"
    }
  }
}`),
        correct: 'The versions of the Terraform CLI that may run this configuration',
        wrong: [
          'The versions of the `random` provider that may be installed',
          'The lowest version that any required provider is allowed to have',
          'The version of the state file format that Terraform will write',
        ],
        why: '`required_version` applies to Terraform itself: the CLI that reads this configuration must be 1.12.0 or newer. It says nothing about providers, which get their own constraint in each `required_providers` entry, here `~> 3.6` for `random`. It also does not select a state format.',
      },
      {
        key: 'cli-too-old',
        difficulty: 3,
        question:
          'A configuration contains `required_version = "~> 1.12.0"`. On a build server the command below prints the output shown. What happens when `terraform plan` is run there?',
        code: plain(`$ terraform version
Terraform v1.11.4
on linux_amd64`),
        correct: 'Terraform prints an error about its version and exits without planning',
        wrong: [
          'Terraform downloads version 1.12 of itself and then continues with the plan',
          'Terraform prints a warning about its version and then continues with the plan',
          'Terraform plans normally, since the setting only matters to `terraform apply`',
        ],
        why: 'Version 1.11.4 does not satisfy `~> 1.12.0`, which accepts 1.12.x only. When the running CLI does not meet `required_version`, Terraform reports an error and stops before taking any action. It never upgrades itself, the check is not a mere warning, and it applies to every command that loads the configuration.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-lock-file-entry',
    2,
    'The file keeps the choice that was made, next to the rule the choice had to satisfy.',
    [
      {
        key: 'read-an-entry',
        question:
          'The excerpt is from `.terraform.lock.hcl` in a project. What does the line `version = "3.7.2"` record?',
        code: plain(`# This file is maintained automatically by "terraform init".
# Manual edits may be lost in future updates.

provider "registry.terraform.io/hashicorp/random" {
  version     = "3.7.2"
  constraints = "~> 3.6"
  hashes = [
    "h1:9A6Ghjgad0KjJRxa6nPo8i8uFvwj3Vu0PWSYtvEG/gU=",
    "zh:0f4c3b0e5d2a...",
    "zh:1c9e7a44b6f1...",
  ]
}`),
        correct: 'The exact provider version that was selected and will be installed again',
        wrong: [
          'The lowest provider version that the configuration is willing to accept',
          'The version of Terraform that created the lock file for this project',
          'The newest provider version that existed in the registry at the time',
        ],
        why: 'A lock file entry stores the one version Terraform selected, so that later runs of `terraform init` install the same one. The acceptable range is the separate `constraints` line, copied from the configuration for reference. The Terraform version is not recorded here, and the selected version is the newest that matched the constraint, not necessarily the newest published.',
      },
    ],
  ),
  ...selectFamily(
    'tf-providers-lock-file-facts',
    3,
    'Think about who writes this file, who should receive it, and what it lets Terraform check about a download.',
    [
      {
        key: 'handling-the-file',
        question:
          'A team finds the file `.terraform.lock.hcl` next to its configuration after the first `terraform init`. Which statements about this file are correct?',
        right: [
          'It should be committed to version control together with the configuration',
          'It holds checksums that later installs of the same version are verified against',
          'It is created and updated by `terraform init`, not written by hand',
        ],
        wrong: [
          'It records the versions selected for modules downloaded from a registry',
          'It stores the credentials that each provider uses to reach its platform',
          'It has to be deleted before a provider can move to a newer version',
        ],
        why: 'The dependency lock file is maintained by `terraform init`, belongs in version control so that everyone installs the same provider versions, and carries package checksums that Terraform verifies on later installs. It tracks providers only, not module versions, holds no credentials, and is updated in place by `terraform init -upgrade` rather than deleted.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-lock-and-constraints',
    3,
    'Two things take part: the range the configuration allows and the selection that was recorded earlier. Ask which one a plain `terraform init` follows, and what happens when they disagree.',
    [
      {
        key: 'teammate-clones',
        question:
          'A repository contains the constraint and the lock entry below. The newest release in the registry is 5.94.1. A new teammate clones the repository and runs `terraform init`. Which version is installed?',
        code: plain(`# versions.tf
aws = {
  source  = "hashicorp/aws"
  version = ">= 5.0"
}

# .terraform.lock.hcl
provider "registry.terraform.io/hashicorp/aws" {
  version     = "5.31.0"
  constraints = ">= 5.0"
  ...
}`),
        correct: '`5.31.0`, the version recorded in the lock file',
        wrong: [
          '`5.94.1`, the newest version that the constraint allows',
          '`5.0.0`, the lowest version that the constraint allows',
          'None: init stops until the lock file is brought up to date',
        ],
        why: 'When the lock file already holds a selection for a provider, `terraform init` installs exactly that version again, even though newer versions satisfy the constraint. That is how every clone and every CI run gets the same plugin. Newer versions are only considered when the selection is deliberately upgraded.',
      },
      {
        key: 'constraint-moved-on',
        difficulty: 4,
        question:
          'An engineer edits the constraint as shown to adopt the next major version. The lock file still records 5.31.0, and a plain `terraform init` now ends with an error because that version does not match the new constraint. Which command makes Terraform select a matching version and record it?',
        code: plain(`aws = {
  source  = "hashicorp/aws"
- version = "~> 5.0"
+ version = "~> 6.0"
}`),
        correct: '`terraform init -upgrade`',
        wrong: [
          '`terraform init -reconfigure`',
          '`terraform init -lockfile=readonly`',
          '`terraform providers`',
        ],
        why: '`terraform init -upgrade` ignores the recorded selections, picks the newest version that satisfies the current constraints and rewrites the lock file entry. `-reconfigure` concerns the backend configuration, `-lockfile=readonly` forbids changes to the lock file and so cannot fix it, and `terraform providers` only displays requirements.',
      },
      {
        key: 'works-on-my-machine',
        difficulty: 5,
        question:
          'A configuration declares `version = ">= 4.0"` for a provider. Laptops that initialized months ago run 4.67.0, while the CI system, which starts from a fresh checkout, installed 5.94.1 today and its plan fails. The repository ignores every file whose name starts with a dot. The team wants every machine to install the same version and still be able to move to a newer one deliberately with one command. Which change achieves that?',
        correct:
          'Commit `.terraform.lock.hcl`, and run `terraform init -upgrade` when an upgrade is wanted',
        wrong: [
          'Commit the `.terraform` directory, and copy new plugins into it when an upgrade is wanted',
          'Set the constraint to `~> 4.67`, and run `terraform init` again when an upgrade is wanted',
          'Add `required_version = "~> 1.12.0"`, and raise that line when an upgrade is wanted',
        ],
        why: 'Only the lock file records one exact selection for everybody; with it committed, a fresh checkout installs the recorded version and `-upgrade` changes it on purpose. `~> 4.67` stops the jump to 5.x but still lets machines differ within 4.x. The `.terraform` directory holds platform-specific binaries and is not meant for version control, and `required_version` constrains Terraform itself, not providers.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-init-upgrade',
    3,
    'The flag changes which selection Terraform starts from. It does not change the rules the selection must obey.',
    [
      {
        key: 'newest-within-range',
        question:
          'The constraint for a provider is `~> 3.5`, the lock file records 3.5.1, and the registry now offers 3.7.2 and 4.0.0. What is the result of running the command below?',
        code: plain(`$ terraform init -upgrade`),
        correct: '`3.7.2` is installed and the lock file is updated to it',
        wrong: [
          '`4.0.0` is installed, because the flag sets constraints aside',
          '`3.5.1` stays installed, because a lock file entry cannot change',
          '`3.7.2` is installed, but the lock file keeps recording `3.5.1`',
        ],
        why: 'With `-upgrade`, Terraform disregards the recorded selection and chooses the newest version the constraints still allow. `~> 3.5` excludes 4.0.0, so 3.7.2 is chosen, and its version and checksums replace the old lock file entry. Terraform then asks you to review and commit that change.',
      },
    ],
  ),
  ...selectFamily(
    'tf-providers-dot-terraform-directory',
    2,
    'One of the two hidden entries is a record meant to be shared; the other is a local working area that can be rebuilt.',
    [
      {
        key: 'after-init',
        question:
          'The listing shows a project directory after `terraform init`. Which statements about the `.terraform` directory are correct?',
        code: plain(`$ ls -a
.  ..  .terraform  .terraform.lock.hcl  main.tf  versions.tf`),
        right: [
          'It contains the provider plugins that init downloaded for this project',
          'It should be left out of version control',
          'It can be rebuilt at any time by running `terraform init` again',
        ],
        wrong: [
          'It is the record of selected versions that teammates need to receive',
          'It must be edited by hand to move a provider to another version',
          'It holds the account credentials that each provider logs in with',
        ],
        why: 'Init installs provider plugins under `.terraform/providers` in the working directory. The directory is managed by Terraform, is specific to the machine and is recreated by init, so it is neither committed nor edited. The record that teammates share is `.terraform.lock.hcl`, and credentials are not kept in either place.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-requirements-tree',
    4,
    'Every module may state a requirement for the same provider, and only one version of it is installed for the whole configuration.',
    [
      {
        key: 'root-and-module',
        question:
          'The command below shows where each provider requirement of a configuration comes from. Which statement about the AWS provider version that Terraform may select is correct?',
        code: plain(`$ terraform providers

Providers required by configuration:
.
├── provider[registry.terraform.io/hashicorp/aws] >= 4.0
├── provider[registry.terraform.io/hashicorp/random] 3.7.2
└── module.network
    └── provider[registry.terraform.io/hashicorp/aws] ~> 5.0`),
        correct: 'It must satisfy both constraints, so only a 5.x version can be selected',
        wrong: [
          'The root module decides, so any version from 4.0 upward can be selected',
          'Each module gets its own copy, 5.x for `network` and the newest for the root',
          'Init fails, because one provider may carry only a single constraint',
        ],
        why: 'Constraints from the root module and from child modules are treated equally, and one version is selected that meets all of them. `>= 4.0` together with `~> 5.0` leaves 5.x versions. The root does not override a child, modules do not receive separate plugin versions, and several compatible constraints are normal.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-version-command',
    1,
    'Read the output line by line: the program first, then its platform, then one line for each plugin.',
    [
      {
        key: 'read-the-output',
        question:
          'According to this output, which version of the AWS provider is the current working directory using?',
        code: plain(`$ terraform version
Terraform v1.12.2
on linux_amd64
+ provider registry.terraform.io/hashicorp/aws v5.94.1
+ provider registry.terraform.io/hashicorp/random v3.7.2`),
        correct: '`5.94.1`, shown on the line for `hashicorp/aws`',
        wrong: [
          '`1.12.2`, shown on the first line of the output',
          '`3.7.2`, shown on the last line of the output',
          'It is not shown: the command reports only Terraform',
        ],
        why: '`terraform version` prints the version of Terraform, the platform it runs on and the providers installed for the current directory with their versions. The first line is Terraform itself (1.12.2), and each `+ provider` line names one plugin: `hashicorp/aws` is at 5.94.1 and `hashicorp/random` at 3.7.2.',
      },
    ],
  ),
  ...selectFamily(
    'tf-providers-requirement-vs-configuration',
    2,
    'One block answers "which plugin, from where, in which versions". The other answers "how should that plugin behave".',
    [
      {
        key: 'two-blocks',
        question:
          'A configuration contains the two blocks below. Which statements describe what each block is for?',
        code: plain(`terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 6.30"
    }
  }
}

provider "google" {
  project = "acme-billing"
  region  = "europe-west1"
}`),
        right: [
          '`required_providers` tells Terraform which plugin to install and in which versions',
          'The `provider` block passes settings such as the region to the installed plugin',
        ],
        wrong: [
          'The `provider` block is what makes Terraform download the plugin',
          'The version constraint should be moved into the `provider` block',
          '`required_providers` is where the credentials of the provider are set',
        ],
        why: 'The requirement (source and version constraint) lives in `required_providers` and drives installation. The `provider` block configures the plugin with arguments that the provider defines. A `version` argument inside a `provider` block is deprecated, and credentials are provider settings or environment variables, never part of the requirement.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-alias-selection',
    3,
    'A resource that names no configuration gets the default one. Check whether a default was actually written.',
    [
      {
        key: 'no-provider-argument',
        question: 'Which provider configuration does the resource `aws_s3_bucket.reports` use?',
        code: plain(`provider "aws" {
  region = "eu-central-1"
}

provider "aws" {
  alias  = "ireland"
  region = "eu-west-1"
}

resource "aws_s3_bucket" "reports" {
  bucket = "acme-reports-main"
}`),
        correct: 'The one without `alias`, which is the default configuration',
        wrong: [
          'The one with `alias = "ireland"`, because it is declared last',
          'Both, so that one bucket is created through each configuration',
          'Neither, because a resource must always name its configuration',
        ],
        why: 'A `provider` block without `alias` is the default configuration of that provider, and every resource that does not set the `provider` meta-argument uses it. An aliased configuration is only used where it is named. The position of the blocks does not matter, and one resource block is never applied through two configurations.',
      },
      {
        key: 'explicit-alias',
        difficulty: 4,
        question: 'Both buckets below are new. Which provider configuration creates each of them?',
        code: plain(`provider "aws" {
  region = "eu-central-1"
}

provider "aws" {
  alias  = "ireland"
  region = "eu-west-1"
}

resource "aws_s3_bucket" "primary" {
  bucket = "acme-ledger-primary"
}

resource "aws_s3_bucket" "copy" {
  provider = aws.ireland
  bucket   = "acme-ledger-copy"
}`),
        correct: '`primary` uses the default configuration and `copy` the one aliased `ireland`',
        wrong: [
          '`primary` and `copy` both use the default, since `aws.ireland` is only a label',
          '`primary` and `copy` both use `ireland`, since the later block replaces the first',
          '`primary` uses `ireland` and `copy` the default, since `provider` excludes a block',
        ],
        why: 'The `provider` meta-argument selects an alternate configuration by `<provider name>.<alias>`, so `copy` is created through the configuration aliased `ireland`. `primary` names nothing and gets the default configuration. A second block with an alias adds a configuration; it does not replace the default one.',
      },
      {
        key: 'only-aliases',
        difficulty: 5,
        question:
          'Every `provider "aws"` block in this configuration has an alias. Which provider configuration does `aws_s3_bucket.audit` use?',
        code: plain(`provider "aws" {
  alias  = "frankfurt"
  region = "eu-central-1"
}

provider "aws" {
  alias  = "ireland"
  region = "eu-west-1"
}

resource "aws_s3_bucket" "audit" {
  bucket = "acme-audit-trail"
}`),
        correct: 'An implied default configuration with no arguments set',
        wrong: [
          'The `frankfurt` configuration, as the first one declared',
          'The `ireland` configuration, as the last one declared',
          'Both configurations, with one bucket created in each',
        ],
        why: 'A resource without the `provider` meta-argument always uses the default configuration. When every block has an alias, Terraform assumes an empty default configuration instead of picking one of the aliases, so the settings written in the aliased blocks do not apply to this bucket, and the provider may fail for lack of required settings. Naming `aws.frankfurt` or `aws.ireland` in the resource fixes it.',
      },
    ],
  ),
  ...selectFamily(
    'tf-providers-alias-facts',
    4,
    'An alias adds a second set of settings for a plugin that is already required. Ask what that does and does not duplicate.',
    [
      {
        key: 'two-configurations',
        question:
          'A configuration declares the AWS provider once in `required_providers` and then has two `provider "aws"` blocks, one of them with `alias = "backup"`. Which statements are correct?',
        right: [
          'A resource selects the second configuration with `provider = aws.backup`',
          'Resources that do not set `provider` use the block without an alias',
          'Both configurations run the same installed plugin version',
        ],
        wrong: [
          'The alias needs an entry of its own in `required_providers` to be installed',
          'Resource types used with the alias are written with the prefix `backup_`',
          'The aliased block may select a different plugin version with `version`',
        ],
        why: 'An alias creates an additional configuration of the same provider: same plugin, same version, different settings. Resources choose it with `provider = aws.backup`; all others use the default block. No second requirement is declared, resource type names do not change, and one configuration can only have one version of a provider.',
      },
    ],
  ),
  ...configBlankFamily(
    'tf-providers-alias-keyword',
    2,
    'The resource refers to the second configuration as `google.asia`; one argument in the block gives it that second name.',
    [
      {
        key: 'second-configuration',
        prompt:
          'Complete the second `provider` block with the meta-argument that makes it an additional configuration which resources can select as `google.asia`.',
        template: plain(`provider "google" {
  project = "acme-main"
  region  = "europe-west1"
}

provider "google" {
  {{blank:keyword}} = "asia"
  project = "acme-main"
  region  = "asia-southeast1"
}

resource "google_storage_bucket" "copy" {
  provider = google.asia
  name     = "acme-main-copy"
  location = "ASIA-SOUTHEAST1"
}`),
        blanks: { keyword: ['alias'] },
        why: 'The `alias` meta-argument gives a provider block a second name. The block without it stays the default configuration, and a resource selects the additional one with `provider = google.asia`, written as the provider name, a dot and the alias.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-module-providers',
    4,
    'Read the map from left to right: the name the module uses, then the configuration of the caller that it receives.',
    [
      {
        key: 'pass-an-alias',
        question:
          'The root module below calls a child module. The resources inside the module do not set `provider`. Which provider configuration do they use?',
        code: plain(`provider "aws" {
  region = "eu-central-1"
}

provider "aws" {
  alias  = "ireland"
  region = "eu-west-1"
}

module "replica_storage" {
  source = "./modules/storage"

  providers = {
    aws = aws.ireland
  }
}`),
        correct: 'The root configuration aliased `ireland`, passed in as the module default',
        wrong: [
          'The root default configuration, because modules always inherit the default',
          'Both root configurations, so that each resource is created twice',
          'No root configuration, because a module must declare its own `provider` blocks',
        ],
        why: 'Without a `providers` argument a child module would inherit the default configurations of its caller. Here the map says that what the module knows as `aws` is the root configuration `aws.ireland`, so its resources use that one. Provider blocks belong in the root module; child modules receive configurations, they should not define them.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-several-providers',
    3,
    'A plugin is installed once for each distinct provider, however many resources use it.',
    [
      {
        key: 'count-the-plugins',
        question:
          'A new project directory contains only the file below, which also declares the three providers in `required_providers`. How many provider plugins does `terraform init` install?',
        code: plain(`resource "random_pet" "name" {
  length = 2
}

resource "aws_s3_bucket" "assets" {
  bucket = "acme-assets-\${random_pet.name.id}"
}

resource "aws_s3_bucket" "logs" {
  bucket = "acme-logs-\${random_pet.name.id}"
}

resource "local_file" "summary" {
  filename = "buckets.txt"
  content  = aws_s3_bucket.assets.arn
}`),
        correct: 'Three: one each for `random`, `aws` and `local`',
        wrong: [
          'Four: one for each resource block in the file',
          'One: a single plugin that covers every resource type',
          'Two: `local` is part of Terraform and needs no plugin',
        ],
        why: 'The first word of each resource type names its provider: `random`, `aws` (used twice) and `local`. Init installs one plugin per provider, not per resource, and each is a separate download with its own version. `local` is an ordinary provider from the registry, not something built into Terraform.',
      },
    ],
  ),
  ...selectFamily(
    'tf-providers-several-providers-facts',
    4,
    'Treat each provider as an independent plugin with its own requirement, settings and release history, used side by side.',
    [
      {
        key: 'cloud-and-dns',
        question:
          'A configuration manages servers with the `hashicorp/aws` provider and DNS records with a provider that a DNS vendor publishes in its own namespace. Which statements are correct?',
        right: [
          'Each provider has its own entry in `required_providers` with its own constraint',
          'Each provider is configured in its own `provider` block',
          'The lock file gets a separate entry for each of the two providers',
        ],
        wrong: [
          'The second provider needs an `alias`, since only one may be the default',
          'A DNS record cannot refer to an attribute of a resource of the other provider',
          'Both providers have to be published under the same registry namespace',
        ],
        why: 'Different providers are independent: each has its own requirement, its own configuration block and its own lock file entry, and resources of one can freely use values from resources of the other. Aliases are for several configurations of the same provider, not for using two different providers, and publishers may be anyone.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-official-tier',
    1,
    'The badges in the registry say who stands behind a provider.',
    [
      {
        key: 'official',
        question:
          'In the Terraform Registry some providers carry the badge "Official". What does that tier mean?',
        correct: 'The provider is owned and maintained by HashiCorp',
        wrong: [
          'The provider is the only one that is allowed for that platform',
          'The provider is maintained by volunteers and reviewed by HashiCorp',
          'The provider is included in the Terraform binary and needs no install',
        ],
        why: 'Official providers are owned and maintained by HashiCorp. Partner providers are maintained by a technology company for its own platform, and community providers by individuals or groups. The tier describes who maintains the plugin: it grants no exclusivity, and official providers are still separate plugins installed by `terraform init`.',
      },
    ],
  ),
  ...selectFamily(
    'tf-providers-tiers',
    2,
    'Ask who writes and maintains the plugin in each tier, and whether the tier changes how it is installed.',
    [
      {
        key: 'partner-and-community',
        question:
          'A team compares two providers in the Terraform Registry, one with the badge "Partner" and one with the badge "Community". Which statements are correct?',
        right: [
          'The partner provider is maintained by a technology company for its own product',
          'The community provider is published by individuals or a group of maintainers',
          'Both are declared in `required_providers` and installed by `terraform init`',
        ],
        wrong: [
          'The community provider is written and supported by HashiCorp staff',
          'The partner provider can be used only with a paid Terraform license',
          'The tier of a provider is chosen with a `tier` argument in the configuration',
        ],
        why: 'The tiers describe the maintainer: HashiCorp for official providers, a partner company for partner providers, and individual maintainers or groups for community providers. Whatever the tier, a provider is required and installed in the same way. No license is tied to a tier, and there is no configuration argument for it.',
      },
    ],
  ),
  ...selectFamily(
    'tf-providers-separate-releases',
    3,
    'Terraform and each provider are different programs with different version numbers and release dates.',
    [
      {
        key: 'cli-upgrade',
        question:
          'A team upgrades the Terraform CLI on its machines from 1.11 to 1.12 and changes nothing else in its projects. Which statements about the providers of those projects are correct?',
        right: [
          'The provider versions recorded in each lock file stay as they were',
          'A provider can publish a new version without any new Terraform release',
        ],
        wrong: [
          'Each Terraform release contains the newest version of every official provider',
          'Provider version numbers follow the version number of Terraform',
          'The new CLI rewrites the lock files with the newest provider versions',
        ],
        why: 'Providers are released separately from Terraform, each on its own schedule and with its own version numbers. Upgrading the CLI therefore changes no provider: the selections in the lock file remain until someone runs `terraform init -upgrade` or changes a constraint. Nothing is bundled, and the numbering is unrelated.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-lock-checksums',
    4,
    'Besides a version number, the lock file remembers what the package of that version looked like.',
    [
      {
        key: 'mismatch',
        question:
          'A pipeline runs `terraform init` with the committed lock file. The lock file records version 3.7.2 of a provider and the constraint allows it, yet init stops with an error saying the downloaded package does not match any checksum recorded in the lock file. What is the lock file doing here?',
        correct:
          'Refusing a package that differs from the one recorded when the version was selected',
        wrong: [
          'Refusing a version that lies outside of the constraint in the configuration',
          'Refusing to run because the lock file is older than the configuration files',
          'Refusing a provider that is not published in the official tier of the registry',
        ],
        why: 'A lock file entry holds checksums of the packages for the selected version. On every later install Terraform verifies the package against them and stops if none match: trust is placed in what was first recorded, and a different package under the same version number is rejected. Constraints, file dates and tiers play no part in this check.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-providers-combined-selection',
    5,
    'List every rule that applies to this provider, then decide whether the recorded selection is kept or reconsidered.',
    [
      {
        key: 'upgrade-under-two-constraints',
        question:
          'The requirements and the lock entry of a configuration are shown below. The registry offers versions 5.45.0, 5.59.0, 5.60.0 and 5.94.1. Which version is recorded in the lock file after `terraform init -upgrade`?',
        code: plain(`$ terraform providers

Providers required by configuration:
.
├── provider[registry.terraform.io/hashicorp/aws] ~> 5.40
└── module.queues
    └── provider[registry.terraform.io/hashicorp/aws] >= 5.0, < 5.60

# .terraform.lock.hcl (before)
provider "registry.terraform.io/hashicorp/aws" {
  version = "5.45.0"
  ...
}`),
        correct: '`5.59.0`',
        wrong: ['`5.94.1`', '`5.45.0`', '`5.60.0`'],
        why: '`-upgrade` sets the recorded 5.45.0 aside and selects the newest version that meets every constraint in the configuration. The root allows 5.40 up to, but not including, 6.0; the module allows 5.0 up to, but not including, 5.60. The newest version inside both ranges is 5.59.0. Without the flag, 5.45.0 would have been kept.',
      },
    ],
  ),
  ...selectFamily(
    'tf-providers-what-init-does',
    3,
    'Initialization prepares the working directory. Ask which of these steps prepare, and which would already be planning or applying.',
    [
      {
        key: 'provider-steps',
        question:
          'A developer runs `terraform init` in a directory with new configuration. Which of the following does the command do with regard to providers?',
        right: [
          'It reads the provider requirements of the root module and its child modules',
          'It downloads the selected plugins into the `.terraform` directory',
          'It records the selected versions in `.terraform.lock.hcl`',
        ],
        wrong: [
          'It creates one test resource per provider to prove that the plugin works',
          'It compares the real infrastructure with the configuration and lists changes',
        ],
        why: 'For providers, init works out what the whole configuration requires, installs matching plugins under `.terraform` and writes the selections to the dependency lock file. It creates nothing and compares nothing: creating resources is the job of apply and computing differences the job of plan. Init is safe to run repeatedly.',
      },
    ],
  ),
];

const statePurpose: readonly QuestionSource[] = [
  ...scenarioFamily(
    'tf-state-purpose-what-state-is',
    1,
    'Terraform has to remember something between two runs. Ask what it could not work out from the `.tf` files alone.',
    [
      {
        key: 'definition',
        question:
          'Terraform keeps "state" for every configuration it has applied. Which description of state is correct?',
        correct: 'A record that ties each resource in the configuration to a real object',
        wrong: [
          'A copy of the configuration files as they were at the last apply',
          'A list of the commands that were run in the working directory',
          'A set of rules that says who may change which resource',
        ],
        why: 'State is the record of what Terraform manages: for each resource in the configuration, which real object it corresponds to and what that object looked like when Terraform last saw it. It is not a backup of the `.tf` files, not a command history, and it has nothing to do with permissions.',
      },
      {
        key: 'new-file-after-apply',
        question:
          'A directory held only `main.tf`. After the first successful `terraform apply`, with no backend configured, the listing looks as shown. What is the new file?',
        code: plain(`$ ls
main.tf  terraform.tfstate`),
        correct: 'The state, which Terraform writes to the working directory by default',
        wrong: [
          'The saved plan, which Terraform keeps in order to apply it again later',
          'The provider plugin, which Terraform downloaded during the apply',
          'The lock file, which records the provider versions that were selected',
        ],
        why: 'With no backend configured, Terraform stores state in a local file named `terraform.tfstate` in the working directory. A plan is only saved when asked for with `-out`, provider plugins live under `.terraform`, and the dependency lock file is `.terraform.lock.hcl`, written by init rather than by apply.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-mapping',
    2,
    'A name in a `.tf` file exists only in the configuration. Find the value that identifies the object on the platform side.',
    [
      {
        key: 'which-server',
        question:
          'The excerpt is from the state of a project. How does Terraform know which real server the block `resource "aws_instance" "web"` stands for?',
        code: plain(`{
  "mode": "managed",
  "type": "aws_instance",
  "name": "web",
  "provider": "provider[\\"registry.terraform.io/hashicorp/aws\\"]",
  "instances": [
    {
      "schema_version": 1,
      "attributes": {
        "id": "i-0b7c41d9e2a5f6031",
        "instance_type": "t3.small",
        "private_ip": "10.20.1.57"
      }
    }
  ]
}`),
        correct: 'By the identifier `i-0b7c41d9e2a5f6031` that state stores for `aws_instance.web`',
        wrong: [
          'By the label `web`, which the platform stores as the name of the server',
          'By the private address `10.20.1.57`, which is unique within the account',
          'By the instance type `t3.small`, which it searches for at every plan',
        ],
        why: 'The label `web` exists only in the configuration; the platform knows the server by its own identifier. State stores that identifier next to the resource address, and this binding is how Terraform finds the object again. It does not search by attributes such as an address or a size, which other servers could share.',
      },
      {
        key: 'two-with-same-tag',
        difficulty: 3,
        question:
          'An account contains the two servers listed below. Only the first was created by this Terraform configuration; a colleague made the second by hand and gave it the same `Name` tag. Which servers does the next `terraform plan` of this configuration consider?',
        code: plain(`ID                    NAME TAG      CREATED BY
i-0b7c41d9e2a5f6031   billing-api   terraform apply (recorded in state)
i-0e5a92c7d1b3f8846   billing-api   a colleague, in the console`),
        correct: 'Only the first, because only its identifier is recorded in state',
        wrong: [
          'Both, because Terraform manages every object that carries the tag',
          'Only the second, because it is the newer object with that tag',
          'Neither, because two objects with one tag make the binding invalid',
        ],
        why: 'Terraform manages exactly the objects that state binds to resources in the configuration, and it identifies them by the recorded identifier. Tags and names are ordinary attributes and play no part in the binding, so the hand-made server is simply unknown to Terraform, however similar it looks.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-three-way-comparison',
    3,
    'Three things take part in a plan: what the files ask for, what state remembers, and what really exists. Decide which pair disagrees.',
    [
      {
        key: 'removed-from-configuration',
        question:
          'The table describes one resource at the moment `terraform plan` is run. What does the plan propose for it?',
        code: plain(`Address                In configuration   In state   Exists for real
aws_sqs_queue.orders   no                 yes        yes`),
        correct: 'Destroying the queue, because Terraform manages it and nothing declares it',
        wrong: [
          'Keeping the queue, because it exists and Terraform has a record of it',
          'Creating the queue, because the configuration and the state differ',
          'Dropping the record only, because the block was removed from the files',
        ],
        why: 'State says Terraform manages the queue; the configuration, which is the desired state, no longer includes it. The difference is resolved toward the configuration: the queue is planned for destruction. Without state, Terraform could not even know that a queue it once created is now surplus.',
      },
      {
        key: 'deleted-outside',
        question:
          'The table describes one resource at the moment `terraform plan` is run: somebody deleted the real queue in the console yesterday. What does the plan propose for it?',
        code: plain(`Address                In configuration   In state   Exists for real
aws_sqs_queue.orders   yes                yes        no`),
        correct: 'Creating the queue again, because it is declared and no longer exists',
        wrong: [
          'Nothing, because state says that the queue has already been created',
          'An error, because state and the real infrastructure contradict each other',
          'Removing the block from the configuration, because the queue is gone',
        ],
        why: 'Before planning, Terraform refreshes: it asks the provider about each object in state and learns that this one is gone. The configuration still declares the queue, so the plan is to create it. State is corrected by what really exists, it is not trusted blindly, and Terraform never edits configuration files.',
      },
      {
        key: 'made-by-hand',
        difficulty: 4,
        question:
          'The table describes one resource at the moment `terraform plan` is run: a colleague created a queue by hand with the very name the configuration declares. What does the plan propose?',
        code: plain(`Address                In configuration   In state   Exists for real
aws_sqs_queue.orders   yes                no         yes (created in the console)`),
        correct: 'Creating a queue, because state holds no object for this address',
        wrong: [
          'Nothing, because a queue with the declared name is already there',
          'Adopting the existing queue, because its name matches the configuration',
          'Destroying the existing queue, because Terraform did not create it',
        ],
        why: 'Terraform only knows objects that state binds to a resource address. Nothing is bound to `aws_sqs_queue.orders`, so the plan is to create it; the hand-made queue is not discovered or adopted by name, and it is never destroyed, because Terraform does not manage it. Whether the create then fails on a name clash is up to the platform.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-missing-state',
    3,
    'Take away the record and ask what Terraform still knows about the objects it created earlier.',
    [
      {
        key: 'plan-after-deletion',
        question:
          'Twelve resources were created by this configuration and all of them still exist. Then the commands below are run. Why does the plan want to add twelve resources?',
        code: plain(`$ rm terraform.tfstate terraform.tfstate.backup
$ terraform plan
...
Plan: 12 to add, 0 to change, 0 to destroy.`),
        correct: 'Without state Terraform has no record that those objects are the declared ones',
        wrong: [
          'Deleting the state file also deleted the twelve real objects it described',
          'A plan always lists every declared resource as an addition, existing or not',
          'The configuration was reset to its first version when the state was removed',
        ],
        why: 'The real objects are untouched: deleting a local file deletes nothing on the platform. What is lost is the binding between configuration and those objects. With an empty state, every declared resource looks new to Terraform, so it plans to create all of them, next to (or in conflict with) the ones that exist.',
      },
      {
        key: 'destroy-after-deletion',
        difficulty: 4,
        question:
          'A test environment of eight servers was created with Terraform from a laptop. The state file was lost with the laptop, and no copy exists. A colleague clones the configuration, runs `terraform init` and then `terraform destroy` to clean up. What is the result?',
        correct: 'Nothing is destroyed, and the eight servers keep running unmanaged',
        wrong: [
          'The eight servers are destroyed, found through the names in the configuration',
          'The eight servers are destroyed, after init rebuilt the state from the account',
          'Destroy first creates eight servers and then removes those sixteen servers',
        ],
        why: 'Destroy removes the objects recorded in state, and this state is empty, so there is nothing to destroy. The servers exist but are orphans: Terraform cannot find them from the configuration, and init never scans an account to rebuild state. They must be removed by other means or brought back under management deliberately.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-dependency-metadata',
    4,
    'Order is normally read from references in the configuration. Ask where it can come from once those lines are gone.',
    [
      {
        key: 'destroy-order',
        question:
          'Both resources in this state excerpt were deleted from the configuration in the same commit. A subnet must be removed before its network. How does Terraform know to destroy them in that order, now that the configuration no longer mentions either?',
        code: plain(`{
  "type": "aws_subnet",
  "name": "app",
  "instances": [
    {
      "attributes": { "id": "subnet-0c4d7e19a2b3f5068" },
      "dependencies": ["aws_vpc.main"]
    }
  ]
}`),
        correct: 'State keeps the dependencies each resource had when it was last applied',
        wrong: [
          'Each provider ships a fixed destroy order for all of its resource types',
          'Terraform destroys in reverse alphabetical order of the resource addresses',
          'Terraform tries both orders and keeps the one the platform accepts',
        ],
        why: 'Besides the binding to real objects, state stores metadata, including the most recent dependencies of each resource. When blocks are removed, the configuration can no longer supply the order, so Terraform reads it from state and destroys the subnet before the network. There is no built-in ordering table and no trial and error.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-provider-record',
    4,
    'The deleted block was the only place in the configuration that named the provider configuration. Where else is it written down?',
    [
      {
        key: 'aliased-resource-removed',
        question:
          'A bucket was created through the aliased configuration below. Later only the `resource` block is deleted; both `provider` blocks remain. When Terraform plans to destroy the bucket, how does it know which provider configuration to use?',
        code: plain(`provider "aws" {
  region = "eu-central-1"
}

provider "aws" {
  alias  = "ireland"
  region = "eu-west-1"
}

# deleted in the latest commit:
# resource "aws_s3_bucket" "copy" {
#   provider = aws.ireland
#   bucket   = "acme-ledger-copy"
# }`),
        correct: 'State records the provider configuration that last managed the bucket',
        wrong: [
          'Terraform uses the default configuration for anything without a block',
          'Terraform asks every configuration in turn until one finds the bucket',
          'The bucket identifier contains the alias of the configuration it came from',
        ],
        why: 'Part of the metadata in state is the provider configuration most recently used for each resource. That matters exactly here: the block that named `aws.ireland` is gone, and the default configuration points somewhere else. Terraform takes the answer from state rather than guessing or probing.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-performance',
    4,
    'State also remembers what each object looked like. Ask what Terraform does with that memory when it is told not to look again.',
    [
      {
        key: 'skip-refresh',
        question:
          'A configuration manages several thousand resources, and most of the time of each plan passes while Terraform queries them one by one. An engineer runs the command below instead. What is the consequence?',
        code: plain(`$ terraform plan -refresh=false`),
        correct:
          'Terraform plans from the attribute values cached in state, without checking reality',
        wrong: [
          'Terraform plans from the real infrastructure only, without reading the state',
          'Terraform plans as before but skips the resources that have not changed in Git',
          'Terraform plans only new resources, since existing ones need a refresh to change',
        ],
        why: 'State caches the attribute values of every managed object. Normally Terraform refreshes them before planning; for very large configurations that is slow, so `-refresh=false` tells it to treat the cached state as the truth. The plan is faster but will not notice changes made outside Terraform. State is still read, and Git plays no part.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-file-format',
    1,
    'Look at the punctuation of the file, then at the fields near the top that are about the file itself and not about any resource.',
    [
      {
        key: 'json',
        question:
          'The lines below are the beginning of a `terraform.tfstate` file. In which format is state written?',
        code: plain(`{
  "version": 4,
  "terraform_version": "1.12.2",
  "serial": 3,
  "lineage": "3f8a1c2e-6b7d-4e9a-a1f0-5c2d9e8b7a61",
  "outputs": {},
  "resources": [`),
        correct: 'As JSON text',
        wrong: [
          'As HCL, like the configuration',
          'As YAML, like a manifest',
          'As an encrypted binary file',
        ],
        why: 'State is a JSON document: readable text with a few fields about the file itself, the outputs, and a list of resources. It is not HCL (that is the configuration language), not YAML, and a local state file is not encrypted. Being readable does not make it editable: Terraform owns this file.',
      },
      {
        key: 'serial-and-lineage',
        difficulty: 3,
        question:
          'An engineer compares the headers of two state files found on a shared drive. What do the fields suggest about how the two files relate?',
        code: plain(`# copy-a.tfstate
"serial": 41,
"lineage": "3f8a1c2e-6b7d-4e9a-a1f0-5c2d9e8b7a61",

# copy-b.tfstate
"serial": 44,
"lineage": "3f8a1c2e-6b7d-4e9a-a1f0-5c2d9e8b7a61",`),
        correct: 'They are snapshots of the same state, and copy B is the later one',
        wrong: [
          'They are states of unrelated configurations, and copy B is the larger one',
          'They are snapshots of the same state, and copy A is the later one',
          'They are states of unrelated configurations with the same Terraform version',
        ],
        why: 'The lineage identifies one state across its whole life: equal values mean both files are snapshots of the same state, while different values would point to unrelated states. The serial increases as the state is updated, so the higher number, 44, is the later snapshot. Neither field describes size or the Terraform version.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-secrets',
    2,
    'Hiding a value on the screen and leaving it out of a file are two different things.',
    [
      {
        key: 'password-in-state',
        question:
          'A reviewer opens a local `terraform.tfstate` and finds the lines below. What does this show about state?',
        code: plain(`"attributes": {
  "engine": "postgres",
  "identifier": "orders-db",
  "password": "kT9!vexing-Marmot-42",
  "username": "orders_admin"
}`),
        correct: 'State stores resource attributes as they are, secrets included, in plain text',
        wrong: [
          'State stores secrets only until the next apply, which then removes them',
          'State stores secrets encrypted, and the editor has decrypted them here',
          'State stores this value because the configuration has an error in it',
        ],
        why: 'State holds the attribute values of every managed resource, and a secret attribute such as a database password is stored like any other: readable, in a plain-text local file. Nothing removes it later and nothing encrypts a local state file. This is normal behavior, and the reason state must be treated as sensitive data.',
      },
      {
        key: 'sensitive-variable',
        difficulty: 3,
        question:
          'The configuration below is applied. Which statement about the database password afterwards is correct?',
        code: plain(`variable "db_password" {
  type      = string
  sensitive = true
}

resource "aws_db_instance" "orders" {
  identifier = "orders-db"
  engine     = "postgres"
  username   = "orders_admin"
  password   = var.db_password
  # ...
}`),
        correct: 'It is hidden in plan and apply output but readable in the state',
        wrong: [
          'It is hidden in plan and apply output and left out of the state',
          'It is hidden in plan and apply output and stored as a hash in the state',
          'It is shown in plan and apply output but encrypted in the state',
        ],
        why: '`sensitive = true` only redacts the value where Terraform displays it, in CLI output and in the HCP Terraform interface. The value is still written to state (and to saved plan files) as it is, because Terraform needs it to manage the resource. Anyone who can read the state can read the password.',
      },
    ],
  ),
  ...selectFamily(
    'tf-state-purpose-treat-as-sensitive',
    4,
    'Assume that anyone who can read the state can read every secret that any managed resource holds.',
    [
      {
        key: 'handling-rules',
        question:
          'A security review finds database passwords and API tokens in the state of a project. The values are needed by the resources and cannot simply be removed from the configuration. Which measures are appropriate for the state?',
        right: [
          'Limit who can read the state to the people and systems that run Terraform',
          'Keep the state in a remote location that encrypts it at rest',
          'Keep the state file out of the Git repository of the configuration',
        ],
        wrong: [
          'Mark the variables as `sensitive`, which keeps their values out of state',
          'Delete the state file after each apply, since the next plan does not need it',
          'Rely on the default encryption that Terraform applies to local state files',
        ],
        why: 'State must be handled as sensitive data: restricted access, storage that encrypts at rest (HCP Terraform and several backends do), and never a place in version control, where every reader and all history would hold the secrets. `sensitive` only redacts output, a local state file is plain text, and deleting state destroys the record Terraform needs.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-backup-file',
    2,
    'One file is the current record. Ask what a cautious program would keep next to it before overwriting it.',
    [
      {
        key: 'second-file',
        question:
          'After a few applies with local state, a second file has appeared in the working directory. What does `terraform.tfstate.backup` contain?',
        code: plain(`$ ls
main.tf  terraform.tfstate  terraform.tfstate.backup`),
        correct: 'The state as it was before the most recent change to it',
        wrong: [
          'The configuration as it was before the most recent change to it',
          'The saved plan that was used to produce the current state',
          'The provider plugins, kept in case the registry is unreachable',
        ],
        why: 'With local state, Terraform keeps the previous version of the state in `terraform.tfstate.backup` when it writes a new one, so there is one step to fall back to. It contains state, with the same kind of sensitive values as the main file, and not configuration, plans or plugins.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-refresh',
    2,
    'A record can go stale. Ask what Terraform does about that before it compares anything.',
    [
      {
        key: 'refreshing-lines',
        question:
          'What is Terraform doing while it prints the two lines that end in `Refreshing state...`?',
        code: plain(`$ terraform plan
random_pet.name: Refreshing state... [id=settled-marmot]
local_file.note: Refreshing state... [id=6a0f1c9d2e7b4a85c3d09e1f7b2a6c4d8e5f0a13]

No changes. Your infrastructure matches the configuration.`),
        correct: 'Reading the current real object behind each resource recorded in state',
        wrong: [
          'Downloading a newer version of the provider of each resource',
          'Writing the configuration of each resource into the state file',
          'Recreating each resource so that it matches the configuration',
        ],
        why: 'Before it plans, Terraform refreshes: for every resource in state it asks the provider what the real object looks like now, so that the comparison with the configuration uses current facts and not a stale record. Nothing is downloaded or recreated here; the summary line confirms that no changes are needed.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-no-manual-edits',
    2,
    'The file is the memory of the tool. Ask who is supposed to write to it, and what the tool does with whatever it finds there.',
    [
      {
        key: 'guidance',
        question:
          'An engineer notices a wrong-looking value in `terraform.tfstate` and opens the file in a text editor to correct it. What is the guidance for this situation?',
        correct: 'Do not edit the file by hand; change state only through Terraform commands',
        wrong: [
          'Edit the file freely, since Terraform rewrites it from the configuration anyway',
          'Edit the file, then raise the `lineage` value so that Terraform accepts it',
          'Edit the backup file instead, since Terraform reads that one first',
        ],
        why: 'State is readable JSON, but it is written and maintained by Terraform, and its format is internal. The guidance is not to edit it directly and to use the `terraform state` commands and normal plan and apply runs when state must change. Terraform does not rebuild state from configuration, and neither `lineage` nor the backup file works as described.',
      },
      {
        key: 'swapped-identifier',
        difficulty: 4,
        question:
          'To "point Terraform at the new server", an engineer replaces the identifier in the state by hand as shown and saves the file. The configuration is unchanged. What is the main risk of the next apply?',
        code: plain(`  "type": "aws_instance",
  "name": "web",
  ...
-       "id": "i-0b7c41d9e2a5f6031",
+       "id": "i-0e5a92c7d1b3f8846",`),
        correct:
          'Terraform treats the other server as `aws_instance.web` and may change or replace it',
        wrong: [
          'Terraform notices the edit through a checksum and restores the old identifier',
          'Terraform ignores the identifier, since it finds servers through the configuration',
          'Terraform manages both servers from now on, the old one and the new one',
        ],
        why: 'Terraform trusts state. After the edit, the address `aws_instance.web` is bound to a different object: whatever differs between that server and the configuration will be planned as changes to it, possibly a replacement, while the original server is silently no longer managed. No checksum protects against this, which is why state is not edited by hand.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-shared-state',
    3,
    'Two people run the same configuration. Check whether their copies of Terraform remember the same things.',
    [
      {
        key: 'state-on-one-laptop',
        question:
          'Ana applied a configuration from her laptop; the state is a local file there and is not in the repository. Ben clones the repository on his machine and runs `terraform plan` against the same account. What does this situation show?',
        code: plain(`# Ben's terminal
$ terraform plan
...
Plan: 9 to add, 0 to change, 0 to destroy.`),
        correct: 'Everyone who runs Terraform for an environment must work from the same state',
        wrong: [
          'Every engineer should build a private copy of the environment from the files',
          'Every clone of a repository receives the state of the original automatically',
          'Every plan lists the existing resources as additions on its first run',
        ],
        why: "Ben's Terraform has an empty state, so it knows nothing of the nine objects Ana created and plans to create them again. For a team, state has to be one shared record, which is why it is stored remotely rather than on a laptop. A repository clone does not carry state, and a plan with the right state would show no additions.",
      },
    ],
  ),
  ...selectFamily(
    'tf-state-purpose-state-in-git',
    4,
    'Consider what a Git repository does with every version of every file, and what it does not do when two people work at once.',
    [
      {
        key: 'commit-the-state',
        question:
          'To share state, a team proposes to commit `terraform.tfstate` to the same Git repository as the configuration. Which problems does this proposal have?',
        right: [
          'Secrets stored in the state become readable to everyone who can read the repository',
          'Nothing stops two people from applying at once, each from a different copy',
          'A teammate who has not pulled recently applies from an outdated state',
        ],
        wrong: [
          'Terraform refuses to run when its state file is tracked by Git',
          'Git cannot store a JSON file that changes on every apply',
          'A state in Git stops Terraform from refreshing before a plan',
        ],
        why: 'A version control system gives state neither access control suited to secrets nor locking: every reader and the whole history get the plain-text values, and people can apply concurrently or from stale copies and overwrite each other. Terraform does not detect Git, Git stores such a file without trouble, and refresh works regardless. A remote backend or HCP Terraform is the intended answer.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-one-to-one',
    5,
    'Count how many resource addresses claim each real object, and how many real objects each address claims.',
    [
      {
        key: 'bound-twice',
        question:
          'After a hurried migration of existing infrastructure into Terraform, an engineer inspects the state and finds what the note below describes. Each of the two blocks has slightly different arguments. Why is this a problem?',
        code: plain(`Address in state                Identifier of the bound object
aws_s3_bucket.documents         acme-documents-prod
aws_s3_bucket.legacy_documents  acme-documents-prod`),
        correct:
          'Terraform expects one address per real object; two blocks now each try to shape the same bucket',
        wrong: [
          'Terraform expects one bucket per state file; the second entry makes the file unreadable',
          'Terraform expects identifiers to differ; it deletes the second entry at the next plan',
          'Terraform expects this for migrations; the second entry is used if the first is removed',
        ],
        why: 'Terraform assumes a one-to-one mapping between resource instances and real objects. It guarantees this for objects it creates, but bindings added by hand, such as imports, are the responsibility of the user. With one bucket bound twice, each block is planned separately against the same object and they can undo each other, and removing either block would destroy the bucket the other still needs.',
      },
    ],
  ),
  ...selectFamily(
    'tf-state-purpose-purposes',
    2,
    'Sort the options into things Terraform must remember about real objects and things that are kept somewhere else.',
    [
      {
        key: 'what-state-is-for',
        question: 'Which of the following are purposes that Terraform state serves?',
        right: [
          'Mapping each resource in the configuration to the real object it manages',
          'Recording metadata such as the dependencies between resources',
          'Caching attribute values so that large configurations can be planned faster',
        ],
        wrong: [
          'Storing the provider plugins that the configuration requires',
          'Holding the version history of the configuration files',
          'Keeping the login credentials that providers authenticate with',
        ],
        why: 'State exists for three reasons: the mapping between configuration and real objects, metadata such as dependencies and the provider configuration used, and a cache of attributes for performance. Plugins live under `.terraform`, file history belongs to version control, and credentials are supplied to providers by other means.',
      },
      {
        key: 'why-not-tags',
        difficulty: 3,
        question:
          'An engineer suggests that Terraform should drop state and instead mark every object it creates with a tag, finding its objects again by searching for that tag. Which reasons speak against this idea?',
        right: [
          'Not every resource type, and not every platform, supports tags',
          'Tags would not record the dependencies needed to destroy in the right order',
          'Every run would have to search and query the platform before it could plan',
        ],
        wrong: [
          'Tags are visible in the console, while state is hidden from all users',
          'Tags can only be set by hand, never through the API of a platform',
        ],
        why: 'A tag-based mapping fails where tags do not exist, carries none of the metadata that state holds, and gives up the cache that keeps large plans fast. State works for every resource type of every provider. Tags can of course be set through APIs, and state is a readable file, not something hidden.',
      },
    ],
  ),
  ...selectFamily(
    'tf-state-purpose-read-an-entry',
    3,
    'Separate the fields that describe the file as a whole from the fields that describe one resource and its real object.',
    [
      {
        key: 'full-excerpt',
        question:
          'The state of a small project is shown below. Which statements can be read from it?',
        code: plain(`{
  "version": 4,
  "terraform_version": "1.12.2",
  "serial": 7,
  "lineage": "8d1e5b3a-2c4f-4b6e-9a70-1f3c5d7e9b02",
  "outputs": {},
  "resources": [
    {
      "mode": "managed",
      "type": "aws_instance",
      "name": "web",
      "provider": "provider[\\"registry.terraform.io/hashicorp/aws\\"]",
      "instances": [
        {
          "schema_version": 1,
          "attributes": {
            "id": "i-0a6d3f81c2e9b7540",
            "instance_type": "t3.small"
          },
          "dependencies": ["aws_security_group.web"]
        }
      ]
    }
  ]
}`),
        right: [
          'The configuration contains a block `resource "aws_instance" "web"`',
          'The real object behind that block has the identifier `i-0a6d3f81c2e9b7540`',
          'The server depended on `aws_security_group.web` when it was last applied',
        ],
        wrong: [
          'The AWS provider that manages the server is at version 1.12.2',
          'The value `"serial": 7` means that seven resources are managed',
          'The entry `"mode": "managed"` marks the server as a data source',
        ],
        why: '`mode`, `type` and `name` give the resource address `aws_instance.web`, a managed resource (a data source would have mode `data`). Its instance records the real identifier and the dependencies as of the last apply. `terraform_version` is the version of Terraform that wrote the file, not of a provider, and `serial` counts updates of the state, not resources.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-attribute-cache',
    3,
    'Some values are decided by the platform and never appear in a `.tf` file. Ask where Terraform keeps them once it has learned them.',
    [
      {
        key: 'value-not-in-configuration',
        question:
          'The public address of the server below is assigned by the platform and written nowhere in the configuration. After the apply, where is the value kept that Terraform uses for the output `address`?',
        code: plain(`resource "aws_instance" "portal" {
  ami           = "ami-0a1b2c3d4e5f67890"
  instance_type = "t3.small"
}

output "address" {
  value = aws_instance.portal.public_ip
}`),
        correct: 'In state, with the other attributes the provider reported for the server',
        wrong: [
          'In the lock file, which stores the values that the platform assigned',
          'In `main.tf`, where Terraform writes computed values after an apply',
          'Nowhere: it is discarded and cannot be read until the next apply',
        ],
        why: 'When a resource is created, the provider returns all of its attributes, including those the platform decided, and Terraform records them in state. References and outputs are served from there. The lock file only concerns provider versions, and Terraform never writes computed values back into configuration files.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-address-binding',
    5,
    'State binds a real object to an address made of the resource type and its label. Compare the addresses before and after the edit.',
    [
      {
        key: 'renamed-label',
        question:
          'An engineer tidies up a configuration by changing only the label of a block, as shown, and does nothing else. The queue exists and nobody touched it. The next plan ends with the summary below. Why?',
        code: plain(`- resource "aws_sqs_queue" "jobs" {
+ resource "aws_sqs_queue" "background_jobs" {
    name = "acme-jobs"
  }

Plan: 1 to add, 0 to change, 1 to destroy.`),
        correct:
          'State binds the queue to the old address, which is gone; the new address has no object',
        wrong: [
          'The platform stores the label on the queue, and a label cannot be changed in place',
          'The refresh found the queue deleted, so it is removed from state and created again',
          'The `name` argument is treated as changed whenever the block around it is edited',
        ],
        why: 'The binding in state is keyed by the resource address. `aws_sqs_queue.jobs` still has an object but is no longer declared, so it is planned for destruction; `aws_sqs_queue.background_jobs` is declared but has nothing bound to it, so it is planned for creation. The label never reaches the platform, the queue was not deleted, and `name` did not change.',
      },
    ],
  ),
  ...scenarioFamily(
    'tf-state-purpose-copied-state',
    5,
    'A state file does not say which directory it belongs to. Ask which real objects the copied record points at.',
    [
      {
        key: 'copy-directory',
        question:
          'Production runs six servers that are managed from the directory `environments/production` with local state. To create a staging environment quickly, an engineer runs the commands below. What does the plan propose?',
        code: plain(`$ cp -r environments/production environments/staging   # terraform.tfstate is copied too
$ cd environments/staging
$ sed -i 's/instance_count = 6/instance_count = 1/' terraform.tfvars
$ terraform plan`),
        correct: 'Destroying five of the production servers, since the copied state points at them',
        wrong: [
          'Creating one staging server, since no staging servers exist so far',
          'Nothing at all, since Terraform rejects a state that came from another directory',
          'Creating one staging server, since copied state is only a cache of old values',
        ],
        why: 'The copied state binds the resource addresses of the new directory to the six production servers. Terraform sees six managed servers and a configuration asking for one, so it plans to destroy five of them, in production. State is not tied to a directory and is not a disposable cache. A separate environment must begin with its own, empty state.',
      },
    ],
  ),
  ...selectFamily(
    'tf-state-purpose-plan-steps',
    3,
    'Follow one plan from start to finish and note which of the three (files, record, reality) is read at each step.',
    [
      {
        key: 'what-plan-uses',
        question:
          'A developer runs `terraform plan` in an initialized directory that has state. Which of the following does Terraform do to produce the plan?',
        right: [
          'It reads state to learn which real objects it manages',
          'It asks the providers for the current condition of those objects',
          'It compares the result with the configuration to derive the actions',
        ],
        wrong: [
          'It scans the account for objects that are missing from state and adds them',
          'It rewrites the `.tf` files so that they describe the real objects',
        ],
        why: 'A plan combines three sources: state says which objects are managed, a refresh through the providers says what they look like now, and the configuration says what they should look like. The differences become the planned actions. Terraform does not discover unmanaged objects in an account, and it never changes configuration files.',
      },
    ],
  ),
  ...selectFamily(
    'tf-state-purpose-files-to-protect',
    2,
    'Ask which entries hold attribute values of real resources, and which only describe what to build or which plugins to use.',
    [
      {
        key: 'working-directory',
        question:
          'The listing shows a project that uses local state. Which entries can contain the attribute values of real resources, secrets included, and therefore need to be protected?',
        code: plain(`$ ls -a
.  ..  .terraform  .terraform.lock.hcl  main.tf  terraform.tfstate  terraform.tfstate.backup`),
        right: ['`terraform.tfstate`', '`terraform.tfstate.backup`'],
        wrong: ['`.terraform.lock.hcl`', '`main.tf`', '`.terraform` (the provider plugins in it)'],
        why: 'The state file and its backup, which is simply the previous state, both hold every attribute of every managed resource in plain text. The lock file lists provider versions and checksums, `main.tf` is configuration, and the plugins under `.terraform` are programs: none of them records what the real resources contain.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const foundationsQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'tf-iac': iac,
  'tf-providers': providers,
  'tf-state-purpose': statePurpose,
};
