import type { QuestionSource, TrackSource } from '@pracstack/content-model';
import { foundationsQuestions } from './foundations';
import { workflowQuestions } from './workflow';
import { configurationQuestions } from './configuration';
import { modulesStateHcpQuestions } from './modules-state-hcp';

const BANK: Readonly<Record<string, readonly QuestionSource[]>> = {
  ...foundationsQuestions,
  ...workflowQuestions,
  ...configurationQuestions,
  ...modulesStateHcpQuestions,
};

const questions = (skillId: string): readonly QuestionSource[] => BANK[skillId] ?? [];

/**
 * Terraform, from what infrastructure as code is to state, modules and HCP
 * Terraform. Organized by the eight objective areas of the HashiCorp Terraform
 * Associate (004) exam, which tests Terraform 1.12; each skill's comment names
 * the objectives it covers (content/src/certifications/hashicorp-terraform-associate.ts
 * maps them). Provider-specific knowledge is not needed for the exam, so
 * examples use a few well-known resource types only as illustrations.
 *
 * Nothing is run: questions show configuration, commands and output as text.
 */
export const terraformTrack: TrackSource = {
  id: 'terraform',
  name: 'Terraform',
  category: 'enterprise',
  description:
    'Infrastructure as code with Terraform: providers, the init, plan and apply workflow, resources and data sources, variables, outputs, expressions and functions, modules, state, backends and locking, drift, import and inspection, and HCP Terraform. You read configuration, commands and plan output and decide what they do; nothing runs in the browser, so practice with Terraform on your own machine as you go. Covers every objective of the HashiCorp Terraform Associate (004) exam.',
  topics: [
    {
      id: 'tf-foundations',
      name: 'Infrastructure as code and Terraform fundamentals',
      description:
        'What infrastructure as code is for, how Terraform reaches any platform through providers, and why it keeps state.',
      skills: [
        {
          // Terraform Associate 004: 1a, 1b, 1c
          id: 'tf-iac',
          name: 'Infrastructure as code with Terraform',
          description:
            'What infrastructure as code is and what it improves on, declarative versus imperative tools, the advantages of IaC patterns (versioning, review, repeatability, automation, drift detection), and how Terraform manages multi-cloud, hybrid-cloud and service-agnostic workflows through one language and workflow.',
          objectives: [
            'Explain what infrastructure as code is and how declarative configuration differs from scripts.',
            'Describe the advantages of IaC patterns for a team.',
            'Explain how one Terraform workflow manages several clouds and services.',
          ],
          questions: questions('tf-iac'),
        },
        {
          // Terraform Associate 004: 2a, 2b, 2c
          id: 'tf-providers',
          prerequisites: ['tf-iac'],
          name: 'Providers',
          description:
            'How Terraform uses providers as plugins that talk to APIs, the required_providers block with source addresses and version constraints, the dependency lock file, installing and upgrading providers with terraform init, provider configuration blocks, and using several providers or several configurations of one provider with aliases.',
          objectives: [
            'Declare, install and version providers, and read a dependency lock file.',
            'Describe what a provider does and where Terraform gets it from.',
            'Write configuration that uses several providers or aliased provider configurations.',
          ],
          questions: questions('tf-providers'),
        },
        {
          // Terraform Associate 004: 2d
          id: 'tf-state-purpose',
          prerequisites: ['tf-iac'],
          name: 'What state is and why Terraform keeps it',
          description:
            'How Terraform uses and manages state: the mapping between configuration and real resources, resource metadata and dependencies, performance, what the state file contains (including sensitive values in plain text), terraform.tfstate and its backup, and why state must not be edited by hand or lost.',
          objectives: [
            'Explain what Terraform records in state and what it uses it for.',
            'Predict what Terraform does when state and reality differ or the state is missing.',
            'Say why state is sensitive and how it should be treated.',
          ],
          questions: questions('tf-state-purpose'),
        },
      ],
    },
    {
      id: 'tf-core-workflow',
      name: 'Core Terraform workflow',
      description:
        'Write, plan, apply: the commands that take a configuration from a directory of files to real infrastructure and back.',
      skills: [
        {
          // Terraform Associate 004: 3a, 3b, 3c, 3d
          id: 'tf-workflow',
          prerequisites: ['tf-providers'],
          name: 'Init, validate and plan',
          description:
            'The write, plan, apply workflow; what terraform init does (providers, modules, backend, the .terraform directory) and when to run it again; terraform validate and what it does and does not check; terraform plan, reading an execution plan and its symbols, saving a plan to a file, and plan options such as -out, -var, -var-file, -target, -replace and -refresh-only.',
          objectives: [
            'Describe the core workflow and the job of each command.',
            'Initialize a working directory and say when it must be initialized again.',
            'Validate a configuration, generate a plan and read what it will change.',
          ],
          questions: questions('tf-workflow'),
        },
        {
          // Terraform Associate 004: 3e, 3f, 3g
          id: 'tf-apply-destroy',
          prerequisites: ['tf-workflow'],
          name: 'Apply, destroy and format',
          description:
            'Applying changes with terraform apply (approval, -auto-approve, applying a saved plan, what happens on a partial failure), in-place update versus replacement, destroying infrastructure with terraform destroy and plan -destroy, removing a single resource from configuration, and terraform fmt with its style conventions and options.',
          objectives: [
            'Apply a plan and predict whether a change updates in place or replaces.',
            'Destroy all or part of the managed infrastructure safely.',
            'Format configuration with terraform fmt and know what it does not change.',
          ],
          questions: questions('tf-apply-destroy'),
        },
      ],
    },
    {
      id: 'tf-configuration',
      name: 'Terraform configuration',
      description:
        'The language: resources and data sources, references and dependencies, variables, outputs, types, expressions, validation and sensitive data.',
      skills: [
        {
          // Terraform Associate 004: 4a, 4b, 4f
          id: 'tf-resources-data',
          prerequisites: ['tf-workflow'],
          name: 'Resources, data sources, references and dependencies',
          description:
            'resource and data blocks and how they differ, resource addresses, referring to attributes of resources, data sources and modules, implicit dependencies from references and explicit ones with depends_on, the dependency graph and order of operations, and the count, for_each and lifecycle meta-arguments.',
          objectives: [
            'Use and tell apart resource and data blocks.',
            'Refer to attributes of other resources and read the dependencies that creates.',
            'Define dependencies and control resource behavior with meta-arguments.',
          ],
          questions: questions('tf-resources-data'),
        },
        {
          // Terraform Associate 004: 4c, 4d
          id: 'tf-variables-outputs',
          prerequisites: ['tf-resources-data'],
          name: 'Variables, outputs and types',
          description:
            'Input variables (type, default, description, sensitive, nullable), the ways to set them and their precedence, local values, output values, primitive types and the complex types list, set, map, object and tuple, type conversion, and reading and writing values of complex types.',
          objectives: [
            'Declare variables and outputs and predict which value a variable gets.',
            'Choose and write a complex type for a value.',
            'Use locals and outputs to pass values within and out of a configuration.',
          ],
          questions: questions('tf-variables-outputs'),
        },
        {
          // Terraform Associate 004: 4e, 4g
          id: 'tf-expressions',
          prerequisites: ['tf-variables-outputs'],
          name: 'Expressions, functions and custom conditions',
          description:
            'Dynamic configuration: operators and conditional expressions, for expressions and splat expressions, built-in functions and terraform console, dynamic blocks, string templates; and validating configuration with custom conditions: variable validation blocks, preconditions and postconditions, and check blocks.',
          objectives: [
            'Evaluate an expression that uses functions, conditionals and for expressions.',
            'Generate repeated nested blocks with a dynamic block.',
            'Add a custom condition and say when it is evaluated and what a failure does.',
          ],
          questions: questions('tf-expressions'),
        },
        {
          // Terraform Associate 004: 4h
          id: 'tf-sensitive-data',
          prerequisites: ['tf-variables-outputs', 'tf-state-purpose'],
          name: 'Managing sensitive data and secrets',
          description:
            'Best practices for sensitive data: sensitive variables and outputs and what they do and do not hide, secrets in state and in plan output, keeping secrets out of configuration and version control, environment variables, ephemeral values and write-only arguments where Terraform 1.12 supports them, encrypting and restricting access to state, and secrets management with Vault through its provider and dynamic credentials.',
          objectives: [
            'Say what marking a value sensitive protects and what it does not.',
            'Keep a secret out of configuration, version control and, where possible, state.',
            'Describe how Vault supplies short-lived credentials to Terraform.',
          ],
          questions: questions('tf-sensitive-data'),
        },
      ],
    },
    {
      id: 'tf-modules-topic',
      name: 'Terraform modules',
      description: 'Packaging configuration for reuse and consuming modules written by others.',
      skills: [
        {
          // Terraform Associate 004: 5a, 5b, 5c, 5d
          id: 'tf-modules',
          prerequisites: ['tf-variables-outputs'],
          name: 'Modules',
          description:
            'The root module and child modules, module blocks, where Terraform sources modules from (local paths, the public Terraform Registry, private registries, Git and other sources), installing them with terraform init, variable scope within modules (inputs in, outputs out), using module outputs, the standard module structure, and managing module versions with version constraints.',
          objectives: [
            'Explain where a module comes from and when it is installed.',
            'Describe what a child module can and cannot see, and pass values in and out.',
            'Call a module and pin its version.',
          ],
          questions: questions('tf-modules'),
        },
      ],
    },
    {
      id: 'tf-state-management',
      name: 'State management and maintenance',
      description:
        'Where state lives, how it is protected from concurrent changes, and how to keep it in step with real infrastructure.',
      skills: [
        {
          // Terraform Associate 004: 6a, 6b, 6c
          id: 'tf-backends-locking',
          prerequisites: ['tf-state-purpose', 'tf-workflow'],
          name: 'Backends and state locking',
          description:
            "The local backend and its files, state locking and what it prevents, force-unlock and when it is safe, configuring remote state with the backend block, partial configuration, migrating state between backends with terraform init, and reading another configuration's outputs with the terraform_remote_state data source.",
          objectives: [
            'Describe the local backend and what a lock protects against.',
            'Configure a remote backend and migrate existing state to it.',
            'Recover from a stuck lock without corrupting state.',
          ],
          questions: questions('tf-backends-locking'),
        },
        {
          // Terraform Associate 004: 6d
          id: 'tf-drift-state',
          prerequisites: ['tf-backends-locking'],
          name: 'Resource drift and state changes',
          description:
            'Managing drift between state and real infrastructure: how plan refreshes and reports changes made outside Terraform, refresh-only plans and applies, replacing a resource with -replace, moved blocks and terraform state mv for refactoring, removed blocks and terraform state rm for letting go of a resource without destroying it.',
          objectives: [
            'Detect drift and decide whether to accept it into state or revert it.',
            'Rename or move a resource in configuration without destroying it.',
            'Stop managing a resource without deleting it.',
          ],
          questions: questions('tf-drift-state'),
        },
        {
          // Terraform Associate 004: 7a, 7b, 7c
          id: 'tf-import-inspect',
          prerequisites: ['tf-drift-state'],
          name: 'Import, state inspection and logging',
          description:
            'Bringing existing infrastructure under management with import blocks and terraform import (and generating configuration), inspecting state with terraform state list, state show, terraform show and terraform output, and verbose logging with TF_LOG, its levels, TF_LOG_PATH and the core and provider log variables.',
          objectives: [
            'Import an existing resource and say what import does and does not create.',
            'Use the CLI to find and read resources in state.',
            'Turn on verbose logging at the right level and send it to a file.',
          ],
          questions: questions('tf-import-inspect'),
        },
      ],
    },
    {
      id: 'tf-hcp',
      name: 'HCP Terraform',
      description:
        'Running Terraform as a team service: remote runs, shared state, workspaces, projects, policies and integrations.',
      skills: [
        {
          // Terraform Associate 004: 8a, 8b, 8c, 8d
          id: 'tf-hcp-terraform',
          prerequisites: ['tf-backends-locking', 'tf-modules'],
          name: 'HCP Terraform',
          description:
            'Using HCP Terraform to create infrastructure: the cloud block and terraform login, remote runs and the run workflows (CLI-driven, VCS-driven, API-driven), workspaces versus CLI workspaces, projects, variables and variable sets, collaboration and governance features (teams and permissions, the private registry, policy enforcement with Sentinel and OPA, run tasks, drift detection and health assessments, audit), dynamic provider credentials, VCS and other integrations, and what distinguishes HCP Terraform and Terraform Enterprise from the Community edition.',
          objectives: [
            'Connect a configuration to HCP Terraform and describe what happens in a remote run.',
            'Organize workspaces and projects and share variables between them.',
            'Name the collaboration and governance features and what each is for.',
          ],
          questions: questions('tf-hcp-terraform'),
        },
      ],
    },
  ],
};
