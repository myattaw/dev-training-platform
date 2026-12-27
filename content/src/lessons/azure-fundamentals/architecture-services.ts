import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS =
  'Azure services and the AZ-900 study guide (skills measured as of July 20, 2026), checked December 2026';

export const architectureServicesLessons: readonly LessonSource[] = [
  {
    skillId: 'azf-core-architecture',
    version: 1,
    versions: VERSIONS,
    summary:
      'How Azure is laid out physically (regions, region pairs, sovereign regions, availability zones, datacenters) and how your things are organized logically (resources, resource groups, subscriptions, management groups), and why each level exists.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Azure has two structures, and it helps to keep them apart from the first minute. The physical structure answers "where does this run?": buildings full of servers, grouped across the world. The logical structure answers "whose is this, who pays for it, and who may change it?": containers that you create to organize what you build. A virtual machine has a place in both: it runs in some datacenter of some region, and it belongs to some resource group of some subscription.',
      },
      {
        kind: 'paragraph',
        text: 'Start with the physical side. A datacenter is a building (or part of a campus) with racks of servers and its own power, cooling and network connections. Buildings fail: a power feed is cut, a cooling system breaks, a storm floods a site. So Azure never offers you "a building". It groups datacenters in layers, and you choose how much failure you want to survive.',
      },
      {
        kind: 'list',
        items: [
          'Region: a geographic area, such as one in Ireland or one in Brazil, with one or more datacenters connected by a fast, low-latency network. When you create a resource you almost always pick its region. Each region sits in a geography (for example Europe or the United States), which acts as a data residency boundary.',
          'Availability zone: a physically separate location inside a region, made of one or more datacenters with independent power, cooling and networking. A region that supports zones has at least three. Not every region has zones.',
          'Region pair: an association, made by Microsoft, between two regions that are usually in the same geography. Some services use the pair to copy data to a second region. Many newer regions have no pair and rely on zones instead.',
          'Sovereign region: a region of a separate, isolated instance of Azure, built for particular legal or compliance needs. Azure Government serves US government agencies and their partners; Azure operated by 21Vianet is the instance of Azure in China.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Latency is the delay between asking and getting an answer, and distance is a big part of it. That is the everyday reason to care about regions: put the application near its users. The other reasons are legal (data must stay in a country or geography) and practical (not every service is offered in every region).',
      },
      {
        kind: 'paragraph',
        text: 'Now the logical side. Everything you create in Azure is a resource: a virtual machine, a database, a storage account, a virtual network. Resources are organized in four levels, each inside the next:',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TD
  ROOT["Root management group"] --> MGA["Management group: Retail"]
  ROOT --> MGB["Management group: Research"]
  MGA --> S1["Subscription: Retail production"]
  MGA --> S2["Subscription: Retail test"]
  MGB --> S3["Subscription: Lab"]
  S1 --> RG1["Resource group: webshop"]
  S1 --> RG2["Resource group: reporting"]
  RG1 --> R1["Web app"]
  RG1 --> R2["Database"]
  RG1 --> R3["Storage account"]`,
        caption:
          'The Azure hierarchy as a tree: management groups contain subscriptions, a subscription contains resource groups, and a resource group contains resources. Each item has exactly one parent.',
      },
      {
        kind: 'list',
        items: [
          'Resource group: a container for resources that belong together, typically the parts of one application that are deployed, updated and deleted together.',
          'Subscription: a unit of billing and of access management. Costs are reported and invoiced per subscription, and it is a natural wall between, say, production and experiments.',
          'Management group: a container for subscriptions (and for other management groups). It exists so that an organization with many subscriptions can govern them together.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The rule that makes the hierarchy useful is inheritance. An access assignment or a governance rule placed on one level applies to everything inside it, including things created later. So the skill is choosing the right level: high enough to cover everything that should be covered, low enough to leave out everything that should not.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'When a scenario mentions a failure, think physical (zone, region). When it mentions invoices, permissions or rules, think logical (subscription, resource group, management group). Mixing the two up is the most common error in this topic.',
      },
    ],
    concepts: [
      {
        term: 'Region',
        text: 'A geographic area containing one or more datacenters joined by a low-latency network. You choose a region for nearly every resource. Choose it for closeness to users, for data residency, and for the services and resiliency features it offers.',
      },
      {
        term: 'Region pair',
        text: 'Two regions that Microsoft has associated, almost always within one geography. You cannot pick your own pair. Azure staggers planned platform updates across a pair, and after a very large outage one region of each pair is restored first. Some services, such as geo-redundant storage, copy data to the paired region. Being in a paired region does not replicate or fail over anything by itself: that is a design you build. Many newer regions are not paired.',
      },
      {
        term: 'Sovereign region',
        text: 'A region in an instance of Azure that is isolated from the public instance. Azure Government is for US government customers and partners. Azure operated by 21Vianet is Azure in China, run by a local operator. Do not confuse this with data residency: a company that only needs its data kept in a country chooses an ordinary public region there.',
      },
      {
        term: 'Availability zone',
        text: 'A separate physical location within a region, with its own power, cooling and networking. Zones are close enough for fast connections and far enough apart that a local incident rarely hits two. Spreading an application over zones protects it from the failure of a datacenter. Zones do not protect against the loss of the whole region, because all of them are in it.',
      },
      {
        term: 'Datacenter',
        text: 'The physical facility: racks of servers plus dedicated power, cooling and networking. You never select a specific datacenter. You select a region, and where zones are offered you can select a zone or ask for a service to be spread over zones.',
      },
      {
        term: 'Resource and resource group',
        text: 'A resource is any item you create. A resource group is a logical container for resources. Rules worth memorizing: every resource is in exactly one group; groups cannot be nested; a group belongs to one subscription; deleting a group deletes everything in it; and the group has a location (where its own information is stored) that does not limit where its resources run.',
      },
      {
        term: 'Subscription',
        text: 'A billing and access boundary. Organizations create additional subscriptions to separate invoices (per department or project), to separate environments (development, test, production) and to stay within per-subscription limits. A subscription can hold resources in any number of regions.',
      },
      {
        term: 'Management group',
        text: 'A container above subscriptions. Management groups can be nested, forming a tree under one root management group, and each subscription or management group has a single parent. Anything assigned to a management group is inherited by all subscriptions beneath it, present and future.',
      },
    ],
    examples: [
      {
        title: 'Which layer survives which failure',
        goal: 'A bookshop chain is deciding how to deploy its ordering system. Line up the failures it worries about with the part of the physical layout that deals with each.',
        code: text(`Failure                          What survives it                   Still at risk
-------------------------------  ---------------------------------  ----------------------
One server or rack breaks        Several machines in one datacenter  The datacenter itself
One datacenter loses power       Machines in two or three zones      The whole region
An entire region is unavailable  A second deployment in another       (very large events)
                                 region, for example the pair`),
        steps: [
          'A single machine is a single point of failure. More machines in one building fix that, but they share the building.',
          'Availability zones are separate buildings with separate power. Spreading the system over zones keeps it running through the loss of one datacenter, and the data never leaves the region.',
          'For the loss of a region there must be something in another region. If the region has a pair in the same geography, using the pair keeps data inside the residency boundary and benefits from staggered updates.',
          'Nothing in the last row happens automatically. The chain has to deploy to the second region and plan how to switch over.',
        ],
      },
      {
        title: 'Designing the logical structure for a small group of companies',
        goal: 'A holding company owns a bakery business and a catering business. Each must receive its own bill. A security rule must apply to everything in both. The bakery has an online shop and an internal rota tool.',
        code: text(`Root management group
└── Management group "Holding"            <- security rule assigned here
    ├── Subscription "Bakery"             <- one invoice
    │   ├── Resource group "shop"         <- web app, database, storage
    │   └── Resource group "rota"         <- web app, database
    └── Subscription "Catering"           <- another invoice
        └── Resource group "bookings"`),
        steps: [
          'Separate bills mean separate subscriptions: that is what a subscription is for.',
          'The rule that applies to both businesses goes on the management group that contains both subscriptions. It is assigned once and inherited by everything below, including a third subscription added next year.',
          'Each application gets a resource group, because its parts live and die together. Removing the rota tool is one action: delete its group.',
          'If only the bakery needed an extra rule, it would be assigned on the "Bakery" subscription, the lowest level that still covers all of the bakery.',
        ],
      },
      {
        title: 'Residency or sovereignty?',
        goal: 'Three organizations describe a location requirement. Decide what each actually needs.',
        code: text(`Organization                Requirement in their words               What fits
--------------------------  ---------------------------------------  ------------------------------
Swiss watch retailer        "Customer data must stay in Switzerland"  A public region in Switzerland
US defense supplier         "Systems for government contracts must    Azure Government
                            run in the government cloud"
Game studio entering China  "Players in mainland China must be        Azure operated by 21Vianet
                            served from inside the country"`),
        steps: [
          'The retailer has a data residency requirement. Any public region in the right country or geography meets it.',
          'The defense supplier needs the isolated instance built for US government work, which is a sovereign cloud.',
          'Azure in China is a separate instance with a local operator, so the studio uses that instance for those players.',
          'In none of the three cases do availability zones or region pairs decide the answer; they are about resilience, not about who operates the cloud.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating a region pair as automatic disaster recovery',
        text: 'A pair is a relationship between regions, not a service. Your virtual machines are not copied to the other region and nobody switches your users over. Some services can be configured to use the pair; everything else you deploy and plan yourself.',
      },
      {
        title: 'Using resource groups or subscriptions to get resilience',
        text: 'Two machines in two resource groups, or in two subscriptions, can sit in the same rack. Logical containers say nothing about physical placement. For resilience, use zones and regions.',
      },
      {
        title: 'Assuming resources must live in their resource group’s region',
        text: 'The group’s location is where Azure keeps the information about the group. A group located in one region can contain resources from several others. Group by lifecycle, not by geography.',
      },
      {
        title: 'Assuming every region has zones and a pair',
        text: 'Many regions offer availability zones, but not all, and many newer regions are not paired. Check what a region offers before designing around it.',
      },
      {
        title: 'Assigning at the wrong level',
        text: 'Too high, and people or rules reach things they should not. Too low (for example on each resource), and the assignment must be repeated and misses whatever is created later. Pick the lowest level that contains everything intended.',
      },
    ],
    docs: [
      doc(
        'What are Azure regions?',
        'https://learn.microsoft.com/en-us/azure/reliability/regions-overview',
      ),
      doc(
        'Azure region pairs and nonpaired regions',
        'https://learn.microsoft.com/en-us/azure/reliability/regions-paired',
      ),
      doc(
        'What are availability zones?',
        'https://learn.microsoft.com/en-us/azure/reliability/availability-zones-overview',
      ),
      doc(
        'What is Azure Resource Manager?',
        'https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/overview',
      ),
      doc(
        'What are Azure management groups?',
        'https://learn.microsoft.com/en-us/azure/governance/management-groups/overview',
      ),
      doc(
        'What is Azure Government?',
        'https://learn.microsoft.com/en-us/azure/azure-government/documentation-government-welcome',
      ),
    ],
  },
  {
    skillId: 'azf-compute',
    version: 1,
    versions: VERSIONS,
    summary:
      'The ways to run software on Azure (virtual machines, containers and functions), the options built around virtual machines (scale sets, availability sets, Azure Virtual Desktop), what a virtual machine needs, and how to choose where to host an application.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Compute means processing power: somewhere for your program to run. Azure offers it in several forms, and the forms differ mainly in one thing: how much of the stack underneath your code you look after yourself. At one end you get a whole computer and manage everything on it. At the other end you hand over a few lines of code and Azure does the rest.',
      },
      {
        kind: 'list',
        items: [
          'Virtual machine (VM): a complete computer implemented in software, with virtual processors, memory, disks and a full operating system (Windows or Linux). Many VMs share one physical server, each believing it has the hardware to itself. You choose, configure and patch the operating system.',
          'Container: a package holding one application and everything it depends on (libraries, settings). Containers on a host share that host’s operating system kernel, the core of the operating system, so a container is much smaller than a VM and starts in seconds.',
          'Function: a small piece of code that runs when something happens (a web request arrives, a timer fires, a message appears). You do not see or manage servers at all, which is why this style is called serverless.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  subgraph VM["Virtual machines"]
    direction TB
    A1["Your application"] --> O1["Your operating system"] --> H1["Azure: virtual hardware"]
  end
  subgraph CT["Containers"]
    direction TB
    A2["Your application and its libraries"] --> O2["Shared kernel of the host"] --> H2["Azure: host and hardware"]
  end
  subgraph FN["Functions"]
    direction TB
    A3["Your code and a trigger"] --> O3["Azure: runtime and scaling"] --> H3["Azure: servers"]
  end`,
        caption:
          'What you bring and what is underneath it. With virtual machines you manage the operating system; with containers you bring a packaged application that shares its host’s kernel; with functions you bring only code and a trigger.',
      },
      {
        kind: 'paragraph',
        text: 'Around the plain virtual machine, Azure offers three options that solve particular problems. A Virtual Machine Scale Set runs a group of load-balanced VMs and changes how many there are, automatically, as demand rises and falls or on a schedule. An availability set arranges a fixed group of VMs inside a datacenter so that a hardware fault or planned maintenance does not hit all of them together. Azure Virtual Desktop is different in kind: it delivers Windows desktops and applications, running in Azure, to people on their own devices.',
      },
      {
        kind: 'paragraph',
        text: 'A virtual machine is never a single item. Creating one also involves a resource group to hold it, a disk for the operating system (and optionally data disks), a virtual network with a subnet, a network interface that connects the machine to that subnet, and, only if it must be reached directly from the internet, a public IP address. You also pick a size, which fixes the number of virtual processors and the amount of memory, and an image, which is the operating system it starts from.',
      },
      {
        kind: 'paragraph',
        text: 'Finally, hosting. If what you have is an application rather than a wish for servers, Azure has managed platforms. Azure App Service runs web applications and APIs from your code. For containers there are three services at different levels: Azure Container Instances runs a container with nothing else to set up, Azure Container Apps runs containerized applications and scales them for you without exposing a cluster, and Azure Kubernetes Service (AKS) gives you managed Kubernetes, the widely used system for orchestrating many containers.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A reliable first question for any hosting scenario: does the workload need something from the operating system (a driver, a registry setting, a specific version)? If yes, it needs a virtual machine. If no, a managed platform means less to run.',
      },
    ],
    concepts: [
      {
        term: 'Azure Virtual Machines',
        text: 'Infrastructure as a service: full control of the operating system and everything installed on it, and full responsibility for patching and securing it. The natural home for software moved unchanged from a company server room ("lift and shift") and for anything needing operating system access.',
      },
      {
        term: 'Azure Virtual Machine Scale Sets',
        text: 'A way to create and manage a group of load-balanced virtual machines as one unit. The number of machines grows and shrinks automatically with demand or by schedule, and the group can be spread over availability zones. Choose it when the requirement is "more machines when busy, fewer when quiet".',
      },
      {
        term: 'Availability set',
        text: 'A logical grouping that spreads VMs over fault domains (machines sharing a power source and network switch) and update domains (machines that Azure may restart together during planned maintenance, one domain at a time). It costs nothing extra beyond the VMs. It does not add machines and does not protect against the loss of the datacenter; availability zones give that stronger protection.',
      },
      {
        term: 'Azure Virtual Desktop',
        text: 'A desktop and application virtualization service. Users get a full Windows desktop, or single applications, that run in Azure and appear on a PC, Mac, tablet or in a browser, so data stays off the device. Microsoft runs the connecting services; you manage the desktop images and the session machines. Windows Enterprise multi-session lets several people share one VM.',
      },
      {
        term: 'Azure App Service',
        text: 'A managed platform for web applications, REST APIs and mobile back ends, in languages such as .NET, Java, Node.js and Python. You deploy code (or a container); Azure provides the servers, patches them and scales the application. It is the default answer to "host a website without managing servers".',
      },
      {
        term: 'Azure Functions',
        text: 'Event-driven serverless compute. A function is code plus a trigger (an HTTP request, a schedule, a new message or file). The platform runs as many copies as events require and none when nothing happens; on a consumption plan you pay for executions. Best for short, occasional or bursty tasks, poor for something that is busy all day.',
      },
      {
        term: 'Azure Container Instances, Azure Container Apps and AKS',
        text: 'Three ways to run containers. Container Instances: the quickest way to run a single container or a simple job, with no orchestration. Container Apps: a serverless platform for applications and microservices in containers, with automatic scaling down to zero and no cluster to operate. AKS: managed Kubernetes for teams that want the full Kubernetes interface and control, with Azure running the control plane.',
      },
    ],
    examples: [
      {
        title: 'Three workloads, three compute types',
        goal: 'A regional newspaper is moving to Azure. Pick a compute type for each of its three workloads.',
        code: text(`Workload                                    Deciding fact                       Compute type
------------------------------------------  ----------------------------------  ---------------
Typesetting system from 2009; vendor         Needs a particular Windows version   Virtual machine
insists on its own printer drivers           and drivers
Search service built by the web team,        Packaged with its libraries; must    Container
tested on laptops, run in several copies     run the same everywhere
Send a push notification when an editor      Seconds of work, a few times an      Function
marks a story as breaking news               hour, triggered by an event`),
        steps: [
          'The typesetting system depends on the operating system, so only a virtual machine will do. The paper accepts the patching work that comes with it.',
          'The search service is a self-contained package that must behave identically on a laptop and in production: that is what containers are for.',
          'The notification is a reaction to an event and takes seconds. A function runs only then, and nothing is billed for the hours in between on a consumption plan.',
          'Notice that the same organization uses all three. The choice is per workload, not per company.',
        ],
      },
      {
        title: 'Scale set, availability set or zones?',
        goal: 'Four situations that sound alike. Decide what each one is really asking for.',
        code: text(`Requirement                                              Answer
-------------------------------------------------------  ---------------------------------
"Add web servers on Black Friday, remove them after"      Virtual Machine Scale Set
"A failed rack must not stop all three of our VMs"        Availability set (fault domains)
"Host maintenance must not restart all VMs together"      Availability set (update domains)
"Keep running if a whole datacenter goes dark"            VMs or a scale set across zones`),
        steps: [
          'Changing the number of machines is the job of a scale set. An availability set never creates or removes machines.',
          'Fault domains separate machines by power source and network switch; update domains separate them by when maintenance may restart them. Both live inside one datacenter.',
          'A datacenter-wide failure can reach every fault domain of an availability set. Only availability zones place machines in different datacenters.',
          'The options combine: a scale set can span zones, giving automatic scaling and datacenter-level resilience together.',
        ],
      },
      {
        title: 'Choosing a host for a new application',
        goal: 'A bicycle rental startup has four pieces of software and wants to operate as little as possible. Walk down from "least to manage" until the requirement is met.',
        code: text(`Piece of software                               Chosen host                 Why not something simpler or bigger
----------------------------------------------  --------------------------  ------------------------------------
Customer website (Node.js code)                  Azure App Service           No OS needs; a VM would add patching
Nightly invoice run, started by a timer          Azure Functions             Runs minutes per day; no server needed
Five containerized services with uneven traffic  Azure Container Apps        Team has no Kubernetes experience
One-off container that converts old GPS data     Azure Container Instances   A single run; nothing to orchestrate`),
        steps: [
          'The website is ordinary web code. App Service runs it and scales it; a virtual machine would work but adds an operating system to maintain.',
          'A task started by a clock that runs briefly is a function.',
          'Several containers that must scale with traffic need more than Container Instances offers. Container Apps provides scaling without a cluster. If the team had Kubernetes expertise and wanted its full control, AKS would be the alternative.',
          'A container that runs once and exits needs no platform around it: Container Instances.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Believing serverless means there are no servers',
        text: 'Servers exist; they are simply not your concern. You do not choose, see or patch them, and capacity follows the workload automatically. That is the meaning of the word.',
      },
      {
        title: 'Confusing availability sets with availability zones',
        text: 'The names are close, the protection is not. An availability set spreads VMs within a datacenter (racks and maintenance groups). Availability zones are different datacenters. If the scenario says "datacenter failure", the answer involves zones.',
      },
      {
        title: 'Expecting an availability set to scale',
        text: 'An availability set arranges the machines you created. It never adds one. Automatic growth and shrinkage is what a Virtual Machine Scale Set does.',
      },
      {
        title: 'Reaching for a virtual machine out of habit',
        text: 'A VM can run almost anything, which makes it tempting, but it brings operating system updates, security hardening and capacity planning with it. Use it when the workload needs that control, not by default.',
      },
      {
        title: 'Thinking Azure Virtual Desktop is just a VM with remote access',
        text: 'It is a managed service around session machines: Microsoft runs the brokering and gateway parts, users connect from many device types or a browser, and with multi-session several users share a machine. A lone VM with remote desktop switched on offers none of that.',
      },
    ],
    docs: [
      doc(
        'Virtual machines in Azure',
        'https://learn.microsoft.com/en-us/azure/virtual-machines/overview',
      ),
      doc(
        'What are Virtual Machine Scale Sets?',
        'https://learn.microsoft.com/en-us/azure/virtual-machine-scale-sets/overview',
      ),
      doc(
        'Availability sets overview',
        'https://learn.microsoft.com/en-us/azure/virtual-machines/availability-set-overview',
      ),
      doc(
        'What is Azure Virtual Desktop?',
        'https://learn.microsoft.com/en-us/azure/virtual-desktop/overview',
      ),
      doc('App Service overview', 'https://learn.microsoft.com/en-us/azure/app-service/overview'),
      doc(
        'Azure Functions overview',
        'https://learn.microsoft.com/en-us/azure/azure-functions/functions-overview',
      ),
      doc(
        'Azure Container Apps overview',
        'https://learn.microsoft.com/en-us/azure/container-apps/overview',
      ),
      doc(
        'What is Azure Container Instances?',
        'https://learn.microsoft.com/en-us/azure/container-instances/container-instances-overview',
      ),
      doc(
        'What is Azure Kubernetes Service (AKS)?',
        'https://learn.microsoft.com/en-us/azure/aks/what-is-aks',
      ),
    ],
  },
  {
    skillId: 'azf-networking',
    version: 1,
    versions: VERSIONS,
    summary:
      'How resources in Azure talk to each other, to the internet and to a company’s own network: virtual networks and subnets, peering, Azure DNS, VPN Gateway and ExpressRoute, and the difference between public and private endpoints.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A network is what lets computers exchange data. Every device on a network has an IP address, a number that works like a postal address. Some addresses are public: reachable from anywhere on the internet. Others are private: they only mean something inside one network, like room numbers inside a building. Most of Azure networking is about deciding which things get which kind of address, and which networks are joined together.',
      },
      {
        kind: 'paragraph',
        text: 'The basic building block is the Azure virtual network: a private network that you define inside Azure. You give it a range of private addresses, and resources you place in it (virtual machines, for instance) receive addresses from that range and can talk to each other. It is isolated: another customer’s network, or another of your own networks, cannot reach into it unless you connect them. A virtual network lives in one region and one subscription.',
      },
      {
        kind: 'paragraph',
        text: 'You divide a virtual network into subnets. A subnet is a slice of the address range. Slicing lets you group resources by role (web servers here, databases there) and apply different traffic rules to each group. Resources in different subnets of the same network can still reach each other unless a rule says otherwise.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  subgraph ONP["Company site"]
    OFFICE["Office network"]
  end
  subgraph HUB["Virtual network: shop (West Europe)"]
    WEB["Subnet: web servers"]
    DATA["Subnet: databases"]
    GW["Gateway subnet: VPN or ExpressRoute gateway"]
    PE["Private endpoint for a storage account"]
  end
  subgraph SPOKE["Virtual network: analytics (East US)"]
    JOBS["Subnet: analysis machines"]
  end
  OFFICE -- "VPN tunnel over the internet, or ExpressRoute private circuit" --- GW
  HUB -- "Peering over the Microsoft backbone" --- SPOKE
  WEB --> DATA
  WEB --> PE`,
        caption:
          'One virtual network with subnets, joined to a second virtual network by peering and to a company site through a gateway. A private endpoint gives a storage account a private address inside the network.',
      },
      {
        kind: 'paragraph',
        text: 'Connections come in two families. To join two virtual networks, use peering: once peered, resources in both use private addresses to reach each other, and the traffic travels on Microsoft’s own backbone network, not the internet. To join a virtual network to something outside Azure, such as an office or a company datacenter ("on premises"), there are two services:',
      },
      {
        kind: 'list',
        items: [
          'Azure VPN Gateway: builds an encrypted tunnel across the public internet. Site-to-site connects a whole office network; point-to-site connects a single device, such as one laptop. It uses the internet line you already have, so it is quick and inexpensive to set up.',
          'Azure ExpressRoute: a private connection from your site into the Microsoft cloud, arranged through a connectivity provider. The traffic does not travel over the public internet, which brings more consistent speed and latency and higher reliability. It costs more and takes longer to arrange.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Two more ideas complete the picture. DNS, the Domain Name System, translates names that people can remember into IP addresses. Azure DNS hosts your domain’s records on Microsoft’s infrastructure, and private DNS zones do the same for names that should only work inside your virtual networks. And every service is reached at an endpoint: a public endpoint is an address on the internet; a private endpoint is a private address inside your virtual network that leads to an Azure service, such as a database or a storage account, without leaving the Microsoft network.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'For connection questions, name both ends first. Virtual network to virtual network: peering. Office or datacenter to virtual network: VPN Gateway or ExpressRoute. One laptop to virtual network: point-to-site VPN. Virtual network to a managed Azure service, privately: private endpoint.',
      },
    ],
    concepts: [
      {
        term: 'Azure virtual network',
        text: 'Your own private, isolated network in Azure, with an address range you choose. It lets Azure resources communicate with each other, with the internet and with on-premises networks. It is scoped to a single region; resources in another region need a network there, connected to the first.',
      },
      {
        term: 'Subnet',
        text: 'A subdivision of a virtual network’s address range. Subnets organize resources and are the level at which traffic filtering rules are commonly applied. A subnet belongs to exactly one virtual network.',
      },
      {
        term: 'Virtual network peering',
        text: 'A direct link between two virtual networks. It works between networks in the same region and in different regions (global peering), and across subscriptions. No gateway is required, and traffic stays on the Microsoft backbone. Peering is not transitive: if X is peered with Y and Y with Z, X and Z are still strangers until they are peered too.',
      },
      {
        term: 'Azure DNS',
        text: 'A hosting service for DNS domains. Records are managed with the same sign-in, tools and billing as other Azure resources, and queries are answered from Microsoft’s global infrastructure. Public zones serve names for the internet. Private DNS zones serve custom names inside virtual networks, with no DNS servers for you to run.',
      },
      {
        term: 'Azure VPN Gateway',
        text: 'A gateway, placed in its own subnet of a virtual network, that sends encrypted traffic over the public internet. Site-to-site joins an on-premises network through a VPN device there; point-to-site joins individual computers. It is also a common low-cost backup path for an ExpressRoute connection.',
      },
      {
        term: 'Azure ExpressRoute',
        text: 'A private connection between on-premises networks and Microsoft cloud services, set up with a connectivity provider. Because it avoids the public internet it offers more reliability, faster speeds and consistent latency. Choose it when policy forbids the internet as a carrier or when performance must be predictable.',
      },
      {
        term: 'Public and private endpoints',
        text: 'An endpoint is the address where a service answers. A public endpoint has a public IP address and can be reached over the internet (access is still controlled by sign-in and firewall rules). A private endpoint is a network interface with a private IP address from your virtual network that connects privately to an Azure service; on-premises networks can reach it too, through a VPN or ExpressRoute.',
      },
    ],
    examples: [
      {
        title: 'Connecting a company to Azure: VPN or ExpressRoute',
        goal: 'Two organizations need their own premises linked to a virtual network. Compare the two services on the points that decide between them.',
        code: text(`                         VPN Gateway (site-to-site)     ExpressRoute
-----------------------  -----------------------------  ------------------------------
Carrier                  The public internet            Private circuit via a provider
Encrypted tunnel         Yes, that is how it works      Not over the internet at all
Time to set up           Short                          Longer (provider involved)
Cost                     Lower                          Higher
Latency and reliability  Varies with the internet       Consistent, higher reliability

Flower wholesaler, 12 staff, wants file servers in Azure soon   -> VPN Gateway
Airline, booking systems, policy: no traffic over the internet  -> ExpressRoute`),
        steps: [
          'Both services join an on-premises network to a virtual network. The difference is the road the traffic takes.',
          'The wholesaler values speed of setup and low cost and has no objection to encrypted traffic on the internet: a site-to-site VPN.',
          'The airline has a rule that excludes the internet and needs predictable performance: ExpressRoute.',
          'Many large organizations use both: ExpressRoute as the main path and a VPN as a standby.',
        ],
      },
      {
        title: 'Three virtual networks and what peering does not do',
        goal: 'A museum group has a shared-services network and one network per museum. Work out who can reach whom.',
        code: text(`Peerings in place:
  shared  <-->  museum-north
  shared  <-->  museum-south

Can reach each other:
  shared and museum-north        yes (peered)
  shared and museum-south        yes (peered)
  museum-north and museum-south  no  (not peered; peering is not transitive)

To allow the last pair: add a peering  museum-north <--> museum-south`),
        steps: [
          'Each peering is an agreement between exactly two networks.',
          'Both museums can use the shared services, because each is peered with that network.',
          'The two museums cannot reach each other through the shared network just because both are attached to it.',
          'If they should communicate, they get a peering of their own. The networks may be in different regions or subscriptions; peering handles both.',
        ],
      },
      {
        title: 'Public endpoint or private endpoint for a database',
        goal: 'A payroll company uses a managed database from virtual machines in its virtual network. Decide how the database should be reached.',
        code: text(`Option                              Address used    Path of the traffic        Reachable from internet
----------------------------------  --------------  -------------------------  -----------------------
Public endpoint (default)           Public IP       Via the service's public   Yes (subject to sign-in
                                                    address                    and firewall rules)
Private endpoint in the network     Private IP      Stays on the Microsoft     Not through this address
                                    from a subnet   network

Decision: private endpoint, and public network access switched off.`),
        steps: [
          'A public endpoint is convenient and can be restricted, but the database still has an address on the internet.',
          'A private endpoint places a network interface for the database in one of the company’s subnets. The virtual machines use a private address, as if the database were in their own network.',
          'With public access turned off, the private address is the only way in.',
          'If the head office is connected by VPN or ExpressRoute, its computers can use the same private address.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Assuming ExpressRoute is "a faster VPN"',
        text: 'They are different kinds of connection. A VPN is a tunnel through the internet. ExpressRoute is a private circuit that never uses the internet and is arranged with a provider. The distinguishing question is always whether the internet carries the traffic.',
      },
      {
        title: 'Using peering to reach an office',
        text: 'Peering only exists between Azure virtual networks. Anything outside Azure is connected with VPN Gateway or ExpressRoute.',
      },
      {
        title: 'Expecting peering to pass traffic along a chain',
        text: 'Peering is not transitive. Two networks that are each peered with a third are not thereby connected to each other.',
      },
      {
        title: 'Thinking a private endpoint is a locked-down public endpoint',
        text: 'Restricting a public endpoint with firewall rules reduces who may call it, but the address is still public. A private endpoint is a different thing: a private address inside your network. If the requirement is "no exposure to the internet", only the second satisfies it.',
      },
      {
        title: 'Expecting one virtual network to cover the world',
        text: 'A virtual network belongs to one region. A presence in three regions means three virtual networks, connected by peering.',
      },
    ],
    docs: [
      doc(
        'What is Azure Virtual Network?',
        'https://learn.microsoft.com/en-us/azure/virtual-network/virtual-networks-overview',
      ),
      doc(
        'Virtual network peering',
        'https://learn.microsoft.com/en-us/azure/virtual-network/virtual-network-peering-overview',
      ),
      doc('What is Azure DNS?', 'https://learn.microsoft.com/en-us/azure/dns/dns-overview'),
      doc(
        'What is Azure VPN Gateway?',
        'https://learn.microsoft.com/en-us/azure/vpn-gateway/vpn-gateway-about-vpngateways',
      ),
      doc(
        'What is Azure ExpressRoute?',
        'https://learn.microsoft.com/en-us/azure/expressroute/expressroute-introduction',
      ),
      doc(
        'What is a private endpoint?',
        'https://learn.microsoft.com/en-us/azure/private-link/private-endpoint-overview',
      ),
    ],
  },
  {
    skillId: 'azf-storage',
    version: 1,
    versions: VERSIONS,
    summary:
      'The Azure Storage services and what each is for, how access tiers and redundancy options trade cost against speed and safety, what a storage account is, and the tools for moving files and migrating to Azure.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Storage is where data stays when nothing is running. Azure Storage is not one service but a family, because data comes in different shapes: big files, shared folders, short messages, simple records, and the disks of virtual machines. Choosing well starts with naming the shape.',
      },
      {
        kind: 'list',
        items: [
          'Azure Blob Storage: object storage for unstructured data. A blob ("binary large object") is any file: a photo, a video, a backup, a log. Blobs are reached over the web by address and are organized in containers.',
          'Azure Files: managed file shares, the cloud form of a shared network drive. Computers in Azure and on premises mount a share using the standard SMB or NFS protocols, so existing programs that expect a folder keep working.',
          'Azure Queue Storage: a store for large numbers of small messages. One part of an application drops a message in; another part picks it up later. This decouples the parts so that neither has to wait for the other.',
          'Azure Table Storage: a store for structured, non-relational data. Each record (entity) has a key and a set of attributes, and records need not share the same attributes.',
          'Azure managed disks: block storage volumes for virtual machines, used as operating system and data disks. Azure manages the storage behind them.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Blobs, files, queues and tables live inside a storage account: a resource that groups them, gives them a unique address on the web and carries the settings they share. Two of those settings matter most: how the data is copied for safety (redundancy), and, for blobs, how warm the data is (the access tier).',
      },
      {
        kind: 'paragraph',
        text: 'Access tiers exist because data cools down. A photo is viewed often in its first week and almost never after a year. Azure lets you pay less to keep data that you read less, in exchange for paying more, or waiting, when you do read it. The tiers, from warmest to coolest, are hot, cool, cold and archive. The first three are online: a blob opens immediately. Archive is offline: a blob must first be rehydrated (brought back to an online tier), which can take hours.',
      },
      {
        kind: 'paragraph',
        text: 'Redundancy answers a different question: which failure must the data survive? Azure Storage always keeps several copies. The options differ in where the copies are.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  subgraph P["Primary region"]
    direction TB
    LRS["LRS: copies in one datacenter"]
    ZRS["ZRS: copies across availability zones"]
  end
  subgraph S["Secondary region"]
    COPY["Copies in one datacenter"]
  end
  LRS -- "GRS adds an asynchronous copy" --> COPY
  ZRS -- "GZRS adds an asynchronous copy" --> COPY
  COPY -. "RA-GRS and RA-GZRS: readable at any time" .-> READ["Read requests"]`,
        caption:
          'The redundancy options. LRS and ZRS stay in the primary region; GRS and GZRS add a copy in a secondary region; the read-access variants let applications read that copy without a failover.',
      },
      {
        kind: 'paragraph',
        text: 'The last part of the topic is getting data and systems into Azure. For files there are three tools with different drivers: AzCopy (a command you type or script), Azure Storage Explorer (an application you click) and Azure File Sync (a service that keeps a Windows file server in step with an Azure file share). For moving on a larger scale there are two services: Azure Migrate, which discovers, assesses and migrates servers, databases and applications, and Azure Data Box, a rugged storage device shipped to you for transferring very large amounts of data without using the network.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Redundancy is not backup. All copies reflect the same current state, so a file that is deleted or overwritten is deleted or overwritten in every copy. Redundancy protects against hardware and site failures, not against mistakes.',
      },
    ],
    concepts: [
      {
        term: 'Choosing a storage service',
        text: 'Match the shape of the data. Files served or stored as objects: Blob Storage. A shared folder that programs open with ordinary file operations: Azure Files. Work items passed between parts of an application: Queue Storage. Simple keyed records without relations: Table Storage. A drive for a virtual machine: managed disks.',
      },
      {
        term: 'Blob access tiers',
        text: 'Hot: highest cost to store, lowest to read; for data in active use. Cool: for infrequently used data kept at least 30 days. Cold: for rarely used data kept at least 90 days that must still open at once. Archive: lowest cost to store, highest to read, offline, kept at least 180 days. Removing or moving a blob before its tier’s minimum period brings an early deletion charge. An account has a default tier (hot, cool or cold); archive is set on individual blobs. A smart tier option can move blobs between the online tiers automatically according to use.',
      },
      {
        term: 'Redundancy in the primary region: LRS and ZRS',
        text: 'Locally redundant storage (LRS) keeps the copies in a single datacenter: the cheapest option, safe against a failed disk or rack, not against losing the building. Zone-redundant storage (ZRS) spreads the copies across availability zones of the region, so data stays readable and writable when a zone fails, and nothing leaves the region.',
      },
      {
        term: 'Redundancy with a secondary region: GRS, GZRS and read access',
        text: 'Geo-redundant storage (GRS) is LRS in the primary region plus an asynchronous copy in a secondary region hundreds of miles away. Geo-zone-redundant storage (GZRS) is ZRS in the primary region plus the same far copy. With both, the far copy can be used only after a failover. The read-access variants (RA-GRS, RA-GZRS) allow reading it at any time. Asynchronous means the far copy can lag slightly behind.',
      },
      {
        term: 'Storage accounts and their types',
        text: 'A storage account’s name is part of every address in it (for example `https://<account>.blob.core.windows.net`), so it must be unique in all of Azure: 3 to 24 lowercase letters and numbers. Standard general-purpose v2 is the recommended type for most uses and offers blobs, files, queues and tables. Premium types use solid-state drives for low latency and are specialized: premium block blobs, premium file shares, premium page blobs. The type cannot be changed afterwards.',
      },
      {
        term: 'AzCopy, Azure Storage Explorer and Azure File Sync',
        text: 'AzCopy is a command-line utility that copies blobs and files to, from and between storage accounts; being a command, it can be scripted and scheduled. Storage Explorer is a desktop application for Windows, macOS and Linux with a graphical view of blobs, files, queues and tables. File Sync installs on Windows Server and synchronizes its folders with an Azure file share; with cloud tiering, seldom-used files are kept only in Azure while still appearing in place.',
      },
      {
        term: 'Azure Migrate and Azure Data Box',
        text: 'Azure Migrate is the hub for moving workloads: it discovers what runs on premises, assesses readiness, size and cost, and carries out the migration. Data Box is for volume: Microsoft ships a device, you copy data to it locally, send it back, and the data is uploaded to your storage account. The device is encrypted and wiped afterwards, and it also works in the other direction, exporting data from Azure. It suits tens of terabytes and more when the network is slow or absent.',
      },
    ],
    examples: [
      {
        title: 'Picking an access tier',
        goal: 'A veterinary chain stores four kinds of files as blobs. Choose a tier for each from how often it is read, how fast it must open and how long it stays.',
        code: text(`Data                               Read how often   Must open    Kept for   Tier
---------------------------------  ---------------  -----------  ---------  -------
X-ray images of current patients   Daily            At once      Weeks      Hot
Last quarter's appointment exports Now and then     At once      4 months   Cool
Treatment videos of past patients  Almost never     At once      3 years    Cold
Tax records                        Practically no   Next day ok  10 years   Archive`),
        steps: [
          'Daily use means hot: paying more for storage is worth it because reading is cheap and frequent.',
          'The exports are read occasionally and stay well past 30 days, so cool lowers the storage bill without an early deletion charge.',
          'The videos are almost never read but a vet may need one during a consultation, so they must stay online: cold is the cheapest online tier, and three years is far beyond its 90-day minimum.',
          'Tax records can wait hours for rehydration and stay for years: archive, the cheapest place to keep data.',
          'Had the exports been deleted after two weeks, hot would have been the safer choice: cooler tiers penalize data that leaves early.',
        ],
      },
      {
        title: 'Reading a redundancy abbreviation',
        goal: 'Decode the six options into two questions (how is the primary region protected, and is there a far copy), then choose for two cases.',
        code: text(`Option    Primary region        Secondary region   Far copy readable without failover
--------  --------------------  -----------------  ----------------------------------
LRS       One datacenter        none               -
ZRS       Across zones          none               -
GRS       One datacenter (LRS)  yes, asynchronous  no
RA-GRS    One datacenter (LRS)  yes, asynchronous  yes
GZRS      Across zones (ZRS)    yes, asynchronous  no
RA-GZRS   Across zones (ZRS)    yes, asynchronous  yes

Case 1: test data that can be regenerated, budget is tight          -> LRS
Case 2: land registry; must survive a regional disaster; a public
        lookup site should keep working read-only meanwhile          -> RA-GRS or RA-GZRS`),
        steps: [
          'The letters are a recipe. Z means zones in the primary region. G means a second region. RA means that second region can be read at any time.',
          'Case 1 has nothing worth protecting beyond hardware faults, so the cheapest option is right.',
          'Case 2 needs a far copy (G) that is readable during an outage (RA). Whether to add Z depends on whether a zone failure in the primary region may interrupt service.',
          'More protection costs more. The task is to buy the protection the scenario asks for and no more.',
        ],
      },
      {
        title: 'Choosing how to move data',
        goal: 'An engineering firm has four separate jobs. Pick the tool for each.',
        code: text(`Job                                                        Tool
---------------------------------------------------------  ---------------------
Upload this week's drawings, about 40 GB, once, by hand     Azure Storage Explorer
Copy new survey files to Azure every night, unattended      AzCopy in a script
Keep the office file server but centralize files in Azure   Azure File Sync
Move a 90 TB project archive from a site with a weak link   Azure Data Box
Find out which of 60 servers can move to Azure, then move   Azure Migrate`),
        steps: [
          'A person doing a one-off upload is best served by a graphical tool.',
          'Anything unattended and repeated wants a command that a scheduler can run: AzCopy.',
          'File Sync is the only one of these that keeps a server and a share continuously synchronized and lets the server stay in use.',
          'When the amount of data is large compared with the network, ship it: Data Box.',
          'Assessment and migration of servers is a different job from copying files, and Azure Migrate is the service for it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Choosing archive for anything that is rarely read',
        text: 'Archive is offline. If the data must open immediately when it is finally needed, archive fails the requirement however rarely that happens. Use cold or cool for rare-but-immediate.',
      },
      {
        title: 'Ignoring how long the data will stay',
        text: 'Cool, cold and archive each expect a minimum stay (30, 90 and 180 days). Short-lived data placed in a cooler tier can cost more than leaving it warmer, because of the early deletion charge.',
      },
      {
        title: 'Assuming geo-redundant data can be read from the second region',
        text: 'With GRS and GZRS the secondary copy is a standby that becomes usable after a failover. Reading it while the primary is up, or during an outage before failover, requires RA-GRS or RA-GZRS.',
      },
      {
        title: 'Using Blob Storage where a file share is expected',
        text: 'Both hold files, but a program that opens a path on a shared drive needs file-share behavior, which is Azure Files. Blob Storage is addressed as objects over the web.',
      },
      {
        title: 'Treating AzCopy, File Sync and Data Box as interchangeable',
        text: 'AzCopy copies when run. File Sync keeps a Windows file server and an Azure file share continuously in step. Data Box physically transports bulk data. Each fits a different situation: a repeated or one-off network copy, an ongoing hybrid file server, a transfer too big for the line.',
      },
    ],
    docs: [
      doc(
        'Introduction to Azure Storage',
        'https://learn.microsoft.com/en-us/azure/storage/common/storage-introduction',
      ),
      doc(
        'Access tiers for blob data',
        'https://learn.microsoft.com/en-us/azure/storage/blobs/access-tiers-overview',
      ),
      doc(
        'Azure Storage redundancy',
        'https://learn.microsoft.com/en-us/azure/storage/common/storage-redundancy',
      ),
      doc(
        'Storage account overview',
        'https://learn.microsoft.com/en-us/azure/storage/common/storage-account-overview',
      ),
      doc(
        'Get started with AzCopy',
        'https://learn.microsoft.com/en-us/azure/storage/common/storage-use-azcopy-v10',
      ),
      doc(
        'What is Azure File Sync?',
        'https://learn.microsoft.com/en-us/azure/storage/file-sync/file-sync-introduction',
      ),
      doc(
        'What is Azure Migrate?',
        'https://learn.microsoft.com/en-us/azure/migrate/migrate-services-overview',
      ),
      doc(
        'What is Azure Data Box?',
        'https://learn.microsoft.com/en-us/azure/databox/data-box-overview',
      ),
    ],
  },
];
