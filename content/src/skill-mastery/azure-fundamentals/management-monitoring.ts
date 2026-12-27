import type { QuestionSource } from '@pracstack/content-model';
import { json, plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Azure management and governance (AZ-900, skills measured as of July 20,
 * 2026): cost management, the tools that manage and deploy resources, and the
 * monitoring tools. (Governance and compliance lives in identity-governance.ts.)
 *
 * Prices in these questions are invented round numbers, labeled as
 * illustrative. Facts were read on learn.microsoft.com in December 2026: the
 * cost factors, the retirement of the Total Cost of Ownership calculator, the
 * three kinds of cost alert, the five Azure Advisor categories, the three
 * Service Health views, and the Azure Arc resource types.
 */

const costManagement: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-cost-management-consumption',
    1,
    'Azure meters what you use. What does the bill follow?',
    [
      {
        key: 'pay-for-use',
        question:
          'A company moves a reporting system to Azure and pays as it goes, with no commitment. The system is used heavily in the last week of each quarter and hardly at all otherwise. How does the monthly charge behave?',
        correct: 'It rises in months with heavy use and falls in quiet months',
        wrong: [
          'It is the same every month, set when the subscription was created',
          'It is fixed for a year, based on the busiest month so far',
          'It is charged once, when each resource is first created',
        ],
        why: 'Azure uses a consumption-based model: usage is metered during each billing cycle and you pay for what was used, so more use means a higher charge and less use a lower one. Nothing is fixed at the creation of the subscription, there is no yearly price based on a peak, and resources are billed for as long as they are used, not once at creation.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cost-management-resource-settings',
    2,
    'Which of these are things Azure meters or prices, and which are only labels and permissions?',
    [
      {
        key: 'vm-price',
        question: 'Which choices change what a virtual machine costs per hour?',
        right: [
          'The Azure region the virtual machine is deployed in',
          'The size of the virtual machine, such as its number of cores',
        ],
        wrong: [
          'The number of tags attached to the virtual machine',
          'The name of the resource group that contains it',
          'The number of users who hold the Reader role on it',
        ],
        why: 'The type of a resource, its settings and its region decide its price: a larger size with more cores costs more, and the same virtual machine can cost a different amount in another region. Tags are free labels, a resource group is a free container whose name means nothing to the meter, and role assignments control access without changing any price.',
      },
      {
        key: 'lower-the-bill',
        difficulty: 3,
        question:
          'A team must lower its Azure bill without changing how its application works. Which actions reduce what the team pays?',
        right: [
          'Deleting the disks that were left behind by virtual machines deleted last year',
          'Buying a reservation for the database that runs all day and will for years',
        ],
        wrong: [
          'Creating a budget for the subscription with an alert at 80 percent',
          'Adding a cost center tag to every resource in the subscription',
          'Moving all of the resources into a single resource group',
        ],
        why: 'Leftover resources are still metered, so removing them stops their charges, and a commitment such as a reservation lowers the price of steady, long-running usage. A budget only reports spending against an amount, tags only label resources so that cost can be grouped, and a resource group is a free container: all three help you see or organize cost, but none of them changes it.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-geography',
    2,
    'What differs from one part of the world to another for the company that runs the datacenters?',
    [
      {
        key: 'same-vm-two-regions',
        question:
          'An estimate shows two prices for a virtual machine with identical settings: one for a region in northern Europe and a different one for a region in South America. Why can the prices differ?',
        correct: 'Power, labor, taxes and fees cost different amounts in different locations',
        wrong: [
          'A region further from the customer always charges a distance surcharge',
          'Each region belongs to a different subscription type with its own prices',
          'Only one of the two regions is able to bill by consumption',
        ],
        why: 'Geography is a cost factor: running a datacenter costs different amounts in different places because power, labor, taxes and fees vary, and Azure prices follow. The price does not depend on how far the customer is from the region, regions are not tied to subscription types, and the consumption-based model applies in every region.',
      },
      {
        key: 'cheaper-region-traffic',
        difficulty: 4,
        question:
          'A media company finds that virtual machines cost less in a region on another continent than in its home region. The application will send large video files from Azure to viewers at home every day. Which other cost must the company add before it decides that the distant region is cheaper?',
        correct: 'The charge for data leaving the Azure datacenters, priced by billing zone',
        wrong: [
          'The charge for creating a resource group in a second region',
          'The charge for signing in to the portal from another continent',
          'The charge for data uploaded into the Azure datacenters by viewers',
        ],
        why: 'Compute is only part of the bill. Outbound data transfer is charged, and its price depends on the billing zone the region belongs to, so a cheaper virtual machine can be outweighed by more expensive traffic. Resource groups are free, using the portal is not charged by location, and inbound transfer is the direction that is often free; these viewers download far more than they upload.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-network-traffic',
    3,
    'Azure has two different things called zones. Which one is about money?',
    [
      {
        key: 'billing-zone',
        question:
          'A price list for data transfer groups Azure regions into "zones". What is a zone in this sense?',
        correct: 'A geographic grouping of Azure regions that is used to price data transfer',
        wrong: [
          'A separate datacenter inside one region, used to survive a failure',
          'A pair of regions that replicate data to each other for recovery',
          'A group of subscriptions that share one invoice and one discount',
        ],
        why: 'A billing zone is a set of regions grouped only for pricing data transfer: the charge for outbound data depends on the zone. It is easy to confuse with an availability zone, which is a physically separate datacenter location inside a region and exists for resilience. Region pairs are about recovery, and grouping subscriptions is a matter of management groups and billing accounts.',
      },
      {
        key: 'direction',
        difficulty: 2,
        question:
          'A photo archive uploads 300 GB into Azure Storage once, and customers later download many times that amount. Which statement about the data transfer charges is right?',
        correct: 'The downloads leaving Azure are the transfer that is typically charged',
        wrong: [
          'The upload into Azure is the transfer that is typically charged',
          'Neither direction is charged, because storage is billed only by size',
          'Both directions are always charged at one worldwide rate per gigabyte',
        ],
        why: 'Bandwidth pricing looks at direction: data going into Azure datacenters is in many cases free, while data leaving them is charged, at a rate that depends on the billing zone. Storage is billed for what is stored and also for what is transferred out, and there is no single worldwide rate because zones are priced differently.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-maintenance',
    3,
    'Deleting one resource does not always delete everything that was created along with it.',
    [
      {
        key: 'leftover-disks',
        question:
          'A team deleted twelve test virtual machines in March. In May the invoice still shows charges for disks and public IP addresses that belonged to them. Which cost factor does this illustrate?',
        correct: 'Maintenance: resources that are no longer needed keep costing until removed',
        wrong: [
          'Geography: the test resources were created in an expensive region',
          'Subscription type: test subscriptions are charged for deleted resources',
          'Azure Marketplace: a vendor keeps billing after a product is removed',
        ],
        why: 'Creating a virtual machine also creates storage and networking resources, and they are not necessarily removed with it. Keeping the environment tidy is the maintenance cost factor: anything that still exists is still metered. Nothing in the scenario is about regions, no subscription type bills for resources that are gone, and no Marketplace product is involved.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-subscription-marketplace',
    2,
    'Who sets the price of each part: Microsoft, the kind of subscription, or another company?',
    [
      {
        key: 'free-allowance',
        question:
          'A student signs up for Azure and receives a credit to spend in the first 30 days, plus some services that are free for 12 months. Which cost factor is this?',
        correct: 'Subscription type, because some types include usage allowances',
        wrong: [
          'Geography, because the student signed up from a low-cost country',
          'Maintenance, because unused resources are removed automatically',
          'Resource type, because students may only create free resources',
        ],
        why: 'Some subscription types come with allowances that change what is paid: the free account includes a credit for the first 30 days and a set of services free for 12 months. That has nothing to do with where the student lives, nothing is cleaned up automatically, and a free account is not limited to resources that never cost anything.',
      },
      {
        key: 'vendor-image',
        difficulty: 3,
        question:
          'A company deploys a firewall product from Azure Marketplace. It runs on a virtual machine and is published by a security vendor. What can the company expect to pay for?',
        correct: 'The Azure resources it uses and the vendor’s product, at a price the vendor sets',
        wrong: [
          'Only the Azure resources, because Marketplace products are always free',
          'Only the vendor’s product, because Marketplace virtual machines are free',
          'A single Marketplace fee that Microsoft sets for every product alike',
        ],
        why: 'Azure Marketplace sells solutions from third-party vendors. A customer may pay for the Azure services the solution runs on, such as the virtual machine, and also for the vendor’s software or expertise, with a billing structure the vendor decides. Marketplace products are not all free, the underlying virtual machine is metered as usual, and Microsoft does not set one flat fee.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-commitment',
    3,
    'A lower price is offered in exchange for a promise. What exactly is promised?',
    [
      {
        key: 'steady-database',
        difficulty: 2,
        question:
          'A hospital runs a database around the clock and expects to keep the same configuration for the next three years. Which purchasing choice lowers its price?',
        correct: 'A reservation, which commits to that resource for a term',
        wrong: [
          'Pay-as-you-go, which has no commitment at all',
          'A budget, which caps the amount that is charged',
          'A cost center tag, which moves the charge elsewhere',
        ],
        why: 'A reservation trades a commitment to specific resources for a one-year or three-year term against a discounted price, which suits stable, predictable workloads. Pay-as-you-go is the most flexible way to buy and gives no commitment discount. A budget tracks spending against an amount and a tag labels a resource; neither changes the price.',
      },
      {
        key: 'flexible-compute',
        difficulty: 4,
        question:
          'A retailer spends a steady amount on compute every hour, but the mix keeps changing: this year virtual machines, next year mostly other compute services. It wants a commitment discount that survives those changes. Which option fits?',
        correct: 'An Azure savings plan for compute, a commitment to an hourly spend',
        wrong: [
          'A reservation, a commitment to one specific kind of resource',
          'Spot pricing, a discount on capacity that Azure can take back',
          'Pay-as-you-go, a price that follows each hour of actual use',
        ],
        why: 'A savings plan for compute commits to an amount of spending per hour for one or three years, and the discount is applied to eligible compute usage whatever it turns out to be. A reservation is tied to specific resources, so it stops helping when the mix changes. Spot is for interruptible work and involves no commitment, and pay-as-you-go has no discount.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-pricing-calculator',
    1,
    'Is the question about money that has been spent, or about money that might be spent?',
    [
      {
        key: 'purpose',
        question:
          'Before anything is deployed, a project lead wants a figure for what a planned web application and its database would cost per month in Azure. Which tool gives it?',
        correct: 'The pricing calculator',
        wrong: ['Cost analysis', 'Azure Advisor', 'A budget alert'],
        why: 'The pricing calculator estimates the cost of resources you plan to provision: you add the services, choose their settings and read the estimate. Cost analysis shows costs that have already accrued for existing resources, Azure Advisor recommends improvements to resources that exist, and a budget alert reports that real spending has reached a threshold.',
      },
      {
        key: 'compare-options',
        difficulty: 3,
        question:
          'An architect must show a steering group how the monthly estimate for a planned system changes between two regions and between two redundancy options for its storage. Nothing has been deployed. What should the architect use?',
        correct: 'The pricing calculator, building the configuration once for each option',
        wrong: [
          'Cost analysis, grouping the accumulated cost by region and by service',
          'A budget for each region, with an alert when the estimate is exceeded',
          'Azure Advisor, filtering its recommendations to the Cost category',
        ],
        why: 'The pricing calculator lets you build a configuration and vary region, tier and redundancy to compare the estimates before deployment. Cost analysis and Azure Advisor both work on resources that already exist and have usage, which this system does not. A budget measures actual spending against an amount; it does not produce estimates.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cost-management-calculator-facts',
    2,
    'Think about what the calculator is connected to: your subscription, or only a price list?',
    [
      {
        key: 'estimate-only',
        question: 'Which statements about the Azure pricing calculator are correct?',
        right: [
          'Its figures are estimates, not a bill for the services',
          'Adding a service to an estimate does not deploy anything',
        ],
        wrong: [
          'It shows what the subscription actually spent last month',
          'It can only price resources that are already deployed',
          'It sends an email when spending passes a threshold',
        ],
        why: 'The pricing calculator is for information only: it produces an estimate, and nothing is provisioned or charged when a service is added to it. Actual past spending is shown by cost analysis in Cost Management, the calculator is meant for resources that do not exist yet, and notifications about spending come from budget alerts.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-tco-calculator',
    2,
    'The name says it: the total cost of owning something yourself, set against the alternative.',
    [
      {
        key: 'what-it-was-for',
        question:
          'Older study material mentions the Total Cost of Ownership (TCO) calculator, which Microsoft has since retired. What was that calculator used for?',
        correct: 'Comparing the cost of running workloads on-premises with running them in Azure',
        wrong: [
          'Estimating the monthly price of a chosen set of Azure services',
          'Showing the charges that make up the latest Azure invoice',
          'Recommending cheaper sizes for virtual machines that are idle',
        ],
        why: 'The TCO calculator compared what an on-premises environment costs to own and run with what the same workloads would cost in Azure. It has been retired, so today the pricing calculator is the estimating tool. Estimating a set of Azure services is the pricing calculator’s job, invoices and actual charges are in Cost Management, and resizing recommendations come from Azure Advisor.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-cost-analysis',
    2,
    'Which tool looks back at what was actually spent and lets you slice it?',
    [
      {
        key: 'where-money-went',
        question:
          'A finance analyst wants to see what a subscription actually cost last month, broken down by resource group and by service, as a chart. Which Cost Management capability is this?',
        correct: 'Cost analysis',
        wrong: ['Budgets', 'Credit alerts', 'The pricing calculator'],
        why: 'Cost analysis is the part of Cost Management that visualizes actual costs and lets you view them in different ways, for example by resource group, service, region or billing period. A budget sets an amount to track spending against, credit alerts report on a consumed prepayment, and the pricing calculator estimates resources that are not deployed yet.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cost-management-analysis-tasks',
    3,
    'Cost analysis reads the record of what was spent. Which tasks need exactly that record?',
    [
      {
        key: 'fits-cost-analysis',
        question: 'For which tasks is cost analysis the right tool?',
        right: [
          'Finding which service caused the jump in spending after a release',
          'Viewing the accumulated cost of this month against a budget',
        ],
        wrong: [
          'Estimating a system that has not been deployed anywhere yet',
          'Shutting down test virtual machines when a limit is reached',
          'Requiring an owner tag on every new resource that is created',
        ],
        why: 'Cost analysis explores actual costs: grouping them by service shows where an increase came from, and the accumulated view shows the trend of the current period against a budget. An undeployed system has no costs to analyze, which is what the pricing calculator is for. Acting on a threshold takes a budget with automation, and requiring tags is a job for Azure Policy.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-budgets',
    3,
    'A budget watches spending. What does it do by itself when the amount is reached, and what has to be added for more?',
    [
      {
        key: 'notify-at-threshold',
        difficulty: 2,
        question:
          'A team lead wants an email as soon as the spending of the team’s subscription reaches 80 percent of a monthly amount. What should be set up?',
        correct: 'A budget in Cost Management with an alert at that threshold',
        wrong: [
          'An estimate in the pricing calculator with that monthly amount',
          'A cost center tag on the subscription with that monthly amount',
          'A reservation for the subscription covering that monthly amount',
        ],
        why: 'A budget sets a spending amount for a scope such as a subscription, and its budget alert notifies the listed recipients when spending reaches the threshold you chose. The pricing calculator is not connected to actual spending, a tag is only a label, and a reservation is a purchase commitment that lowers a price, not something that watches spending.',
      },
      {
        key: 'not-a-cap',
        difficulty: 4,
        question:
          'A startup sets a monthly budget on its subscription with an alert at 100 percent and configures nothing else. On the 20th, spending reaches the budget amount. What happens to the running resources?',
        correct: 'They keep running and keep being charged; the alert is raised and emailed',
        wrong: [
          'They are stopped until the next billing period begins',
          'They keep running, but further usage that month is free',
          'They are deleted, starting with the most expensive one',
        ],
        why: 'A budget is a tracking and notification tool. When the threshold is reached, a budget alert appears in cost alerts and an email goes to the recipients; resources are not touched. Stopping or changing resources only happens if the budget was configured to trigger automation, which this one was not. A budget never makes usage free and never deletes anything.',
      },
      {
        key: 'weekend-overrun',
        difficulty: 5,
        question:
          'A company has a development subscription and a production subscription in the same management group. Development spending must not run far past a monthly amount, its virtual machines may be shut down at any time, nobody reads email at weekends, and production must never be touched. Which setup meets all of these conditions?',
        correct:
          'A budget on the development subscription that triggers automation to shut down its virtual machines',
        wrong: [
          'A budget on the development subscription that emails the team when the threshold is reached',
          'A budget on the management group that triggers automation to shut down virtual machines',
          'A cost analysis view of the development subscription that the team opens every Monday',
        ],
        why: 'A budget can do more than notify: it can trigger automation that suspends or modifies resources at a threshold, which works when nobody is reading email. Scoping it to the development subscription keeps production out of reach. The email-only budget relies on people who are away, the management group scope would include production, and a Monday review of cost analysis comes after a weekend of spending.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cost-management-cost-alerts',
    3,
    'Cost alerts are about money consumed against an amount, not about servers or outages.',
    [
      {
        key: 'three-types',
        question: 'Which kinds of alert appear under cost alerts in Cost Management?',
        right: ['Budget alerts', 'Credit alerts', 'Department spending quota alerts'],
        wrong: ['Metric alerts', 'Service Health alerts', 'Resource Health alerts'],
        why: 'Cost alerts gather three kinds of alert: budget alerts, when spending reaches a budget threshold; credit alerts, when an Enterprise Agreement prepayment is being used up; and department spending quota alerts, when a department reaches a share of its quota. Metric alerts belong to Azure Monitor, and Service Health and Resource Health alerts report on the health of the platform and of resources, not on spending.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-tags-purpose',
    1,
    'A tag adds information to a resource. What can you then do with that information?',
    [
      {
        key: 'what-is-a-tag',
        question: 'In Azure, what is a tag on a resource?',
        correct: 'A name and value pair that adds descriptive metadata to the resource',
        wrong: [
          'A rule that blocks the resource from being deleted or changed',
          'A role that grants a user permission to manage the resource',
          'A setting that moves the resource into another subscription',
        ],
        why: 'A tag is metadata: a name such as `Environment` with a value such as `Prod`, attached to a resource so that it can be found, grouped and reported on. Blocking deletion or change is what a resource lock does, granting permission is role-based access control, and a tag never moves a resource anywhere.',
      },
      {
        key: 'cost-by-department',
        difficulty: 2,
        question:
          'Three departments have resources spread over the same resource groups in one subscription. Finance wants a monthly cost figure for each department. What makes that possible?',
        correct: 'Tagging each resource with its department and grouping costs by that tag',
        wrong: [
          'Locking each resource with its department name as the lock note',
          'Renaming each resource group after the largest department in it',
          'Creating one budget for the subscription and dividing it by three',
        ],
        why: 'Tags let you group resources for cost reporting regardless of where they sit: with a department or cost center tag on each resource, cost analysis can group and filter costs by tag. A lock protects a resource and plays no part in cost reports, a resource group name cannot separate departments that share the group, and dividing one budget by three is a guess, not an attribution.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cost-management-tag-uses',
    3,
    'Tags describe. Which of these are descriptions, and which are controls that need a different feature?',
    [
      {
        key: 'describe-or-control',
        question: 'Which of the following are purposes that tags serve?',
        right: [
          'Grouping resources so that costs can be reported per cost center',
          'Marking how sensitive the data in a resource is, such as confidential',
        ],
        wrong: [
          'Granting a team permission to restart the resources of a workload',
          'Preventing a production database from being deleted by mistake',
          'Encrypting the data that is stored in a production resource',
        ],
        why: 'Tags are metadata used for resource management, cost management, operations, security classification, governance and automation: for example a cost center for reporting, or a classification such as confidential. They describe and do not enforce: permissions come from role-based access control, protection against deletion from a resource lock, and encryption from the service that stores the data.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-tags-rules',
    4,
    'Tags sit exactly where they were applied. What would make them appear, or be required, elsewhere?',
    [
      {
        key: 'not-inherited',
        difficulty: 3,
        question:
          'An administrator adds the tag `CostCenter: 4410` to a resource group and then lists the tags of a virtual machine inside that group. What does the administrator see on the virtual machine?',
        correct: 'No `CostCenter` tag, because resources do not inherit tags from their group',
        wrong: [
          'The `CostCenter` tag, because tags flow down from a group to its resources',
          'The `CostCenter` tag, but only after the virtual machine is restarted',
          'An error, because a tag on a group blocks tags on its resources',
        ],
        why: 'Resources do not inherit tags from the resource group or the subscription that contains them: a tag applied at one level stays at that level. The virtual machine therefore has only the tags applied to it directly. Restarting changes nothing about tags, and tags at different levels do not conflict; each level can carry its own.',
      },
      {
        key: 'require-owner',
        question:
          'A company wants every new resource to carry an `Owner` tag, and wants this checked automatically when resources are created instead of by a monthly review. Which combination achieves it?',
        correct: 'Tags for the information, and Azure Policy to require the tag',
        wrong: [
          'Tags for the information, and a budget to require the tag',
          'Tags for the information, and a resource lock to require the tag',
          'Tags for the information, and cost analysis to require the tag',
        ],
        why: 'Tags hold the information, but a tag by itself is optional. Azure Policy can enforce tagging rules, for example by requiring that certain tags are present when a resource is provisioned or by reapplying tags that were removed. A budget watches spending, a lock prevents deletion or modification, and cost analysis reports on cost; none of them can demand a tag.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cost-management-tag-plan',
    5,
    'Check each proposal against every condition in the stem: who shares what, what may not change, and what must not slip through.',
    [
      {
        key: 'shared-group',
        question:
          'Four departments share one subscription, and many of their resources sit in the same resource group. Finance needs the monthly cost of each department. The subscription and resource groups may not be reorganized, and resources created in the future must not escape the report. Which measures belong in the plan?',
        right: [
          'Tag every resource with its department and group costs by that tag in cost analysis',
          'Assign an Azure Policy that requires the department tag on newly created resources',
        ],
        wrong: [
          'Tag the shared resource group once and let its resources take over the tag',
          'Give each department its own subscription and read the cost per subscription',
          'Create a budget on the subscription for each department with an email alert',
        ],
        why: 'Tags attribute cost without moving anything: with the department on each resource, cost analysis can group by it, and Azure Policy keeps future resources from being created without the tag. A tag on the shared group is not inherited by resources and could not tell four departments apart anyway. Separate subscriptions would reorganize what must stay, and budgets on one subscription measure its total, not a department’s share.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cost-management-worked-estimate',
    4,
    'Write down what each choice bills for: the hours used, or every hour of the month?',
    [
      {
        key: 'part-time-vm',
        question:
          'A build server runs 10 hours a day on 22 working days a month. Using the illustrative prices shown, which way of paying is cheaper for a month, and by how much?',
        code: plain(`Illustrative prices (not real Azure prices)
  Pay-as-you-go:  $0.40 per hour, billed only while the server runs
  Reservation:    $0.25 per hour, billed for all 730 hours of the month`),
        correct: 'Pay-as-you-go, by $94.50',
        wrong: [
          'The reservation, by $33.00',
          'The reservation, by $109.50',
          'Pay-as-you-go, by $33.00',
        ],
        why: 'The server runs 10 h x 22 days = 220 hours. Pay-as-you-go: 220 h x $0.40 per hour = $88.00. The reservation is paid for every hour, used or not: 730 h x $0.25 per hour = $182.50. Pay-as-you-go is cheaper by $182.50 - $88.00 = $94.50. The $33.00 answers apply the $0.15 difference to the 220 hours only, and $109.50 applies it to all 730 hours as if the server never stopped.',
      },
      {
        key: 'two-regions-with-traffic',
        difficulty: 5,
        question:
          'A download service needs the same virtual machines in either of two regions. Each month customers upload 2,000 GB to it and download 2,000 GB from it. Using the illustrative prices shown, which region is cheaper in total per month, and by how much?',
        code: plain(`Illustrative prices (not real Azure prices)
                         Region North     Region South
  Virtual machines       $400 per month   $340 per month
  Outbound data          $0.05 per GB     $0.09 per GB
  Inbound data           free             free`),
        correct: 'Region North, by $20',
        wrong: ['Region South, by $60', 'Region South, by $20', 'Region North, by $100'],
        why: 'Only outbound data is charged here. North: $400 + 2,000 GB x $0.05 per GB = $400 + $100 = $500. South: $340 + 2,000 GB x $0.09 per GB = $340 + $180 = $520. North is cheaper by $520 - $500 = $20. South by $60 compares the virtual machines alone and forgets traffic, South by $20 swaps the totals, and North by $100 charges the free uploads as well.',
      },
    ],
  ),
];

const managementTools: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-management-tools-portal',
    1,
    'One of the tools is made for pointing and clicking, with everything visible on the screen.',
    [
      {
        key: 'what-it-is',
        question: 'Which description of the Azure portal is correct for someone new to Azure?',
        correct: 'A web-based console for managing Azure through a graphical interface',
        wrong: [
          'A command-line program that is installed on Windows, Linux or macOS',
          'A JSON file that lists the resources a deployment should create',
          'A service that brings servers outside Azure under Azure management',
        ],
        why: 'The Azure portal is a website with a graphical user interface where you can create, manage and monitor resources and build dashboards. The installable command-line programs are the Azure CLI and Azure PowerShell, a JSON file that lists resources is an ARM template, and managing servers outside Azure is the purpose of Azure Arc.',
      },
      {
        key: 'first-vm',
        difficulty: 2,
        question:
          'A newcomer wants to create a single virtual machine once, seeing every available setting on screen with its explanation, and has no plan to repeat the task. Which tool suits this best?',
        correct: 'The Azure portal',
        wrong: ['An ARM template', 'An Azure PowerShell script', 'Azure Arc'],
        why: 'For a one-off task where discovering the options matters, the graphical portal is the natural choice: it shows the settings and guides you through them. A template or a script pays off when a deployment must be repeated or automated, which is not the case here, and Azure Arc is for managing resources that run outside Azure.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-management-tools-cloud-shell',
    2,
    'Where does this command line run: on your computer, or somewhere you only need a browser to reach?',
    [
      {
        key: 'nothing-installed',
        question:
          'An administrator is at a conference using a borrowed laptop on which nothing may be installed. A few Azure CLI commands must be run right now. What should the administrator use?',
        correct: 'Azure Cloud Shell, opened in the web browser',
        wrong: [
          'Azure Arc, connected to the borrowed laptop',
          'An ARM template, opened in a text editor',
          'The pricing calculator, opened in the web browser',
        ],
        why: 'Azure Cloud Shell is a shell that runs in the browser, so nothing has to be installed or configured locally, and it offers both the Azure CLI and Azure PowerShell. Azure Arc brings outside resources under Azure management and is not a command line, a template in an editor runs nothing, and the pricing calculator only produces estimates.',
      },
      {
        key: 'locked-down-pc',
        difficulty: 4,
        question:
          'A contractor works on a locked-down company computer: software cannot be installed and only a web browser is available. The contractor must run the team’s existing scripts, which are written in Bash and call `az` commands. Which tool fits these conditions?',
        correct: 'Azure Cloud Shell with the Bash experience',
        wrong: [
          'The Azure CLI installed on the company computer',
          'Azure PowerShell installed on the company computer',
          'The resource creation pages of the Azure portal',
        ],
        why: 'Two conditions decide: nothing can be installed, and the scripts are Bash scripts that use the Azure CLI. Cloud Shell runs in the browser and lets you choose Bash, where the Azure CLI is ready to use. Installing the Azure CLI or Azure PowerShell locally is ruled out by the lock-down, and the portal pages are a graphical interface that cannot run a script.',
      },
    ],
  ),
  ...selectFamily(
    'azf-management-tools-cloud-shell-facts',
    3,
    'Recall the three things that set Cloud Shell apart: where it runs, how it knows who you are, and which shells it offers.',
    [
      {
        key: 'features',
        question: 'Which statements about Azure Cloud Shell are correct?',
        right: [
          'It runs in a browser and needs no local installation',
          'It is already signed in with your Azure credentials',
        ],
        wrong: [
          'It offers Azure PowerShell but not the Azure CLI',
          'It must be downloaded before its first use',
          'It can only manage servers outside Azure',
        ],
        why: 'Cloud Shell is a browser-based shell: there is nothing to install or configure, and it is authenticated with the account you signed in with, so it knows who you are and what you may do. It supports both Azure PowerShell and the Azure CLI, it is not a download, and it manages Azure resources like any other Azure tool.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-management-tools-cli-powershell',
    2,
    'Both tools can do the same work. What is different when you type?',
    [
      {
        key: 'main-difference',
        question: 'What is the main difference between the Azure CLI and Azure PowerShell?',
        correct: 'The syntax of the commands; what they can do is equivalent',
        wrong: [
          'The Azure CLI can only read resources, not change them',
          'Azure PowerShell works only on computers running Windows',
          'The Azure CLI bypasses Azure Resource Manager for speed',
        ],
        why: 'The two tools are functionally equivalent: both run commands that manage Azure, alone or combined into scripts. The difference is the language: Azure PowerShell uses PowerShell cmdlets, the Azure CLI uses `az` commands in a Bash style. Both can create and change resources, both can be installed on Windows, Linux and macOS, and both send their requests through Azure Resource Manager.',
      },
      {
        key: 'pick-by-skill',
        difficulty: 3,
        question:
          'A team of Linux administrators writes all of its automation in Bash on macOS laptops. It now needs to script the creation of Azure resources. Which tool is the natural fit?',
        correct: 'The Azure CLI, whose commands fit into Bash scripts',
        wrong: [
          'Azure PowerShell, because the Azure CLI cannot run on macOS',
          'The Azure portal, because scripts cannot create resources',
          'Azure Arc, because the laptops are outside Azure',
        ],
        why: 'Since both command-line tools can do the same things, the choice comes down to the language a team already knows. The Azure CLI uses a Bash style and installs on macOS, Linux and Windows, so it slots into this team’s scripts. The claim that it cannot run on macOS is false, scripts certainly can create resources, and Azure Arc manages servers and clusters, not the laptops people type on.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-management-tools-tool-choice',
    3,
    'How often will the task be done, by whom, and from what device?',
    [
      {
        key: 'fifty-accounts',
        question:
          'An operations engineer must create fifty storage accounts with the same settings this week, and again for every new customer. Which approach is the most reliable?',
        correct: 'Capturing the commands in an Azure CLI or Azure PowerShell script',
        wrong: [
          'Filling in the creation form in the Azure portal fifty times',
          'Tapping through the creation steps in the Azure mobile app',
          'Building the fifty accounts in the pricing calculator first',
        ],
        why: 'Commands captured in a script make a task repeatable and automatable: the same script produces the same fifty accounts every time. Repeating a form by hand, in the portal or on a phone, is slow and invites differences between the accounts. The pricing calculator estimates cost and deploys nothing.',
      },
      {
        key: 'on-call-phone',
        difficulty: 2,
        question:
          'An on-call engineer is away from any computer when an alert arrives. The engineer wants to look at the alert and restart a virtual machine from a phone. Which tool is made for this?',
        correct: 'The Azure mobile app',
        wrong: ['Azure Arc', 'An ARM template', 'The pricing calculator'],
        why: 'The Azure mobile app, for iOS and Android, lets you monitor resources, receive alerts and perform common operations such as starting and stopping virtual machines from a mobile device. Azure Arc extends management to resources outside Azure, an ARM template defines a deployment, and the pricing calculator estimates costs.',
      },
    ],
  ),
  ...selectFamily(
    'azf-management-tools-unattended',
    4,
    'Nobody will be there to click. Which approaches can run by themselves and give the same result every time?',
    [
      {
        key: 'nightly-build',
        question:
          'A test environment must be created every night at 02:00 with nobody present, and it must come out the same each time. Which approaches fit?',
        right: [
          'A script of Azure CLI commands started by a scheduler',
          'An ARM template deployed by an automated pipeline',
        ],
        wrong: [
          'A checklist of steps to click through in the Azure portal',
          'A saved estimate of the environment in the pricing calculator',
          'A dashboard in the Azure portal that shows the environment',
        ],
        why: 'Unattended, repeatable work needs something a machine can run: a script of commands or a template, both of which are infrastructure as code and give the same result on every run. A checklist for the portal needs a person and varies with the person, an estimate deploys nothing, and a dashboard only displays what already exists.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-management-tools-arc',
    2,
    'Azure Arc does not move anything. What does it change about a server that stays where it is?',
    [
      {
        key: 'purpose',
        question: 'Which of the following describes the purpose of Azure Arc?',
        correct: 'Extending Azure management to resources that run outside Azure',
        wrong: [
          'Moving on-premises servers into Azure datacenters',
          'Providing a private network line from a site to Azure',
          'Estimating the cost of resources before deployment',
        ],
        why: 'Azure Arc projects resources that are not in Azure, on-premises or in other clouds, into Azure Resource Manager so that they can be managed with Azure tools as if they ran in Azure. It does not relocate anything, which is the job of migration tools such as Azure Migrate; a private line is Azure ExpressRoute; and estimating cost is the pricing calculator.',
      },
      {
        key: 'one-inventory',
        difficulty: 3,
        question:
          'A manufacturer runs servers in its own datacenter, virtual machines in Azure, and Kubernetes clusters in another public cloud. Operations wants one inventory and the same tags and policies across all three. Which service makes that possible?',
        correct: 'Azure Arc',
        wrong: ['Azure Migrate', 'Azure VPN Gateway', 'Azure Cloud Shell'],
        why: 'Azure Arc gives hybrid and multicloud environments one management platform: servers and Kubernetes clusters outside Azure appear in Azure Resource Manager and can be inventoried, tagged and governed like Azure resources. Azure Migrate is for moving workloads into Azure, a VPN gateway connects networks without managing what is on them, and Cloud Shell is a command line in the browser.',
      },
      {
        key: 'must-stay-put',
        difficulty: 5,
        question:
          'A bank must keep certain servers in its own datacenter because of a regulator, and it has clusters in another cloud under a contract that runs two more years. It already governs its Azure subscriptions with Azure Policy at a management group, and it wants the same rules and one inventory to cover the outside resources, without relocating any workload. What does the bank need?',
        correct: 'Azure Arc, so the outside servers and clusters become manageable through Azure',
        wrong: [
          'A second management group, so the outside servers and clusters can be placed in it',
          'Azure Migrate, so the outside servers and clusters are brought into Azure',
          'Azure ExpressRoute, so the outside servers and clusters are on a private connection',
        ],
        why: 'Policies assigned at a management group reach what Azure Resource Manager knows about. Azure Arc is what makes servers and Kubernetes clusters outside Azure known to it, so the existing governance and inventory can cover them where they are. A management group organizes subscriptions and cannot hold a machine that Azure has never heard of, Azure Migrate relocates workloads, which is ruled out, and a private connection carries traffic without managing anything.',
      },
    ],
  ),
  ...selectFamily(
    'azf-management-tools-arc-facts',
    3,
    'Think about where the resources are, and what Azure sees of them once Arc is involved.',
    [
      {
        key: 'statements',
        question: 'Which statements about Azure Arc are correct?',
        right: [
          'It makes resources outside Azure appear in Azure Resource Manager',
          'It covers both on-premises and other public cloud environments',
        ],
        wrong: [
          'It copies outside servers into an Azure region to manage them',
          'It works for on-premises servers but not for other clouds',
          'It replaces the Azure portal for resources inside Azure',
        ],
        why: 'Azure Arc projects non-Azure resources into Azure Resource Manager, and it is meant for hybrid and multicloud setups alike: on-premises datacenters and other public clouds. The resources stay where they are; nothing is copied into a region. Arc adds outside resources to the usual Azure tools, including the portal, and replaces none of them.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-management-tools-iac',
    1,
    'What takes the place of clicking and typing by hand when infrastructure is treated like software?',
    [
      {
        key: 'definition',
        question: 'What does the term infrastructure as code (IaC) mean in cloud computing?',
        correct: 'Managing infrastructure through code and templates instead of manual steps',
        wrong: [
          'Writing application code that runs on infrastructure in the cloud',
          'Renting infrastructure from a provider instead of buying hardware',
          'Monitoring infrastructure by collecting its logs and its metrics',
        ],
        why: 'Infrastructure as code means the environment is described in files, such as scripts and templates, that a tool carries out, instead of being configured by hand. It is not the application’s own code, it is not the idea of renting infrastructure (that is infrastructure as a service), and it is not monitoring.',
      },
      {
        key: 'drifting-environments',
        difficulty: 3,
        question:
          'A team sets up its test and production environments by hand, and the two keep ending up with different settings. Which practice addresses the cause?',
        correct: 'Defining the environment in a template file and deploying both from it',
        wrong: [
          'Writing the manual steps down in more detail for the next person',
          'Giving more team members permission to change both environments',
          'Creating a dashboard that shows both environments next to each other',
        ],
        why: 'The differences come from manual configuration. With infrastructure as code, one definition is deployed to both environments, so they come out consistent, and the file can be reviewed and versioned like other code. Better notes still rely on people repeating steps exactly, more people with permissions make drift more likely, and a dashboard shows differences without preventing them.',
      },
    ],
  ),
  ...selectFamily(
    'azf-management-tools-iac-benefits',
    2,
    'A definition in a file can be run again, compared and reviewed. What follows from that, and what does not?',
    [
      {
        key: 'what-it-gives',
        question: 'Which are benefits of infrastructure as code?',
        right: [
          'Environments deployed from the same definition come out consistent',
          'The definition can be reviewed and kept in version control',
        ],
        wrong: [
          'Resources deployed from a definition are billed at a lower rate',
          'Deployments from a definition need no permissions in Azure',
          'Resources deployed from a definition no longer need monitoring',
        ],
        why: 'Because the environment is described in a file, the same file gives the same environment each time, and the file can be reviewed, versioned and reused like any code. How a resource was deployed has no effect on its price, a deployment is still authorized like any other request, and deployed resources need monitoring whichever way they were created.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-management-tools-declarative',
    3,
    'Does the text say how to get there, step after step, or what should exist at the end?',
    [
      {
        key: 'meaning',
        difficulty: 2,
        question: 'An ARM template is described as declarative. What does that mean?',
        correct: 'It states what should be deployed, not the steps to deploy it',
        wrong: [
          'It lists the commands to run, in the order to run them',
          'It must be confirmed by a person before each resource',
          'It can only describe resources that already exist',
        ],
        why: 'Declarative means describing the desired end state: which resources, with which settings. Azure Resource Manager works out how to get there. A list of commands in order is the imperative style of a script. A template does not ask for confirmation resource by resource, and its purpose is precisely to create resources that may not exist yet.',
      },
      {
        key: 'two-files',
        question:
          'A team has two files that both lead to a storage account and a web app. Which description of the two files is right?',
        code: plain(`File A
  az group create --name rg-shop --location westeurope
  az storage account create --name stshopfiles --resource-group rg-shop
  az webapp create --name shop-web --resource-group rg-shop --plan plan-shop

File B
  resources:
    - a storage account named stshopfiles
    - a web app named shop-web`),
        correct: 'File A is imperative: commands in order. File B is declarative: an end state',
        wrong: [
          'File A is declarative: an end state. File B is imperative: commands in order',
          'Both files are declarative, because both of them end with the same resources',
          'Both files are imperative, because both of them are stored as plain text',
        ],
        why: 'File A tells Azure what to do, one command after another, which is the imperative style of an Azure CLI script. File B only states what should exist and leaves the steps to Azure Resource Manager, which is the declarative style of a template. Ending with the same resources does not make the styles the same, and being a text file says nothing about style.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-management-tools-idempotence',
    4,
    'Deploying a declarative file means "make it so". What is there to do when it already is so?',
    [
      {
        key: 'deploy-twice',
        question:
          'A template that defines one storage account is deployed to a resource group. A week later the same template is deployed, unchanged, to the same resource group. What is the result?',
        correct: 'Still one storage account, because the resource already matches the template',
        wrong: [
          'Two storage accounts, because every deployment creates what it lists',
          'No storage account, because the second deployment replaces the first',
          'An error, because a template can be deployed only once per group',
        ],
        why: 'Template deployments are repeatable: deploying the same definition again leads to the same state instead of adding to it. The storage account exists and matches, so there is still exactly one. A template describes an end state and is not a list of "create" actions to repeat, a redeployment does not remove matching resources, and templates can be deployed as often as needed.',
      },
      {
        key: 'nightly-redeploy',
        difficulty: 5,
        question:
          'A pipeline will redeploy a whole environment every night. It must be safe to run when nothing has changed, it must add only what is missing, and nobody should have to maintain the order in which dependent resources are created. The team knows Bash well. Which approach meets all of these conditions?',
        correct: 'An ARM template or Bicep file that the pipeline deploys each night',
        wrong: [
          'A Bash script of Azure CLI commands that the pipeline runs each night',
          'A portal dashboard that the pipeline refreshes each night',
          'A Cloud Shell session that the pipeline opens each night',
        ],
        why: 'A template or Bicep file is declarative and repeatable: redeploying it brings the environment to the described state, and Azure Resource Manager works out the dependency order itself. A Bash script is tempting because the team knows Bash, but a script is imperative: the order of its commands is written and maintained by hand. A dashboard deploys nothing, and Cloud Shell is a place to type commands, not a deployment definition.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-management-tools-arm',
    2,
    'Every tool hands its request to the same service. What follows from having one front door?',
    [
      {
        key: 'what-it-is',
        difficulty: 1,
        question: 'Which description of Azure Resource Manager (ARM) is correct?',
        correct: 'The deployment and management service that every Azure request passes through',
        wrong: [
          'The team at Microsoft that approves each new Azure subscription',
          'The command-line program that is used inside Azure Cloud Shell',
          'The website where Azure resources are managed with a mouse',
        ],
        why: 'Azure Resource Manager is the management layer of Azure: whatever you create, update or delete, with whichever tool, the request goes to Resource Manager, which checks it and passes it to the service concerned. It is not a group of people, the command-line programs are the Azure CLI and Azure PowerShell, and the website is the Azure portal.',
      },
      {
        key: 'same-everywhere',
        difficulty: 3,
        question:
          'A virtual machine created in the Azure portal shows the same properties and tags when it is listed with the Azure CLI or with Azure PowerShell. Why?',
        correct: 'Each of these tools sends its requests through Azure Resource Manager',
        wrong: [
          'The portal copies its resources to the other tools every few minutes',
          'The Azure CLI and Azure PowerShell read the screen of the portal',
          'Each tool keeps its own list, and the lists happen to match',
        ],
        why: 'The portal, the Azure CLI, Azure PowerShell and the other tools are different ways of talking to one service, Azure Resource Manager, through the same API. There is one record of each resource, so every tool sees the same thing. Nothing is copied between tools, no tool reads another’s screen, and no tool has a private list.',
      },
      {
        key: 'blocked-everywhere',
        difficulty: 4,
        question:
          'A user who may only read the resources of a subscription tries to delete a database in the Azure portal and is refused. The user then tries the same deletion with the Azure CLI. What happens, and why?',
        correct:
          'It is refused again: Resource Manager authorizes every request, whatever the tool',
        wrong: [
          'It succeeds: access control is a feature of the portal, not of the Azure CLI',
          'It succeeds: commands typed by a signed-in user are always trusted',
          'It is refused again: the Azure CLI is not able to delete resources',
        ],
        why: 'Role-based access control is built into Azure Resource Manager, and every request from every tool is authenticated and authorized there. Changing the tool does not change what the user may do. Access control is therefore not a portal feature, signing in proves who you are without granting more rights, and the Azure CLI can delete resources for users who are allowed to.',
      },
    ],
  ),
  ...selectFamily(
    'azf-management-tools-arm-benefits',
    3,
    'Resource Manager is a management layer. Which of these are management, and which are the work of the resources themselves?',
    [
      {
        key: 'what-arm-gives',
        question: 'Which of the following does Azure Resource Manager make possible?',
        right: [
          'Deploying and managing the resources of a solution as a group',
          'Defining dependencies so that resources deploy in the right order',
        ],
        wrong: [
          'Storing the rows of an application’s database tables',
          'Running the code of a web application for its users',
          'Carrying network traffic from a site into Azure',
        ],
        why: 'Azure Resource Manager is about deployment and management: handling the resources of a solution together, deploying them in an order that respects their dependencies, and applying access control and tags consistently. It is not a data store, a compute service or a network connection; those are resources that Resource Manager deploys and manages.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-management-tools-arm-templates',
    3,
    'Read the file as a description of what should exist. What does it name, and what is left open?',
    [
      {
        key: 'format',
        difficulty: 2,
        question: 'A colleague mentions deploying with an ARM template. What is an ARM template?',
        correct: 'A JSON file that defines the resources to deploy to Azure',
        wrong: [
          'A Bash script that creates resources one command at a time',
          'A portal dashboard that is shared with a whole team',
          'A saved estimate of what a set of resources would cost',
        ],
        why: 'An ARM template is a file in JSON that describes, declaratively, the resources a deployment should contain; Azure Resource Manager reads it and carries the deployment out. A script of commands is the imperative alternative, a dashboard is a view in the portal, and saved estimates belong to the pricing calculator.',
      },
      {
        key: 'read-a-template',
        question: 'What does deploying this ARM template to a resource group do?',
        code: json(`{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "resources": [
    {
      "type": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2025-06-01",
      "name": "stinvoicesprod01",
      "location": "westeurope",
      "sku": { "name": "Standard_LRS" },
      "kind": "StorageV2",
      "tags": { "CostCenter": "FIN-204" }
    }
  ]
}`),
        correct: 'It makes sure one storage account with this name, location and tag exists',
        wrong: [
          'It runs each line as a command, from the top of the file to the bottom',
          'It adds a storage account with a newly generated name on every deployment',
          'It shows an estimate for the storage account without creating anything',
        ],
        why: 'The `resources` section declares one resource: a storage account with a fixed name, a location, a redundancy setting and a `CostCenter` tag. Deploying the template makes that resource exist as described. A template is not executed line by line like a script, the name is written in the file and is not generated, and a deployment creates real resources, unlike the pricing calculator.',
      },
      {
        key: 'parameter',
        difficulty: 4,
        question:
          'A template contains the fragment shown. The team deploys it once to a test resource group and once to a production resource group. What does the parameter achieve?',
        code: json(`{
  "parameters": {
    "environmentName": {
      "type": "string",
      "allowedValues": ["test", "prod"]
    }
  },
  "resources": [
    {
      "type": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2025-06-01",
      "name": "[concat('stshop', parameters('environmentName'))]",
      "location": "westeurope",
      "sku": { "name": "Standard_LRS" },
      "kind": "StorageV2",
      "tags": { "Environment": "[parameters('environmentName')]" }
    }
  ]
}`),
        correct: 'One template serves both environments, with a value supplied at each deployment',
        wrong: [
          'One deployment creates both environments, one for each of the allowed values',
          'The template picks the environment that is cheaper at the time of deployment',
          'The value is fixed in the file, so both deployments create the same account',
        ],
        why: 'A parameter is a value provided when the template is deployed. The same file is deployed twice, with `test` and then with `prod`, and the name and the tag follow the value: reuse of one definition across environments. A deployment uses one value, not every allowed value; a template does not compare prices; and the point of a parameter is that the value is not fixed in the file.',
      },
    ],
  ),
  ...selectFamily(
    'azf-management-tools-template-benefits',
    4,
    'What does Resource Manager take off the author’s hands when the file only describes an end state?',
    [
      {
        key: 'from-scripts-to-templates',
        question:
          'A team replaces its hand-run deployment scripts with ARM templates. Which changes can it expect?',
        right: [
          'It describes what to deploy instead of writing ordered commands',
          'Resource Manager orders dependent resources and deploys others in parallel',
        ],
        wrong: [
          'Deployments no longer need to be authorized by Resource Manager',
          'Each redeployment adds a second copy of the resources in the file',
          'Templates can be deployed from the portal but not from a pipeline',
        ],
        why: 'Templates are declarative, and Azure Resource Manager orchestrates the deployment: it works out the order from the dependencies and deploys independent resources in parallel. A template deployment is authorized like any request, redeploying gives the same result instead of duplicates, and templates can be deployed from the portal, from the command-line tools and from automated pipelines.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-management-tools-bicep',
    2,
    'Two languages describe the same deployments to the same service. What separates them?',
    [
      {
        key: 'what-it-is',
        question: 'A job posting asks for experience with Bicep. What is Bicep?',
        correct: 'A declarative language for deploying Azure resources, more concise than JSON',
        wrong: [
          'A command-line shell for Azure that runs inside a web browser',
          'A service that manages servers located outside of Azure',
          'A scripting language for running commands on virtual machines',
        ],
        why: 'Bicep is a language for describing Azure deployments declaratively. It does the same job as a JSON ARM template, through Azure Resource Manager, with a syntax that is simpler to read and write. The browser shell is Azure Cloud Shell, managing outside servers is Azure Arc, and Bicep describes resources; it does not run commands inside machines.',
      },
      {
        key: 'hard-to-read-json',
        difficulty: 3,
        question:
          'A team is happy with declarative, repeatable deployments through Azure Resource Manager, but finds its long JSON templates hard to read and review. What is the fitting change?',
        correct: 'Writing the definitions in Bicep instead of JSON',
        wrong: [
          'Writing the definitions as Azure PowerShell scripts',
          'Writing the definitions as Azure CLI commands',
          'Writing the definitions as portal dashboards',
        ],
        why: 'Bicep keeps what the team values, declarative and repeatable deployments carried out by Azure Resource Manager, and replaces JSON with a simpler, more concise syntax. Azure PowerShell and Azure CLI scripts would give up the declarative style for step-by-step commands, and a dashboard is a view of resources, not a definition of them.',
      },
    ],
  ),
  ...selectFamily(
    'azf-management-tools-iac-choice',
    5,
    'Test every statement against each requirement in turn: the file, the rerun, the readability, and the path through Resource Manager.',
    [
      {
        key: 'four-requirements',
        question:
          'A company sets four requirements for building environments: every environment comes from a file that is reviewed in version control; deploying the file again must not create duplicates; the file should be easy to read; and deployments must pass through Azure Resource Manager so that access control and tags apply. Which statements are right?',
        right: [
          'A Bicep file meets all four of the requirements',
          'A JSON ARM template meets all but the wish for easy reading',
        ],
        wrong: [
          'An Azure CLI script bypasses Resource Manager, so it fails the last one',
          'A Bicep file is deployed outside Resource Manager, so it fails the last one',
          'Creating resources in the portal meets the first two of the requirements',
        ],
        why: 'Bicep and JSON ARM templates are both files that can be versioned, both are repeatable, and both are deployed by Azure Resource Manager; Bicep is the easier one to read. An Azure CLI script also goes through Resource Manager, as every tool does, so that statement is false, and so is the claim that Bicep is deployed outside it. Clicking in the portal leaves no file to review and nothing to redeploy.',
      },
    ],
  ),
];

const monitoring: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-monitoring-advisor-purpose',
    1,
    'One tool does not wait for something to break: it reviews what you have and suggests improvements.',
    [
      {
        key: 'what-it-does',
        question: 'Which of the following describes what Azure Advisor does for a customer?',
        correct: 'It evaluates your Azure resources and recommends improvements',
        wrong: [
          'It reports outages of Azure services in every region worldwide',
          'It stores the logs and metrics that your resources produce',
          'It estimates the cost of resources before they are deployed',
        ],
        why: 'Azure Advisor looks at the resources you have deployed and makes personalized recommendations, each with a suggested action, to improve reliability, security, performance, operational excellence and cost. Worldwide outage reporting is the Azure status page, collecting logs and metrics is Azure Monitor, and estimating before deployment is the pricing calculator.',
      },
      {
        key: 'idle-machines',
        difficulty: 2,
        question:
          'A manager suspects that some virtual machines are barely used and wants Azure to point out which could be resized or shut down to save money. Where should the manager look?',
        correct: 'Azure Advisor, in its Cost recommendations',
        wrong: [
          'Azure Service Health, in its health advisories',
          'The pricing calculator, in a saved estimate',
          'Resource Health, in the health history of each machine',
        ],
        why: 'Azure Advisor analyzes deployed resources, and its Cost category finds ways to reduce spending, such as underused resources. Service Health reports on the health of the Azure platform, the pricing calculator estimates planned resources without knowing how existing ones are used, and Resource Health says whether a resource is available, not whether it is worth its price.',
      },
    ],
  ),
  ...selectFamily(
    'azf-monitoring-advisor-categories',
    2,
    'Advisor sorts its recommendations into five categories. They describe qualities of a well-run system.',
    [
      {
        key: 'which-categories',
        question: 'Which of the following are categories of Azure Advisor recommendations?',
        right: ['Reliability', 'Operational Excellence', 'Cost'],
        wrong: ['Migration', 'Licensing', 'Connectivity'],
        why: 'Azure Advisor groups its recommendations into five categories: Reliability, Security, Performance, Operational Excellence and Cost. Migration, licensing and connectivity are real concerns in Azure, but they are not the names of Advisor categories.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-monitoring-advisor-classify',
    4,
    'For each recommendation ask what it protects or improves: staying up, staying safe, speed, the way of working, or the bill.',
    [
      {
        key: 'three-recommendations',
        question:
          'Azure Advisor shows the three recommendations in the list. Which assignment of categories is correct?',
        code: plain(`1  Spread these virtual machines so that one failure cannot stop the application
2  This database is too small for its load; a larger tier would speed up queries
3  This virtual machine has been almost idle for a month; resize it or shut it down`),
        correct: '1 Reliability, 2 Performance, 3 Cost',
        wrong: [
          '1 Performance, 2 Cost, 3 Reliability',
          '1 Security, 2 Reliability, 3 Performance',
          '1 Reliability, 2 Cost, 3 Operational Excellence',
        ],
        why: 'Recommendation 1 is about keeping the application running when something fails, which is Reliability. Recommendation 2 is about speed, which is Performance, even though a larger tier costs more. Recommendation 3 is about paying for something that is not used, which is Cost. Security would concern threats and vulnerabilities, and Operational Excellence concerns workflow and deployment practices; neither appears in this list.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-monitoring-advisor-neighbors',
    3,
    'Seeing a fact, being warned about an event, and being told what to improve are three different services.',
    [
      {
        key: 'not-live-alerting',
        question:
          'A team wants a regular, prioritized list of suggested improvements across all of its subscriptions, covering security, performance and cost, each with an action to take. Which service provides this?',
        correct: 'Azure Advisor',
        wrong: ['Azure Monitor alerts', 'Azure Service Health', 'Log Analytics'],
        why: 'A list of recommendations with suggested actions, across subscriptions and across categories, is what Azure Advisor produces. Azure Monitor alerts notify you when a condition you defined is met, Service Health reports events on the Azure platform, and Log Analytics is where you query collected data yourself; none of them proposes improvements.',
      },
      {
        key: 'see-or-be-told',
        difficulty: 4,
        question:
          'A finance team already uses cost analysis to see where last month’s money went. It now wants concrete suggestions for reducing the cost of the resources that exist, without having to spot them in charts. What should it add?',
        correct: 'Azure Advisor, which recommends specific cost reductions',
        wrong: [
          'A budget, which reports when spending passes a threshold',
          'The pricing calculator, which estimates planned resources',
          'Cost alerts, which list the budget alerts that have fired',
        ],
        why: 'Cost analysis shows cost; it does not say what to change. Azure Advisor examines the deployed resources and recommends specific actions in its Cost category. A budget and the cost alerts it raises tell you that spending reached an amount, not how to lower it, and the pricing calculator works on planned resources, not on how existing ones are used.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-monitoring-service-health-views',
    2,
    'Three views, from wide to narrow: all of Azure, the part of Azure you use, and one resource of yours.',
    [
      {
        key: 'azure-status',
        difficulty: 1,
        question:
          'News sites report a large cloud outage. Someone wants a broad picture of the health of Azure services across all regions worldwide. Which view gives it?',
        correct: 'Azure status',
        wrong: ['Resource Health', 'Azure Advisor', 'Application Insights'],
        why: 'Azure status is the global view: the health of Azure services in every region, useful for checking whether a widespread problem involves Azure at all. Resource Health is about individual resources of yours, Azure Advisor gives recommendations, and Application Insights monitors your own web applications.',
      },
      {
        key: 'service-health',
        question:
          'An operations team uses a handful of Azure services in two regions. It wants a view that shows outages, planned maintenance and health advisories for just those services and regions. Which view is this?',
        correct: 'Service Health',
        wrong: ['Azure status', 'Resource Health', 'Log Analytics'],
        why: 'Service Health is the personalized view: because you are signed in, it shows the events that concern the services and regions you use, including planned maintenance and health advisories. Azure status shows the whole of Azure without knowing what you use, Resource Health narrows to a single resource, and Log Analytics queries collected log data.',
      },
      {
        key: 'resource-health',
        question:
          'One particular virtual machine cannot be reached. The administrator wants to know whether that machine is healthy and whether the problem lies with the Azure platform or with something on the customer’s side. Which view answers this?',
        correct: 'Resource Health',
        wrong: ['Azure status', 'Azure Advisor', 'Cost analysis'],
        why: 'Resource Health zooms in on individual resources: it tells whether a specific resource is running normally or has a problem, and whether the cause is on Azure’s side or yours. Azure status is far too broad to mention one virtual machine, Azure Advisor recommends improvements, and cost analysis is about spending.',
      },
      {
        key: 'three-questions',
        difficulty: 4,
        question:
          'During an incident, three people each ask one of the questions in the list. Which assignment of views is correct?',
        code: plain(`A  "Is this a worldwide Azure problem, or is it only us?"
B  "Is there an incident or maintenance in the services and regions we use?"
C  "Is our database server srv-orders itself healthy right now?"`),
        correct: 'A Azure status, B Service Health, C Resource Health',
        wrong: [
          'A Service Health, B Azure status, C Resource Health',
          'A Azure status, B Resource Health, C Service Health',
          'A Resource Health, B Service Health, C Azure status',
        ],
        why: 'The three views narrow in scope. Azure status covers all services and regions, which answers the worldwide question. Service Health covers the services and regions your subscriptions use, including planned maintenance. Resource Health covers one resource, such as a single database server. The other assignments swap a wide view for a narrow question or the reverse.',
      },
    ],
  ),
  ...selectFamily(
    'azf-monitoring-service-health-content',
    3,
    'Service Health is about the platform under your resources, filtered to what you use.',
    [
      {
        key: 'what-it-shows',
        question: 'Which kinds of information does Service Health show for your subscriptions?',
        right: [
          'Outages of Azure services in the regions you use',
          'Planned maintenance that will affect your services',
        ],
        wrong: [
          'The processor load of each of your virtual machines',
          'Recommendations for lowering your monthly spending',
          'The page load times that your website visitors see',
        ],
        why: 'Service Health reports platform events relevant to you: service outages, planned maintenance and health advisories for the services and regions you use. The processor load of a virtual machine is a metric in Azure Monitor, cost recommendations come from Azure Advisor, and page load times are measured by Application Insights.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-monitoring-platform-or-yours',
    3,
    'Who owns the thing being watched: Microsoft’s platform, or your own resource and application?',
    [
      {
        key: 'own-vm-cpu',
        question:
          'A team wants to be notified when the processor of one of its own virtual machines stays above 90 percent. Which service is this a job for?',
        correct: 'Azure Monitor, with an alert on the metric',
        wrong: [
          'Service Health, with an alert on service issues',
          'Azure Advisor, with a Performance recommendation',
          'Azure status, with the regional status page',
        ],
        why: 'The processor load of your own virtual machine is a metric that Azure Monitor collects, and an Azure Monitor alert can notify you when it crosses a threshold. Service Health and Azure status report on the Azure platform, not on how busy your machine is, and Azure Advisor makes recommendations over time; it is not a notification about a live condition.',
      },
      {
        key: 'regional-incident',
        difficulty: 5,
        question:
          'Customers report errors from a web application that runs in one region. The Azure status page shows nothing unusual. The team needs to know whether Azure has an issue with the services its subscription uses in that region, and wants to be notified automatically about such issues in the future. Its own metrics and logs are already collected. What should the team use?',
        correct: 'Service Health, with a Service Health alert for its services and region',
        wrong: [
          'Azure status, with a bookmark to the page for the region',
          'Resource Health, with a check of each resource one by one',
          'Azure Monitor, with a metric alert on the web application',
        ],
        why: 'The question is about the platform, narrowed to what this subscription uses, plus automatic notification: that is Service Health with an alert. Azure status is the broad global view and does not notify the team about its own services. Resource Health answers for one resource at a time, not for a service in a region. A metric alert reports the application’s own symptoms, which are already known; it cannot say whether Azure has an incident.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-monitoring-monitor-purpose',
    1,
    'One platform gathers the measurements and records from everything you run. Which is it?',
    [
      {
        key: 'what-it-is',
        question: 'Which of the following describes Azure Monitor as a whole?',
        correct:
          'A platform that collects, analyzes and acts on data from resources and applications',
        wrong: [
          'A website that lists the current outages of Azure services worldwide',
          'A tool that estimates the monthly cost of resources not yet deployed',
          'A service that requires tags on resources when they are created',
        ],
        why: 'Azure Monitor gathers metrics and logs from applications, operating systems and resources, keeps them centrally, and makes them usable through dashboards, queries and alerts. A page listing worldwide outages is Azure status, estimating undeployed resources is the pricing calculator, and requiring tags is done with Azure Policy.',
      },
    ],
  ),
  ...selectFamily(
    'azf-monitoring-monitor-scope',
    3,
    'Think about what Azure Monitor takes in, and from where.',
    [
      {
        key: 'what-and-where',
        question: 'Which statements about Azure Monitor are correct?',
        right: [
          'It can collect data from on-premises and other clouds too',
          'It gathers both metrics and logs from what it monitors',
        ],
        wrong: [
          'It can collect data from Azure virtual machines only',
          'It sorts its findings into five recommendation categories',
          'It shows planned maintenance for the Azure platform',
        ],
        why: 'Azure Monitor works with Azure, on-premises and multicloud environments, and it gathers metrics and logs from applications, operating systems and network layers, not only from virtual machines. Five recommendation categories describe Azure Advisor, and planned maintenance of the platform is shown by Service Health.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-monitoring-log-analytics',
    2,
    'Collected data is only useful if you can ask it questions. Where are the questions written?',
    [
      {
        key: 'what-it-is',
        question: 'Within Azure Monitor, which description of Log Analytics is correct?',
        correct: 'The tool in the portal for writing and running queries on collected data',
        wrong: [
          'The feature that emails a team when a condition is met',
          'The feature that measures the usage of a web application',
          'The page that lists the health of all Azure regions',
        ],
        why: 'Log Analytics is where you query the data Azure Monitor has collected, from simple filters to analysis of trends. Notifying a team when a condition is met is done by Azure Monitor alerts, measuring a web application’s performance and usage is Application Insights, and the health of all regions is on the Azure status page.',
      },
      {
        key: 'find-errors',
        difficulty: 3,
        question:
          'After a failed release, an engineer wants to list every error record that twenty virtual machines wrote during the last hour and count the records per machine. The logs are already collected by Azure Monitor. What should the engineer use?',
        correct: 'Log Analytics, to run a query over the collected logs',
        wrong: [
          'Resource Health, to read the health history of each machine',
          'Azure Advisor, to read the Reliability recommendations',
          'Service Health, to read the incidents for the region',
        ],
        why: 'Filtering and counting log records is a query, and Log Analytics is the tool for querying data that Azure Monitor has collected. Resource Health reports whether each machine was available, not what it logged. Azure Advisor gives recommendations about configuration, and Service Health reports platform events; neither reads your log records.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-monitoring-alerts',
    3,
    'An alert watches collected data for a condition. Is the condition about a number, or about records?',
    [
      {
        key: 'what-they-do',
        difficulty: 2,
        question: 'Which of the following describes what Azure Monitor alerts do?',
        correct: 'Notify you when a condition that you defined on monitored data is met',
        wrong: [
          'Recommend changes that would make your resources cheaper to run',
          'Publish the planned maintenance schedule of the Azure platform',
          'Stop every resource in a subscription when a budget is reached',
        ],
        why: 'An Azure Monitor alert is based on a rule you create: when the monitored data meets the condition, the alert fires and the people or actions you chose are triggered. Recommendations come from Azure Advisor, planned maintenance is shown in Service Health, and budgets are a Cost Management feature that does not stop resources by default.',
      },
      {
        key: 'metric-or-log',
        question:
          'A team wants two alerts: one when a virtual machine’s processor load stays above 80 percent, and one when a particular error message appears in the logs of several resources. Which kinds of alert are these?',
        correct: 'The first is a metric alert, the second is a log alert',
        wrong: [
          'The first is a log alert, the second is a metric alert',
          'Both are metric alerts, because both involve a threshold',
          'Both are Service Health alerts, because both are about health',
        ],
        why: 'Azure Monitor alerts can be metric-based or log-based. Processor load is a numeric measurement over time, a metric, so a threshold on it is a metric alert. Looking for an error pattern in log records is a log alert. Service Health alerts are about events on the Azure platform, not about your own resources’ load or logs.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-monitoring-action-groups',
    4,
    'An alert has two halves: what to watch for, and what to do about it. Which half can be shared?',
    [
      {
        key: 'reuse-recipients',
        question:
          'A team has thirty alert rules, and it also wants Service Health alerts to reach the same on-call people. When the on-call list changes, it should be changed in one place. What makes this possible?',
        correct: 'One action group that all of the alerts refer to',
        wrong: [
          'One alert rule that contains all of the conditions',
          'One Log Analytics query that lists the on-call people',
          'One dashboard that every on-call person has pinned',
        ],
        why: 'An alert rule defines the condition; an action group defines who is notified and what happens. Action groups are reusable across Azure Monitor alerts and also across Service Health and Azure Advisor alerts, so one group can serve them all and be updated once. A single rule cannot hold unrelated conditions, a query notifies nobody, and a dashboard has to be looked at.',
      },
    ],
  ),
  ...selectFamily('azf-monitoring-alert-parts', 3, 'Separate the "when" from the "who and what".', [
    {
      key: 'rule-and-group',
      question: 'Which statements about the parts of an Azure Monitor alert are correct?',
      right: [
        'The alert rule specifies the condition to watch for',
        'The action group controls who gets notified',
      ],
      wrong: [
        'The action group specifies the condition to watch for',
        'The alert rule can only watch metrics, never logs',
        'The action group must be created again for each alert',
      ],
      why: 'An alert rule specifies the condition, and an action group controls who is notified and what happens next. Conditions can be metric-based or log-based, so rules are not limited to metrics. Action groups are reusable: many alerts can refer to the same one.',
    },
  ]),
  ...scenarioFamily(
    'azf-monitoring-app-insights',
    2,
    'One feature of Azure Monitor looks at an application from the inside: its requests, its users, its failures.',
    [
      {
        key: 'what-it-is',
        question: 'Which of the following is Application Insights used for in Azure Monitor?',
        correct: 'Monitoring the performance and usage of web applications',
        wrong: [
          'Monitoring the health of the Azure platform in every region',
          'Recommending cheaper configurations for existing resources',
          'Requiring that deployed resources follow company standards',
        ],
        why: 'Application Insights is the Azure Monitor feature for applications: it tracks how a web application performs and how it is used, for example request rates, response times and failures. The health of the platform is reported by Azure status and Service Health, cost recommendations come from Azure Advisor, and enforcing standards is the job of Azure Policy.',
      },
      {
        key: 'slow-dependency',
        difficulty: 5,
        question:
          'A web application has become slow. Resource Health shows its servers as available, Service Health shows no incident, and processor and memory metrics look normal. The application sends no telemetry of its own yet. The team needs to collect how long each request takes and how long the calls to the application’s database and to an outside payment service take. What should it enable?',
        correct: 'Application Insights, which collects request and dependency call performance',
        wrong: [
          'Log Analytics, which queries the data that has already been collected',
          'Azure Advisor, which recommends a larger size for the servers',
          'A Resource Health alert, which reports when a server is unavailable',
        ],
        why: 'The platform and the servers are healthy, so the answer lies inside the application. Application Insights collects request rates, response times, failures and the performance of dependency calls such as a database or an outside service. Log Analytics is where collected data is queried, but with no application telemetry there is nothing about requests to query yet. Advisor’s recommendations and Resource Health alerts concern the servers, which are not the problem.',
      },
    ],
  ),
  ...selectFamily(
    'azf-monitoring-app-insights-data',
    3,
    'Which of these are measurements of an application and its users, and which belong to the platform or the bill?',
    [
      {
        key: 'what-it-tracks',
        question: 'Which kinds of data can Application Insights collect?',
        right: [
          'Request rates, response times and failure rates',
          'Page load times, user counts and session trends',
        ],
        wrong: [
          'Planned maintenance dates for Azure regions',
          'Recommendations for reducing monthly cost',
          'Outages of Azure services around the world',
        ],
        why: 'Application Insights monitors an application: its requests, response times and failures, its dependency calls, and how users experience and use it, such as page load times, user counts and sessions. Planned maintenance is shown by Service Health, cost recommendations come from Azure Advisor, and worldwide outages are on the Azure status page.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-monitoring-app-insights-setup',
    4,
    'Application Insights has to get its data from somewhere. What are the ways in, and what if no real user is there to produce data?',
    [
      {
        key: 'no-code-change',
        question:
          'A company wants Application Insights to monitor a web application that it bought from a supplier. The company is not able to change the application’s source code. Is monitoring still possible?',
        correct: 'Yes, by enabling the Application Insights agent, which needs no code change',
        wrong: [
          'No, because the Application Insights SDK must be added to the code',
          'Yes, by adding a cost center tag that Application Insights reads',
          'No, because only applications written by Microsoft are supported',
        ],
        why: 'Application Insights can be set up in two ways: by adding an SDK to the application’s code, or by enabling the Application Insights agent, which works without code changes. The second way suits an application whose code cannot be modified. A tag is only a label and collects nothing, and Application Insights is meant for your own web applications.',
      },
      {
        key: 'quiet-hours',
        question:
          'A booking site has almost no visitors at night. The owners want to know within minutes if the site stops responding, even when no customer is using it. Which Application Insights capability addresses this?',
        correct: 'An availability test, which sends synthetic requests to the site',
        wrong: [
          'A user count chart, which shows how many visitors are active',
          'A page load report, which shows how fast pages open for visitors',
          'A failure rate chart, which shows the share of failed visitor requests',
        ],
        why: 'An availability test sends synthetic requests to the application at intervals, so you learn that it is responding, or not, even when there is no real traffic. The user count, page load times and failure rate are all derived from real visitors’ requests; with nobody visiting at night they would stay empty and say nothing about whether the site is up.',
      },
      {
        key: 'runs-elsewhere',
        difficulty: 3,
        question:
          'A web application runs on servers in a company’s own datacenter, not in Azure. Can Application Insights monitor it?',
        correct: 'Yes, it monitors web applications in Azure, on-premises or in another cloud',
        wrong: [
          'No, it monitors only applications hosted in Azure App Service',
          'Yes, but only after the servers have been migrated into Azure',
          'No, on-premises applications can only use Resource Health',
        ],
        why: 'Application Insights monitors web applications wherever they run: in Azure, on-premises or in another cloud. It is not limited to one Azure hosting service, and nothing has to be migrated first. Resource Health reports on Azure resources and has nothing to say about an application in the company’s own datacenter.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-monitoring-tool-choice',
    5,
    'For each need decide first whose it is about: the platform, your resources, your application, or advice.',
    [
      {
        key: 'four-needs',
        question:
          'An operations lead writes down the four needs in the list and wants one tool for each. Which assignment is correct?',
        code: plain(`1  Be told ahead of time when Azure plans maintenance in our region
2  Be emailed when free disk space on our file server drops below 10 percent
3  See how many users our web shop has and how fast its pages load
4  Get suggestions for making our deployed resources more secure`),
        correct: '1 Service Health, 2 Azure Monitor alert, 3 Application Insights, 4 Azure Advisor',
        wrong: [
          '1 Azure Advisor, 2 Azure Monitor alert, 3 Application Insights, 4 Service Health',
          '1 Service Health, 2 Application Insights, 3 Log Analytics, 4 Azure Advisor',
          '1 Resource Health, 2 Azure Monitor alert, 3 Azure Advisor, 4 Application Insights',
        ],
        why: 'Planned maintenance is a platform event for the regions you use: Service Health. Free disk space on your own server is a metric, and a threshold on it is an Azure Monitor alert. Users and page load times are application usage and performance: Application Insights. Security suggestions for deployed resources are Azure Advisor recommendations. Each wrong assignment gives a platform question to an advice tool, or an application question to a tool that only queries or only advises.',
      },
    ],
  ),
  ...selectFamily(
    'azf-monitoring-monitor-or-not',
    4,
    'Azure Monitor works on data from your own resources and applications. Which needs are about that data?',
    [
      {
        key: 'needs-for-monitor',
        question:
          'A team lists five needs. Which of them are met by Azure Monitor and its features, and not by Azure Advisor or Azure Service Health?',
        right: [
          'Querying last week’s log records from forty servers',
          'Being notified when a web application’s failure rate rises',
        ],
        wrong: [
          'Learning that an Azure service has an outage in a region',
          'Receiving a list of ways to improve reliability',
          'Checking the worldwide health of every Azure service',
        ],
        why: 'Querying collected logs is Log Analytics, and a notification about an application’s failure rate is an Azure Monitor alert on data from Application Insights; both are Azure Monitor working on your own data. An outage of an Azure service in a region is reported by Service Health, reliability improvements are Azure Advisor recommendations, and worldwide health is the Azure status page.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const managementMonitoringQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'azf-cost-management': costManagement,
  'azf-management-tools': managementTools,
  'azf-monitoring': monitoring,
};
