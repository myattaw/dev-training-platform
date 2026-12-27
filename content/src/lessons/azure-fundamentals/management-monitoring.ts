import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text } from '../helpers';

const VERSIONS =
  'Azure services and exam AZ-900 (skills measured as of July 20, 2026), December 2026';

export const managementMonitoringLessons: readonly LessonSource[] = [
  {
    skillId: 'azf-cost-management',
    version: 1,
    versions: VERSIONS,
    summary:
      'What makes an Azure bill larger or smaller, how to estimate a cost before deploying, how to watch real spending afterwards, and how tags tie each charge to the team that caused it.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'In your own server room, cost is decided when you buy the hardware. In Azure nothing is bought: every resource has a meter, and the bill is the sum of what the meters counted during the billing period. This is the consumption-based model, also called pay-as-you-go. It makes cost flexible, and it also means that cost has to be managed continuously, because anyone who can create a resource can add to the bill.',
      },
      {
        kind: 'paragraph',
        text: 'Managing cost comes down to three questions, each with its own tool. What will it cost? Estimate with the pricing calculator before you deploy. What does it cost? Look at real spending with Microsoft Cost Management after you deploy. Who is it for? Label resources with tags so that each charge can be attributed. First, though, you need to know what moves the bill. The Azure learning material names these factors:',
      },
      {
        kind: 'list',
        items: [
          'Resource type: what you create and how you configure it. A storage account’s price depends on its performance, access tier and redundancy; a virtual machine’s on its size, operating system license and attached disks.',
          'Consumption: how much you use. More hours, more gigabytes or more requests mean a higher charge. Consumption is also where discounts for commitment come in (see the concepts below).',
          'Maintenance: whether you clean up. Resources that nobody needs any more are still metered.',
          'Geography: where the resource runs. The same resource can have a different price in a different region, because running a datacenter costs more in some places than in others.',
          'Network traffic: data moving in and out of Azure datacenters. It is part of geography, because the price depends on where the data leaves from.',
          'Subscription type: some kinds of subscription include allowances, such as the credit and free services of an Azure free account.',
          'Azure Marketplace: products from other vendors, who set their own prices on top of the Azure resources the products run on.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Once you know the factors, estimating is a matter of writing them down. The pricing calculator is a public web page where you pick services, set their region, size, tier and expected usage, and read an estimated monthly cost. It knows the price list, not your subscription: nothing is created and nothing is charged. Teams use the estimate to get a project approved and return to it when the design changes.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Older courses pair the pricing calculator with a Total Cost of Ownership (TCO) calculator, which compared the cost of running workloads in your own datacenter with running them in Azure. Microsoft has retired the TCO calculator. If you meet the name, know what it was for, and know that the pricing calculator is the estimating tool today.',
      },
      {
        kind: 'paragraph',
        text: 'After deployment the question changes from "what might it cost" to "what is it costing", and the tool changes too. Microsoft Cost Management, in the Azure portal, has three capabilities. Cost analysis shows actual cost as charts and tables that you can group by service, resource group, region, tag or time. Budgets let you set an amount for a scope, such as a subscription or a resource group, and track spending against it. Cost alerts collect the notifications that are raised when spending reaches a threshold.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A budget is not a spending cap. When the amount is reached, an alert is raised and the listed people get an email, and every resource keeps running and keeps costing. A budget can be connected to automation that shuts resources down, but someone has to set that up.',
      },
      {
        kind: 'paragraph',
        text: 'The last piece is attribution. Subscriptions and resource groups already organize resources, but one team’s resources are often spread over several groups, and one group often serves several teams. A tag is a name and value pair, such as `CostCenter` with the value `Marketing`, attached to a resource. Tags are metadata: they change nothing about how the resource works, but cost analysis can group by them, so they turn one large bill into a bill per team, project or environment.',
      },
    ],
    concepts: [
      {
        term: 'Reservations and savings plans',
        text: 'Pay-as-you-go is the default and the most flexible price. If you can promise steady usage, Azure charges less. A reservation is a commitment to specific resources, such as a virtual machine size in a region, for one or three years. An Azure savings plan for compute is a commitment to an amount of compute spending per hour for one or three years, and the discount follows your usage as the mix of compute services changes. At this level remember the idea, not the percentages: a commitment lowers the price, and a commitment is paid for whether you use it or not. Spot pricing is a third way to pay less: unused Azure capacity at a low price, which Azure can take back, for work that tolerates interruption.',
      },
      {
        term: 'Billing zones and data transfer',
        text: 'Data going into Azure datacenters (inbound, or ingress) is in many cases free. Data leaving them (outbound, or egress) is charged per gigabyte. The rate depends on the billing zone: a geographic grouping of Azure regions that exists only for pricing data transfer. Do not confuse it with an availability zone, which is a separate datacenter location inside one region and is about surviving failures.',
      },
      {
        term: 'The pricing calculator',
        text: 'An estimating tool for resources you plan to provision. You can estimate a single resource, build up a whole solution, or start from an example scenario, and change region, tier or redundancy to compare. The result is an estimate for information, not an offer and not a bill.',
      },
      {
        term: 'Cost analysis',
        text: 'The view of actual, accrued cost inside Cost Management. Use it to find where the money goes, to spot a sudden increase after a deployment, to find idle resources in test subscriptions, and to see accumulated cost for the current period against a budget. It can only show resources that exist and have been billed.',
      },
      {
        term: 'Budgets and cost alerts',
        text: 'A budget is an amount for a scope and a period, with one or more alert thresholds. Cost alerts is the place where three kinds of alert appear. Budget alerts fire when spending reaches a threshold of a budget you defined. Credit alerts are raised automatically as the prepayment of an Enterprise Agreement is consumed. Department spending quota alerts tell Enterprise Agreement customers that a department has reached a set share of its quota. The last two exist only for organizations with that kind of agreement.',
      },
      {
        term: 'Tags',
        text: 'Name and value pairs on resources, resource groups and subscriptions. Beyond cost reporting, they serve resource management (find everything of one workload), operations (mark how critical a resource is), security (mark data as public or confidential), governance and compliance (mark what falls under a standard), and automation (act on everything with a given tag). A common starter set is `Environment`, `Owner`, `CostCenter` and `Workload`. Tags can be managed in the portal, with the command-line tools, in templates and through the REST API.',
      },
      {
        term: 'Tags are not inherited',
        text: 'A tag applies to the thing it was put on. Tagging a subscription or a resource group does not tag the resources inside it. If every resource must carry a tag, each resource needs it, and Azure Policy is the service that can require a tag at creation time or put a missing tag back. Tags describe; Azure Policy enforces.',
      },
    ],
    examples: [
      {
        title: 'Commit or pay as you go?',
        goal: 'Compare pay-as-you-go with a reservation for two servers of the same size: one that never stops and one that is used during office hours only. The prices are invented round numbers for illustration, not Azure prices.',
        code: text(`Illustrative prices (not real Azure prices)
  Pay-as-you-go:  $0.60 per hour, charged only while the server runs
  Reservation:    $0.36 per hour, charged for all 730 hours of a month

Server A, always on (730 hours)
  Pay-as-you-go:  730 h x $0.60 = $438.00
  Reservation:    730 h x $0.36 = $262.80   -> saves $175.20

Server B, 8 hours on 20 days (160 hours)
  Pay-as-you-go:  160 h x $0.60 = $96.00
  Reservation:    730 h x $0.36 = $262.80   -> costs $166.80 more

Break-even: $262.80 / $0.60 per hour = 438 hours, 60% of the month`),
        steps: [
          'Write down what each way of paying is charged for. Pay-as-you-go follows the hours of use; the reservation is owed for the whole term.',
          'For the server that is always on, every reserved hour is also a used hour, so the lower rate is pure saving.',
          'For the office-hours server, the reservation pays for 570 hours in which nothing runs. Pay-as-you-go wins.',
          'With these numbers a commitment pays off above 60 percent usage. Real prices move the point, not the logic: commit for the steady baseline, pay as you go for the rest.',
        ],
      },
      {
        title: 'An estimate that includes the traffic',
        goal: 'A training company will host course videos and wants to choose between two regions. Build the estimate the way the pricing calculator would, with illustrative prices.',
        code: text(`Illustrative prices (not real Azure prices)
                        Region East     Region West
  Web servers           $300 a month    $270 a month
  Storage, 500 GB       $10 a month     $10 a month
  Outbound data         $0.08 per GB    $0.12 per GB

Expected traffic: 1,000 GB of video streamed to learners each month

  East:  $300 + $10 + 1,000 GB x $0.08 = $390
  West:  $270 + $10 + 1,000 GB x $0.12 = $400`),
        steps: [
          'List every meter, not just the obvious one. Servers are the resource type and consumption factors; the region column is geography.',
          'Add the data that leaves Azure. Streaming video is outbound traffic, and its rate depends on the billing zone of the region.',
          'Compare totals. West has the cheaper servers and still loses, because its traffic costs more.',
          'This is an estimate. After go-live, cost analysis shows whether learners really stream 1,000 GB, and the estimate can be corrected.',
        ],
      },
      {
        title: 'Which tool answers which question?',
        goal: 'Sort five everyday money questions by the tool that answers them.',
        code: text(`Question                                              Tool
What would a second environment cost per month?       Pricing calculator
Which service made March more expensive than         Cost analysis
  February?
Tell me when the test subscription reaches 75%        Budget with a budget alert
  of its monthly amount.
How much of the bill belongs to the mobile team?      Tags, then cost analysis grouped by tag
Make sure nobody creates a resource without           Azure Policy (tags alone cannot enforce)
  a CostCenter tag.`),
        steps: [
          'First decide whether the resources exist. If not, only the pricing calculator can help.',
          'For existing resources, decide between looking (cost analysis) and being told (a budget and its alert).',
          'For "who", the information has to be on the resources first. Tags put it there.',
          'For "must", look outside cost management: requiring something is governance, which is Azure Policy.',
        ],
      },
      {
        title: 'A starter tag set',
        goal: 'See what the tags on one production resource might look like, and what each makes possible.',
        code: json(`{
  "Environment": "Prod",
  "Owner": "data-platform-team",
  "CostCenter": "CC-7310",
  "Workload": "customer-portal"
}`),
        steps: [
          '`Environment` separates production from test in every report and lets automation treat them differently.',
          '`Owner` answers "whom do I ask about this resource" without detective work.',
          '`CostCenter` is what finance groups by in cost analysis.',
          '`Workload` finds every resource of one application, even when they sit in several resource groups.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating a budget as a limit',
        text: 'A budget measures and notifies. People who set one and stop watching are surprised when the invoice is larger than the budget. If spending must really be held back, the budget needs automation behind it, or the resources need to be removed.',
      },
      {
        title: 'Using the pricing calculator to explain last month',
        text: 'The calculator knows prices and the configuration you typed in, nothing about your subscription. Questions about what was actually spent belong to cost analysis. The reverse mistake also happens: cost analysis cannot estimate a system that does not exist yet.',
      },
      {
        title: 'Expecting resources to pick up the tags of their resource group',
        text: 'It seems natural that a tag on a group describes its contents, but tags are not inherited. A report grouped by a resource tag will show untagged resources as untagged, however carefully the groups were labeled.',
      },
      {
        title: 'Deleting the virtual machine and assuming the cost is gone',
        text: 'A virtual machine comes with disks, a network interface and often a public IP address. Depending on how it is deleted, some of them stay behind and stay on the bill. Checking for leftovers is the maintenance factor in practice.',
      },
      {
        title: 'Mixing up billing zones and availability zones',
        text: 'Both are called zones. A billing zone groups regions for the price of data transfer. An availability zone is a physical location inside a region that protects against a datacenter failure. One is about money, the other about resilience.',
      },
    ],
    docs: [
      doc(
        'Describe cost management in Azure (training module)',
        'https://learn.microsoft.com/en-us/training/modules/describe-cost-management-azure/',
      ),
      doc(
        'What is Microsoft Cost Management?',
        'https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/overview-cost-management',
      ),
      doc(
        'Monitor usage and spending with cost alerts',
        'https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/cost-mgt-alerts-monitor-usage-spending',
      ),
      doc(
        'Use tags to organize your Azure resources',
        'https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/tag-resources',
      ),
      doc(
        'What are Azure Reservations?',
        'https://learn.microsoft.com/en-us/azure/cost-management-billing/reservations/save-compute-costs-reservations',
      ),
    ],
  },
  {
    skillId: 'azf-management-tools',
    version: 1,
    versions: VERSIONS,
    summary:
      'The ways to tell Azure what you want (the portal, Cloud Shell, the Azure CLI, Azure PowerShell and templates), the one service that receives every request, and how Azure Arc brings resources outside Azure into the same picture.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Everything in Azure is a resource: a virtual machine, a database, a network. To create or change a resource you send a request to Azure, and you have a choice of tools for sending it. Behind all of the tools sits one service, Azure Resource Manager (ARM). It is the deployment and management layer of Azure: it receives each request, checks who is asking and whether they are allowed, and passes the request on to the service that does the work.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  P["Azure portal"] --> ARM["Azure Resource Manager"]
  C["Azure CLI"] --> ARM
  PS["Azure PowerShell"] --> ARM
  T["ARM template or Bicep file"] --> ARM
  ARM --> A["Checks identity and permissions"]
  A --> S["Azure services: compute, storage, networking and the rest"]`,
        caption:
          'Every tool sends its requests to Azure Resource Manager, which authenticates and authorizes them before the Azure services act.',
      },
      {
        kind: 'paragraph',
        text: 'Because there is a single way in, the tools are interchangeable in what they can do. A resource made in one tool is visible in all of them, permissions hold everywhere, and tags work the same way. What differs is how you work:',
      },
      {
        kind: 'list',
        items: [
          'The Azure portal is a website with a graphical interface. You click through forms, see every option, and can build dashboards that show your resources at a glance. It is the best place to explore and to do something once.',
          'The Azure CLI is a command-line program whose commands start with `az`. Its style suits Bash, the usual shell on Linux and macOS.',
          'Azure PowerShell is a set of PowerShell commands, called cmdlets, with names such as `New-AzResourceGroup`. It suits people who already script in PowerShell.',
          'Azure Cloud Shell is a command line inside the browser. It offers both of the command-line tools without installing anything.',
          'The Azure mobile app, for iOS and Android, is for checking on resources, receiving alerts and doing simple operations such as restarting a virtual machine when you are away from a computer.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The Azure CLI and Azure PowerShell are functionally equivalent. Both can be installed on Windows, Linux and macOS, both can do one-off tasks, and both can be combined into scripts. Choose the one whose language you already know. Their real advantage over the portal is repetition: a command saved in a script file runs the same way the hundredth time as the first, with nobody clicking.',
      },
      {
        kind: 'paragraph',
        text: 'That idea has a name: infrastructure as code (IaC). Instead of configuring an environment by hand, you describe it in files and let a tool carry the description out. The files can be kept in version control, reviewed by a colleague and reused for the next environment. Scripts are the simple form of IaC. They are imperative: a list of steps, in order. Templates go further. They are declarative: the file states what should exist, and Azure Resource Manager works out the steps.',
      },
      {
        kind: 'paragraph',
        text: 'An ARM template is a JSON file that declares resources. Resource Manager validates it, works out which resources depend on which, creates them in the right order, and creates independent ones in parallel. Deploying the same template again leads to the same result instead of a second set of resources, a property called idempotence. Bicep is a newer language for the same job: also declarative, also deployed through Resource Manager, but shorter and easier to read than JSON.',
      },
      {
        kind: 'paragraph',
        text: 'One limit remains: Resource Manager only knows about resources in Azure. Many organizations also have servers in their own datacenters (on-premises) and in other public clouds. Azure Arc closes that gap. It registers resources that live outside Azure with Resource Manager, so that they appear next to Azure resources and can be organized, tagged, governed and monitored with the same tools. Arc moves nothing: the server stays where it is, and only its management comes to Azure.',
      },
    ],
    concepts: [
      {
        term: 'Azure portal',
        text: 'A web-based, unified console with a graphical user interface. Besides creating and managing resources, it lets you build custom dashboards and adjust accessibility options. It is designed to be continuously available and is updated without downtime. Its weakness is repetition: fifty identical resources mean fifty passes through the same form.',
      },
      {
        term: 'Azure Cloud Shell',
        text: 'A shell that runs in the browser, opened from an icon in the portal or directly at its own web address. Three things make it distinctive: nothing to install or configure, automatic sign-in with the account you are already using (so it knows your permissions), and a choice between Bash, with the Azure CLI, and PowerShell, with Azure PowerShell. Files in your home directory are kept between sessions on a file share in a storage account.',
        code: text(`# Bash in Cloud Shell: the Azure CLI
az group create --name rg-lab --location northeurope

# PowerShell in Cloud Shell: Azure PowerShell
New-AzResourceGroup -Name rg-lab -Location northeurope`),
      },
      {
        term: 'Imperative and declarative',
        text: 'Imperative code gives orders: create this, then create that. You are responsible for the order and for what happens when a step has already been done. Declarative code describes a destination: these resources, with these settings. The platform compares the description with reality and does what is needed. Scripts in the Azure CLI or Azure PowerShell are imperative; ARM templates and Bicep files are declarative.',
      },
      {
        term: 'Azure Resource Manager',
        text: 'The management layer that every request passes through. Because of it you can deploy, manage and monitor the resources of a solution as a group, redeploy a solution and get a consistent state, declare dependencies between resources, apply role-based access control uniformly (it is built into Resource Manager), and tag resources for organization and cost reporting.',
      },
      {
        term: 'ARM templates',
        text: 'JSON files with a declarative syntax. Their advertised benefits: you declare what to deploy instead of programming the steps; results are repeatable across environments; Resource Manager orchestrates ordering and parallel deployment; templates can be split into reusable, nested parts; and deployment scripts can be attached for extra setup. A template has a `resources` section and usually `parameters`, which are values supplied at deployment time so one template can serve several environments.',
      },
      {
        term: 'Bicep',
        text: 'A declarative language for Azure deployments that does what a JSON ARM template does with less text. At this level, recognize it: if a question describes repeatable, declarative deployment through Resource Manager with a simpler syntax than JSON, that is Bicep.',
        code: text(`param location string = resourceGroup().location

resource notes 'Microsoft.Storage/storageAccounts@2025-06-01' = {
  name: 'stlabnotes01'
  location: location
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
}`),
      },
      {
        term: 'Azure Arc',
        text: 'A bridge that extends Azure management to hybrid (on-premises plus cloud) and multicloud environments. Outside Azure it can currently manage servers, Kubernetes clusters, Azure data services, SQL Server and, in preview, virtual machines. The typical reason to use it is consistency: one inventory, one set of policies and one way of monitoring for everything, wherever it runs.',
      },
    ],
    examples: [
      {
        title: 'Reading an ARM template',
        goal: 'Understand what a small template declares without knowing every keyword.',
        code: json(`{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "accountName": { "type": "string" }
  },
  "resources": [
    {
      "type": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2025-06-01",
      "name": "[parameters('accountName')]",
      "location": "northeurope",
      "sku": { "name": "Standard_GRS" },
      "kind": "StorageV2",
      "tags": { "Workload": "lab-notes" }
    }
  ]
}`),
        steps: [
          '`$schema` and `contentVersion` identify the file as a template and give it a version of your own choosing. Both are required, as is `resources`.',
          '`parameters` lists what the person deploying must supply. Here it is the account name, so the same file can create an account for any team.',
          '`resources` is the heart of the file: one storage account, its type, its region, its redundancy (`sku`) and a tag.',
          'Nowhere does the file say "create". It says what should exist. If the account already exists as described, deploying again changes nothing.',
        ],
      },
      {
        title: 'One goal, three ways',
        goal: 'Create a resource group and a storage account for a lab, and compare what each way leaves behind.',
        code: text(`Portal
  Click "Create a resource", fill in two forms, press Create twice.
  Leaves behind: the resources. To repeat it, click again.

Script (imperative, Azure CLI)
  az group create --name rg-lab --location northeurope
  az storage account create --name stlabnotes01 --resource-group rg-lab --sku Standard_GRS
  Leaves behind: the resources and a script that repeats the steps in this order.

Template (declarative, ARM template or Bicep)
  A file that declares the storage account; deployed to rg-lab.
  Leaves behind: the resources and a description of the desired state,
  which can be deployed again at any time with the same result.`),
        steps: [
          'All three send requests to Azure Resource Manager, so the resulting resources are identical.',
          'The portal is the quickest for a single lab and the slowest for the tenth one.',
          'The script makes the task repeatable, but its author decides the order of the commands and has to keep it right as the script grows.',
          'The template hands ordering to Resource Manager and can be redeployed safely, which is why larger environments are usually declared, not scripted.',
        ],
      },
      {
        title: 'Choosing a tool',
        goal: 'Match six situations to the tool that fits each best.',
        code: text(`Situation                                             Tool
Explore a new service and try its options once        Azure portal
Run two commands from a computer that is not yours    Azure Cloud Shell
Automate a weekly task; the team writes Bash          Azure CLI in a script
Automate a weekly task; the team writes PowerShell    Azure PowerShell in a script
Build identical test, staging and production          ARM template or Bicep file
  environments again and again
Apply Azure governance to servers in your own         Azure Arc
  datacenter and in another cloud`),
        steps: [
          'Ask how often the task happens. Once favors the portal; repeatedly favors code.',
          'Ask where you are. With nothing installed, the browser is enough for Cloud Shell.',
          'Between the two command-line tools, ask only what the team already knows.',
          'Ask whether the resources are in Azure at all. If not, no deployment tool helps until Azure Arc has made them visible.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Thinking the Azure CLI and Azure PowerShell can do different things',
        text: 'People often assume one is the "full" tool and the other a subset, or that PowerShell is only for Windows. Both cover the same management tasks and both run on Windows, Linux and macOS. The difference is syntax.',
      },
      {
        title: 'Treating Cloud Shell as a third command language',
        text: 'Cloud Shell is a place, not a language. Inside it you still type Azure CLI commands or Azure PowerShell cmdlets. What it adds is that the place is a browser tab that is already signed in.',
      },
      {
        title: 'Expecting a template to run like a script',
        text: 'A template is not read from top to bottom as a list of commands. The order of the resources in the file does not decide the order of creation; the dependencies do, and Resource Manager resolves them.',
      },
      {
        title: 'Believing Azure Arc migrates servers',
        text: 'Arc leaves every server and cluster where it is. It makes them manageable from Azure. Moving workloads into Azure is a migration, done with other tools.',
      },
      {
        title: 'Assuming a different tool gets around a permission',
        text: 'If the portal refuses an action, the same action from the command line is refused as well, because the permission check happens in Azure Resource Manager and not in the tool.',
      },
    ],
    docs: [
      doc(
        'What is Azure Resource Manager?',
        'https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/overview',
      ),
      doc(
        'What are ARM templates?',
        'https://learn.microsoft.com/en-us/azure/azure-resource-manager/templates/overview',
      ),
      doc(
        'What is Bicep?',
        'https://learn.microsoft.com/en-us/azure/azure-resource-manager/bicep/overview',
      ),
      doc(
        'What is Azure Cloud Shell?',
        'https://learn.microsoft.com/en-us/azure/cloud-shell/overview',
      ),
      doc('Azure Arc overview', 'https://learn.microsoft.com/en-us/azure/azure-arc/overview'),
      doc(
        'What is the Azure mobile app?',
        'https://learn.microsoft.com/en-us/azure/azure-portal/mobile-app/overview',
      ),
    ],
  },
  {
    skillId: 'azf-monitoring',
    version: 1,
    versions: VERSIONS,
    summary:
      'Three tools that keep you informed about a running Azure environment: Azure Advisor for advice, Azure Service Health for the state of the platform, and Azure Monitor for the data from your own resources and applications.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Once resources are running, three different kinds of question come up. Could this be set up better? Is something wrong with Azure itself? What are my own resources and applications doing right now? Azure answers each with a different tool, and most of this topic is knowing which question belongs to which tool.',
      },
      {
        kind: 'list',
        items: [
          'Azure Advisor gives advice. It examines the resources you have deployed and recommends improvements.',
          'Azure Service Health reports on the platform: outages, planned maintenance and other events in Azure’s own services.',
          'Azure Monitor collects and analyzes data from your resources and applications, and can act on it by raising alerts.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Azure Advisor works like a reviewer who knows the best practices. It looks at how your resources are configured and used, and lists recommendations in the portal, each with a suggested action that you can carry out, postpone or dismiss. The recommendations are sorted into five categories: Reliability (keep applications running), Security (find threats and vulnerabilities), Performance (make applications faster), Operational Excellence (improve the way you deploy and operate) and Cost (spend less). Advisor covers all your subscriptions, can be filtered by subscription, resource group or service, and can notify you when new recommendations appear.',
      },
      {
        kind: 'paragraph',
        text: 'Azure Service Health is about things you do not control. Microsoft runs the datacenters, and sometimes a service has an incident or needs maintenance. Service Health combines three views that go from wide to narrow:',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TB
  A["Azure status: every service, every region, for everyone"] --> B["Service Health: the services and regions your subscriptions use"]
  B --> C["Resource Health: one resource of yours, such as a single virtual machine"]`,
        caption:
          'The three views of Azure Service Health narrow from the whole of Azure, to the part of Azure you use, to a single resource.',
      },
      {
        kind: 'paragraph',
        text: 'Azure status is a public page with the global picture, good for a first look when a large outage is in the news. Service Health is personalized: you are signed in, so it shows only events that touch the services and regions you use, including maintenance that is planned and health advisories, and it can alert you. Resource Health looks at one resource and says whether it is available, and whether a problem comes from the platform or from something on your side, such as a machine that somebody stopped.',
      },
      {
        kind: 'paragraph',
        text: 'Azure Monitor is the tool for your own data. It gathers two kinds. Metrics are numbers measured at regular intervals, such as processor load or free memory. Logs are records of things that happened, such as an error message with a time stamp. Monitor collects both from applications, operating systems and resources, in Azure and also on-premises and in other clouds, stores them centrally, and makes them available through dashboards, queries and alerts. Three of its features are named in the exam objectives.',
      },
      {
        kind: 'list',
        items: [
          'Log Analytics is the tool in the portal where you write and run queries against the collected data, from "show the errors of the last hour" to trends over months.',
          'Azure Monitor alerts notify you when a condition you defined is met. An alert rule holds the condition; an action group holds who is notified and what happens next.',
          'Application Insights monitors web applications: how they perform and how people use them.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A quick test for any monitoring question: is it about advice (Advisor), about Microsoft’s platform (Service Health), or about your own resources and applications (Monitor)? Answer that first and most wrong options disappear.',
      },
    ],
    concepts: [
      {
        term: 'Azure Advisor',
        text: 'A personalized best-practices guide built into the portal. It does not watch for live events and it does not change anything by itself: it proposes, you decide. Its five categories are Reliability, Security, Performance, Operational Excellence and Cost. When a question asks for suggestions, recommendations or best practices about deployed resources, think of Advisor.',
      },
      {
        term: 'Azure status, Service Health and Resource Health',
        text: 'Three scopes of the same concern. Azure status: all of Azure, not specific to you. Service Health: the services and regions your subscriptions use, with outages, planned maintenance and health advisories, plus alerts and a history of past events. Resource Health: a single resource, reported with a status such as Available, Unavailable, Degraded or Unknown. During an event, Service Health also links to support.',
      },
      {
        term: 'Azure Monitor',
        text: 'The platform that collects metrics and logs, analyzes them and acts on them. It is not limited to Azure: it works with on-premises and multicloud environments as well. Everything else in this list is a part of Azure Monitor.',
      },
      {
        term: 'Log Analytics',
        text: 'The query tool for collected data. It does not collect anything itself and it does not notify anybody; it answers the questions you type. Use it to investigate: filter records, count them, chart them over time.',
      },
      {
        term: 'Azure Monitor alerts and action groups',
        text: 'An alert can be metric-based (a number crosses a threshold, such as free memory falling too low) or log-based (records matching a pattern show up). The alert rule describes the condition. The action group lists the people to notify and the actions to start, and it is reusable: many alert rules can point to one action group, and the same group can be used by Service Health alerts and Advisor alerts too.',
      },
      {
        term: 'Application Insights',
        text: 'The Azure Monitor feature for web applications, wherever they run: Azure, on-premises or another cloud. It can track request rates, response times and failure rates; calls to dependencies such as databases and how long they take; page load times, user counts and sessions; and server counters such as processor and memory use. It gets its data either from an SDK added to the application code or from the Application Insights agent, which needs no code change. Availability tests send artificial requests to the application at intervals, so that you learn it is down even when no real user is there to notice.',
      },
    ],
    examples: [
      {
        title: 'Working through an incident',
        goal: 'A support desk reports at 10:15 that the customer portal is failing. Follow the questions an operator asks, and the tool behind each.',
        code: text(`10:16  Is Azure itself having a bad day?
       -> Azure status: no widespread incident shown.

10:17  Is anything wrong in the services and region we use?
       -> Service Health: a health advisory for the database service
          in our region, started 10:05.

10:19  Is our own database affected?
       -> Resource Health for db-portal: Degraded, platform event.

10:20  How bad is it for users?
       -> Application Insights: failure rate up from 1% to 35%,
          dependency calls to the database timing out.

10:25  Which requests failed, so that we can inform customers?
       -> Log Analytics: query the failed requests since 10:05.`),
        steps: [
          'Start wide and narrow down: Azure, then your part of Azure, then one resource. That is the order of the three health views.',
          'Resource Health settles the question of blame: a platform event means the cause is on Microsoft’s side, so the team waits and informs instead of redeploying.',
          'Application Insights shows the effect inside the application, which the health views cannot see.',
          'Log Analytics comes last, to dig the details out of data that was already collected.',
        ],
      },
      {
        title: 'Anatomy of an alert',
        goal: 'Write out what an alert for a queue-processing server consists of, in plain words.',
        code: text(`Alert rule
  Watch:       metric "available memory" of server vm-queue-01
  Condition:   below 500 MB for 10 minutes
  Kind:        metric alert

Action group "ops-on-call"
  Notify:      email to the on-call address, text message to the duty phone
  Also used by: 14 other alert rules and the Service Health alert`),
        steps: [
          'The rule answers "when": which data, which condition. A number over time makes it a metric alert; a search in log records would make it a log alert.',
          'The action group answers "who and what". It is kept separate so that it can be shared.',
          'When the on-call address changes, only the action group is edited, and all fifteen rules and the Service Health alert follow.',
        ],
      },
      {
        title: 'Advice, platform or own data?',
        goal: 'Sort six requests from colleagues into the three tools, and within Azure Monitor into its features.',
        code: text(`Request                                                Tool
"Are we following security best practices?"            Azure Advisor (Security)
"Are we paying for things we do not use?"              Azure Advisor (Cost)
"Will Azure do maintenance on our services soon?"      Service Health
"Is vm-queue-01 down because of Azure or because       Resource Health
  of us?"
"Wake me if the queue server runs out of memory."      Azure Monitor alert
"How many people used the portal last week, and        Application Insights
  how long did pages take?"`),
        steps: [
          'The first two ask for recommendations, so they go to Advisor; the category follows from the topic.',
          'The next two are about the platform and about blame: Service Health for services and regions, Resource Health for one named resource.',
          'The last two concern the team’s own server and application: Azure Monitor, with an alert for the condition and Application Insights for usage and performance.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting Service Health to know about your application',
        text: 'Service Health reports on Azure’s services. If your application fails because of a bug or an overloaded server, Service Health stays green, and rightly so. Your own symptoms are visible in Azure Monitor.',
      },
      {
        title: 'Using Azure status as the only health check',
        text: 'The status page is the widest view and is not filtered to what you use. An event in one service in one region that matters a great deal to you is easier to find, and can alert you, in Service Health.',
      },
      {
        title: 'Confusing Advisor recommendations with alerts',
        text: 'Advisor tells you what could be better and waits for you to act. It is not the tool that wakes someone at night because a threshold was crossed; that is an Azure Monitor alert.',
      },
      {
        title: 'Thinking Log Analytics collects the data',
        text: 'Log Analytics is where you query. If an application was never instrumented, there is nothing about its requests to query, however good the query. Collection comes first, for applications through Application Insights.',
      },
      {
        title: 'Believing Application Insights only works for applications hosted in Azure',
        text: 'It monitors web applications in other clouds and in your own datacenter too, and it does not always need a code change, because the agent can be enabled instead of adding the SDK.',
      },
    ],
    docs: [
      doc(
        'Introduction to Azure Advisor',
        'https://learn.microsoft.com/en-us/azure/advisor/advisor-overview',
      ),
      doc(
        'What is Azure Service Health?',
        'https://learn.microsoft.com/en-us/azure/service-health/overview',
      ),
      doc(
        'Azure Resource Health overview',
        'https://learn.microsoft.com/en-us/azure/service-health/resource-health-overview',
      ),
      doc(
        'Describe monitoring tools in Azure (training module)',
        'https://learn.microsoft.com/en-us/training/modules/describe-monitoring-tools-azure/',
      ),
      doc(
        'Application Insights overview',
        'https://learn.microsoft.com/en-us/azure/azure-monitor/app/app-insights-overview',
      ),
      doc(
        'What are Azure Monitor alerts?',
        'https://learn.microsoft.com/en-us/azure/azure-monitor/alerts/alerts-overview',
      ),
    ],
  },
];
