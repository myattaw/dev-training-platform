import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Azure architecture and services (AZ-900 skill area "Describe Azure
 * architecture and services"): core architectural components, compute,
 * networking and storage. Recognition and choice only: nothing here
 * configures or troubleshoots.
 */

const coreArchitecture: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-core-architecture-regions',
    1,
    'A region is about geography: where on the map the datacenters are, and how far that is from the people who use the application.',
    [
      {
        key: 'what-a-region-is',
        question: 'Which statement correctly describes what an Azure region is?',
        correct: 'A geographic area with one or more datacenters joined by a low-latency network',
        wrong: [
          'A single building that houses servers with its own power and cooling',
          'A logical container that holds the related resources of one application',
          'A billing unit that produces its own invoice at the end of each month',
        ],
        why: 'A region is a geographic area, such as one in Japan or one in France, made up of one or more datacenters connected by a fast network. A single building is a datacenter, a container for related resources is a resource group, and the unit that is invoiced is a subscription. Those are different levels of the Azure layout.',
      },
      {
        key: 'close-to-users',
        difficulty: 2,
        question:
          'A travel agency in Japan runs its booking site in a region in the United States, and customers in Tokyo complain that pages respond slowly. Which change addresses the cause most directly?',
        correct: 'Deploy the site in a region close to its customers',
        wrong: [
          'Move the site into a different resource group',
          'Create a second subscription for the site',
          'Place the site under a new management group',
        ],
        why: 'The delay comes from distance: every request travels across the Pacific and back. Running the site in a region near the customers shortens that path and lowers latency. Resource groups, subscriptions and management groups organize, bill and govern resources; changing them does not move anything physically closer to Tokyo.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-core-architecture-region-pairs',
    3,
    'A pair is an association between two regions that Microsoft makes. Ask what Azure does with that association, and what it leaves to the customer.',
    [
      {
        key: 'what-a-pair-is',
        difficulty: 2,
        question: 'Which statement correctly describes an Azure region pair?',
        correct: 'Two regions that Microsoft associates, usually within the same geography',
        wrong: [
          'Two availability zones of one region that share a single power supply',
          'Two regions that a customer links by peering their virtual networks',
          'Two datacenters in one availability zone that back each other up',
        ],
        why: 'Microsoft associates some regions with another region, usually in the same geography, and some services use that pair for geo-replication and disaster recovery. A pair is made of whole regions, not zones or datacenters, and it is defined by Microsoft; connecting two networks yourself is peering, which is unrelated.',
      },
      {
        key: 'staggered-updates',
        question:
          'A logistics company runs its tracking system in both regions of a region pair. Which benefit does the pairing itself give this design?',
        correct:
          'Planned platform updates are staggered so the two regions are not updated together',
        wrong: [
          'All resources are copied to the other region automatically at no charge',
          'Users are redirected to the other region automatically in any outage',
          'The two regions are billed as a single region on the monthly invoice',
        ],
        why: 'Azure staggers planned system updates across the regions of a pair, so a faulty update cannot hit both at once, and after a very wide outage one region of each pair is prioritized for recovery. Pairing does not copy resources, redirect users or change billing; replication and failover are things the customer designs with the services it uses.',
      },
      {
        key: 'pairing-is-not-failover',
        difficulty: 4,
        question:
          'A startup deploys one virtual machine in a region that has a pair and tells its investors that, because of the pair, the application will keep running if the region fails. Which statement is accurate?',
        correct:
          'A pair adds no failover by itself; the startup must deploy and plan in a second region',
        wrong: [
          'Azure copies each virtual machine to the paired region within one day',
          'Azure fails all resources over once a regional outage lasts an hour',
          'A pair guarantees the application stays available in a regional outage',
        ],
        why: 'Deploying into a paired region does not make a resource more resilient. Nothing is replicated or failed over unless the customer chooses services and designs that do it, for example a second deployment in another region. The claims about automatic copies, timed failover and guarantees describe things Azure does not do for an ordinary virtual machine.',
      },
    ],
  ),
  ...selectFamily(
    'azf-core-architecture-pair-facts',
    4,
    'Check each statement against two questions: who decides the pairing, and does every region have one?',
    [
      {
        key: 'pairs-and-nonpaired',
        question: 'Which statements about Azure region pairs are correct?',
        right: [
          'Microsoft defines the pairs; a customer cannot choose its own pair',
          'Some regions have no pair and rely on availability zones for redundancy',
        ],
        wrong: [
          'Every region is paired with a region on a different continent',
          'The two regions of a pair always share the same datacenters',
          'A pair must be switched on in a subscription before it can be used',
        ],
        why: 'Pairs are fixed by Microsoft, and many newer regions are not paired at all: they use availability zones as their main form of redundancy. Paired regions are usually in the same geography, not on another continent, and they are separate regions with separate datacenters. There is nothing to switch on in a subscription.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-core-architecture-sovereign-regions',
    2,
    'Ask whether the requirement is only about where data is stored, or about a separate, isolated instance of Azure for a particular government or country.',
    [
      {
        key: 'what-sovereign-means',
        difficulty: 1,
        question: 'Which statement correctly describes a sovereign region in Azure?',
        correct: 'An instance of Azure isolated from the main one, for compliance or legal needs',
        wrong: [
          'Any region that contains three or more availability zones',
          'A region that is paired with a region in another country',
          'A region in which only a single customer may deploy resources',
        ],
        why: 'Sovereign regions are instances of Azure that are isolated from the main, public instance to meet compliance or legal requirements, such as those of a government. The number of zones and the pairing have nothing to do with it, and a sovereign region still serves many eligible customers, not just one.',
      },
      {
        key: 'us-agency',
        question:
          'A United States federal agency must run its workloads in an isolated instance of Azure built for US government customers and their partners. Which offering is meant for this?',
        correct: 'Azure Government',
        wrong: [
          'A region pair inside the United States',
          'An availability zone reserved for the agency',
          'Azure operated by 21Vianet',
        ],
        why: 'Azure Government is the sovereign instance of Azure for US government agencies and their partners. A region pair in the United States is still part of public Azure, availability zones are not reserved for individual customers, and Azure operated by 21Vianet is the separate instance of Azure in China.',
      },
      {
        key: 'residency-is-not-sovereignty',
        difficulty: 3,
        question:
          'A furniture retailer in Germany has one requirement for a new customer database: the data must be stored in Germany. It is an ordinary commercial company. Which choice fits?',
        correct: 'A public Azure region located in Germany',
        wrong: [
          'Azure Government, because it is isolated',
          'Azure operated by 21Vianet, because it is isolated',
          'A region pair that spans two continents',
        ],
        why: 'Keeping data in a country is a data residency requirement, and choosing a public region in that country meets it. Sovereign instances exist for specific governments and markets: Azure Government is for US government customers and Azure operated by 21Vianet is in China. A pair spanning continents would move data out of Germany.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-core-architecture-availability-zones',
    3,
    'Name the failure to survive: a rack, a whole datacenter, or a whole region. Zones are the answer to exactly one of these.',
    [
      {
        key: 'what-a-zone-is',
        difficulty: 1,
        question: 'Which statement correctly describes the availability zones of an Azure region?',
        correct:
          'Separate locations in one region, each with its own power, cooling and networking',
        wrong: [
          'Separate regions on different continents that copy data to one another',
          'Groups of racks inside one datacenter that share a single power source',
          'Logical containers that hold the resources of a single application',
        ],
        why: 'Availability zones are physically separate sets of datacenters within one region, each with independent power, cooling and networking, close enough for fast connections and far enough apart to fail independently. Regions on different continents are simply different regions, racks sharing power describe a fault domain, and a logical container is a resource group.',
      },
      {
        key: 'survive-a-datacenter',
        question:
          'A clinic runs its appointment system on two virtual machines in one region. The system must keep running if an entire datacenter in that region loses power. Where should the two machines be placed?',
        correct: 'In two different availability zones',
        wrong: [
          'In two different resource groups',
          'In two different subscriptions',
          'In two different management groups',
        ],
        why: 'Availability zones are separate datacenters with independent power, so machines in different zones do not go down together when one datacenter fails. Resource groups, subscriptions and management groups are logical ways to organize, bill and govern; two machines in different groups or subscriptions can still sit in the same building.',
      },
      {
        key: 'zones-inside-one-country',
        difficulty: 4,
        question:
          'A hospital must keep a patient portal running if one datacenter fails, and the law forbids storing the data outside the country. Azure has one region in that country, and it offers availability zones. Which design meets both requirements?',
        correct: 'Spread the portal across availability zones of that region',
        wrong: [
          'Run a second copy in a region of a neighboring country',
          'Run the portal in one zone and rely on a region pair',
          'Move the portal to a sovereign region on another continent',
        ],
        why: 'Zones give datacenter-level resilience without leaving the region, so the data stays in the country. A copy in a neighboring country or on another continent breaks the legal requirement. A single zone is a single point of failure, and a region pair does not fail anything over by itself.',
      },
    ],
  ),
  ...selectFamily(
    'azf-core-architecture-zone-facts',
    3,
    'Zones live inside a region. Decide for each statement whether it describes something inside one region or something bigger.',
    [
      {
        key: 'zone-statements',
        question: 'Which statements about availability zones are correct?',
        right: [
          'A region that supports zones has at least three of them',
          'Each zone has its own power, cooling and networking',
        ],
        wrong: [
          'Every Azure region offers availability zones',
          'The zones of one region are located in different countries',
          'Using several zones protects against the loss of the whole region',
        ],
        why: 'Regions that support availability zones have three or more, and each zone is independent in power, cooling and networking. Not every region offers zones. All zones of a region are within that region, so they share its geography, and an event that takes out the entire region takes out all of its zones.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-core-architecture-datacenters',
    3,
    'Separate the physical building from the choices Azure exposes. What does a customer actually pick when creating a resource?',
    [
      {
        key: 'what-a-datacenter-is',
        difficulty: 1,
        question: 'Which statement correctly describes what an Azure datacenter is?',
        correct: 'A physical facility of server racks with dedicated power, cooling and networking',
        wrong: [
          'A logical group of subscriptions that share the same policies',
          'A geographic area that contains several availability zones',
          'A software service that deploys resources from a template file',
        ],
        why: 'A datacenter is the physical building: racks of servers with their own power, cooling and network infrastructure. A group of subscriptions is a management group, a geographic area containing zones is a region, and deploying from templates is a job for a management service, not a building.',
      },
      {
        key: 'what-the-customer-chooses',
        question:
          'An engineer who has always worked with rented server rooms asks to place a new database "in building 4 of the campus". What does Azure let a customer choose when creating a resource?',
        correct: 'The region, and where offered a zone, but not a particular building',
        wrong: [
          'Any individual datacenter, selected from a list of addresses',
          'Only the continent; Azure then picks a region within it',
          'Nothing about location; Azure decides it for every resource',
        ],
        why: 'Customers do not work with individual datacenters. They choose a region, and in regions with availability zones they can often choose a zone or spread across zones. Azure decides which building and which servers are used. The location is not hidden entirely either: choosing the region is the customer’s decision.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-core-architecture-resource-groups',
    2,
    'A resource group is a container for things that are managed together. Think about what the container does and does not constrain.',
    [
      {
        key: 'managed-together',
        question:
          'A team builds a recipe website made of a web app, a database and a storage account. The three should be deployed, managed and one day deleted together. Which construct is meant for this?',
        correct: 'A resource group',
        wrong: ['A subscription', 'A management group', 'An availability zone'],
        why: 'A resource group is a logical container for resources that share a lifecycle, so the three parts can be managed and removed as a unit. A subscription is a billing and access boundary that holds many groups, a management group organizes subscriptions, and an availability zone is a physical location, not a container.',
      },
      {
        key: 'group-location',
        difficulty: 4,
        question:
          'A resource group was created with West Europe as its location. The team now wants to add a storage account located in East US to that group, because it belongs to the same application. Is that possible?',
        correct: 'Yes: resources in a group may be in regions other than the group’s location',
        wrong: [
          'No: every resource must be in the same region as its resource group',
          'Only after the resource group itself has been moved to East US',
          'Only if West Europe and East US form a region pair',
        ],
        why: 'A resource group’s location is where the information about the group is stored; it does not restrict where the resources in it run. One group can therefore hold resources from several regions, grouped because they belong together. Region pairs play no part in group membership.',
      },
    ],
  ),
  ...selectFamily(
    'azf-core-architecture-resource-group-rules',
    3,
    'Test each statement against the idea of one simple, flat container inside one subscription.',
    [
      {
        key: 'group-rules',
        question: 'Which statements about resources and resource groups are correct?',
        right: [
          'A resource belongs to exactly one resource group at a time',
          'A resource group cannot contain another resource group',
          'Deleting a resource group deletes the resources in it',
        ],
        wrong: [
          'A resource group can stretch across several subscriptions',
          'A resource must be in the same region as its resource group',
          'A resource can be created without any resource group',
        ],
        why: 'Every resource is in exactly one resource group, groups are flat (no nesting), and deleting a group removes everything inside it. A group lives in a single subscription, its resources can be in any region, and a resource cannot exist outside a group, which is why a group is created first.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-core-architecture-subscriptions',
    2,
    'Which level of Azure receives the bill and marks the edge of who may manage what?',
    [
      {
        key: 'separate-invoices',
        question:
          'A publishing company wants the Azure costs of its magazine division and its book division to arrive as two separate invoices. Which construct provides that separation?',
        correct: 'A separate subscription for each division',
        wrong: [
          'A separate availability zone for each division',
          'A separate region pair for each division',
          'A separate virtual network for each division',
        ],
        why: 'A subscription is a billing boundary: Azure produces billing reports and invoices per subscription. Zones and region pairs are about where resources run, and a virtual network is a networking resource. None of those produces an invoice of its own.',
      },
    ],
  ),
  ...selectFamily(
    'azf-core-architecture-subscription-reasons',
    2,
    'A subscription draws two boundaries: one around costs and one around access. Which options need such a boundary?',
    [
      {
        key: 'why-another-subscription',
        question:
          'Which are common reasons for an organization to create an additional Azure subscription?',
        right: [
          'To receive a separate invoice for a department',
          'To keep development apart from production',
        ],
        wrong: [
          'To place resources in a second region',
          'To use a second availability zone',
          'To add a second resource group',
        ],
        why: 'Subscriptions are billing and access boundaries, so they are used to bill departments separately and to isolate environments such as development and production. One subscription can already hold resources in many regions and zones and many resource groups, so none of those needs another subscription.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-core-architecture-management-groups',
    3,
    'Management groups sit above subscriptions. What can be done once at that level instead of many times below it?',
    [
      {
        key: 'many-subscriptions',
        question:
          'A university has forty subscriptions, one per faculty and project, and wants to apply the same governance rule to all of them in a single step. Which construct makes that possible?',
        correct: 'A management group containing the subscriptions',
        wrong: [
          'A resource group containing the subscriptions',
          'A region pair containing the subscriptions',
          'A subscription containing the other subscriptions',
        ],
        why: 'Management groups are containers for subscriptions. A rule or an access assignment made on a management group is inherited by every subscription in it. Resource groups hold resources, not subscriptions; region pairs are physical; and subscriptions cannot be nested inside each other.',
      },
      {
        key: 'nested-groups',
        difficulty: 4,
        question:
          'A manufacturer wants one rule for all of its subscriptions and an additional, stricter rule for the production subscriptions only. Which structure achieves this with the fewest assignments?',
        correct: 'A production management group nested under a top-level one, each with its rule',
        wrong: [
          'Each production subscription placed in two management groups at once',
          'One resource group that spans all of the production subscriptions',
          'The stricter rule assigned to an availability zone used by production',
        ],
        why: 'Management groups can be nested, and what is assigned to a group flows down to everything beneath it. The general rule goes on the top-level group and the stricter one on the nested production group. A subscription has only one parent, a resource group cannot span subscriptions, and zones are not a level of governance.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-core-architecture-hierarchy',
    3,
    'Picture the four levels as nested boxes. Settings made on a box apply to everything inside it.',
    [
      {
        key: 'order-of-levels',
        difficulty: 2,
        question: 'Which list orders the levels of Azure organization from broadest to narrowest?',
        correct: 'Management group, subscription, resource group, resource',
        wrong: [
          'Subscription, management group, resource group, resource',
          'Management group, resource group, subscription, resource',
          'Resource group, subscription, management group, resource',
        ],
        why: 'Management groups contain subscriptions, subscriptions contain resource groups, and resource groups contain resources. The other orders put a container inside something it actually contains: a subscription cannot hold a management group, and a resource group cannot hold a subscription.',
      },
      {
        key: 'new-subscription-inherits',
        question:
          'A rule that allows resources only in two approved regions is assigned to a management group. A month later a new subscription is created under that management group. Does the rule apply to it?',
        correct: 'Yes: the new subscription and everything in it inherit the rule',
        wrong: [
          'No: the rule covers only subscriptions that existed when it was assigned',
          'No: rules on management groups reach resource groups but not subscriptions',
          'Only after the rule is assigned a second time on the new subscription',
        ],
        why: 'Settings assigned at a level of the hierarchy are inherited by everything below it, including things added later. That is the point of assigning at a management group: new subscriptions are covered automatically. Inheritance is not frozen at assignment time and it does not skip the subscription level.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-core-architecture-choosing-a-level',
    5,
    'List what must be covered and what must stay outside. The right level is the lowest box that still contains everything that must be covered, including things added later.',
    [
      {
        key: 'contractor-scope',
        question:
          'A company has a management group `Corp` holding the subscriptions `Sales`, `HR` and `Platform`. The `HR` subscription has two resource groups, `payroll` and `recruiting`. A contractor must manage every resource of the payroll application, including resources added to it later, must have no access to recruiting, and the company wants as few access assignments as possible. Where should access be granted?',
        correct: 'On the `payroll` resource group',
        wrong: [
          'On each resource that is in the `payroll` group today',
          'On the `HR` subscription',
          'On the `Corp` management group',
        ],
        why: 'Access granted on the `payroll` resource group is inherited by every resource in it, now and later, with one assignment, and it does not reach `recruiting`. Granting it on each current resource takes many assignments and misses future resources. The `HR` subscription would include `recruiting`, and `Corp` would include all three subscriptions.',
      },
      {
        key: 'regional-rule',
        question:
          'A group of companies keeps all subscriptions directly under its root management group. A rule that restricts deployments to European regions must apply to every current and future subscription of the European subsidiaries, must not apply to the US subsidiary, and each subsidiary must keep its own invoice. Which approach meets all three conditions?',
        correct:
          'Add a Europe management group, move those subscriptions into it, assign the rule there',
        wrong: [
          'Assign the rule on the root management group that holds every subscription',
          'Assign the rule separately on each of the existing European subscriptions',
          'Merge the European subscriptions into one subscription and assign the rule on it',
        ],
        why: 'A Europe management group covers exactly the European subscriptions, and any subscription placed in it later inherits the rule, while each subscription is still invoiced separately. The root group would also restrict the US subsidiary. Per-subscription assignments miss future subscriptions. Merging subscriptions removes the separate invoices.',
      },
    ],
  ),
  ...selectFamily(
    'azf-core-architecture-hierarchy-facts',
    4,
    'For each statement ask: which box is inside which, and can a box have two parents?',
    [
      {
        key: 'containment',
        question: 'Which statements about the Azure organizational hierarchy are correct?',
        right: [
          'A subscription can contain many resource groups',
          'A management group can contain subscriptions and other management groups',
        ],
        wrong: [
          'A resource group can contain several subscriptions',
          'A resource can belong to two resource groups at once',
          'A subscription can sit under two management groups at once',
        ],
        why: 'The hierarchy is a tree. Management groups hold subscriptions and other management groups, and a subscription holds many resource groups. Each item has exactly one parent: a resource is in one resource group, and a subscription is under one management group. A resource group never contains a subscription.',
      },
    ],
  ),
  ...selectFamily(
    'azf-core-architecture-resilience-plan',
    5,
    'There are two different failures in the stem. Match each one to the part of the physical layout that is built to survive it, and check the residency condition last.',
    [
      {
        key: 'zone-and-region',
        question:
          'An online pharmacy runs in a region that offers availability zones and has a paired region in the same geography. Customers must not notice the failure of a single datacenter, the pharmacy must be able to recover if the entire region is lost, and its data must stay within the geography. Which measures together meet these requirements?',
        right: [
          'Run the application across availability zones in its region',
          'Keep a recovery copy in the paired region of the same geography',
        ],
        wrong: [
          'Keep a recovery copy in a region of another geography',
          'Run the application in a single zone of its region',
          'Split the application across two resource groups',
          'Split the application across two subscriptions',
        ],
        why: 'Zones handle the loss of a datacenter while the application keeps running, and a copy in a second region handles the loss of the whole region; using the pair in the same geography keeps the data inside the residency boundary. A region in another geography breaks residency, one zone is a single point of failure, and resource groups and subscriptions are logical, not physical, separation.',
      },
    ],
  ),
];

const compute: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-compute-compute-types',
    1,
    'Compare what each option hands over: a whole computer with an operating system, a packaged application, or a single piece of code that waits for an event.',
    [
      {
        key: 'whole-machine',
        question:
          'Which Azure compute option gives a customer a complete virtualized computer, including an operating system that the customer manages?',
        correct: 'Azure Virtual Machines',
        wrong: ['Azure Functions', 'Azure Container Instances', 'Azure App Service'],
        why: 'A virtual machine is a full computer in software: virtual processors, memory, disks and an operating system that the customer installs software on and patches. Functions run individual pieces of code, Container Instances run packaged applications without exposing a machine, and App Service hosts web applications on a managed platform.',
      },
      {
        key: 'what-a-container-holds',
        question: 'Which statement correctly describes what a container packages and runs on?',
        correct: 'An application with its dependencies, sharing the kernel of the host system',
        wrong: [
          'A complete guest operating system with its own virtual hardware',
          'A single function that runs only when a specific event occurs',
          'A Windows desktop session that is streamed to a remote user',
        ],
        why: 'A container bundles an application with the libraries and settings it needs and runs as an isolated process on a host, sharing the host’s operating system kernel. A full guest operating system on virtual hardware is a virtual machine, a single event-driven function is the serverless functions model, and a streamed desktop is desktop virtualization.',
      },
      {
        key: 'code-on-events',
        question:
          'Which Azure service runs a small piece of code in response to an event, such as an incoming web request or a timer, without the customer managing any servers?',
        correct: 'Azure Functions',
        wrong: [
          'Azure Virtual Machines',
          'Azure Virtual Desktop',
          'Azure Virtual Machine Scale Sets',
        ],
        why: 'Azure Functions is the event-driven, serverless compute service: the customer supplies code and a trigger, and Azure runs and scales it. Virtual machines and scale sets are servers the customer manages, and Azure Virtual Desktop delivers Windows desktops and applications to users.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-compute-choosing-a-compute-type',
    2,
    'Look for the deciding word in the requirement: control over the operating system, portability of a packaged application, or work that happens only now and then.',
    [
      {
        key: 'custom-operating-system',
        question:
          'A laboratory runs analysis software that needs a specific operating system version, custom device drivers and full administrator access. Which compute type fits?',
        correct: 'A virtual machine',
        wrong: ['A function', 'A managed web app platform', 'A serverless container platform'],
        why: 'Only a virtual machine gives full control of the operating system, including its version, drivers and administrator rights. Functions, managed web app platforms and serverless container platforms deliberately hide the operating system so that the customer has less to manage, which rules out custom drivers.',
      },
      {
        key: 'occasional-short-task',
        question:
          'A charity needs code that creates a thumbnail each time a photo is uploaded. This happens a few dozen times a day, each run takes a second or two, and the charity wants to pay only while the code runs. Which compute type fits?',
        correct: 'A function',
        wrong: ['A virtual machine', 'A scale set of virtual machines', 'A virtual desktop'],
        why: 'Short code that reacts to an event and is idle most of the day is the textbook case for functions: Azure runs the code when the upload happens and, on a consumption plan, charges for executions rather than for waiting. A virtual machine or scale set would be running, and billed, all day. A virtual desktop is for people, not for background code.',
      },
      {
        key: 'same-everywhere',
        difficulty: 3,
        question:
          'Developers build an inventory service together with the exact library versions it needs. It must behave identically on a laptop, on a test server and in Azure, and new copies must start within seconds. Which compute type is designed for this?',
        correct: 'Containers',
        wrong: [
          'Virtual machines, one for each copy',
          'An availability set of virtual machines',
          'Virtual desktops, one for each copy',
        ],
        why: 'A container image carries the application and its dependencies, so the same image runs the same way anywhere a container host exists, and it starts quickly because no operating system has to boot. A virtual machine per copy works but boots a whole operating system each time. Availability sets and virtual desktops do not package applications.',
      },
      {
        key: 'always-busy-with-kernel-needs',
        difficulty: 4,
        question:
          'A simulation engine runs at full load around the clock and depends on a kernel module that the team compiles itself. To save money, a manager suggests rewriting it as functions. Which assessment is sound?',
        correct: 'Keep it on virtual machines: it is always busy and needs control of the kernel',
        wrong: [
          'Move it to functions: they are the cheapest choice for any workload',
          'Move it to functions: they allow custom kernel modules to be installed',
          'Keep it on virtual machines: functions cannot run for more than a second',
        ],
        why: 'Functions pay off for short, occasional, event-driven work, and they hide the operating system. A workload that never idles gains nothing from paying per execution, and a custom kernel module requires a machine the team controls. The stated one-second limit is not the reason; the reasons are the constant load and the operating system access.',
      },
    ],
  ),
  ...selectFamily(
    'azf-compute-containers-and-vms',
    3,
    'The difference is where the operating system sits: inside each unit, or underneath all of them.',
    [
      {
        key: 'container-statements',
        question: 'Which statements correctly compare containers with virtual machines?',
        right: [
          'A container shares the operating system kernel of its host',
          'A container usually starts faster than a virtual machine',
        ],
        wrong: [
          'A container includes a full guest operating system of its own',
          'A virtual machine shares its kernel with the other virtual machines',
          'A container needs a dedicated physical server of its own',
        ],
        why: 'Containers virtualize the operating system: they share the host’s kernel, which makes them small and quick to start. Virtual machines virtualize hardware, so each one carries and boots its own full operating system and kernel. Many containers can run side by side on one host; none needs a physical server to itself.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-compute-scale-sets',
    2,
    'The requirement is about the number of identical machines changing by itself. Which option manages a group rather than a single machine?',
    [
      {
        key: 'traffic-follows-the-day',
        question:
          'An online florist runs its shop on identical virtual machines. It needs more of them in the days before Valentine’s Day and fewer at night, added and removed automatically. Which option provides this?',
        correct: 'Azure Virtual Machine Scale Sets',
        wrong: ['An availability set', 'Azure Virtual Desktop', 'A single larger virtual machine'],
        why: 'A scale set manages a group of load-balanced virtual machines and can increase or decrease their number automatically, on demand or on a schedule. An availability set spreads a fixed set of machines to reduce shared failures but never adds machines. Azure Virtual Desktop delivers desktops, and one bigger machine neither shrinks at night nor survives its own failure.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-compute-availability-sets',
    3,
    'An availability set spreads machines along two axes. One axis is about hardware that breaks, the other about maintenance that Azure plans.',
    [
      {
        key: 'rack-failure',
        question:
          'Three virtual machines in an availability set run a payroll application. Which feature of the set keeps a failed power supply or network switch from stopping all three?',
        correct: 'Fault domains',
        wrong: ['Update domains', 'Region pairs', 'Management groups'],
        why: 'A fault domain is a group of machines that share a power source and a network switch. An availability set places its machines in different fault domains, so one hardware failure affects only some of them. Update domains concern planned maintenance, region pairs concern whole regions, and management groups are for governance.',
      },
      {
        key: 'planned-maintenance',
        difficulty: 4,
        question:
          'Azure occasionally restarts the physical hosts under virtual machines for planned maintenance. A team’s machines are in one availability set, and the team wants to know why they are never all restarted in the same moment. Which feature explains it?',
        correct: 'Update domains: only one is restarted at a time',
        wrong: [
          'Fault domains: each has a separate power source',
          'Availability zones: each is a separate datacenter',
          'Scale sets: machines are added during maintenance',
        ],
        why: 'Update domains are groups of machines and hosts that can be restarted together, and Azure works through one update domain at a time during planned maintenance. Fault domains separate power and network hardware, which protects against failures rather than maintenance. An availability set is not spread over zones, and it does not add machines.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-compute-resilience-options',
    4,
    'Write down each requirement, then tick off which option covers it: a failed rack, a failed datacenter, a changing number of machines.',
    [
      {
        key: 'two-machines-one-datacenter-lost',
        question:
          'A notary office runs a document service on exactly two virtual machines in a region that offers availability zones. The service must survive the loss of an entire datacenter, and the number of machines never changes. Which placement meets the requirement?',
        correct: 'One machine in each of two availability zones',
        wrong: [
          'Both machines in one availability set',
          'Both machines in one zone, in two subnets',
          'Both machines in one zone, on larger sizes',
        ],
        why: 'Only separate availability zones put the machines in separate datacenters. An availability set protects against a failed rack or a maintenance restart, but its machines can still be hit by a datacenter-level failure. Different subnets and larger sizes change networking and capacity, not where the machines physically are.',
      },
      {
        key: 'ticket-sale',
        difficulty: 5,
        question:
          'A concert ticket seller sees traffic rise twentyfold within minutes when a sale opens and fall back an hour later. Identical virtual machines must be added and removed automatically, and the shop must stay up if a whole datacenter fails. The region offers availability zones. Which option meets all of this?',
        correct: 'A Virtual Machine Scale Set that spans availability zones',
        wrong: [
          'A Virtual Machine Scale Set placed in a single zone',
          'An availability set sized for the highest expected traffic',
          'Machines created by hand in each availability zone',
        ],
        why: 'A scale set changes the number of machines automatically, and spreading it over zones keeps machines running when one datacenter is lost. A scale set in one zone scales but fails with that datacenter. An availability set neither scales nor leaves one datacenter. Hand-made machines in several zones survive a datacenter failure but cannot follow a twentyfold jump within minutes.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-compute-virtual-desktop',
    2,
    'Here the thing being delivered is a Windows desktop for a person, not a server for an application.',
    [
      {
        key: 'work-from-home',
        question:
          'An accounting firm wants staff to use their usual Windows desktop and applications from home on personal laptops and tablets, while the applications and data stay in Azure rather than on those devices. Which service is designed for this?',
        correct: 'Azure Virtual Desktop',
        wrong: [
          'Azure Virtual Machine Scale Sets',
          'Azure App Service',
          'Azure Container Instances',
        ],
        why: 'Azure Virtual Desktop is a desktop and application virtualization service: the Windows desktop runs in Azure and is displayed on whatever device the person uses. Scale sets manage groups of server machines, App Service hosts web applications, and Container Instances run containers; none of them delivers a desktop to a user.',
      },
      {
        key: 'shared-session-hosts',
        difficulty: 4,
        question:
          'A call center has 300 agents who all use the same three applications. To limit cost, it wants several agents signed in to the same Windows 11 virtual machine at once instead of one machine per agent. Which option supports this?',
        correct: 'Azure Virtual Desktop with Windows Enterprise multi-session',
        wrong: [
          'One Azure virtual machine per agent with a public IP address',
          'A scale set that adds one virtual machine for each agent',
          'Azure App Service with a separate web app for each agent',
        ],
        why: 'Windows 11 and Windows 10 Enterprise multi-session, available with Azure Virtual Desktop, let several users share one virtual machine, which reduces the number of machines needed. A machine per agent, whether made by hand or by a scale set, is exactly what the call center wants to avoid. App Service hosts web applications, not Windows desktops.',
      },
      {
        key: 'design-studio',
        difficulty: 5,
        question:
          'A design studio has 40 designers who use a Windows desktop application from home on Macs and Chromebooks. Project files must never be stored on those devices, designers should be able to connect through a browser, and IT refuses to run its own gateway or connection broker servers or to open inbound ports to the machines. Which option fits best?',
        correct: 'Azure Virtual Desktop',
        wrong: [
          'A Windows virtual machine per designer, reached by public IP address',
          'Azure App Service running the desktop application',
          'A Virtual Machine Scale Set of Windows machines',
        ],
        why: 'With Azure Virtual Desktop, Microsoft runs the gateway and broker, users connect from a client or a browser, and connections are established outward from the session hosts so no inbound ports are opened. A machine per designer with a public address also keeps files in Azure but exposes each machine and leaves access infrastructure to IT. App Service hosts web applications, and a scale set alone provides no desktop access service.',
      },
    ],
  ),
  ...selectFamily(
    'azf-compute-virtual-desktop-facts',
    3,
    'Separate what Microsoft operates for the customer from what runs in the customer’s subscription, and think about where the user sits.',
    [
      {
        key: 'desktop-statements',
        question: 'Which statements about Azure Virtual Desktop are correct?',
        right: [
          'Users can connect from many kinds of devices, including through a browser',
          'Microsoft operates the gateway and broker services for the customer',
        ],
        wrong: [
          'Each user must be given a dedicated physical computer in Azure',
          'It delivers only web applications and cannot deliver a full desktop',
          'The desktops are stored and run on each user’s own device',
        ],
        why: 'Azure Virtual Desktop delivers full Windows desktops or individual applications that run on virtual machines in Azure, and people reach them from many devices or a browser. Microsoft runs the supporting services such as the gateway and broker; the customer manages the images and session machines. Nothing needs a dedicated physical computer, and the desktop does not run on the user’s device.',
      },
    ],
  ),
  ...selectFamily(
    'azf-compute-vm-resources',
    2,
    'A virtual machine is never created alone. Think about what it needs to store its operating system and to talk to anything else.',
    [
      {
        key: 'what-comes-with-a-vm',
        question:
          'Which resources does every Azure virtual machine use, in addition to the virtual machine itself?',
        right: [
          'A virtual network with a subnet',
          'A network interface',
          'An operating system disk',
        ],
        wrong: ['An ExpressRoute circuit', 'A management group', 'A scale set'],
        why: 'A virtual machine needs somewhere to keep its operating system (a disk) and a way to communicate (a network interface connected to a subnet of a virtual network), all placed in a resource group. An ExpressRoute circuit is an optional private link to a company site, management groups organize subscriptions, and a scale set is a way of running many machines, not a requirement for one.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-compute-vm-building-blocks',
    3,
    'Match the need to the building block: something to be reached at, or something to keep data on.',
    [
      {
        key: 'reachable-from-the-internet',
        question:
          'A virtual machine hosts a small public website. Besides the resources that every virtual machine has, what does it need so that visitors on the internet can reach it directly?',
        correct: 'A public IP address',
        wrong: ['A second operating system disk', 'An availability set', 'A larger machine size'],
        why: 'A virtual machine’s network interface has a private address inside its virtual network; to be reached directly from the internet it also needs a public IP address. A second operating system disk, an availability set and a larger size affect storage, resilience and capacity, not whether the internet can find the machine.',
      },
      {
        key: 'data-that-outlives-a-rebuild',
        question:
          'A team wants to keep 500 GB of application data on a virtual machine, separate from the operating system, so that the data can be kept and reattached if the machine is rebuilt. Which resource is meant for this?',
        correct: 'A data disk attached to the virtual machine',
        wrong: [
          'A larger virtual machine size',
          'A second network interface',
          'A second public IP address',
        ],
        why: 'A data disk is a managed disk, separate from the operating system disk, that holds application data and can be detached and attached to another machine. The size of a virtual machine sets its processors and memory, and network interfaces and public addresses are networking resources; none of them stores data.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-compute-app-service',
    2,
    'The team has code for a web application and wants to stop thinking about servers. Which option is a platform rather than infrastructure?',
    [
      {
        key: 'web-app-without-servers-to-patch',
        question:
          'Developers have written a web application in Python. They want to deploy the code and have Azure take care of the servers, operating system patches and scaling. Which service fits?',
        correct: 'Azure App Service',
        wrong: ['Azure Virtual Machines', 'Azure Virtual Desktop', 'An availability set'],
        why: 'Azure App Service is a managed platform for web applications and APIs: the team deploys code, and Azure runs, patches and scales the underlying servers. On virtual machines the team would do that work itself. Azure Virtual Desktop serves desktops to people, and an availability set only arranges virtual machines.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-compute-container-hosting',
    3,
    'All three container services run containers. They differ in how much orchestration is exposed to the customer: none, hidden, or the full Kubernetes interface.',
    [
      {
        key: 'one-container-quickly',
        difficulty: 2,
        question:
          'An analyst has a container that converts a batch of files and then exits. It should be started on demand with no virtual machines and no orchestrator to set up. Which service is the simplest fit?',
        correct: 'Azure Container Instances',
        wrong: [
          'Azure Kubernetes Service',
          'Azure Virtual Machine Scale Sets',
          'Azure Virtual Desktop',
        ],
        why: 'Azure Container Instances runs a container on demand without any servers or cluster to manage, which suits a simple, isolated job. Azure Kubernetes Service is a full orchestration platform, far more than one batch container needs. Scale sets are groups of virtual machines, and Azure Virtual Desktop is for user desktops.',
      },
      {
        key: 'kubernetes-skills',
        question:
          'A platform team already runs Kubernetes in its own datacenter and wants to keep using the Kubernetes interface and its existing tooling in Azure, with Azure operating the cluster’s control plane. Which service fits?',
        correct: 'Azure Kubernetes Service',
        wrong: ['Azure Container Instances', 'Azure App Service', 'Azure Functions'],
        why: 'Azure Kubernetes Service is managed Kubernetes: the team works with the standard Kubernetes interface while Azure runs the control plane. Container Instances has no orchestrator, and App Service and Functions are platforms that do not expose Kubernetes at all.',
      },
      {
        key: 'microservices-without-a-cluster',
        difficulty: 4,
        question:
          'A small team ships several containerized microservices. They must scale with web traffic, down to zero when nobody is using them, and nobody on the team knows Kubernetes or wants to operate a cluster. Which service fits best?',
        correct: 'Azure Container Apps',
        wrong: ['Azure Kubernetes Service', 'Azure Virtual Machines', 'Azure Virtual Desktop'],
        why: 'Azure Container Apps is a serverless platform for containerized applications: it scales them automatically, including to zero, without the team managing a cluster. Azure Kubernetes Service could run the same containers but expects the team to work with Kubernetes. Virtual machines leave everything to the team, and Azure Virtual Desktop is unrelated to hosting services.',
      },
      {
        key: 'code-pieces-not-images',
        difficulty: 5,
        question:
          'A two-person team has a dozen small pieces of code. Each runs when a message arrives on a queue or when a timer fires, finishes within seconds, and may then be unused for hours. The team wants to pay nothing while idle and does not want to build or maintain container images. Which service fits best?',
        correct: 'Azure Functions',
        wrong: [
          'Azure Container Apps',
          'Azure Kubernetes Service',
          'Azure Virtual Machine Scale Sets',
        ],
        why: 'Azure Functions runs code directly in response to triggers such as queue messages and timers and, on a consumption plan, charges for executions, so idle time costs nothing and no image is needed. Azure Container Apps also scales to zero, but it hosts containers, which the team would have to build. Kubernetes and scale sets add servers and clusters to operate.',
      },
    ],
  ),
  ...selectFamily(
    'azf-compute-managed-hosting',
    3,
    'Sort the options by who looks after the operating system of the machines underneath.',
    [
      {
        key: 'no-operating-system-to-manage',
        question:
          'A company wants hosting options in which it does not install or patch the operating system of the servers. Which options qualify?',
        right: ['Azure App Service', 'Azure Container Apps', 'Azure Functions'],
        wrong: [
          'Azure Virtual Machines',
          'Azure Virtual Machine Scale Sets',
          'Virtual machines in an availability set',
        ],
        why: 'App Service, Container Apps and Functions are managed platforms: the customer supplies code or a container and Azure looks after the servers and their operating systems. Virtual machines, whether single, in a scale set or in an availability set, are infrastructure, and the customer is responsible for the operating system on them.',
      },
    ],
  ),
  ...selectFamily(
    'azf-compute-functions-facts',
    3,
    'Serverless means the servers exist but are not the customer’s concern. Which statements follow from that?',
    [
      {
        key: 'serverless-statements',
        question:
          'Which statements describe Azure Functions running on a consumption (serverless) plan?',
        right: [
          'Code runs in response to a trigger such as a web request or a timer',
          'Capacity is added and removed automatically as events arrive',
        ],
        wrong: [
          'The customer chooses and patches the operating system',
          'A fixed number of servers is billed whether or not events arrive',
          'Each function must be packaged as a virtual machine image',
        ],
        why: 'A function is code attached to a trigger, and the platform scales it automatically with the number of events. The customer does not manage the operating system, is not billed for a fixed set of idle servers on a consumption plan, and deploys code rather than virtual machine images.',
      },
    ],
  ),
  ...selectFamily(
    'azf-compute-hosting-plan',
    4,
    'Take the two workloads one at a time. For each, ask what it truly needs and then choose the option with the least to operate.',
    [
      {
        key: 'legacy-and-website',
        question:
          'A wholesaler moves two systems to Azure. The first is an old Windows program that needs registry changes and a hardware driver. The second is a new public website that exists only as application code. The company wants the least operational effort that still meets each system’s needs. Which choices are appropriate?',
        right: [
          'Run the old program on Azure Virtual Machines',
          'Run the website on Azure App Service',
        ],
        wrong: [
          'Run the old program on Azure Functions',
          'Run the old program on Azure App Service',
          'Run the website on Azure Virtual Desktop',
          'Run the website in an availability set',
        ],
        why: 'The old program needs operating system access (registry and drivers), which only a virtual machine provides. The website needs nothing from the operating system, so App Service hosts it with the least to manage. Functions and App Service hide the operating system, Azure Virtual Desktop delivers desktops, and an availability set is an arrangement of virtual machines, not a way to host code.',
      },
    ],
  ),
];

const networking: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-networking-virtual-networks',
    2,
    'A virtual network is the cloud counterpart of the private network in an office. Ask what it contains and where it exists.',
    [
      {
        key: 'what-a-virtual-network-is',
        difficulty: 1,
        question: 'Which statement correctly describes what an Azure virtual network is?',
        correct: 'A private, isolated network in Azure in which resources communicate',
        wrong: [
          'A dedicated physical line between a company site and Azure',
          'A service that translates domain names into IP addresses',
          'A worldwide set of servers that caches copies of web content',
        ],
        why: 'A virtual network is a private network that a customer defines in Azure; resources placed in it, such as virtual machines, get private addresses and can talk to each other. A dedicated line to a company site is ExpressRoute, name translation is DNS, and caching content around the world is a content delivery network.',
      },
      {
        key: 'private-communication',
        question:
          'A web server and a reporting server, both virtual machines in the same region, must exchange data using private IP addresses, without sending it over the internet. What is the simplest arrangement?',
        correct: 'Place both machines in the same virtual network',
        wrong: [
          'Give both machines a public IP address',
          'Place both machines in the same management group',
          'Connect both machines through a VPN gateway',
        ],
        why: 'Resources in one virtual network can communicate with each other over private addresses by default. Public addresses would send the traffic toward the internet, a management group is a governance container with no effect on networking, and a VPN gateway connects a virtual network to other networks; it is not needed inside one.',
      },
      {
        key: 'one-region',
        difficulty: 3,
        question:
          'A company has a virtual network in a region in Europe. It now needs virtual machines in a region in Asia that communicate privately with the European ones. Which statement is correct?',
        correct:
          'A virtual network belongs to one region, so a second network in Asia is connected to it',
        wrong: [
          'A virtual network covers all regions, so the new machines join the existing network',
          'A virtual network belongs to one region, so the two groups cannot communicate privately',
          'A virtual network covers one geography, so the new machines need a sovereign region',
        ],
        why: 'A virtual network exists in a single region. Machines in another region go into a virtual network there, and the two networks are then connected, typically by peering, so that traffic stays private. Networks do not stretch over all regions, private communication between regions is possible, and sovereign regions are unrelated.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-networking-subnets',
    2,
    'A subnet is a slice of a virtual network. Why would the address space be sliced at all?',
    [
      {
        key: 'what-a-subnet-is',
        difficulty: 1,
        question: 'What is a subnet in an Azure virtual network?',
        correct: 'A range of the network’s address space used to group resources',
        wrong: [
          'A second virtual network that is located in another region',
          'A copy of the virtual network that is kept for disaster recovery',
          'A public address that makes the network reachable from outside',
        ],
        why: 'A subnet is a portion of a virtual network’s address range. Dividing the network into subnets groups resources, for example by role, so that they can be organized and secured separately. It is part of one network, not another network, not a backup copy and not a public address.',
      },
      {
        key: 'separate-tiers',
        question:
          'An application has web servers and database servers in one virtual network. The team wants to group the two kinds of server separately so that different traffic rules can be applied to each group. What should it use?',
        correct: 'A separate subnet for each kind of server',
        wrong: [
          'A separate subscription for each kind of server',
          'A separate DNS zone for each kind of server',
          'A separate region pair for each kind of server',
        ],
        why: 'Subnets segment a virtual network, and traffic rules can then be applied per subnet, so web and database servers can be treated differently while staying in one network. Subscriptions are billing and access boundaries, DNS zones hold name records, and region pairs are about geography; none of them segments a network.',
      },
    ],
  ),
  ...selectFamily(
    'azf-networking-network-facts',
    3,
    'Keep the containment straight: which thing is inside which, and what can talk to what without extra setup?',
    [
      {
        key: 'network-and-subnet-statements',
        question: 'Which statements about virtual networks and subnets are correct?',
        right: [
          'A virtual network can be divided into several subnets',
          'Resources in different subnets of one network can communicate by default',
        ],
        wrong: [
          'A subnet can stretch across several virtual networks',
          'A virtual network automatically spans every Azure region',
          'Each subnet needs its own VPN gateway to reach the other subnets',
        ],
        why: 'A virtual network is divided into subnets, and by default resources in the subnets of one network can reach each other. A subnet belongs to exactly one virtual network, a virtual network exists in one region, and gateways connect a network to the outside; they are not needed between subnets.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-networking-peering',
    3,
    'Peering joins two virtual networks directly. Think about which path the traffic takes and which networks are actually joined.',
    [
      {
        key: 'join-two-networks',
        difficulty: 2,
        question:
          'A sales application and a billing application run in two separate virtual networks. Their virtual machines must communicate with each other privately, as if they were in one network. Which feature connects the two networks?',
        correct: 'Virtual network peering',
        wrong: ['Azure DNS', 'A public endpoint', 'An availability zone'],
        why: 'Peering links two virtual networks so that resources in each can reach the other with private addresses. Azure DNS resolves names but does not connect networks, a public endpoint exposes a service to the internet, and an availability zone is a physical location within a region.',
      },
      {
        key: 'path-of-peered-traffic',
        question:
          'Two virtual networks in different regions are peered. Which path does traffic between them take?',
        correct: 'The Microsoft backbone network, using private IP addresses',
        wrong: [
          'The public internet, inside an encrypted tunnel',
          'The public internet, using public IP addresses',
          'The network of an ExpressRoute connectivity provider',
        ],
        why: 'Traffic between peered virtual networks stays on Microsoft’s own backbone network and uses private addresses; it does not touch the public internet. An encrypted tunnel over the internet describes a VPN, and a connectivity provider’s network is involved in ExpressRoute, which links a company site to Azure.',
      },
      {
        key: 'not-transitive',
        difficulty: 4,
        question:
          'A hub virtual network is peered with network A and also with network B. No other connections or routing devices exist. Can a virtual machine in A reach a virtual machine in B?',
        correct: 'No: peering is not transitive, so A and B need a peering of their own',
        wrong: [
          'Yes: any two networks peered with the same network can reach each other',
          'Yes, provided that all three networks are in the same region',
          'No: a virtual network can be peered with only one other network',
        ],
        why: 'A peering connects exactly the two networks it is made between. A reaching the hub and the hub reaching B does not let A reach B. With nothing else in place, A and B need their own peering. A network can have many peerings, and being in one region does not change the rule.',
      },
    ],
  ),
  ...selectFamily(
    'azf-networking-peering-facts',
    4,
    'Peering is a direct link inside Azure. Which statements would only be true of a connection that leaves Azure?',
    [
      {
        key: 'peering-statements',
        question: 'Which statements about virtual network peering are correct?',
        right: [
          'Virtual networks in different Azure regions can be peered',
          'Virtual networks in different subscriptions can be peered',
        ],
        wrong: [
          'Peering requires a VPN gateway in each virtual network',
          'Peered traffic is routed across the public internet',
          'Peering links a virtual network to an on-premises network',
        ],
        why: 'Peering works within a region and between regions (global peering), and between networks in different subscriptions. It needs no gateways and keeps traffic on the Microsoft backbone. It joins virtual networks to each other; reaching an on-premises network takes a VPN gateway or ExpressRoute.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-networking-dns',
    2,
    'DNS is the phone book of networks: it turns names into addresses. Ask who needs to look the name up, the whole internet or only a private network.',
    [
      {
        key: 'what-dns-does',
        difficulty: 1,
        question:
          'A bakery hosts the DNS domain of its website in Azure DNS. What does the service do when a customer types the website’s name into a browser?',
        correct: 'It answers the query that translates the name into an IP address',
        wrong: [
          'It encrypts the traffic between the browser and the website',
          'It stores the web pages and delivers them to the browser',
          'It creates a private connection from the browser into Azure',
        ],
        why: 'DNS resolves a name to an IP address, and Azure DNS hosts a domain’s records and answers those queries from Microsoft’s infrastructure. It does not encrypt traffic, store or deliver pages, or create private connections; those are jobs of other services.',
      },
      {
        key: 'manage-records-in-azure',
        question:
          'A software company already owns a domain name. It wants to manage that domain’s DNS records with the same sign-in, tools and bill as its other Azure resources. Which service should host the domain?',
        correct: 'Azure DNS',
        wrong: ['Azure VPN Gateway', 'Azure ExpressRoute', 'Virtual network peering'],
        why: 'Azure DNS is a hosting service for DNS domains, so records are managed with the same credentials, tools and billing as other Azure services. VPN Gateway and ExpressRoute connect networks to Azure, and peering connects virtual networks to each other; none of them hosts DNS records.',
      },
      {
        key: 'private-names',
        difficulty: 4,
        question:
          'Virtual machines in a virtual network should find each other by names such as `ledger.corp.internal`. The names must work only inside the network and must not be resolvable from the internet. Which option provides this without the team running its own DNS servers?',
        correct: 'A private DNS zone in Azure, linked to the virtual network',
        wrong: [
          'A public DNS zone in Azure DNS for the same names',
          'A public IP address assigned to each virtual machine',
          'A VPN gateway deployed in the virtual network',
        ],
        why: 'Azure private DNS zones resolve custom names inside virtual networks without any DNS servers to run, and the names are not visible on the internet. A public zone would publish the names to everyone. Public addresses and VPN gateways provide connectivity; they do not resolve names.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-networking-vpn-gateway',
    2,
    'A VPN is an encrypted tunnel across a network you do not own. What is at the far end of the tunnel: a whole site or one device?',
    [
      {
        key: 'branch-office',
        question:
          'A dental practice wants the computers in its office to reach virtual machines in an Azure virtual network through an encrypted tunnel over its existing internet connection. Which service provides this?',
        correct: 'Azure VPN Gateway',
        wrong: ['Azure ExpressRoute', 'Azure DNS', 'Virtual network peering'],
        why: 'Azure VPN Gateway sends encrypted traffic between a virtual network and an on-premises location across the public internet. ExpressRoute is a private connection that does not use the internet and involves a provider, Azure DNS resolves names, and peering connects virtual networks to each other, not to an office.',
      },
      {
        key: 'traveling-laptop',
        difficulty: 3,
        question:
          'A consultant travels with one laptop and must reach servers in the company’s virtual network from hotels and airports. No office network is involved. Which kind of connection fits?',
        correct: 'A point-to-site VPN connection',
        wrong: [
          'A site-to-site VPN connection',
          'An ExpressRoute circuit',
          'A virtual network peering',
        ],
        why: 'A point-to-site VPN connects an individual device to a virtual network, which suits one person on the move. A site-to-site VPN joins a whole on-premises network through a VPN device at that site, ExpressRoute is a private line arranged with a provider for a location, and peering exists only between virtual networks.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-networking-expressroute',
    2,
    'Ask whether the traffic is allowed to use the public internet at all.',
    [
      {
        key: 'private-connection',
        question:
          'Which service extends an on-premises network into Azure over a private connection, arranged through a connectivity provider, that does not travel over the public internet?',
        correct: 'Azure ExpressRoute',
        wrong: ['Azure VPN Gateway', 'Virtual network peering', 'Azure DNS'],
        why: 'ExpressRoute is a private connection between a customer’s network and the Microsoft cloud, set up with a connectivity provider, and its traffic does not go over the public internet. A VPN gateway uses the internet inside an encrypted tunnel, peering links virtual networks, and Azure DNS resolves names.',
      },
      {
        key: 'never-on-the-internet',
        difficulty: 3,
        question:
          'A bank’s policy states that traffic between its datacenter and Azure must never travel over the public internet, and its trading systems need consistent latency. Which service meets the policy?',
        correct: 'Azure ExpressRoute',
        wrong: [
          'A site-to-site VPN through Azure VPN Gateway',
          'A point-to-site VPN through Azure VPN Gateway',
          'A public endpoint protected by a firewall',
        ],
        why: 'ExpressRoute connections do not go over the public internet, which also gives them more consistent latency and reliability than internet connections. Both kinds of VPN are encrypted but still travel over the internet, and a public endpoint is by definition reached through the internet.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-networking-choosing-a-connection',
    4,
    'Weigh the stated conditions: how soon, how much money, and whether the internet is acceptable as the carrier.',
    [
      {
        key: 'quick-and-cheap',
        question:
          'A five-person architecture office needs its network connected to an Azure virtual network by the end of the week. The budget is small, the office already has an internet line, and encrypted traffic over the internet is acceptable. Which option fits?',
        correct: 'A site-to-site VPN through Azure VPN Gateway',
        wrong: [
          'An ExpressRoute circuit from a connectivity provider',
          'A virtual network peering with the office network',
          'A private endpoint for each computer in the office',
        ],
        why: 'A site-to-site VPN uses the internet line the office already has, encrypts the traffic and can be set up quickly at modest cost. ExpressRoute means arranging a private circuit with a provider, which costs more and takes longer than the office needs. Peering connects only virtual networks, and private endpoints connect to Azure services, not office computers.',
      },
      {
        key: 'backup-for-the-private-line',
        difficulty: 5,
        question:
          'A car parts maker connects its plant to Azure with ExpressRoute. It wants a second path that takes over if the circuit fails. The backup must reuse the plant’s existing internet line, must encrypt traffic, and must cost as little as possible because it will rarely be used. Which option fits best?',
        correct: 'A site-to-site VPN through Azure VPN Gateway',
        wrong: [
          'A second ExpressRoute circuit at another location',
          'A virtual network peering to a second virtual network',
          'A public endpoint on each server in the plant',
        ],
        why: 'A site-to-site VPN runs over the existing internet line, is encrypted, and is a common, inexpensive failover path for ExpressRoute. A second ExpressRoute circuit is also a valid backup and is more robust, but it does not reuse the internet line and costs far more. Peering does not reach the plant, and public endpoints are not a network connection between sites.',
      },
    ],
  ),
  ...selectFamily(
    'azf-networking-connection-facts',
    3,
    'One service tunnels through the internet; the other avoids the internet. Assign each statement to the right one.',
    [
      {
        key: 'vpn-and-expressroute-statements',
        question: 'Which statements correctly describe Azure VPN Gateway and Azure ExpressRoute?',
        right: [
          'VPN Gateway traffic crosses the public internet inside an encrypted tunnel',
          'ExpressRoute is set up with the help of a connectivity provider',
        ],
        wrong: [
          'ExpressRoute traffic crosses the public internet inside a tunnel',
          'VPN Gateway requires a dedicated private line from a provider',
          'ExpressRoute is meant for connecting individual laptops to Azure',
        ],
        why: 'A VPN gateway encrypts traffic and sends it across the public internet. ExpressRoute is a private connection established through a connectivity provider and does not use the internet. The dedicated line belongs to ExpressRoute, not the VPN, and individual devices connect with a point-to-site VPN, not with ExpressRoute.',
      },
    ],
  ),
  ...selectFamily(
    'azf-networking-hybrid-services',
    2,
    'Which of these reach outside Azure to a company’s own building?',
    [
      {
        key: 'site-to-azure',
        question:
          'Which Azure services are used to connect an on-premises network to an Azure virtual network?',
        right: ['Azure VPN Gateway', 'Azure ExpressRoute'],
        wrong: ['Azure DNS', 'Virtual network peering', 'A private DNS zone'],
        why: 'VPN Gateway (an encrypted tunnel over the internet) and ExpressRoute (a private connection through a provider) are the two services that join an on-premises network to a virtual network. Azure DNS and private DNS zones resolve names, and peering connects virtual networks to each other inside Azure.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-networking-endpoints',
    3,
    'An endpoint is the address at which a service is reached. Is that address on the internet or inside a virtual network?',
    [
      {
        key: 'public-endpoint',
        difficulty: 2,
        question:
          'A newly created storage account can be reached at its web address from any internet connection, provided the caller is authorized. What kind of endpoint is this?',
        correct: 'A public endpoint',
        wrong: ['A private endpoint', 'A virtual network peering', 'A VPN gateway'],
        why: 'A public endpoint has a public IP address and is reachable over the internet; access is then controlled by authorization and firewall rules. A private endpoint has a private address inside a virtual network. Peering and VPN gateways are ways of connecting networks, not addresses of a service.',
      },
      {
        key: 'what-a-private-endpoint-is',
        question: 'Which statement correctly describes a private endpoint for an Azure service?',
        correct:
          'A network interface with a private IP address from a virtual network, for a service',
        wrong: [
          'A public IP address that only one named company is permitted to call',
          'An encrypted tunnel between an office network and a virtual network',
          'A DNS record that hides the name of a service from the internet',
        ],
        why: 'A private endpoint is a network interface in a virtual network that uses one of that network’s private addresses and connects privately to an Azure service, with traffic staying on the Microsoft network. A restricted public address is still a public endpoint, an encrypted tunnel is a VPN, and DNS records only map names to addresses.',
      },
      {
        key: 'database-inside-the-network',
        difficulty: 4,
        question:
          'Virtual machines in a virtual network use a managed Azure database. The security team requires that the machines reach the database through a private address in their own network and that the traffic never leaves the Microsoft network. Which option meets this?',
        correct: 'A private endpoint for the database in the virtual network',
        wrong: [
          'The database’s public endpoint with a long password',
          'A virtual network peering with the database service',
          'A public DNS zone that contains the database’s name',
        ],
        why: 'A private endpoint gives the database a private address inside the virtual network, and the traffic to it stays on the Microsoft backbone. A public endpoint is reached through a public address no matter how strong the password is. Peering joins virtual networks, not a network and a managed service, and a DNS zone only resolves names.',
      },
      {
        key: 'no-public-exposure',
        difficulty: 5,
        question:
          'A managed Azure database is used by virtual machines in a virtual network and by application servers in a company datacenter that is already connected to that network through ExpressRoute. Policy says the database must not be reachable from the public internet at all, and the datacenter servers must reach it through private addresses over the existing circuit. Which approach meets the policy?',
        correct: 'Use a private endpoint in the virtual network and turn off public access',
        wrong: [
          'Keep the public endpoint and allow only the company’s public addresses',
          'Keep the public endpoint and require multifactor sign-in for callers',
          'Peer the virtual network with the datacenter network and keep public access',
        ],
        why: 'A private endpoint puts the database on a private address in the virtual network, which the datacenter reaches over ExpressRoute, and turning off public access removes the internet exposure. Restricting the public endpoint to the company’s addresses is safer than leaving it open, but the database is still on the internet and the datacenter does not use private addresses. Stronger sign-in does not change the endpoint, and peering cannot connect to a datacenter.',
      },
    ],
  ),
  ...selectFamily(
    'azf-networking-endpoint-facts',
    3,
    'Decide for each statement which kind of address it implies: one on the internet or one inside a virtual network.',
    [
      {
        key: 'endpoint-statements',
        question: 'Which statements about public and private endpoints are correct?',
        right: [
          'A private endpoint uses a private IP address from a virtual network',
          'A public endpoint is reachable over the internet at a public IP address',
        ],
        wrong: [
          'A private endpoint works only when an ExpressRoute circuit exists',
          'A public endpoint can be reached only from inside a virtual network',
          'A private endpoint sends its traffic across the public internet',
        ],
        why: 'A public endpoint is an internet-reachable public address; a private endpoint is a private address in a virtual network through which a service is reached over the Microsoft network. Private endpoints do not depend on ExpressRoute, although on-premises networks can reach them through it or through a VPN.',
      },
    ],
  ),
  ...selectFamily(
    'azf-networking-connectivity-plan',
    5,
    'There are two links to design. For each, note what is at both ends, then recall which feature exists for that pairing and what each stated condition excludes.',
    [
      {
        key: 'two-networks-and-an-office',
        question:
          'A toy company has one virtual network in Europe for its shop and one in North America for analytics. The two must exchange data privately without any gateways. Separately, the head office must be connected to the European network within days, over its existing internet line, with encryption. Which choices meet these requirements?',
        right: [
          'Peer the two virtual networks with global peering',
          'Connect the head office with a site-to-site VPN',
        ],
        wrong: [
          'Connect the two virtual networks with ExpressRoute',
          'Connect the head office with virtual network peering',
          'Connect the head office with a private DNS zone',
          'Publish both virtual networks through public endpoints',
        ],
        why: 'Global peering joins virtual networks in different regions privately and needs no gateways. A site-to-site VPN connects an office over its internet line with encryption and is quick to set up. ExpressRoute links company sites to Azure through a provider, peering cannot reach an office, a DNS zone only resolves names, and public endpoints would expose the networks to the internet.',
      },
    ],
  ),
];

const storage: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-storage-services',
    2,
    'Name the shape of the data first: large objects, shared folders, short messages, rows of attributes, or the disk of a virtual machine.',
    [
      {
        key: 'unstructured-objects',
        difficulty: 1,
        question:
          'A podcast platform needs to store audio files, cover images and backups: large amounts of unstructured data read over the web. Which Azure Storage service is designed for this?',
        correct: 'Azure Blob Storage',
        wrong: ['Azure Queue Storage', 'Azure Table Storage', 'Azure managed disks'],
        why: 'Blob Storage is object storage for unstructured data such as media files, documents and backups. Queue Storage holds short messages between parts of an application, Table Storage holds structured non-relational records, and managed disks are the drives of virtual machines.',
      },
      {
        key: 'vm-disks',
        difficulty: 1,
        question:
          'Which Azure storage offering provides the operating system and data drives of a virtual machine, with Azure handling the underlying storage?',
        correct: 'Azure managed disks',
        wrong: ['Azure Files', 'Azure Queue Storage', 'Azure Table Storage'],
        why: 'Managed disks are block storage volumes that Azure manages and that are attached to virtual machines as operating system and data disks. Azure Files provides shared folders, Queue Storage holds messages, and Table Storage holds structured records; none of them is the disk a virtual machine boots from.',
      },
      {
        key: 'messages-between-parts',
        question:
          'A ticketing website wants to hand each order to a background worker as a small message that waits until a worker is free to process it. Which Azure Storage service fits?',
        correct: 'Azure Queue Storage',
        wrong: ['Azure Blob Storage', 'Azure Files', 'Azure managed disks'],
        why: 'Queue Storage stores large numbers of small messages so that one part of an application can leave work for another part to pick up later. Blob Storage keeps objects such as files, Azure Files shares folders, and managed disks belong to virtual machines; none is built for passing messages.',
      },
      {
        key: 'schemaless-records',
        question:
          'A fitness app must store hundreds of millions of simple device readings. Each reading is a small record of attributes looked up by a key, the data is not relational, and different records may have different attributes. Which Azure Storage service fits?',
        correct: 'Azure Table Storage',
        wrong: ['Azure Queue Storage', 'Azure Files', 'Azure managed disks'],
        why: 'Table Storage is a store for structured, non-relational data: records with a key and a flexible set of attributes. Queue Storage is for messages that are processed and removed, Azure Files is for shared folders, and managed disks are virtual machine drives.',
      },
      {
        key: 'shared-folders-unchanged',
        difficulty: 3,
        question:
          'An old order application reads and writes documents through a shared network folder using the SMB protocol. The company wants to retire the on-premises file server without rewriting the application. Which Azure Storage service is the closest replacement?',
        correct: 'Azure Files',
        wrong: ['Azure Blob Storage', 'Azure Table Storage', 'Azure Queue Storage'],
        why: 'Azure Files offers fully managed file shares reached over standard file protocols such as SMB, so an application that expects a shared folder keeps working. Blob Storage also stores documents, but through an object interface that the application would have to be rewritten for. Table and Queue Storage hold records and messages, not files.',
      },
    ],
  ),
  ...selectFamily(
    'azf-storage-service-pairing',
    4,
    'The workflow contains two kinds of data. Identify the shape of each before matching it to a service.',
    [
      {
        key: 'files-and-work-items',
        question:
          'A print shop’s website accepts PDF uploads of several megabytes. For each upload it must keep the file and also notify a background program that a new job is waiting. Which choices use the Azure Storage services as intended?',
        right: [
          'Azure Blob Storage for the PDF files',
          'Azure Queue Storage for the job notifications',
        ],
        wrong: [
          'Azure Queue Storage for the PDF files',
          'Azure Table Storage for the PDF files',
          'Azure managed disks for the job notifications',
          'Azure Blob Storage for the job notifications',
        ],
        why: 'The PDFs are unstructured objects, which is what Blob Storage holds, and "a job is waiting" is a small message for Queue Storage. Queue messages are small, far too small for a file of megabytes, Table Storage holds records rather than files, managed disks serve virtual machines, and blobs are not a message queue.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-storage-access-tiers',
    3,
    'Two questions decide a tier: how often is the data read, and how long can a reader wait for it? A third matters at the edges: how long will the data stay.',
    [
      {
        key: 'kept-for-years',
        difficulty: 2,
        question:
          'A notary must keep scanned contracts for ten years. They are almost never read, and when one is requested it is acceptable to wait several hours. Which blob access tier gives the lowest storage cost?',
        correct: 'Archive',
        wrong: ['Hot', 'Cool', 'Cold'],
        why: 'The archive tier has the lowest storage cost and is meant for data that is rarely read and can wait hours to be retrieved. Hot is for data in active use and costs the most to store. Cool and cold are online tiers for infrequently used data that must still open immediately, so they cost more to store than archive.',
      },
      {
        key: 'reading-an-archived-blob',
        question:
          'An auditor asks for a document that is stored in the archive tier. What has to happen before it can be read?',
        correct: 'It must be rehydrated to an online tier, which can take hours',
        wrong: [
          'It must be copied to a managed disk, which takes a few seconds',
          'Nothing: archived blobs open immediately at a higher price',
          'It must be shipped to the customer on a Data Box device',
        ],
        why: 'Archive is an offline tier: a blob in it cannot be read until it has been rehydrated to an online tier (hot, cool or cold), and that can take hours. It does not open immediately at any price, managed disks are not involved, and Data Box is for moving large amounts of data, not for reading one blob.',
      },
      {
        key: 'rare-but-immediate',
        difficulty: 4,
        question:
          'A television station keeps finished programs for about a year after broadcast. A program is requested perhaps once in that time, but when it is, an editor must be able to open it immediately. Among the tiers that meet this, which has the lowest storage cost?',
        correct: 'Cold',
        wrong: ['Archive', 'Cool', 'Hot'],
        why: 'The editor cannot wait, so an online tier is required, which excludes archive: it is cheaper to store but takes hours to rehydrate. Of the online tiers, cold has the lowest storage cost and suits data that is rarely read and kept well beyond its minimum storage period. Cool and hot cost more to store.',
      },
      {
        key: 'short-lived-logs',
        difficulty: 5,
        question:
          'Application logs are read constantly during their first week. After that they are opened only occasionally, during an incident, and then they must open immediately. Every log is deleted when it is 60 days old. For the time after the first week, which tier gives the lowest storage cost without an early deletion charge?',
        correct: 'Cool',
        wrong: ['Cold', 'Archive', 'Hot'],
        why: 'After the first week the logs stay about 53 more days. Cool expects at least 30 days, so no early deletion charge applies, and it is online. Cold is cheaper to store but expects at least 90 days, so deleting at 60 days triggers an early deletion charge. Archive expects 180 days and is offline. Hot avoids charges but has the highest storage cost.',
      },
    ],
  ),
  ...selectFamily(
    'azf-storage-tier-facts',
    3,
    'Tiers trade the price of keeping data against the price and speed of reading it.',
    [
      {
        key: 'tier-statements',
        question: 'Which statements about blob access tiers are correct?',
        right: [
          'Storage cost falls as the tier gets cooler, while access cost rises',
          'A blob in the archive tier must be rehydrated before it can be read',
        ],
        wrong: [
          'A blob in the cool tier takes several hours to become readable',
          'The hot tier has the lowest storage cost of all the tiers',
          'The archive tier can be chosen as the default tier of an account',
        ],
        why: 'From hot to cool to cold to archive, keeping data gets cheaper and reading it gets more expensive. Only archive is offline and needs rehydration; cool and cold blobs open immediately. Hot has the highest storage cost. An account’s default tier can be hot, cool or cold, and archive is set on individual blobs.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-storage-redundancy',
    3,
    'Name the largest failure the data must survive: a disk or rack, a datacenter, or an entire region. Then ask whether the far copy must be readable all the time.',
    [
      {
        key: 'one-datacenter',
        difficulty: 1,
        question:
          'Which redundancy option keeps all copies of the data within a single datacenter and is the lowest-cost choice?',
        correct: 'Locally redundant storage (LRS)',
        wrong: [
          'Zone-redundant storage (ZRS)',
          'Geo-redundant storage (GRS)',
          'Geo-zone-redundant storage (GZRS)',
        ],
        why: 'Locally redundant storage replicates data within one datacenter in the primary region. It protects against failed drives, servers and racks at the lowest cost, but not against the loss of that datacenter. ZRS spreads copies over availability zones, and GRS and GZRS add a copy in a second region.',
      },
      {
        key: 'zone-failure-in-region',
        question:
          'A city archive must keep its records available if one datacenter fails, and regulations require that every copy stays in the same region. Which redundancy option fits?',
        correct: 'Zone-redundant storage (ZRS)',
        wrong: [
          'Locally redundant storage (LRS)',
          'Geo-redundant storage (GRS)',
          'Read-access geo-redundant storage (RA-GRS)',
        ],
        why: 'ZRS copies data synchronously across availability zones of the primary region, so it survives the loss of a datacenter while every copy stays in the region. LRS keeps all copies in one datacenter. GRS and RA-GRS copy the data to a second region, which the regulation does not allow.',
      },
      {
        key: 'regional-disaster',
        question:
          'An insurer wants its claim files to survive a disaster that destroys an entire Azure region. The copy elsewhere does not need to be readable unless a failover takes place. Which is the lowest-cost option that meets this?',
        correct: 'Geo-redundant storage (GRS)',
        wrong: [
          'Zone-redundant storage (ZRS)',
          'Locally redundant storage (LRS)',
          'Read-access geo-zone-redundant storage (RA-GZRS)',
        ],
        why: 'GRS keeps the data with LRS in the primary region and copies it asynchronously to a secondary region, so it survives the loss of the primary region. ZRS and LRS keep everything in one region. RA-GZRS also survives a regional disaster, but adds zone redundancy and read access to the secondary, which were not asked for and cost more.',
      },
      {
        key: 'read-from-secondary',
        difficulty: 4,
        question:
          'A news site stores its images with geo-redundant storage (GRS). During a test the team finds that the copy in the secondary region cannot be read while the primary region is running. The site must be able to read from the secondary region at any time. Which option provides that?',
        correct: 'Read-access geo-redundant storage (RA-GRS)',
        wrong: [
          'Geo-zone-redundant storage (GZRS)',
          'Zone-redundant storage (ZRS)',
          'Locally redundant storage (LRS)',
        ],
        why: 'With GRS and GZRS the secondary copy can be used only after a failover. The read-access variants, RA-GRS and RA-GZRS, make the secondary region readable at all times. GZRS changes how the primary region is protected, not whether the secondary can be read, and ZRS and LRS have no secondary region.',
      },
      {
        key: 'everything-at-once',
        difficulty: 5,
        question:
          'A payment provider has three requirements for its transaction records: reads and writes must continue if one availability zone in the primary region fails; the data must survive the loss of the whole primary region; and during an outage of the primary region, reports must still be readable from the secondary region without waiting for a failover. Which option meets all three?',
        correct: 'Read-access geo-zone-redundant storage (RA-GZRS)',
        wrong: [
          'Geo-zone-redundant storage (GZRS)',
          'Read-access geo-redundant storage (RA-GRS)',
          'Zone-redundant storage (ZRS)',
        ],
        why: 'RA-GZRS combines zone redundancy in the primary region, a copy in a secondary region, and read access to that copy at any time. GZRS meets the first two requirements, but its secondary is readable only after failover. RA-GRS allows reading the secondary, but uses LRS in the primary region, so a zone failure can interrupt it. ZRS has no second region.',
      },
    ],
  ),
  ...selectFamily(
    'azf-storage-redundancy-facts',
    4,
    'Break each abbreviation into its parts: what happens in the primary region, and is there a second region?',
    [
      {
        key: 'redundancy-statements',
        question: 'Which statements about Azure Storage redundancy options are correct?',
        right: [
          'With GRS, data is copied asynchronously to a secondary region',
          'With GZRS, the primary region keeps copies in several availability zones',
        ],
        wrong: [
          'With ZRS, data is also copied to a secondary region',
          'With LRS, data survives the loss of its datacenter',
          'With GRS, the secondary region can be read at any time',
        ],
        why: 'GRS and GZRS both copy data asynchronously to a secondary region; they differ in the primary region, where GRS uses LRS and GZRS uses ZRS across zones. ZRS stays in one region, LRS stays in one datacenter and does not survive its loss, and reading the secondary at any time needs RA-GRS or RA-GZRS.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-storage-accounts',
    3,
    'A storage account is the container for the storage services. Its type decides which services it offers and on what kind of hardware.',
    [
      {
        key: 'general-purpose',
        difficulty: 2,
        question:
          'A new project needs blobs, file shares, queues and tables in one storage account and has no special performance needs. Which type of storage account is recommended?',
        correct: 'Standard general-purpose v2',
        wrong: ['Premium block blobs', 'Premium file shares', 'Premium page blobs'],
        why: 'Standard general-purpose v2 is the storage account type recommended for most scenarios and supports Blob Storage, Azure Files, Queue Storage and Table Storage. Each premium type is specialized for one kind of data, block blobs, file shares or page blobs, and does not offer the other services.',
      },
      {
        key: 'low-latency-blobs',
        question:
          'An ad exchange writes and reads enormous numbers of small blobs and needs consistently low latency. Queues, tables and file shares are not needed in this account. Which type of storage account is designed for this?',
        correct: 'Premium block blobs',
        wrong: ['Standard general-purpose v2', 'Premium file shares', 'Premium page blobs'],
        why: 'Premium block blob accounts keep data on solid-state drives and are recommended for high transaction rates, small objects and consistently low latency. Standard general-purpose v2 is the default for ordinary workloads, premium file shares serve Azure Files only, and premium page blobs are for page blobs only.',
      },
      {
        key: 'account-names',
        question: 'Which statement about the name of a storage account is correct?',
        correct:
          'It must be unique across Azure, because it forms part of the account’s web address',
        wrong: [
          'It must be unique only within the resource group that contains the account',
          'It may contain uppercase letters, spaces and hyphens for readability',
          'It is only a label and has no effect on how the stored data is addressed',
        ],
        why: 'Every object in a storage account has an address that includes the account name, for example in the form `https://<account>.blob.core.windows.net`, so no two accounts in Azure may share a name. Names use only lowercase letters and numbers, 3 to 24 characters long.',
      },
    ],
  ),
  ...selectFamily(
    'azf-storage-account-facts',
    4,
    'Think about which decisions are made once for the whole account and which are made per item inside it.',
    [
      {
        key: 'account-statements',
        question: 'Which statements about storage accounts are correct?',
        right: [
          'The redundancy option of an account applies to all services in it',
          'A premium storage account keeps its data on solid-state drives',
        ],
        wrong: [
          'The type of an account can be changed to another type at any time',
          'A standard general-purpose v2 account can hold blobs only',
          'Every blob in an account must be in the same access tier',
        ],
        why: 'Redundancy is a setting of the account and is shared by everything in it, and premium accounts use solid-state drives for low latency. An account cannot be converted to a different type later; data has to be copied to a new account. General-purpose v2 holds blobs, files, queues and tables, and each blob can have its own access tier.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-storage-account-design',
    5,
    'Go through the conditions in order: which services are needed, which failure must be survived, and where the copies may be. Each condition removes one candidate.',
    [
      {
        key: 'one-account-in-region',
        question:
          'A marketplace wants a single storage account for product images (blobs) and for order messages (queues). The data must stay available if a datacenter fails, the law requires every copy to remain in the account’s region, and the cost should be the lowest that meets these conditions. Which configuration fits?',
        correct: 'Standard general-purpose v2 with zone-redundant storage (ZRS)',
        wrong: [
          'Standard general-purpose v2 with geo-zone-redundant storage (GZRS)',
          'Standard general-purpose v2 with locally redundant storage (LRS)',
          'Premium block blobs with zone-redundant storage (ZRS)',
        ],
        why: 'General-purpose v2 offers both blobs and queues, and ZRS survives a datacenter failure with every copy in the region. GZRS is also zone-redundant, but it adds a copy in a second region, which the law forbids and which costs more. LRS keeps the copies in one datacenter. A premium block blob account with ZRS is resilient but has no queues.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-storage-moving-files',
    3,
    'Ask how the files should move: by a typed or scripted command, by clicking in a window, or by keeping a file server continuously in step with Azure.',
    [
      {
        key: 'scripted-copy',
        difficulty: 2,
        question:
          'An administrator wants a script that runs every night and copies new report files from a server into Blob Storage, with no one present. Which tool is designed for this?',
        correct: 'AzCopy',
        wrong: ['Azure Storage Explorer', 'Azure Migrate', 'Azure Data Box'],
        why: 'AzCopy is a command-line utility for copying blobs and files to, from and between storage accounts, so it fits in a scheduled script. Storage Explorer is a graphical application operated by a person, Azure Migrate assesses and migrates servers and other workloads, and Data Box is a shipped device for very large transfers.',
      },
      {
        key: 'keep-the-file-server',
        question:
          'A law firm wants its documents centralized in Azure Files, while staff in the office keep opening them from the existing Windows file server at local speed. Which service keeps the server and the Azure file share in step?',
        correct: 'Azure File Sync',
        wrong: ['AzCopy', 'Azure Storage Explorer', 'Azure Data Box'],
        why: 'Azure File Sync synchronizes Windows file servers with Azure file shares, so the share in Azure becomes the central copy while the local server continues to serve files quickly. AzCopy and Storage Explorer copy files when someone runs them; they do not keep a server continuously synchronized. Data Box is a one-off physical transfer.',
      },
      {
        key: 'full-branch-server',
        difficulty: 4,
        question:
          'The Windows file server in a branch office is almost full. Most of its files have not been opened for years, yet staff want every file to stay visible in its usual folder. Buying more disks is not an option. Which approach fits?',
        correct: 'Azure File Sync, with rarely used files kept only in Azure',
        wrong: [
          'AzCopy, with a nightly copy of every file to Blob Storage',
          'Azure Storage Explorer, with staff uploading files by hand',
          'Azure Data Box, with the files shipped to Azure on a device',
        ],
        why: 'Azure File Sync can tier files: frequently used files stay on the server, rarely used ones are kept only in the Azure file share, and all of them still appear in their folders. A nightly AzCopy job makes copies but frees no space and keeps no folder view. Manual uploads and a shipped device move data once and leave the server as full, or as empty, as before.',
      },
    ],
  ),
  ...selectFamily(
    'azf-storage-file-tool-facts',
    3,
    'Each tool has one defining trait: how a person or a program drives it.',
    [
      {
        key: 'tool-statements',
        question: 'Which statements about tools for moving files to Azure Storage are correct?',
        right: [
          'AzCopy is a command-line tool that suits scripts',
          'Azure Storage Explorer is a graphical application',
        ],
        wrong: [
          'Azure File Sync is a service for shipping disks to Microsoft',
          'AzCopy can be used only from inside the Azure portal',
          'Azure Storage Explorer works with file shares only',
        ],
        why: 'AzCopy is run from a command line, which makes it easy to script, and Storage Explorer is a desktop application with a graphical interface for blobs, files, queues and tables. Azure File Sync synchronizes Windows file servers with Azure file shares over the network; shipping devices is what Data Box does.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-storage-migration',
    3,
    'Separate two jobs: understanding and moving whole workloads, and physically transporting a very large amount of data.',
    [
      {
        key: 'large-offline-transfer',
        difficulty: 2,
        question:
          'A film archive must move 200 TB of footage to Azure. Its internet connection is slow, and an upload would take many months. Which option is designed for this?',
        correct: 'Azure Data Box',
        wrong: ['AzCopy', 'Azure Storage Explorer', 'Azure File Sync'],
        why: 'Data Box is a physical storage device that Microsoft ships to the customer; the data is copied onto it locally and the device is sent back to be uploaded, which suits very large data sets and limited connectivity. AzCopy, Storage Explorer and File Sync all send data over the network, which is the bottleneck here.',
      },
      {
        key: 'assess-before-moving',
        question:
          'Before moving anything, a retailer wants to discover its 300 on-premises servers, learn which are ready for Azure and get sizing and cost estimates, and later migrate them from the same place. Which service is designed for this?',
        correct: 'Azure Migrate',
        wrong: ['Azure Data Box', 'Azure File Sync', 'Azure Storage Explorer'],
        why: 'Azure Migrate is the central service for discovering, assessing and migrating on-premises servers, databases and applications to Azure. Data Box transports bulk data on a device, File Sync synchronizes file servers with Azure file shares, and Storage Explorer manages the contents of storage accounts; none of them assesses servers.',
      },
      {
        key: 'two-way-bulk-transfer',
        difficulty: 4,
        question:
          'A research institute must move 300 TB of measurements to Azure from a site with a slow, shared internet link, and in two years it must bring a similarly large result set back from Azure to the site. The data must be encrypted on the way. Which option suits both transfers?',
        correct: 'Azure Data Box, which supports import to and export from Azure',
        wrong: [
          'AzCopy over the internet link, which copies in both directions',
          'Azure File Sync, which synchronizes in both directions',
          'Azure Migrate, which assesses the site before the transfer',
        ],
        why: 'Data Box handles very large transfers without relying on the network, in both directions (import and export), and the data on the device is encrypted. AzCopy also copies both ways, but over the slow link the transfer would take far too long. File Sync is for keeping file servers in step, and Azure Migrate plans and migrates workloads; it does not carry the data.',
      },
    ],
  ),
  ...selectFamily(
    'azf-storage-migration-plan',
    4,
    'The plan has two parts with different natures. One is about servers as workloads, the other about sheer volume of data and a weak network.',
    [
      {
        key: 'servers-and-bulk-data',
        question:
          'A hospital group plans a move to Azure. It must first discover and assess 120 servers and then migrate them, and it must transfer 150 TB of imaging files from a site whose network link is slow. Which choices are appropriate?',
        right: ['Azure Migrate for the servers', 'Azure Data Box for the imaging files'],
        wrong: [
          'Azure Storage Explorer for the servers',
          'Azure File Sync for the servers',
          'Azure Data Box for assessing the servers',
          'Azure Storage Explorer for the imaging files',
        ],
        why: 'Azure Migrate discovers, assesses and migrates servers, and Data Box moves very large data sets when the network is the obstacle. Storage Explorer and File Sync deal with files in storage accounts and on file servers, not with assessing servers, Data Box carries data but assesses nothing, and uploading 150 TB by hand over a slow link is not practical.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const architectureServicesQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'azf-core-architecture': coreArchitecture,
  'azf-compute': compute,
  'azf-networking': networking,
  'azf-storage': storage,
};
