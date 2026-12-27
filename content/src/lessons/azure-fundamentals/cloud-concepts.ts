import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const CURRENT = 'Microsoft Azure and the AZ-900 study guide (skills measured as of July 20, 2026)';

export const cloudConceptsLessons: readonly LessonSource[] = [
  {
    skillId: 'azf-cloud-computing',
    version: 1,
    versions: CURRENT,
    summary:
      'What cloud computing is, how responsibility is divided between you and the provider, the public, private and hybrid cloud models, and how the cloud is paid for: by consumption, with several pricing options and serverless as the extreme case.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every application needs computers to run on, disks for its data and a network to reach its users. The traditional way to get them is to buy them: an organization fits out a room (a datacenter), orders servers, waits for delivery, installs them, and employs people to keep the power, cooling, hardware and software in order. Equipment that you own and run in your own building is called on-premises.',
      },
      {
        kind: 'paragraph',
        text: 'Cloud computing is the delivery of computing services over the internet. A cloud provider, such as Microsoft with Azure, builds very large datacenters and rents out what is in them: virtual machines (computers that exist as software on the provider’s hardware), storage, databases, networking, and newer services such as artificial intelligence. You ask for a resource through a website or a program and have it within minutes. You are not limited by the hardware you happen to own, so growing no longer starts with a building project.',
      },
      {
        kind: 'paragraph',
        text: 'When you run everything on-premises, every task is yours. In the cloud the tasks are divided between you and the provider, and the division is called the shared responsibility model. It has three parts:',
      },
      {
        kind: 'list',
        items: [
          'Always the provider: the physical datacenter, the physical network and the physical hosts (the real servers). You are not in the building, so you could not look after them.',
          'Always you: the information and data you store, the devices you allow to connect, and the accounts and identities in your environment. Only you know what your data is and who should see it.',
          'Depends on the service: operating systems, network controls, applications, and the identity infrastructure. The more complete the service you rent, the more of these the provider takes on.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A database shows the middle part at work. If you rent a virtual machine and install a database engine on it, you maintain that engine. If you rent the database itself as a managed service, the provider maintains the engine. In both cases the rows you put into it are your data, and they remain your responsibility.',
      },
      {
        kind: 'paragraph',
        text: 'Clouds also differ in who may use them. This is the cloud model, also called the deployment model. A public cloud is built and run by a provider and is open to anyone who wants to buy. A private cloud is used by a single organization. A hybrid cloud connects a private cloud and a public cloud so that they work as one environment. The choice mostly comes down to what has to stay on hardware dedicated to you:',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TD
  A[A set of systems to place] --> B{Must they run on hardware dedicated to you?}
  B -- None of them --> P[Public cloud]
  B -- All of them --> V[Private cloud]
  B -- Some of them --> H[Hybrid cloud]`,
        caption:
          'Choosing a cloud model: if nothing has to run on hardware dedicated to you, use a public cloud; if everything does, use a private cloud; if only some systems do, connect a private and a public cloud as a hybrid cloud.',
      },
      {
        kind: 'paragraph',
        text: 'The cloud changes how computing is paid for as well. Finance teams distinguish capital expenditure (CapEx), which is money spent up front on physical things such as servers and datacenter space, from operational expenditure (OpEx), which is money spent over time on services. Buying a datacenter is CapEx. Cloud computing follows the consumption-based model: you pay for the resources you use and nothing more, so it is OpEx. There is no up-front cost, you do not pay for capacity that sits unused, and you can add resources when demand rises and release them when it falls.',
      },
      {
        kind: 'paragraph',
        text: 'Within the consumption-based model, Azure offers several pricing options. They differ in what you promise in return for a lower price:',
      },
      {
        kind: 'list',
        items: [
          'Pay-as-you-go: the standard rate, with no commitment. You can stop at any moment. Best when the future is unknown or the usage is short-lived.',
          'Reservation: you commit to a specific resource for one or three years and get a discount on it. Best for usage that is constant and will not change.',
          'Savings plan: you commit to spending a fixed amount per hour for one or three years. The discount follows you across eligible compute services and regions, so it suits steady spending whose details will change.',
          'Spot: you use capacity that Azure has spare, at a large discount, and accept that Azure can take the virtual machine away when it needs the capacity. Best for work that can be interrupted.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Serverless takes the consumption idea furthest. Servers still exist, but the provider deploys, maintains and scales them, and you supply only your code. The code usually runs in response to an event, such as a web request, a timer or a new file, and the charge follows what the code uses. Azure Functions is the best-known serverless service in Azure.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Questions about cloud models turn on who may use the environment, not on where it is. A cloud that serves one organization is private even when another company hosts it.',
      },
    ],
    concepts: [
      {
        term: 'Cloud computing',
        text: 'Computing services (virtual machines, storage, databases, networking and more) delivered over the internet by a provider. Leasing a fixed set of servers for years, or running virtual machines on hardware you own, is not cloud computing: nothing can be added in minutes or released when it is no longer needed.',
      },
      {
        term: 'Shared responsibility model',
        text: 'The rule for who does what in the cloud. The provider always answers for the physical datacenter, network and hosts. The customer always answers for its data, its devices, and its accounts and identities. Responsibility for operating systems, network controls and applications depends on the kind of service.',
      },
      {
        term: 'Public cloud',
        text: 'A cloud built, controlled and maintained by a third-party provider and available to anyone who wants to purchase services. No capital expenditure is needed to scale up, applications can be provisioned and removed quickly, and you pay only for what you use. In exchange you do not have complete control over the resources and their security.',
      },
      {
        term: 'Private cloud',
        text: 'A cloud environment used by a single organization. It gives that organization complete control over resources and security, and its data does not sit alongside other tenants’ data. Hardware has to be bought and maintained, so it costs more and gives up some benefits of the public cloud. It can be in your own datacenter or in a dedicated datacenter elsewhere, even one run by a third party.',
      },
      {
        term: 'Hybrid cloud',
        text: 'A private cloud and a public cloud used together in one connected environment. It gives the most flexibility: you decide where each application runs, you can keep sensitive systems private to meet security, compliance or legal requirements, and the private side can borrow public capacity during a temporary surge.',
      },
      {
        term: 'Multicloud',
        text: 'Using two or more public cloud providers, for example because each has features you want or because you are moving from one to the other. It is not the same as hybrid: hybrid needs a private cloud, multicloud needs a second public provider. Azure Arc is a set of technologies for managing resources across all of these environments, and Azure VMware Solution runs existing VMware workloads in Azure.',
      },
      {
        term: 'CapEx and OpEx',
        text: 'Capital expenditure is up-front spending on physical infrastructure. Operational expenditure is ongoing spending on services. Because cloud services are paid for as they are consumed, cloud computing is an operational expense.',
      },
      {
        term: 'Consumption-based model',
        text: 'You pay for the IT resources you use and release them when you are done. This removes the need to forecast capacity years ahead: in a traditional datacenter an estimate that is too high wastes money on idle hardware, and one that is too low hurts performance until more hardware arrives.',
      },
      {
        term: 'Pricing options',
        text: 'Pay-as-you-go has no commitment. A reservation and a savings plan both trade a one-year or three-year commitment for a discount: a reservation is tied to a specific resource, size and region, and a savings plan to an hourly amount of spending that applies across eligible services and regions. Both are billing discounts only and do not change how resources run. Spot virtual machines are discounted spare capacity that Azure can evict, with no uptime guarantee.',
      },
      {
        term: 'Serverless',
        text: 'A way of running code in which the provider manages the servers, scales capacity automatically and bills for actual use. You do not choose, patch or see a server. The name describes your experience, not the datacenter.',
      },
    ],
    examples: [
      {
        title: 'Sorting duties with the shared responsibility model',
        goal: 'A bakery chain runs its ordering system in the cloud: a virtual machine with a web server the chain installed, and a managed cloud database. Decide who is responsible for each item.',
        code: text(`Item                                          Responsible
--------------------------------------------  -----------
Power and cooling of the datacenter           Provider (always)
A faulty memory module in a physical host     Provider (always)
Operating system of the virtual machine       Bakery (it runs the machine)
Web server software on the virtual machine    Bakery (it installed it)
Database engine of the managed database       Provider (managed service)
Customer names and orders in the database     Bakery (always)
Sign-in accounts of the shop managers         Bakery (always)`),
        steps: [
          'Start with the two fixed groups. Anything physical is the provider’s. Data, devices, and accounts and identities are the customer’s.',
          'For everything in between, ask who operates the piece. The bakery created the virtual machine and installed the web server, so it maintains both.',
          'The database was rented as a managed service, so the provider maintains its engine. The orders stored in it are still the bakery’s data.',
          'The same organization therefore has different duties for different services. The model is applied service by service.',
        ],
      },
      {
        title: 'Choosing a cloud model for three organizations',
        goal: 'Match each organization to a cloud model from what it must keep on dedicated hardware and what it is able to buy.',
        code: text(`Organization          Situation                                Model
--------------------  ---------------------------------------  -------
Language-learning     No hardware, small budget, wants to      Public
app, newly founded    launch soon and pay by use.
Government archive    Law requires every system on hardware    Private
                      it controls, shared with no one.
Regional bank         Core ledger must stay in its own         Hybrid
                      datacenter; its mobile app has peaks
                      it cannot size hardware for.`),
        steps: [
          'The new company has nothing that must stay on dedicated hardware and no money for hardware: a public cloud needs no capital expenditure.',
          'The archive must keep everything under its own control. That is a private cloud, and it accepts the cost of buying and maintaining hardware.',
          'The bank has one system that must stay private and one that benefits from public capacity. Connecting the two is a hybrid cloud.',
          'If the bank also used a second public provider, that would add multicloud on top. Hybrid and multicloud answer different questions.',
        ],
      },
      {
        title: 'Picking a pricing option from the usage pattern',
        goal: 'A video platform has four kinds of compute. Choose a pricing option for each from how steady it is and whether it can be interrupted.',
        code: text(`Workload                                   Pattern               Option
-----------------------------------------  --------------------  -------------
Login service, same size, same region,     Constant, fixed       Reservation
running for years
Mixed services that the team keeps         Constant spending,    Savings plan
resizing and moving between regions        changing details
Converting uploaded videos overnight;      Interruptible         Spot
a stopped job is simply run again
A pilot feature that may be dropped        Unknown, short        Pay-as-you-go
after a few weeks`),
        steps: [
          'Ask first whether the usage is certain for a year or more. If not, commit to nothing: pay-as-you-go.',
          'If it is certain and will not change shape, a reservation for that exact resource gives the discount.',
          'If the amount of spending is certain but sizes, services or regions will change, a savings plan keeps applying because it is a commitment to spending, not to a machine.',
          'If the work can be stopped and restarted without harm, Spot capacity is the cheapest. Never put something that must stay up on Spot.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Believing the provider secures everything',
        text: 'The provider secures what it runs. Your data, your accounts and the access you grant are yours in every kind of cloud service. An account that should have been closed and was not is the customer’s failure, however complete the service.',
      },
      {
        title: 'Deciding public or private by the location of the servers',
        text: 'It is easy to assume that private means in your own building. A private cloud is defined by having a single organization as its user. It can be hosted off-site by another company and still be private; a public cloud is one that anyone can buy from.',
      },
      {
        title: 'Mixing up hybrid and multicloud',
        text: 'Both involve more than one environment. Hybrid is a private cloud connected to a public cloud. Multicloud is two or more public cloud providers. One private cloud plus one public provider is hybrid, not multicloud.',
      },
      {
        title: 'Reading serverless as no servers',
        text: 'The code still runs on servers in a datacenter. What disappears is your part in them: you do not provision, patch or scale them, and you are billed for use.',
      },
      {
        title: 'Treating pay-by-use as a guarantee of a lower bill',
        text: 'The consumption-based model makes the bill follow usage. That saves money when you release what you do not need, and costs money when resources are left running or are larger than necessary. Discounts such as reservations help only when the commitment is really used.',
      },
    ],
    docs: [
      doc(
        'What is cloud computing (Microsoft Learn training)',
        'https://learn.microsoft.com/en-us/training/modules/describe-cloud-compute/3-what-cloud-compute',
      ),
      doc(
        'Shared responsibility in the cloud',
        'https://learn.microsoft.com/en-us/azure/security/fundamentals/shared-responsibility',
      ),
      doc(
        'Define cloud models (Microsoft Learn training)',
        'https://learn.microsoft.com/en-us/training/modules/describe-cloud-compute/5-define-cloud-models',
      ),
      doc(
        'Describe the consumption-based model (Microsoft Learn training)',
        'https://learn.microsoft.com/en-us/training/modules/describe-cloud-compute/6-describe-consumption-based-model',
      ),
      doc(
        'What are Azure Reservations?',
        'https://learn.microsoft.com/en-us/azure/cost-management-billing/reservations/save-compute-costs-reservations',
      ),
      doc(
        'What are savings plans?',
        'https://learn.microsoft.com/en-us/azure/cost-management-billing/savings-plan/savings-plan-overview',
      ),
      doc(
        'Azure Spot Virtual Machines',
        'https://learn.microsoft.com/en-us/azure/virtual-machines/spot-vms',
      ),
      doc(
        'Azure Functions overview',
        'https://learn.microsoft.com/en-us/azure/azure-functions/functions-overview',
      ),
    ],
  },
  {
    skillId: 'azf-cloud-benefits',
    version: 1,
    versions: CURRENT,
    summary:
      'The benefits that cloud services offer and the exact words for them: high availability, scalability and elasticity, reliability, predictability of performance and cost, security, governance and manageability.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Organizations do not move to the cloud because renting is fashionable. They move because the cloud gives them things that are hard or expensive to get from their own datacenter. Microsoft groups these benefits into four pairs, and each term has a precise meaning. Most questions on this topic describe a situation and ask which benefit it shows, so the skill is to tell the terms apart.',
      },
      {
        kind: 'paragraph',
        text: 'The first pair is high availability and scalability. Availability is uptime: the share of time a resource can actually be used. High availability means designing so that resources are available when they are needed, even when something is disrupted. Azure states how much uptime it guarantees for each service in a service-level agreement (SLA). The guarantees differ from one service to the next, so a solution has to be planned around the SLAs of the services it is built from.',
      },
      {
        kind: 'paragraph',
        text: 'Scalability is the ability to adjust resources to meet demand. When demand peaks you add resources so that the system is not overwhelmed. When demand falls you remove them, and because the cloud is paid for by consumption, you stop paying for them. There are two ways to scale:',
      },
      {
        kind: 'list',
        items: [
          'Vertical scaling changes the capabilities of a resource. Giving a virtual machine more processors or memory is scaling up; giving it fewer is scaling down.',
          'Horizontal scaling changes the number of resources. Adding virtual machines or containers is scaling out; removing them is scaling in.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  subgraph V[Vertical scaling: change the size]
    direction LR
    A[1 machine, 2 processors] -- scale up --> B[1 machine, 8 processors]
  end
  subgraph H[Horizontal scaling: change the number]
    direction LR
    C[2 machines] -- scale out --> D[6 machines]
  end`,
        caption:
          'Vertical scaling keeps one machine and changes its size, for example from 2 to 8 processors (scaling up). Horizontal scaling keeps the size and changes the count, for example from 2 to 6 machines (scaling out). The reverse directions are scaling down and scaling in.',
      },
      {
        kind: 'paragraph',
        text: 'Scaling can be done by a person or automatically. When the platform itself adds and removes resources as demand changes, which is called autoscaling, capacity follows demand without anyone watching. That property is known as elasticity. An elastic system stretches for a peak and shrinks back afterward, and so does its cost.',
      },
      {
        kind: 'paragraph',
        text: 'The second pair is reliability and predictability. Reliability is a system’s ability to recover from failures and keep functioning. The cloud supports it through its decentralized design: you can deploy resources in regions around the world, so that a disaster in one region leaves the others running. Predictability means being able to move forward with confidence, and it has two sides:',
      },
      {
        kind: 'list',
        items: [
          'Performance predictability: knowing that users will get a good experience. Autoscaling supplies resources when demand grows, load balancing sends traffic away from overloaded parts, and high availability keeps the service there.',
          'Cost predictability: being able to forecast spending. You can track resource use in real time, analyze it for patterns and trends, and estimate a planned deployment with the Azure pricing calculator.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The third pair is security and governance. On security, the cloud lets you choose how much you manage. Infrastructure as a service (rented virtual machines) leaves operating systems and their patches to you, which gives maximum control. Platform as a service and software as a service have the provider apply patches and maintenance automatically. Cloud providers are also typically well equipped to withstand distributed denial-of-service (DDoS) attacks, in which a flood of traffic tries to knock a service offline. Governance means keeping resources in line with your corporate standards and with the regulations that apply to you. Templates deploy resources that already meet the standard, cloud-based auditing flags resources that have drifted out of compliance and suggests how to fix them, and when a standard changes you can update resources at scale.',
      },
      {
        kind: 'paragraph',
        text: 'The last benefit is manageability, and Microsoft splits it into two phrases that differ by one small word:',
      },
      {
        kind: 'list',
        items: [
          'Management of the cloud is about what happens to your resources: they scale automatically, are deployed from a preconfigured template, are monitored and replaced when failing, and raise automatic alerts based on metrics.',
          'Management in the cloud is about how you reach your environment: through a web portal, a command-line interface, APIs or PowerShell.',
        ],
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'To name a benefit, find the subject of the story. Uptime: high availability. Capacity following demand: scalability, or elasticity when it is automatic. Surviving a failure: reliability. Knowing in advance: predictability. Rules and standards: governance. How resources are administered: manageability.',
      },
    ],
    concepts: [
      {
        term: 'High availability',
        text: 'Designing for maximum uptime, whatever disruptions occur. Azure’s uptime guarantees are part of the service-level agreements and vary by service. High availability is something you design for; it is not granted by moving an application to the cloud unchanged.',
      },
      {
        term: 'Scalability',
        text: 'The ability to adjust resources to meet demand, in both directions. It protects performance at a peak and, under consumption-based pricing, saves money when resources are reduced afterward.',
      },
      {
        term: 'Vertical and horizontal scaling',
        text: 'Vertical scaling changes how powerful a resource is (up or down). Horizontal scaling changes how many resources there are (out or in). An application that can run on only one machine can only be scaled vertically; several machines also remove the single point of failure that one machine always is.',
      },
      {
        term: 'Elasticity',
        text: 'Capacity that follows demand automatically, growing and shrinking without manual work. Autoscaling is the mechanism. It matters most for demand that is spiky or cannot be planned.',
      },
      {
        term: 'Reliability',
        text: 'The ability of a system to recover from failures and continue to function; also one of the pillars of the Microsoft Azure Well-Architected Framework. Deploying in more than one region is the typical design, because a catastrophic event in one region does not reach the others.',
      },
      {
        term: 'Predictability',
        text: 'Confidence about the future of a solution. Performance predictability concerns the resources needed for a good user experience, supported by autoscaling, load balancing and high availability. Cost predictability concerns forecasting spending, supported by real-time tracking, usage analysis and the pricing calculator. Predictable cost does not mean an identical bill each month.',
      },
      {
        term: 'Security',
        text: 'The cloud offers a range of control: the most with infrastructure as a service, where you patch and maintain operating systems yourself, and the least effort with platform and software as a service, where the provider does. Providers bring protection, such as against DDoS attacks, that few organizations could build alone. Your data and access remain your responsibility throughout.',
      },
      {
        term: 'Governance',
        text: 'Making sure resources meet corporate standards and regulatory requirements, and keep meeting them. The cloud supports it with templates, with auditing against a baseline, and with updates that can be applied to many resources at once.',
      },
      {
        term: 'Manageability',
        text: 'Management of the cloud is what the platform does with resources for you (automatic scaling, template deployment, health monitoring with automatic replacement, alerts). Management in the cloud is the set of tools you use to control the environment (portal, command line, APIs, PowerShell).',
      },
    ],
    examples: [
      {
        title: 'Naming the benefit in a situation',
        goal: 'A parcel delivery company lists what improved after moving to Azure. Match each statement to the benefit it shows.',
        code: text(`Statement                                              Benefit
-----------------------------------------------------  ------------------------
The tracking site doubles its servers every            Scalability
December and halves them in January.
A storm closed one region; tracking carried on         Reliability
from another region.
Finance estimated the yearly bill before the           Cost predictability
project started, and checks usage daily.
Every new database is created from a template          Governance
with the company's mandatory settings.
Failing servers are replaced without anyone            Management of the cloud
being called.`),
        steps: [
          'Capacity changed with demand, up and then down: scalability. If the platform did it automatically, elasticity would also be a fair description.',
          'A failure happened and the service recovered and continued: reliability.',
          'The story is about knowing spending in advance, so it is predictability, and specifically the cost kind.',
          'Standards are being enforced at deployment time: governance. Nothing here is about demand or failure.',
          'The platform acts on the resources by itself. That is management of the cloud; the tools the staff use would be management in the cloud.',
        ],
      },
      {
        title: 'Scaling up or scaling out?',
        goal: 'Two applications are short of capacity. Decide which direction of scaling suits each.',
        code: text(`Application A: an accounting package
  Runs as a single program; cannot be split across machines.
  Problem: month-end calculations are slow.
  Decision: scale up (more processors and memory for its one machine).

Application B: a public event calendar
  Any number of identical copies can serve visitors.
  Problems: slow on weekends, and offline whenever its one machine fails.
  Decision: scale out (several machines), and scale in on weekdays.`),
        steps: [
          'Ask whether the application can use more than one machine. Application A cannot, so vertical scaling is the only option that helps.',
          'Application B can. Horizontal scaling adds capacity and also means that the loss of one machine no longer takes the calendar offline.',
          'A bigger single machine would have fixed B’s speed but not its outages: one machine is one point of failure whatever its size.',
          'Because B’s demand rises and falls each week, scaling in on quiet days lowers the bill. Doing this automatically is elasticity.',
        ],
      },
      {
        title: 'Management of the cloud or in the cloud?',
        goal: 'Sort six things an operations team does into the two kinds of manageability.',
        code: text(`Management OF the cloud (what happens to resources)
  - A rule adds web servers when processor use stays high.
  - New test environments are created from a stored template.
  - An unhealthy server is detected and replaced automatically.
  - An alert fires when free disk space falls below a limit.

Management IN the cloud (how you reach the environment)
  - An engineer changes a setting in the web portal.
  - A program calls the provider's APIs to list resources.`),
        steps: [
          'For each item ask: is this describing something done to resources, or a tool used to give instructions?',
          'Automatic scaling, template deployment, health monitoring with replacement, and alerts are the four capabilities of management of the cloud.',
          'The portal, the command-line interface, APIs and PowerShell are the four ways of management in the cloud.',
          'The two combine in daily work: a template (of) is usually deployed by running a command (in).',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Calling every increase in capacity scaling up',
        text: 'In everyday speech anything that grows is scaled up. In cloud terms, up and down belong to vertical scaling (the size of one resource) and out and in belong to horizontal scaling (the number of resources). Removing machines is scaling in, not scaling down.',
      },
      {
        title: 'Assuming the cloud makes an application highly available by itself',
        text: 'Azure provides SLAs and the means to build for uptime, but an application on a single virtual machine still stops when that machine does. Availability and reliability come from design choices such as several machines or a second region.',
      },
      {
        title: 'Confusing the two kinds of manageability',
        text: 'The phrases differ by one word, so they blur. Management of the cloud is automation acting on resources. Management in the cloud is the portal, command line, APIs and PowerShell. A script run from the command line is management in the cloud, even though it automates something.',
      },
      {
        title: 'Reading cost predictability as a fixed price',
        text: 'A consumption-based bill changes with use. Predictability means you can forecast it, because usage is visible in real time and estimates are available beforehand, not that it stays the same.',
      },
      {
        title: 'Filing governance under security',
        text: 'They are related but not the same. Security protects against attack and misuse. Governance checks that resources match the standards and regulations you must follow, for example with templates and compliance audits.',
      },
    ],
    docs: [
      doc(
        'Describe the benefits of high availability and scalability in the cloud',
        'https://learn.microsoft.com/en-us/training/modules/describe-benefits-use-cloud-services/2-high-availability-scalability-cloud',
      ),
      doc(
        'Describe the benefits of reliability and predictability in the cloud',
        'https://learn.microsoft.com/en-us/training/modules/describe-benefits-use-cloud-services/3-reliability-predictability-cloud',
      ),
      doc(
        'Describe the benefits of security and governance in the cloud',
        'https://learn.microsoft.com/en-us/training/modules/describe-benefits-use-cloud-services/4-security-governance-cloud',
      ),
      doc(
        'Describe the benefits of manageability in the cloud',
        'https://learn.microsoft.com/en-us/training/modules/describe-benefits-use-cloud-services/5-manageability-cloud',
      ),
      doc(
        'Autoscaling guidance (Azure Architecture Center)',
        'https://learn.microsoft.com/en-us/azure/architecture/best-practices/auto-scaling',
      ),
    ],
  },
  {
    skillId: 'azf-service-types',
    version: 1,
    versions: CURRENT,
    summary:
      'The three cloud service types, infrastructure, platform and software as a service: what each one provides, what you still manage, which Azure and Microsoft services are examples, and how to choose one for a need.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Running an application takes a stack of layers. At the bottom are the physical things: a datacenter, a network and host servers. On top of those sits an operating system. Above it come the runtime and middleware (the supporting software an application needs, such as a web server or a database engine), then the application itself, and finally its data and the accounts of the people who use it.',
      },
      {
        kind: 'paragraph',
        text: 'On-premises, you look after every layer. A cloud service takes over some of them, starting from the bottom, and the cloud service type says how many. There are three types, and their names say what you are renting: infrastructure, a platform, or finished software.',
      },
      {
        kind: 'list',
        items: [
          'Infrastructure as a service (IaaS): you rent hardware capacity, typically as virtual machines. The provider maintains the hardware, the connection to the internet and physical security. You install, configure and maintain the operating system and everything above it.',
          'Platform as a service (PaaS): you rent an environment for building and running your own application. The provider also maintains the operating systems, middleware and development tools. You bring the application and its data.',
          'Software as a service (SaaS): you rent a finished application. The provider runs all of it. You use it, and you manage your data and who has access.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'These three line up with the shared responsibility model. IaaS places the most responsibility on you, SaaS places the most on the provider, and PaaS is the middle ground. Control moves the same way: the more you manage, the more you can change. IaaS is the most flexible type, and SaaS is the least flexible but the easiest to get running. Two things never move, whichever type you choose: the physical layer is always the provider’s, and your data and your accounts are always yours.',
      },
      {
        kind: 'paragraph',
        text: 'Azure and the wider Microsoft cloud have familiar examples of each type. Azure Virtual Machines is IaaS: you pick an operating system and manage it. Azure App Service (hosting for web applications) and Azure SQL Database (a managed database) are PaaS: you deploy your code or your data and never see an operating system. Microsoft 365 (email, documents and meetings) and Dynamics 365 (business applications) are SaaS: you sign in and use them.',
      },
      {
        kind: 'paragraph',
        text: 'Each type has typical uses. IaaS suits a lift-and-shift migration, where existing servers are recreated in the cloud and the workloads are moved across unchanged, and it suits testing and development that needs complete control over environments which are started and shut down quickly. PaaS suits teams that write their own applications: it provides a development framework with scalability and high availability built in, and tools for analytics. SaaS suits standard needs such as email and messaging, productivity applications, and finance and expense tracking.',
      },
      {
        kind: 'paragraph',
        text: 'To choose a type for a need, start from the top of the stack and stop at the first type that fits. The less you have to manage, the better, as long as every requirement is still met:',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TD
  A[A need to meet] --> B{Does a finished application meet it?}
  B -- Yes --> S[Software as a service]
  B -- No --> C{Do you need control of the operating system?}
  C -- No --> P[Platform as a service]
  C -- Yes --> I[Infrastructure as a service]`,
        caption:
          'Choosing a service type: if a finished application meets the need, use software as a service. Otherwise, if you do not need control of the operating system, run your own application on platform as a service. If you do need that control, use infrastructure as a service.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'A solution rarely uses one type only. A company can use SaaS for email, PaaS for its website and IaaS for an old application at the same time, and its responsibilities are then worked out separately for each service.',
      },
    ],
    concepts: [
      {
        term: 'Infrastructure as a service (IaaS)',
        text: 'Renting hardware in a cloud datacenter, usually as virtual machines, storage and networks. It gives the maximum control and the largest operational responsibility: you handle operating system installation and patching, network configuration, and the setup of databases and storage. Example: Azure Virtual Machines.',
      },
      {
        term: 'Platform as a service (PaaS)',
        text: 'A complete environment for developing and running applications. The provider maintains the physical infrastructure plus operating systems, middleware and development tools, so licensing and patching of operating systems and databases are no longer your concern. You focus on application code, data and access. Examples: Azure App Service and Azure SQL Database.',
      },
      {
        term: 'Software as a service (SaaS)',
        text: 'A fully developed application that you rent and use. It is the most complete type from a product point of view, the least flexible, and the one needing the least technical knowledge. You manage your data, your identities and access settings, and the devices that connect. Examples: Microsoft 365 and Dynamics 365.',
      },
      {
        term: 'Responsibility across the types',
        text: 'Physical datacenter, network and hosts: always the provider. Operating system: yours in IaaS, the provider’s in PaaS and SaaS. Application: yours in IaaS and PaaS (the platform parts under it are the provider’s), the provider’s in SaaS. Data, accounts and identities: always yours.',
      },
      {
        term: 'Control and effort',
        text: 'The two travel together. Moving from IaaS toward SaaS hands work to the provider and gives up the ability to change the layers it now runs. If a requirement reaches into a layer, you need a type that leaves that layer with you.',
      },
      {
        term: 'Use cases',
        text: 'IaaS: lift-and-shift migration, and testing and development with full control. PaaS: a development framework for your own applications, and analytics or business intelligence. SaaS: email and messaging, productivity applications, finance and expense tracking.',
      },
      {
        term: 'Service type and cloud model are different things',
        text: 'IaaS, PaaS and SaaS describe how much of the stack a service covers. Public, private and hybrid describe who may use a cloud and where systems run. Using several service types together does not make a hybrid cloud.',
      },
    ],
    examples: [
      {
        title: 'Who manages each layer',
        goal: 'Compare the three service types layer by layer, to see where the boundary between you and the provider sits.',
        code: text(`Layer                         IaaS       PaaS       SaaS
----------------------------  ---------  ---------  ---------
Data, accounts and access     You        You        You
Application                   You        You        Provider
Runtime and middleware        You        Provider   Provider
Operating system              You        Provider   Provider
Physical hosts and network    Provider   Provider   Provider
Physical datacenter           Provider   Provider   Provider`),
        steps: [
          'Read the top row and the two bottom rows first: they are the same in every column. Data and access never leave you; the physical layer never leaves the provider.',
          'In the IaaS column the boundary sits just above the hardware. Everything from the operating system upward is yours.',
          'In the PaaS column the boundary moves up to just below your application. The provider now patches the operating system and maintains the middleware.',
          'In the SaaS column only the top row is yours. Even so, that row matters: most security incidents with SaaS concern data and accounts.',
        ],
      },
      {
        title: 'Classifying services by what the customer does',
        goal: 'A veterinary practice uses four cloud services. Work out the type of each from what the practice has to manage.',
        code: text(`Service in use                         The practice manages          Type
-------------------------------------  ----------------------------  ----
Microsoft 365 for staff email          Mailboxes and who has them    SaaS
Azure App Service for its booking      Its own booking code          PaaS
site
Azure SQL Database for appointments    Its tables and its data       PaaS
Azure Virtual Machines for an old      Windows, patches, the lab     IaaS
lab program                            program, its data`),
        steps: [
          'Find the lowest layer the customer touches. If it manages an operating system, the service is IaaS.',
          'If the customer deploys something of its own (code, a database design) but never an operating system, the service is PaaS.',
          'If the customer only uses a finished application and manages users and data, the service is SaaS.',
          'A managed database is PaaS, not SaaS: it is a building block for the practice’s own application, not an application for end users.',
        ],
      },
      {
        title: 'Choosing a type when a preference meets a requirement',
        goal: 'A printing company wants to move a label-design program to the cloud. It would like as little maintenance as possible. Decide the service type.',
        code: text(`Facts
  - The program is the company's own; no product on the market replaces it.
  - It needs a special font service installed into the operating system.
  - The company would like to avoid patching servers.

Decision
  SaaS   rejected: no finished application meets the need.
  PaaS   rejected: the provider controls the operating system, so the
         font service cannot be installed.
  IaaS   chosen: the company controls the operating system. It accepts
         the patching as the price of that control.`),
        steps: [
          'Start at SaaS, the type with the least to manage. It fails because the program is the company’s own.',
          'Try PaaS next. It would satisfy the wish to avoid patching, but a requirement that reaches into the operating system cannot be met where the provider owns that layer.',
          'IaaS meets the requirement. A wish (less patching) gives way to a requirement (the installed service).',
          'If the program were later rewritten to do without that service, PaaS would become the better home.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Thinking SaaS means the provider is responsible for everything',
        text: 'SaaS moves the most work to the provider, which makes it tempting to assume all of it moved. Your data, your accounts and the access you grant remain yours in every service type.',
      },
      {
        title: 'Expecting to manage the operating system in PaaS',
        text: 'People who come from virtual machines expect to sign in to a server. In PaaS the provider owns the operating system: you do not patch it, and you cannot change its settings or install software into it either.',
      },
      {
        title: 'Classifying a managed database as SaaS',
        text: 'It is run entirely by the provider, so it looks finished. But a database is a component you build an application on. Azure SQL Database is PaaS; a database engine you install on a virtual machine is IaaS.',
      },
      {
        title: 'Choosing by preference when a requirement decides',
        text: 'Less management is attractive, so PaaS or SaaS is often picked first. If the application needs a specific operating system version or software installed with administrator rights, only IaaS can meet that, whatever the preference.',
      },
      {
        title: 'Mixing up service types and cloud models',
        text: 'IaaS, PaaS and SaaS answer the question of how much the provider runs. Public, private and hybrid answer the question of who uses the cloud. A hybrid cloud is not a mixture of service types.',
      },
    ],
    docs: [
      doc(
        'Describe infrastructure as a service (Microsoft Learn training)',
        'https://learn.microsoft.com/en-us/training/modules/describe-cloud-service-types/2-describe-infrastructure-service',
      ),
      doc(
        'Describe platform as a service (Microsoft Learn training)',
        'https://learn.microsoft.com/en-us/training/modules/describe-cloud-service-types/3-describe-platform-service',
      ),
      doc(
        'Describe software as a service (Microsoft Learn training)',
        'https://learn.microsoft.com/en-us/training/modules/describe-cloud-service-types/4-describe-software-service',
      ),
      doc(
        'Shared responsibility in the cloud',
        'https://learn.microsoft.com/en-us/azure/security/fundamentals/shared-responsibility',
      ),
    ],
  },
];
