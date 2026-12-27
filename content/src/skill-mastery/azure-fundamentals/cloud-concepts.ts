import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Cloud concepts (AZ-900 skill area "Describe cloud concepts"): cloud
 * computing, the benefits of cloud services, and the cloud service types.
 * Recognition and scenario items only; names and facts checked against
 * learn.microsoft.com in December 2026.
 */

const IAAS = 'Infrastructure as a service (IaaS)';
const PAAS = 'Platform as a service (PaaS)';
const SAAS = 'Software as a service (SaaS)';

const SCALE_UP = 'Vertical scaling (scaling up)';
const SCALE_DOWN = 'Vertical scaling (scaling down)';
const SCALE_OUT = 'Horizontal scaling (scaling out)';
const SCALE_IN = 'Horizontal scaling (scaling in)';

const cloudComputing: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-cloud-computing-definition',
    1,
    'Look for two things together: the service reaches you over the internet, and you can get it when you ask for it.',
    [
      {
        key: 'what-it-is',
        question: 'Which of the following statements best defines what cloud computing is?',
        correct: 'The delivery of computing services over the internet',
        wrong: [
          'The use of virtual machines on servers that a company owns',
          'The storage of company files on a server in a branch office',
          'The purchase of software licenses for use on office computers',
        ],
        why: 'Cloud computing is the delivery of computing services, such as virtual machines, storage, databases and networking, over the internet. Virtual machines on hardware you own are virtualization: the cloud uses it, but owning the servers is the opposite of renting a service. A file server in a branch office and licensed software on office computers are both traditional, on-premises ways of working.',
      },
      {
        key: 'which-situation',
        difficulty: 2,
        question: 'Which situation is an example of cloud computing?',
        correct:
          'A team creates a database on a provider’s website and pays for each hour it exists',
        wrong: [
          'A firm leases forty servers in a hosting company’s building on a four-year contract',
          'A school installs a file server in its basement and connects its classrooms to it',
          'A studio buys a rendering workstation and lets its remote staff sign in to it',
        ],
        why: 'The database is a computing service delivered over the internet, available within minutes and paid for by use: that is cloud computing. A four-year lease of a fixed number of servers is a hosting contract, because nothing can be added or released on demand and the cost does not follow use. The school and the studio both own and run their equipment, which is on-premises computing even when people connect to it remotely.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-computing-shared-always',
    2,
    'Ask what the customer cannot physically touch, and what only the customer can decide.',
    [
      {
        key: 'always-provider',
        difficulty: 1,
        question:
          'In the shared responsibility model, which items are always the responsibility of the cloud provider, whatever kind of cloud service is used?',
        right: ['The physical datacenter', 'The physical network', 'The physical hosts'],
        wrong: [
          'The accounts and identities of the customer’s users',
          'The information and data that the customer stores',
          'The devices that the customer’s staff connect from',
        ],
        why: 'The provider always looks after the physical layer: the datacenter buildings, the physical network and the physical host servers. The customer is not in the datacenter, so it could not do this work anyway. Accounts and identities, the information and data stored in the cloud, and the devices allowed to connect are always the customer’s responsibility, because only the customer knows who should have access and what its data is.',
      },
      {
        key: 'always-customer',
        question:
          'A company uses several cloud services of different kinds. Which responsibilities stay with the company for every one of them?',
        right: [
          'Deciding which people and services may access its resources',
          'Protecting the information and data that it stores in the cloud',
        ],
        wrong: [
          'Replacing failed disks in the servers that host the services',
          'Keeping the datacenter buildings powered, cooled and guarded',
          'Maintaining the cabling and the routers inside the datacenters',
        ],
        why: 'Whatever the kind of service, the customer stays responsible for its information and data and for its accounts and identities, which includes deciding who gets access. The other three are physical work: hosts, buildings and the physical network belong to the provider in every cloud service. No kind of cloud service moves the physical layer to the customer or moves the data to the provider.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-computing-shared-varies',
    3,
    'Work out who installed and operates the piece in question. The party that runs it maintains it.',
    [
      {
        key: 'database-on-vm',
        question:
          'A company deploys a virtual machine in the cloud and installs a database engine on it. Under the shared responsibility model, who applies patches and updates to that database engine?',
        correct: 'The company, because it installed and runs the database software itself',
        wrong: [
          'The cloud provider, because the database runs inside its datacenter',
          'The cloud provider, because every cloud database is a managed service',
          'Nobody, because software that runs in the cloud is updated automatically',
        ],
        why: 'On a virtual machine, the provider is responsible for the physical layer and the customer for what it puts on the machine, including a database engine it installed. Running inside the provider’s datacenter does not move that work. Only when the database itself is bought as a managed cloud service does the provider maintain the engine. Software in the cloud is not updated by itself: somebody is always responsible, and the model says who.',
      },
      {
        key: 'leaked-password',
        difficulty: 4,
        question:
          'A company keeps its contracts in a software as a service (SaaS) document application. An attacker signs in with the password of an employee who left a year ago, whose account was never disabled, and downloads the contracts. Which part of the shared responsibility model failed?',
        correct:
          'The customer’s part: managing its accounts and their access is always its own job',
        wrong: [
          'The provider’s part: with SaaS, the provider is responsible for everything, accounts included',
          'The provider’s part: it has to secure the datacenter in which the contracts are stored',
          'Neither part: the model covers buildings and hardware, not accounts or sign-ins',
        ],
        why: 'Two ideas combine here. SaaS gives the provider most of the responsibility, but not all of it: the customer always manages its accounts and identities and decides who has access, and a leaver’s account that still works is a failure of that duty. The datacenter was not breached, so physical security did its job. The model does cover accounts: it names them as something the customer keeps in every kind of service.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-computing-shared-audit',
    5,
    'Sort each finding twice: is it physical, and if not, who operates the operating system in that particular service?',
    [
      {
        key: 'five-findings',
        question:
          'A company runs its order database on a virtual machine that it manages itself, and its public website on a platform service where the provider runs the operating system. A consultant lists five things that could go wrong. Which of them would be the company’s responsibility to prevent or fix?',
        right: [
          'Missing operating system patches on the database virtual machine',
          'A former contractor’s account that can still sign in to the website',
        ],
        wrong: [
          'Missing operating system patches underneath the website platform',
          'A failed disk in a physical server that hosts the virtual machine',
          'An unlocked door to the hall that houses the provider’s servers',
        ],
        why: 'The operating system is one of the items whose owner depends on the service. On a virtual machine the company manages, the company patches it; underneath a platform service, the provider does. That distinction separates the two patching findings. Accounts and access are always the customer’s, so the contractor’s account is the company’s to disable. Physical hosts and the physical datacenter are always the provider’s, whatever runs on top of them.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-computing-models-define',
    1,
    'A cloud model is defined by who may use the environment, not by who owns the building it runs in.',
    [
      {
        key: 'public',
        question:
          'Which cloud model is built, controlled and maintained by a third-party provider and is open to anyone who wants to purchase its services?',
        correct: 'Public cloud',
        wrong: ['Private cloud', 'Hybrid cloud', 'Multicloud'],
        why: 'A public cloud is built and run by a third-party provider, and anyone who wants to buy its services can use it. A private cloud is used by a single organization. A hybrid cloud connects a private cloud with a public one. Multicloud means using two or more public cloud providers: it describes how many providers a customer uses, not how one cloud is built or who may use it.',
      },
      {
        key: 'hosted-private',
        difficulty: 3,
        question:
          'An insurance company uses a cloud environment that serves no other organization. The servers are in a datacenter that belongs to an outside hosting firm, which also operates them. Which cloud model is this?',
        correct: 'Private cloud, because the environment is dedicated to a single organization',
        wrong: [
          'Public cloud, because a third party owns and operates the datacenter',
          'Hybrid cloud, because the company and the hosting firm share the work',
          'Multicloud, because more than one company is involved in running it',
        ],
        why: 'What makes a cloud private is that a single organization uses it. It may be hosted in the organization’s own datacenter or in a dedicated datacenter elsewhere, even one run by a third party. A public cloud is one that anyone can buy services from, which is not the case here. Hybrid needs a private and a public cloud connected together, and multicloud needs two or more public cloud providers.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-computing-models-usecase',
    3,
    'List what must stay on dedicated hardware: nothing, everything, or only a part. Then check what the organization is able to buy.',
    [
      {
        key: 'new-company',
        difficulty: 2,
        question:
          'Three founders start a company with no hardware and little money. They want to launch an application this month and pay only for what it uses. Which option fits best?',
        correct: 'A public cloud',
        wrong: ['A private cloud', 'A hybrid cloud', 'An on-premises datacenter'],
        why: 'A public cloud needs no capital expenditure, lets applications be provisioned quickly, and charges only for what is used: exactly the three wishes. A private cloud requires hardware to be bought for startup and maintained, and so does an on-premises datacenter, and neither is ready this month. A hybrid cloud includes a private part, which the founders have no reason and no money to build.',
      },
      {
        key: 'seasonal-surge',
        question:
          'A tax preparation firm runs its systems in a private cloud in its own datacenter, which is large enough for most of the year. For six weeks before the filing deadline, demand is far higher. The firm wants to keep its datacenter and avoid buying hardware that would sit idle for the rest of the year. Which approach fits?',
        correct: 'A hybrid cloud: keep the private cloud and use a public cloud for the surge',
        wrong: [
          'A private cloud: add enough servers to the datacenter to cover the six weeks',
          'A public cloud: close the datacenter and move every system to a provider',
          'A multicloud: move every system to two public cloud providers at once',
        ],
        why: 'A hybrid cloud lets a private cloud surge into public cloud resources for temporary, increased demand, and release them afterward. Adding servers to the private cloud is what the firm wants to avoid, because they would be idle for most of the year. Moving everything to a public cloud, or to two of them, gives up the datacenter that the firm wants to keep.',
      },
      {
        key: 'full-control',
        difficulty: 4,
        question:
          'A defense contractor must, by contract, keep all of its systems on hardware that no other organization shares, and must have complete control over the resources and their security. It accepts that it has to buy and maintain the hardware. Which cloud model meets these terms?',
        correct: 'Private cloud',
        wrong: ['Public cloud', 'Hybrid cloud', 'Multicloud'],
        why: 'A private cloud is used by one organization, which has complete control over the resources and their security and whose data is not placed alongside other tenants’ data. The price is buying and maintaining hardware, which the contractor accepts. In a public cloud, or in several of them, the customer does not have complete control. A hybrid cloud would place some systems in a public cloud, and the contract covers all of them.',
      },
      {
        key: 'records-and-app',
        difficulty: 5,
        question:
          'A hospital group has three requirements. Its patient records system must stay on servers that the group owns, in its own datacenter, because of a legal rule. A new appointment app for patients will have demand that nobody can predict, and there is no budget for more hardware. The app must read appointment data from the records system. Which approach meets all three?',
        correct:
          'A hybrid cloud: records stay in the private datacenter, and the app runs in a connected public cloud',
        wrong: [
          'A private cloud: records and the app both run in the group’s datacenter, on added servers',
          'A public cloud: records and the app both move to a provider, to a region in the same country',
          'A multicloud: records move to one public provider, and the app runs with a second provider',
        ],
        why: 'Only the hybrid approach satisfies every requirement: the records stay on owned servers, the app gets public cloud capacity that follows unpredictable demand without a hardware purchase, and the two environments are connected so the app can read the data. An all-private design obeys the legal rule but needs servers the group cannot buy, sized for demand it cannot predict. The public and multicloud options both move the records off the group’s own servers, and a region in the same country does not change who owns the hardware.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-computing-models-compare',
    2,
    'For each statement, ask who pays for the hardware and who else may use the environment.',
    [
      {
        key: 'public-traits',
        question: 'Which statements describe a public cloud?',
        right: [
          'Scaling up requires no capital expenditure',
          'Applications can be provisioned and removed quickly',
        ],
        wrong: [
          'The customer has complete control over the hardware',
          'Hardware must be purchased before the first deployment',
          'Only one organization uses the provider’s infrastructure',
        ],
        why: 'In a public cloud the provider has already bought the hardware, so a customer scales up without capital expenditure and can provision and remove applications quickly. In exchange, the customer does not have complete control over the resources and their security. Buying hardware before starting, and an environment used by one organization only, are the marks of a private cloud.',
      },
      {
        key: 'private-traits',
        difficulty: 3,
        question:
          'A company is considering a private cloud. Which statements about a private cloud are correct?',
        right: [
          'It is used by a single organization',
          'It gives the organization more control than a public cloud',
        ],
        wrong: [
          'It must be located in a building that the organization owns',
          'It needs no hardware purchases, either to start or to grow',
          'Anyone who wants to buy its services can sign up to use it',
        ],
        why: 'A private cloud is a cloud environment for a single organization, which gets much greater control over resources and security than in a public cloud. It does not have to be on the organization’s premises: it can be hosted in a dedicated datacenter elsewhere, even by a third party. It does require hardware to be bought and maintained, which makes it more costly. Being open to anyone who wants to buy is what defines a public cloud.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-computing-models-multicloud',
    2,
    'Count two things: the public cloud providers involved, and whether a private cloud is part of the picture.',
    [
      {
        key: 'two-providers',
        question:
          'A retailer runs its online store in Microsoft Azure and its data analysis with a second public cloud provider. It has no datacenter of its own. Which term describes this setup?',
        correct: 'Multicloud',
        wrong: ['Hybrid cloud', 'Private cloud', 'Single public cloud'],
        why: 'Multicloud means using two or more public cloud providers, and managing resources and security in each of them. A hybrid cloud would need a private cloud connected to a public one, and the retailer has no private environment at all. Nothing here is dedicated to one organization, so it is not a private cloud, and with two providers it is clearly not a single public cloud.',
      },
      {
        key: 'private-plus-azure',
        difficulty: 3,
        question:
          'A manufacturer keeps a private cloud in its own datacenter and connects it to Microsoft Azure, where it runs its customer website. It uses no other cloud provider. Which term describes this setup?',
        correct: 'Hybrid cloud',
        wrong: ['Multicloud', 'Public cloud', 'Private cloud'],
        why: 'A hybrid cloud uses a private cloud and a public cloud together in one connected environment, which is what the manufacturer has. Multicloud is the tempting answer because two environments are involved, but multicloud counts public cloud providers, and there is only one here. Calling it only public or only private ignores half of the setup.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-computing-capex-opex',
    1,
    'Ask when the money is spent: before anything is used, or as the service is used.',
    [
      {
        key: 'classify',
        question:
          'A company spends a large sum up front on servers and network hardware for a new datacenter. Which kind of spending is this?',
        correct: 'Capital expenditure (CapEx)',
        wrong: [
          'Operational expenditure (OpEx)',
          'Consumption-based spending',
          'Pay-as-you-go spending',
        ],
        why: 'Capital expenditure is up-front spending on physical infrastructure such as servers, network hardware and datacenter space. Operational expenditure is ongoing spending on services over time. Consumption-based and pay-as-you-go spending both describe paying for cloud services as they are used, which is operational expenditure; neither involves buying hardware in advance.',
      },
      {
        key: 'finance-goals',
        difficulty: 4,
        question:
          'A finance director sets two goals for a new system: no spending before the system is in use, and a cost that falls in any month in which the system is used less. Which option meets both goals, and how is that spending classified?',
        correct: 'Cloud services billed by consumption, which are operational expenditure',
        wrong: [
          'Cloud services billed by consumption, which are capital expenditure',
          'Servers leased at a fixed monthly fee, which are operational expenditure',
          'Servers bought outright and written off, which are capital expenditure',
        ],
        why: 'Consumption-based cloud services have no up-front cost and a bill that follows use, and because they are paid for as they are consumed they count as operational expenditure. Calling them capital expenditure gets the classification wrong. A fixed monthly lease is also ongoing spending, but the fee does not fall when the servers are used less, so it misses the second goal. Buying servers fails the first goal at once.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-computing-consumption',
    2,
    'In this model the bill is a result of what was used. Reject anything that promises a fixed amount or ownership.',
    [
      {
        key: 'benefits',
        question: 'Which of the following are benefits of the consumption-based model?',
        right: [
          'No up-front cost for hardware or datacenter space',
          'Resources can be released when demand falls, ending their cost',
        ],
        wrong: [
          'The bill is the same every month, whatever is used',
          'The customer owns the hardware when the term ends',
          'The total cost is certain to be lower than on-premises',
        ],
        why: 'The consumption-based model removes up-front infrastructure costs and lets a customer add resources when they are needed and stop paying for them when they are not. The bill varies with use, so it is not the same every month. The customer rents capacity and never owns hardware. And the model gives no guarantee of a lower total: resources that are left running or are larger than necessary are still charged.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-computing-capacity-planning',
    3,
    'Both companies made a guess years in advance. What does paying by use let them do instead of guessing?',
    [
      {
        key: 'two-bad-guesses',
        question:
          'A travel agency overestimated demand and bought twice the servers it needs. A rival underestimated, and its website slows down every summer. How would the consumption-based model address both problems?',
        correct: 'Each adjusts its resources to actual demand and pays only for what is in use',
        wrong: [
          'Each receives a refund from the provider for capacity it bought but never used',
          'Each commits to its peak capacity for three years in return for a lower price',
          'Each pays a flat monthly fee that covers any amount of capacity it may need',
        ],
        why: 'With a traditional datacenter, capacity is estimated in advance: too high wastes money on idle hardware, too low degrades performance. In the consumption-based model, resources are added when demand grows and released when it drops, and only what is in use is charged. There are no refunds for unused purchases, because nothing is purchased in advance. Committing to the peak repeats the guess, and a flat fee for unlimited capacity is not how cloud pricing works.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-computing-pricing-choose',
    3,
    'Three questions decide: is the usage steady for years, may the work be interrupted, and is anything known about the future at all?',
    [
      {
        key: 'short-trial',
        difficulty: 2,
        question:
          'A team will try out a new idea for about two months. It does not know how much capacity it will need, and the project may be cancelled at any time. Which pricing option fits?',
        correct: 'Pay-as-you-go rates',
        wrong: ['A one-year reservation', 'A three-year reservation', 'A three-year savings plan'],
        why: 'Pay-as-you-go has no commitment: the team pays for what it uses while it uses it and stops paying when the project ends. Reservations and savings plans exchange a discount for a commitment of one or three years, which makes sense only for usage that is expected to continue. A two-month trial with unknown needs would leave most of such a commitment unused.',
      },
      {
        key: 'always-on',
        question:
          'A company’s database server must run around the clock, without interruption, for the next three years. It will keep the same virtual machine size in the same Azure region. The company wants the lowest cost for it. Which pricing option fits?',
        correct: 'A three-year reservation for that virtual machine size and region',
        wrong: [
          'Pay-as-you-go rates, with no commitment to any term',
          'An Azure Spot Virtual Machine, at a discounted rate',
          'A larger virtual machine size at pay-as-you-go rates',
        ],
        why: 'A reservation gives a discount in return for committing to a specific resource for one or three years, which suits usage that is constant and known in advance. Pay-as-you-go would work but costs more for a machine that never stops. A Spot virtual machine is cheap because Azure can evict it when it needs the capacity, which a server that must not be interrupted cannot accept. A larger size only raises the bill.',
      },
      {
        key: 'restartable-jobs',
        question:
          'A research lab runs simulations on a few nights each month, on dates it cannot predict. A simulation that is stopped halfway can simply be restarted later. The lab wants the lowest compute price. Which option fits?',
        correct: 'Azure Spot Virtual Machines, which use spare capacity at a discount',
        wrong: [
          'A three-year reservation, which discounts a committed machine',
          'Pay-as-you-go virtual machines, at the standard hourly rate',
          'A one-year savings plan, which discounts a committed hourly spend',
        ],
        why: 'Spot virtual machines use Azure’s unused capacity at a large discount, on the condition that Azure may evict them when it needs the capacity back. Work that can be interrupted and restarted is the intended use. A reservation or a savings plan commits to continuous usage for a year or more, which a few unpredictable nights a month would waste. Pay-as-you-go works, but at the standard rate it is not the lowest price.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-computing-pricing-commit',
    4,
    'Commit only to the part of the usage that is certain, and check what the commitment is tied to.',
    [
      {
        key: 'base-and-peaks',
        question:
          'An online shop needs four virtual machines running at all times, all year, and must not be interrupted. On about twenty days a year it needs up to twelve more for a few hours. Which combination gives the lowest cost without risking interruption?',
        correct: 'Reserve the four constant machines, and pay as you go for the extra ones',
        wrong: [
          'Reserve sixteen machines, so that the peak is covered by the discount',
          'Pay as you go for every machine, so that nothing is committed',
          'Run every machine as a Spot machine, for the largest discount',
        ],
        why: 'The four constant machines are steady usage, which a reservation discounts. The extra machines exist for a few hours on a few days, so pay-as-you-go charges for them only then. Reserving sixteen would pay all year for twelve machines that are almost always switched off. Paying as you go for everything forgoes the discount on the constant part. Spot machines can be evicted, which the shop cannot risk.',
      },
      {
        key: 'changing-mix',
        difficulty: 5,
        question:
          'A company’s compute spending is steady from hour to hour, and it will stay with Azure for at least three years. During that time it plans to change virtual machine sizes, move some workloads to Azure App Service, and shift others to a different region. Nothing may be interrupted. It wants a discount that keeps applying automatically through those changes. Which option fits best?',
        correct: 'A three-year savings plan for compute',
        wrong: [
          'A three-year reservation for its current virtual machines',
          'Pay-as-you-go rates for all of its compute',
          'Azure Spot Virtual Machines for all of its compute',
        ],
        why: 'Both a savings plan and a reservation trade a one-year or three-year commitment for a discount. The difference decides here: a savings plan commits to an amount of spending per hour and applies automatically across eligible compute services and regions, while a reservation is tied to a specific resource, size and region and suits usage that stays put. Pay-as-you-go gives no discount for steady spending, and Spot machines can be evicted.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-computing-pricing-facts',
    4,
    'For each option, recall what the customer gives up in return for the lower price: flexibility, or certainty that the machine keeps running.',
    [
      {
        key: 'true-statements',
        question: 'Which statements about Azure pricing options are correct?',
        right: [
          'A reservation is a billing discount and does not change how a resource runs',
          'A Spot virtual machine can be evicted when Azure needs the capacity back',
        ],
        wrong: [
          'Pay-as-you-go rates require a commitment of at least one year',
          'A savings plan is tied to one virtual machine size in one region',
          'A Spot virtual machine has the same uptime guarantee as a standard one',
        ],
        why: 'A reservation only changes the price of matching resources; they run exactly as before. Spot virtual machines use spare capacity and can be evicted when Azure needs it, which is also why they come with no uptime guarantee. Pay-as-you-go involves no commitment at all. A savings plan is a commitment to an hourly amount of spending that applies across eligible services and regions; being tied to a size and a region describes a reservation.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-computing-serverless',
    1,
    'The name describes what the customer no longer has to think about, not what exists in the datacenter.',
    [
      {
        key: 'meaning',
        question: 'What does the term serverless mean in the context of cloud computing?',
        correct: 'The provider runs and scales the servers, and you supply only the code',
        wrong: [
          'The code runs on the user’s device, and no server is involved at all',
          'The customer rents servers that come without an operating system',
          'The provider ships servers that the customer installs in its office',
        ],
        why: 'Serverless does not mean that there are no servers. It means the cloud provider deploys, maintains and scales them, so the customer deals only with its code. Code that runs on a user’s device is a client application. Renting bare servers leaves the customer more to manage, not less, and servers installed in the customer’s office are on-premises equipment.',
      },
      {
        key: 'preview-images',
        difficulty: 3,
        question:
          'A photo site must create a small preview each time a user uploads a picture. Uploads arrive at unpredictable times, sometimes none for hours. Each preview takes a few seconds of computing. The team wants no servers to manage and no compute charge while nothing is being processed. Which approach fits?',
        correct: 'A serverless function that runs whenever a picture is uploaded',
        wrong: [
          'A virtual machine that runs all day and checks for new pictures',
          'A reserved virtual machine that is committed for three years',
          'Two virtual machines behind a load balancer, running all day',
        ],
        why: 'A serverless function, such as one built with Azure Functions, runs in response to an event like an upload, is scaled by the provider, and in a consumption-based plan is billed for the time the code executes. Every virtual machine option has to be managed by the team and is charged while it waits for work. A reservation lowers the price of a machine but does not remove the machine or its idle hours.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-computing-serverless-traits',
    2,
    'Split the options into work the provider takes over and work the customer would still have with a virtual machine.',
    [
      {
        key: 'characteristics',
        question: 'Which are characteristics of serverless computing?',
        right: [
          'The provider adds and removes capacity automatically',
          'Code typically runs in response to an event',
          'Billing follows what the code actually uses',
        ],
        wrong: [
          'No physical servers are involved in running the code',
          'The customer patches the operating system',
          'Capacity is bought before the code can run',
        ],
        why: 'In serverless computing the provider manages the servers and scales capacity with demand, code is usually started by an event such as a web request, a timer or a new file, and the charge follows actual use. Servers still exist; the customer simply does not manage them, which also means it does not patch an operating system. Buying capacity in advance is the opposite of the model.',
      },
    ],
  ),
];

const cloudBenefits: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-cloud-benefits-high-availability',
    1,
    'This benefit is about uptime: is the resource there at the moment somebody needs it?',
    [
      {
        key: 'aim',
        question: 'What is the aim of high availability in the cloud?',
        correct: 'Keeping resources available when they are needed, despite disruptions',
        wrong: [
          'Keeping the monthly cost of resources the same, despite changes in use',
          'Keeping resources in line with company standards, despite changes',
          'Keeping every resource in a single datacenter, close to its users',
        ],
        why: 'High availability focuses on ensuring maximum availability of resources, regardless of disruptions or events that may occur. A stable or foreseeable cost is the subject of cost predictability, and keeping resources in line with standards is governance. Putting everything in a single datacenter works against availability, because one event there would take everything down.',
      },
      {
        key: 'where-guaranteed',
        difficulty: 2,
        question:
          'Azure states an uptime guarantee for each of its services. Where does a customer find that guarantee?',
        correct: 'In the service-level agreement (SLA) for the service',
        wrong: [
          'In the shared responsibility model for the service',
          'In the pricing calculator estimate for the service',
          'In the deployment template for the service',
        ],
        why: 'Uptime guarantees are part of the service-level agreements, and they differ from service to service, so an architect has to account for the SLA of each service a solution uses. The shared responsibility model says who secures and maintains what. The pricing calculator estimates cost. A template describes the resources to deploy. None of those three states how much uptime Microsoft guarantees.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-benefits-scaling-direction',
    2,
    'Did the size of a resource change, or the number of resources? Then: did capacity go up or down?',
    [
      {
        key: 'more-power',
        question:
          'An application on one virtual machine runs short of memory. The team gives that same virtual machine more memory and more processors. Which kind of scaling is this?',
        correct: SCALE_UP,
        wrong: [SCALE_OUT, SCALE_IN, SCALE_DOWN],
        why: 'Vertical scaling changes the capabilities of a resource: adding processors or memory to a virtual machine is scaling up, and reducing them is scaling down. Horizontal scaling changes the number of resources: adding machines is scaling out, and removing them is scaling in. Here the number of machines stays at one and the machine becomes more powerful, so this is vertical scaling upward.',
      },
      {
        key: 'more-machines',
        question:
          'A website runs on three identical virtual machines. Before a marketing campaign, the team adds five more of the same size. Which kind of scaling is this?',
        correct: SCALE_OUT,
        wrong: [SCALE_UP, SCALE_IN, SCALE_DOWN],
        why: 'Adding more resources of the same kind is horizontal scaling, and in the direction of more it is called scaling out. Scaling up would mean making the existing three machines more powerful, which did not happen: they keep their size. Scaling in and scaling down both reduce capacity, the first by removing machines and the second by shrinking them.',
      },
      {
        key: 'fewer-machines',
        difficulty: 3,
        question:
          'After a busy season, a ticketing site that ran on ten identical virtual machines needs far less capacity. The team removes six of them and leaves the size of the rest unchanged. Which kind of scaling is this?',
        correct: SCALE_IN,
        wrong: [SCALE_DOWN, SCALE_OUT, SCALE_UP],
        why: 'The number of machines falls and their size is unchanged, so the scaling is horizontal, and reducing the count is called scaling in. Scaling down is the tempting answer because capacity goes down, but that term belongs to vertical scaling, where a machine is given fewer processors or less memory. Scaling out and scaling up both add capacity.',
      },
      {
        key: 'single-instance',
        difficulty: 4,
        question:
          'A reporting application can run on only one virtual machine at a time: its vendor does not support spreading it over several. Reports have become slow because the machine’s processors are fully used. Which change addresses this within the vendor’s limit?',
        correct: 'Scale up: give the one virtual machine more processors',
        wrong: [
          'Scale out: add two more virtual machines of the same size',
          'Scale in: remove a virtual machine to free up processors',
          'Scale down: move the virtual machine to a smaller size',
        ],
        why: 'The application needs more processing power but cannot use more than one machine, so the only kind of scaling that helps is vertical: scale the single machine up. Scaling out is the usual answer to more demand, but the extra machines would sit unused because the application cannot spread across them. Scaling in and scaling down both reduce capacity, which would make the reports slower still.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-benefits-scalability-value',
    3,
    'Scalability is about adjusting resources to demand. Set aside statements about guarantees, standards and forecasts.',
    [
      {
        key: 'outcomes',
        question:
          'Which of these outcomes come from scalability, rather than from another cloud benefit?',
        right: [
          'Resources can be added so that a peak in demand does not overwhelm a system',
          'Resources can be reduced when demand drops, which lowers the cost',
        ],
        wrong: [
          'Each service has an uptime guarantee that is written into its SLA',
          'New resources are checked against company standards when deployed',
          'Spending for the coming year can be forecast from past usage data',
        ],
        why: 'Scalability is the ability to adjust resources to meet demand. It has two payoffs: more resources when demand peaks, and, because the cloud is consumption-based, lower cost when resources are reduced after demand falls. Uptime guarantees in an SLA belong to high availability, checks against standards belong to governance, and forecasting spending belongs to cost predictability. All are real benefits, but of a different kind.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-benefits-elasticity',
    2,
    'Notice who or what changes the capacity, and whether it also comes back down.',
    [
      {
        key: 'lunchtime',
        question:
          'A food-ordering site is configured so that Azure adds servers by itself when orders rise at lunchtime and removes them again when orders fall. Which term describes capacity that follows demand automatically in both directions?',
        correct: 'Elasticity',
        wrong: ['Reliability', 'Governance', 'Cost predictability'],
        why: 'Elasticity is capacity that grows and shrinks automatically as demand changes; autoscaling is the mechanism that provides it. Reliability is about recovering from failures, and nothing has failed here. Governance is about keeping resources in line with standards and regulations. Cost predictability is about forecasting spending, which automatic scaling affects but does not define.',
      },
      {
        key: 'night-bursts',
        difficulty: 5,
        question:
          'A radio station’s website gets sudden bursts of visitors whenever a contest is announced on air, at times nobody can plan for, including nights when no staff are on duty. Between bursts the site is quiet, and the station wants its cost to fall back each time. Which approach meets all of these conditions?',
        correct: 'Autoscaling that adds servers during a burst and removes them afterward',
        wrong: [
          'Staff who add servers during a burst and remove them the next morning',
          'A much larger server that runs all the time and can absorb any burst',
          'Enough servers for the largest burst, reserved in advance for a year',
        ],
        why: 'Scaling out and in can be done manually or automatically, and the conditions decide between them. Bursts arrive without warning and at night, when no one is there to act, so only automatic scaling reacts in time; it also removes the servers afterward, so the cost falls back. Manual scaling is the same kind of scaling but arrives late and pays for the servers until morning. A larger server or a reserved peak handles the bursts but is paid for during every quiet hour.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-benefits-reliability',
    1,
    'This benefit is about what happens after something has gone wrong.',
    [
      {
        key: 'definition',
        question:
          'Which cloud benefit is defined as the ability of a system to recover from failures and continue to function?',
        correct: 'Reliability',
        wrong: ['Predictability', 'Manageability', 'Governance'],
        why: 'Reliability is the ability of a system to recover from failures and continue to function; it is also one of the pillars of the Microsoft Azure Well-Architected Framework. Predictability is about knowing in advance how a solution will perform and what it will cost. Manageability is about how cloud resources are managed. Governance is about meeting standards and regulations.',
      },
      {
        key: 'second-region',
        difficulty: 3,
        question:
          'A payments company deploys its service in two Azure regions on different continents. When a flood disables one region, the service continues from the other. Which cloud benefit does this design deliver?',
        correct: 'Reliability',
        wrong: ['Governance', 'Manageability', 'Cost predictability'],
        why: 'The cloud’s decentralized design lets resources be deployed in regions around the world, so that a catastrophic event in one region leaves the others running. Recovering from a failure and continuing to function is reliability. Governance concerns standards and compliance, manageability concerns how resources are administered, and cost predictability concerns forecasting spending. A second region in fact raises the cost; it is paid for the sake of reliability.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-benefits-predictability',
    2,
    'Predictability comes in two kinds. Is the scenario about what users experience, or about what the company will pay?',
    [
      {
        key: 'performance',
        question:
          'Autoscaling and load balancing help an application respond consistently for its users, however busy it is. Which cloud benefit do they support?',
        correct: 'Performance predictability',
        wrong: ['Cost predictability', 'Governance', 'Management in the cloud'],
        why: 'Performance predictability is about predicting the resources needed to give customers a positive experience. Autoscaling supplies more resources when demand rises, and load balancing redirects traffic away from overloaded areas. Cost predictability is about forecasting spending. Governance is about standards and regulations. Management in the cloud is about the tools used to administer resources, such as the portal.',
      },
      {
        key: 'cost',
        question:
          'A company tracks its resource use in real time, studies the trends, and uses the Azure pricing calculator to estimate what a planned system will cost. Which cloud benefit is it using?',
        correct: 'Cost predictability',
        wrong: ['Performance predictability', 'High availability', 'Reliability'],
        why: 'Cost predictability is about forecasting cloud spending. Real-time tracking of resource use, analysis of patterns and trends, and estimates from the pricing calculator all serve that purpose. Performance predictability concerns the experience of users, not the bill. High availability and reliability are about staying up and recovering from failures, which the scenario does not mention.',
      },
      {
        key: 'both-goals',
        difficulty: 4,
        question:
          'A retailer has two goals for its move to Azure. Customers should get the same response times on quiet days and on sale days. The finance team wants an estimate of next year’s spending before anything is deployed. Which pairing matches each goal with what supports it?',
        correct: 'Response times: autoscaling and load balancing. Spending: the pricing calculator',
        wrong: [
          'Response times: the pricing calculator. Spending: autoscaling and load balancing',
          'Response times: deployment templates. Spending: a service-level agreement',
          'Response times: a service-level agreement. Spending: deployment templates',
        ],
        why: 'The first goal is performance predictability, which autoscaling and load balancing support by matching resources to demand and spreading traffic. The second is cost predictability, and the pricing calculator gives an estimate before deployment. The swapped pairing assigns each tool to the wrong goal. A service-level agreement states an uptime guarantee, not response times or spending, and a template makes deployments consistent without estimating anything.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-benefits-cost-forecasting',
    3,
    'Keep only the activities whose result is a number on a future bill.',
    [
      {
        key: 'what-helps',
        question: 'Which of the following help a company predict or forecast its cloud costs?',
        right: [
          'Tracking resource use in real time',
          'Estimating with the Azure pricing calculator',
          'Analyzing usage data for patterns and trends',
        ],
        wrong: [
          'Balancing traffic across several servers',
          'Deploying copies in a second region',
          'Managing resources from a command line',
        ],
        why: 'Cost predictability rests on information: tracking resource use in real time, analyzing it for patterns and trends, and estimating planned deployments with the pricing calculator. Load balancing supports performance predictability by spreading traffic. A second region supports reliability and adds cost without forecasting it. A command line is a way of managing resources, which is manageability.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-benefits-security',
    3,
    'More control over security means more of the patching and maintenance is yours. Which does the organization want?',
    [
      {
        key: 'most-control',
        question:
          'A security team insists on managing operating systems and installed software itself, including every patch, so that it has the greatest possible control. Which kind of cloud service matches this wish?',
        correct: 'Infrastructure as a service (IaaS)',
        wrong: [
          'Platform as a service (PaaS)',
          'Software as a service (SaaS)',
          'Serverless computing',
        ],
        why: 'The cloud lets an organization pick the amount of security control it wants. Infrastructure as a service provides the resources and leaves the operating systems and installed software, with their patches and maintenance, to the customer: the maximum control. With platform as a service, software as a service and serverless computing, the provider manages the operating system, which is exactly what this team does not want.',
      },
      {
        key: 'least-patching',
        question:
          'A small firm has no one to apply patches or carry out maintenance, and wants the provider to take care of both automatically. Which choice matches this wish?',
        correct: 'Platform as a service or software as a service',
        wrong: [
          'Infrastructure as a service with large virtual machines',
          'Infrastructure as a service with a three-year reservation',
          'A private cloud in the firm’s own server room',
        ],
        why: 'With platform as a service and software as a service, patches and maintenance of the underlying systems are handled by the provider, which helps both security and governance. Infrastructure as a service leaves operating system patching to the customer, and neither the size of the virtual machines nor a reservation changes that. A private cloud in its own server room would give the firm the most maintenance of all.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-benefits-security-statements',
    3,
    'The cloud changes how much of the security work the provider does. It never changes who owns the data and the accounts.',
    [
      {
        key: 'correct-statements',
        question: 'Which statements about security as a benefit of the cloud are correct?',
        right: [
          'Cloud providers are typically well equipped to withstand DDoS attacks',
          'A customer can pick a service type that matches the control it wants',
        ],
        wrong: [
          'A customer is no longer responsible for who can access its data',
          'With IaaS, the provider patches the customer’s operating systems',
          'Every service type gives the customer the same control over patching',
        ],
        why: 'Cloud providers are typically well suited to handling distributed denial-of-service (DDoS) attacks, which makes a customer’s network more robust. A customer can also choose how much it manages: infrastructure as a service for maximum control, or platform and software as a service for automatic patching and maintenance. Access to data always remains the customer’s responsibility, and with infrastructure as a service the customer patches its own operating systems.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-benefits-governance',
    2,
    'Ask what the company is trying to guarantee: that resources keep working, or that they are set up the way the rules require.',
    [
      {
        key: 'templates',
        question:
          'A company requires every new deployment to meet its technical standards and the regulations it is subject to. It deploys from templates that already contain the required settings. Which cloud benefit is this?',
        correct: 'Governance',
        wrong: ['Scalability', 'Reliability', 'Performance predictability'],
        why: 'Governance is about making sure that cloud resources meet corporate standards and regulatory requirements, and templates are one of the tools: every resource deployed from one starts out compliant. Scalability adjusts resources to demand, reliability is about recovering from failures, and performance predictability is about a consistent experience for users. None of those is concerned with rules.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-benefits-governance-tools',
    3,
    'A changed rule affects resources that will be created and resources that already exist. Which capabilities deal with rules at all?',
    [
      {
        key: 'new-rule',
        question:
          'A company’s rules have changed: all of its storage must now be encrypted. Which cloud capabilities help it govern its resources through this change?',
        right: [
          'Templates that deploy new resources with the required settings',
          'Auditing that flags resources that do not match the baseline',
          'Updating existing resources at scale when a standard changes',
        ],
        wrong: [
          'Autoscaling that adds storage capacity as demand increases',
          'Load balancing that spreads requests over several servers',
          'Reservations that lower the price of long-running resources',
        ],
        why: 'Governance in the cloud has three parts that fit this change: templates make new deployments meet the standard, cloud-based auditing flags resources that are out of compliance with the baseline, and existing resources can be updated at scale when standards change. Autoscaling and load balancing serve capacity and performance, and a reservation is a pricing choice. None of the three checks or enforces a rule.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-benefits-manageability',
    3,
    'One kind is about what the cloud does to your resources for you. The other is about the tools you use to reach them.',
    [
      {
        key: 'of-the-cloud',
        question:
          'An operations team sets Azure up so that failing resources are replaced automatically and an alert is sent when a metric crosses a limit. Which aspect of manageability is this?',
        correct: 'Management of the cloud',
        wrong: ['Management in the cloud', 'Shared responsibility', 'Cost predictability'],
        why: 'Management of the cloud is about managing the resources themselves: scaling them automatically, deploying them from templates, monitoring their health and replacing failing ones, and receiving alerts based on metrics. Management in the cloud is about how you interact with the environment: portal, command line, APIs. Shared responsibility divides duties between provider and customer, and cost predictability is about forecasting the bill.',
      },
      {
        key: 'in-the-cloud',
        question:
          'An administrator manages the same Azure resources from a web portal in the office, from a command-line interface in scripts, and through APIs from a custom tool. Which aspect of manageability is this?',
        correct: 'Management in the cloud',
        wrong: ['Management of the cloud', 'Shared responsibility', 'Performance predictability'],
        why: 'Management in the cloud describes how you manage your cloud environment: through a web portal, with a command-line interface, with APIs or with PowerShell. Management of the cloud describes what is done to the resources, such as automatic scaling or automatic replacement. The scenario is entirely about the tools, so it is management in the cloud. The other two options concern duties and user experience.',
      },
      {
        key: 'sort-four',
        difficulty: 5,
        question:
          'A team notes four things it does in Azure. (1) It deploys environments from a preconfigured template instead of configuring them by hand. (2) It runs a nightly script through the command-line interface. (3) It receives an automatic alert when processor use passes a set level. (4) It checks resources in the web portal. Which of these are examples of management of the cloud, as opposed to management in the cloud?',
        correct: '1 and 3',
        wrong: ['2 and 4', '1 and 2', '3 and 4'],
        why: 'Management of the cloud covers template-based deployment that removes manual configuration and automatic alerts based on metrics, so items 1 and 3 belong to it. The command-line interface and the web portal are ways of interacting with the environment, which is management in the cloud: items 2 and 4. Pairing 1 with 2 is tempting because both feel like automation, but a script run through the command line is defined by the tool used, and a template by what happens to the resources.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-benefits-manageability-interfaces',
    1,
    'Pick the things a person or a program uses to give instructions to the cloud.',
    [
      {
        key: 'ways-in',
        question:
          'Management in the cloud is about how you interact with your cloud environment. Which of the following are ways to do that?',
        right: ['A web portal', 'A command-line interface', 'APIs'],
        wrong: ['Autoscaling', 'Load balancing', 'A service-level agreement'],
        why: 'You can manage a cloud environment through a web portal, with a command-line interface, with APIs and with PowerShell. Autoscaling and load balancing are things the cloud does with resources, not ways of giving it instructions. A service-level agreement is a document that states an uptime guarantee; nothing can be managed through it.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-benefits-identify',
    3,
    'Reduce each need to one question: is it about failure, demand, rules, forecasts, or tools?',
    [
      {
        key: 'nightly-check',
        question:
          'A museum moved its systems to Azure. Each night, an automated check lists any resource that no longer matches the museum’s required configuration, with a suggested fix. Which cloud benefit does the nightly check provide?',
        correct: 'Governance',
        wrong: ['Reliability', 'Scalability', 'Performance predictability'],
        why: 'Cloud-based auditing that flags resources out of compliance with a baseline, and suggests how to correct them, is a governance capability. Reliability would be about recovering from a failure, scalability about adjusting capacity to demand, and performance predictability about a consistent experience for users. The check is not looking at failures, demand or speed, only at whether the rules are being followed.',
      },
      {
        key: 'two-needs',
        difficulty: 4,
        question:
          'A university has two needs for its enrollment system. It must keep working if an entire Azure region is lost. It must also cope with ten times the usual traffic in the first week of term. Which pair of cloud benefits answers these needs, in that order?',
        correct: 'Reliability, then scalability',
        wrong: [
          'Scalability, then reliability',
          'Predictability, then reliability',
          'Scalability, then governance',
        ],
        why: 'Continuing to function after losing a region is reliability, which the cloud supports by letting resources be deployed in several regions. Coping with ten times the traffic is scalability: resources are added for the busy week and reduced afterward. The reversed pair assigns each benefit to the wrong need. Predictability is about forecasting performance and cost, and governance about standards; neither answers a failure or a rise in demand.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-benefits-identify-pair',
    4,
    'Take the insurer’s sentences one at a time, and notice that one of them rules a benefit out.',
    [
      {
        key: 'insurer',
        question:
          'An insurer states what it wants from the cloud. Its claims system must carry on if a whole region suffers a disaster. Every month it must show a regulator that all of its resources still match an approved configuration. Its traffic is flat all year, so capacity never needs to change. Which cloud benefits answer the insurer’s stated needs?',
        right: ['Reliability', 'Governance'],
        wrong: ['Scalability', 'Elasticity', 'Performance predictability'],
        why: 'Carrying on after a regional disaster is reliability: recovering from failure and continuing to function. Showing that resources match an approved configuration is governance, supported by auditing against a baseline. The third sentence removes scalability and elasticity, because capacity that never changes needs neither. Performance predictability is about keeping the user experience steady as demand varies, and demand here does not vary.',
      },
    ],
  ),
  ...selectFamily(
    'azf-cloud-benefits-expectations',
    4,
    'Be suspicious of any expectation that is automatic, identical or guaranteed without a design decision behind it.',
    [
      {
        key: 'realistic',
        question:
          'A manager lists what she expects from moving to Azure. Which expectations are realistic?',
        right: [
          'Uptime guarantees differ by service and are stated in each SLA',
          'Scaling in during quiet periods reduces what the company pays',
        ],
        wrong: [
          'Any application is highly available as soon as it runs in Azure',
          'Cost predictability means an identical bill every single month',
          'Vertical scaling means adding more servers of the same size',
        ],
        why: 'Each Azure service has its own service-level agreement with its own uptime guarantee, and under consumption-based pricing, removing resources when demand is low lowers the bill. High availability has to be designed for; moving an application does not create it. Cost predictability means spending can be forecast, not that it never changes. Adding servers of the same size is horizontal scaling; vertical scaling changes the size of a resource.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-cloud-benefits-scale-and-availability',
    5,
    'Check each proposal against both problems separately. One proposal solves the first and leaves the second untouched.',
    [
      {
        key: 'one-big-machine',
        question:
          'A booking application runs on one virtual machine and has two problems: it slows down at peak times, and whenever that machine fails the site is offline. The application can run on several machines at once. The team considers moving to one machine of twice the size, or to three machines of the current size behind a load balancer. Which choice addresses both problems, and why?',
        correct: 'Three machines: more capacity, and one failure no longer stops the site',
        wrong: [
          'A larger machine: more capacity, and one failure no longer stops the site',
          'A larger machine: more capacity, and large machines are covered by an SLA',
          'Three machines: the same capacity, but a cost that is fully predictable',
        ],
        why: 'Both proposals add capacity: scaling up makes the machine more powerful and scaling out adds machines. Only scaling out also helps availability, because with three machines the loss of one leaves two still serving visitors, while a single machine of any size remains a single point of failure. An SLA is a guarantee about a service, not something that makes one machine survive its own failure. Three machines give more capacity than one, not the same.',
      },
    ],
  ),
];

const serviceTypes: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-service-types-iaas',
    1,
    'In this service type you rent the hardware, and what you do with it is up to you.',
    [
      {
        key: 'definition',
        question:
          'Which cloud service type gives the customer the most control over its cloud resources, with the provider maintaining only the hardware, the network connectivity and the physical security?',
        correct: IAAS,
        wrong: [PAAS, SAAS, 'Serverless computing'],
        why: 'Infrastructure as a service is the most flexible category of cloud services. The provider maintains the hardware, the connection to the internet and physical security, and the customer is responsible for everything else. With platform as a service the provider also maintains operating systems and middleware; with software as a service it maintains the whole application; and in serverless computing it manages the servers entirely.',
      },
      {
        key: 'customer-task',
        difficulty: 2,
        question:
          'A company rents virtual machines under infrastructure as a service. Which task belongs to the company?',
        correct: 'Installing, configuring and maintaining the operating system',
        wrong: [
          'Replacing the physical servers when their hardware fails',
          'Guarding the building in which the servers are located',
          'Keeping the datacenter connected to the internet',
        ],
        why: 'With infrastructure as a service, the customer is responsible for operating system installation, configuration and maintenance, as well as network configuration and the configuration of databases and storage. The provider keeps the three physical duties in the other options: maintaining the hardware, physical security, and network connectivity to the internet. Those never pass to the customer in any cloud service type.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-service-types-paas',
    1,
    'This type sits in the middle: more than rented hardware, less than a finished application.',
    [
      {
        key: 'definition',
        question:
          'In which cloud service type does the provider maintain the operating systems, middleware and development tools, while the customer brings its own application and data?',
        correct: PAAS,
        wrong: [IAAS, SAAS, 'Private cloud'],
        why: 'In platform as a service, the provider maintains the physical infrastructure and also the operating systems, middleware, development tools and analytics services; the customer concentrates on its application and data. With infrastructure as a service the customer maintains the operating system itself. With software as a service there is no customer application: the provider supplies it. A private cloud is a cloud model, not a service type.',
      },
      {
        key: 'no-longer',
        difficulty: 2,
        question:
          'A development team uses platform as a service for its application and its database. Which concern does the team no longer have?',
        correct: 'Licensing and patching the operating systems and databases',
        wrong: [
          'Fixing defects in the code of its own application',
          'Deciding which users may sign in to the application',
          'Protecting the data that the application stores',
        ],
        why: 'In a platform as a service environment, the provider takes care of licensing and patching for operating systems and databases. The application code still belongs to the team, so defects in it are the team’s to fix. Accounts and data remain the customer’s responsibility in every service type, so deciding who may sign in and protecting the stored data do not go away.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-service-types-saas',
    1,
    'Here the customer builds nothing and installs nothing. What is left to rent?',
    [
      {
        key: 'definition',
        question:
          'Which cloud service type amounts to renting a fully developed application that is ready to use?',
        correct: SAAS,
        wrong: [IAAS, PAAS, 'Hybrid cloud'],
        why: 'Software as a service is the most complete service type from a product point of view: the customer rents or uses a fully developed application, such as email or financial software. Infrastructure as a service rents hardware capacity, and platform as a service rents an environment in which to build and run your own application. A hybrid cloud is a cloud model that combines private and public clouds, not a service type.',
      },
      {
        key: 'compared',
        difficulty: 2,
        question: 'How does software as a service compare with the other cloud service types?',
        correct: 'It is the least flexible, and the easiest to get up and running',
        wrong: [
          'It is the most flexible, and the hardest to get up and running',
          'It is the most flexible, and the easiest to get up and running',
          'It is the least flexible, and the hardest to get up and running',
        ],
        why: 'Software as a service offers a finished application, so the customer can change little about it, but it is the easiest type to start using and needs the least technical knowledge. Flexibility and effort move together across the service types: infrastructure as a service is the most flexible and leaves the most to do, and software as a service is at the opposite end on both counts.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-service-types-classify-compute',
    2,
    'Find the highest layer that the customer still manages: the operating system, only its code, or nothing.',
    [
      {
        key: 'virtual-machines',
        question:
          'A company creates Azure Virtual Machines, chooses their operating system, and installs its own software on them. Which cloud service type is Azure Virtual Machines?',
        correct: IAAS,
        wrong: [PAAS, SAAS, 'Hybrid cloud'],
        why: 'Azure Virtual Machines is infrastructure as a service: Microsoft provides the physical hosts and the virtualization, and the customer manages the virtual machines, their operating systems and the applications on them. A platform service would hide the operating system, and a software service would supply the application. Hybrid cloud is a cloud model, describing where things run, not a type of service.',
      },
      {
        key: 'app-service',
        question:
          'Developers upload the code of a web application to Azure App Service. They never see or manage a virtual machine or an operating system. Which cloud service type is Azure App Service?',
        correct: PAAS,
        wrong: [IAAS, SAAS, 'Hybrid cloud'],
        why: 'Azure App Service is platform as a service: the customer deploys an application without managing virtual machines or operating systems. It is not infrastructure as a service, where the operating system would be the customer’s to manage, and not software as a service, because the application is the developers’ own code and not a finished product they rent. Hybrid cloud is a cloud model, not a service type.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-service-types-classify-apps',
    2,
    'Is the customer using a finished product, or building something of its own on top of a managed service?',
    [
      {
        key: 'microsoft-365',
        question:
          'Employees use Microsoft 365 for email and documents through a browser. The company installs and maintains no servers or application software for it. Which cloud service type is Microsoft 365?',
        correct: SAAS,
        wrong: [IAAS, PAAS, 'Private cloud'],
        why: 'Microsoft 365 is software as a service: a ready-made application that the customer simply uses, while Microsoft runs the infrastructure, the platform and the application itself. A platform service would still expect the company to supply an application, and an infrastructure service would expect it to manage operating systems. A private cloud is a cloud model, and Microsoft 365 is not dedicated to one organization.',
      },
      {
        key: 'sql-database',
        difficulty: 3,
        question:
          'A team stores its data in Azure SQL Database. Microsoft maintains the database engine and the operating system beneath it; the team designs its tables and manages its data. Which cloud service type is Azure SQL Database?',
        correct: PAAS,
        wrong: [IAAS, SAAS, 'Serverless computing'],
        why: 'Azure SQL Database is platform as a service: the provider maintains the database engine and the operating system, and the customer builds on top of it with its own tables and data. It would be infrastructure as a service if the team installed a database engine on a virtual machine. It is not software as a service, because a database is a building block for the team’s own application and not a finished application for end users.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-service-types-responsibility',
    3,
    'Name the service type first. Then recall which layers the provider takes over in that type, and which never move.',
    [
      {
        key: 'os-under-platform',
        question:
          'A company hosts its website on Azure App Service, a platform as a service offering. Who is responsible for patching the operating system that the website runs on?',
        correct: 'Microsoft, because the platform includes the operating system',
        wrong: [
          'The company, because the website and its code belong to it',
          'The company, because operating systems are always the customer’s',
          'Nobody, because platform services run without an operating system',
        ],
        why: 'In platform as a service the provider manages the platform components, including the operating system, so Microsoft patches it. The company owns the website’s code and data, but owning the code does not bring the operating system with it. Operating systems are the customer’s only in infrastructure as a service. A platform service still runs on an operating system; the customer just never has to manage it.',
      },
      {
        key: 'data-in-saas',
        question:
          'A law firm keeps its client files in a software as a service application. Who is responsible for the information in those files and for deciding who may open them?',
        correct: 'The law firm, because data and access always remain with the customer',
        wrong: [
          'The provider, because with software as a service it manages everything',
          'The provider, because the files are stored on the provider’s servers',
          'Both equally, because the shared responsibility model splits every task',
        ],
        why: 'Software as a service moves the most responsibility to the provider, but never all of it. The information and data stored in the cloud, and the accounts and identities that may reach them, are the customer’s in every service type. Where the files are stored does not change who answers for them. The model does not split each task equally: it assigns each layer to one party, or shares specific ones.',
      },
      {
        key: 'engine-move',
        difficulty: 4,
        question:
          'A company runs a database engine that it installed on an Azure virtual machine. It plans to move the data into Azure SQL Database, a platform as a service offering. How does the company’s responsibility change?',
        correct:
          'It stops patching the engine and operating system, and still answers for its data',
        wrong: [
          'It stops answering for its data, and still patches the engine and operating system',
          'It stops patching the operating system, and still patches the database engine itself',
          'Nothing changes, because the data stays in the same provider’s datacenters',
        ],
        why: 'The move is from infrastructure as a service to platform as a service. On the virtual machine the company maintained both the operating system and the engine it installed. In the platform service, the provider maintains both, so that work ends. Responsibility for the data never moves, in any service type. The datacenter being the same is irrelevant: the service type, not the location, decides who does what.',
      },
    ],
  ),
  ...selectFamily(
    'azf-service-types-responsibility-list',
    3,
    'Go through the layers from the bottom: physical, operating system, application, then data and accounts. Mark where the provider’s part ends for each service.',
    [
      {
        key: 'paas-keeps',
        question:
          'A company runs a web application on a platform as a service offering. Which items does the company still manage?',
        right: [
          'The code of the application',
          'The data the application stores',
          'The accounts that may use it',
        ],
        wrong: [
          'The operating system patches',
          'The physical host servers',
          'The datacenter network cabling',
        ],
        why: 'With platform as a service, the customer focuses on its application code, its data and its access controls. The provider manages the physical infrastructure, which covers the hosts and the datacenter network, and the platform components, which include the operating system and its patches. The three items the company keeps are the ones that only it can know: what the application should do, what the data is, and who should get in.',
      },
      {
        key: 'two-moves',
        difficulty: 5,
        question:
          'A company makes two moves. Its intranet goes from virtual machines to Azure App Service (platform as a service). Its email goes from mail servers that it ran on virtual machines to Microsoft 365 (software as a service). After both moves, which tasks still belong to the company?',
        right: [
          'Fixing security flaws in the intranet’s own code',
          'Disabling the accounts of employees who leave',
        ],
        wrong: [
          'Patching the operating system under the intranet',
          'Updating the email server software to new versions',
          'Patching the operating system under the email service',
          'Replacing failed hardware beneath either service',
        ],
        why: 'Each task has to be checked against the service type it now falls under. The intranet is still the company’s application, so its code stays the company’s even on a platform service; the operating system beneath it, which the company used to patch on its virtual machines, is now Microsoft’s. With email as software as a service, Microsoft maintains the application and everything under it. Accounts remain the customer’s in every type, and hardware was never the company’s in any of them.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-service-types-spectrum',
    2,
    'Picture the three types in a row. Control and responsibility for the customer are greatest at the same end.',
    [
      {
        key: 'most-responsibility',
        question: 'Which cloud service type places the most responsibility on the customer?',
        correct: IAAS,
        wrong: [PAAS, SAAS, 'Serverless computing'],
        why: 'Infrastructure as a service places the most responsibility on the customer: the provider covers the basics of physical security, power and connectivity, and the customer manages the rest. Platform as a service is the middle ground, software as a service places most of the responsibility with the provider, and in serverless computing the provider manages the servers altogether.',
      },
      {
        key: 'order',
        difficulty: 3,
        question:
          'Which list orders the cloud service types from the most customer responsibility to the least?',
        correct: 'IaaS, PaaS, SaaS',
        wrong: ['SaaS, PaaS, IaaS', 'PaaS, IaaS, SaaS', 'IaaS, SaaS, PaaS'],
        why: 'The customer manages the most with infrastructure as a service, less with platform as a service, where the provider adds the operating system and middleware to its side, and the least with software as a service, where the provider runs the application as well. The reversed list orders the types by provider responsibility. The other two put platform as a service at an end, but it is always the middle ground.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-service-types-usecase-iaas',
    3,
    'Ask whether the requirement reaches down to the operating system or the server setup itself.',
    [
      {
        key: 'lift-and-shift',
        question:
          'A company wants to leave its datacenter quickly. It will set up cloud resources that resemble its current servers and move its workloads onto them without redesigning anything. Which cloud service type suits this lift-and-shift migration?',
        correct: IAAS,
        wrong: [PAAS, SAAS, 'Serverless computing'],
        why: 'A lift-and-shift migration recreates the existing servers as cloud resources and moves the workloads across unchanged, which needs infrastructure as a service: virtual machines the company controls like its old servers. Platform as a service and serverless computing usually require an application to be adapted to the platform, and software as a service would replace the applications with a different product.',
      },
      {
        key: 'test-environments',
        question:
          'A software vendor needs to recreate customers’ server setups, including exact operating system configurations, as test environments that it starts and shuts down many times a week. It wants complete control over them. Which cloud service type fits?',
        correct: IAAS,
        wrong: [PAAS, SAAS, 'Private cloud'],
        why: 'Testing and development is a common use of infrastructure as a service: environments with established configurations can be replicated, started and shut down rapidly, while the customer keeps complete control, including over the operating system. A platform or software service hides the operating system, so an exact configuration cannot be reproduced. A private cloud is a cloud model, and building one would not be quick.',
      },
      {
        key: 'os-driver',
        difficulty: 4,
        question:
          'A team would prefer not to manage servers. However, its application depends on a driver that must be installed into the operating system with administrator rights, and that cannot change. Which cloud service type can meet this requirement?',
        correct: 'Infrastructure as a service, because the team controls the operating system',
        wrong: [
          'Platform as a service, because the provider manages the operating system',
          'Software as a service, because the provider manages the whole application',
          'Platform as a service, because the team prefers not to manage servers',
        ],
        why: 'A requirement outweighs a preference. Installing a driver with administrator rights needs control of the operating system, which only infrastructure as a service gives the customer. In platform as a service the provider manages the operating system, which is the very reason the driver cannot be installed there. Software as a service offers a finished application, not a place to run the team’s own.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-service-types-usecase-paas',
    2,
    'The team writes its own application. What does it want to avoid managing underneath it?',
    [
      {
        key: 'own-web-app',
        question:
          'Developers want to build and run their own web application without setting up or maintaining servers, operating systems or development infrastructure. Which cloud service type fits?',
        correct: PAAS,
        wrong: [IAAS, SAAS, 'Private cloud'],
        why: 'Platform as a service provides a complete environment for developing and running applications without the work of maintaining the infrastructure beneath it. Infrastructure as a service would leave the servers’ operating systems to the developers. Software as a service supplies a finished application, so there would be nothing of their own to build. A private cloud is a cloud model and means more infrastructure to maintain, not less.',
      },
      {
        key: 'two-developers',
        difficulty: 4,
        question:
          'Two developers are writing a booking application that no existing product provides. They have no operations staff, so nobody can patch operating systems, and they want scaling and high availability to come from the platform, not from code they write. Which cloud service type fits best?',
        correct: 'Platform as a service: they supply the code, and the platform does the rest',
        wrong: [
          'Infrastructure as a service: they get full control of every server they use',
          'Software as a service: they subscribe to a finished application instead',
          'Infrastructure as a service: they can script the patching of each server',
        ],
        why: 'Each constraint removes an option. No existing product provides the application, so software as a service is out. Nobody can patch operating systems, so infrastructure as a service is out, even with scripts, which still have to be written and looked after. Platform as a service keeps the operating system on the provider’s side and includes cloud features such as scalability and high availability, reducing what the developers must code.',
      },
    ],
  ),
  ...selectFamily(
    'azf-service-types-usecase-saas',
    2,
    'Pick the needs that a finished, standard application can meet without anything being built or migrated.',
    [
      {
        key: 'typical-fits',
        question: 'Which needs are typical fits for software as a service?',
        right: ['Email and messaging for employees', 'Finance and expense tracking'],
        wrong: [
          'A lift-and-shift migration of existing servers',
          'Hosting an application the company wrote itself',
          'Test environments with custom operating systems',
        ],
        why: 'Email and messaging, productivity applications, and finance and expense tracking are common software as a service scenarios: standard needs that a finished application meets. A lift-and-shift migration and test environments with particular operating systems call for infrastructure as a service, where the customer controls the servers. Hosting the company’s own application calls for a platform or infrastructure service.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-service-types-choose',
    4,
    'Separate what is required from what is merely preferred, and choose the type with the least to manage that still meets every requirement.',
    [
      {
        key: 'three-workloads',
        question:
          'A company has three needs: email for its staff, hosting for a customer portal that its own developers write (with no one to manage servers), and a home for an old application that needs changes to operating system settings. Which assignment of service types fits, in that order?',
        correct: 'SaaS, PaaS, IaaS',
        wrong: ['PaaS, SaaS, IaaS', 'SaaS, IaaS, PaaS', 'IaaS, PaaS, SaaS'],
        why: 'Email is a standard need met by a finished application: software as a service. The portal is the company’s own code, with nobody to manage servers: platform as a service. The old application needs operating system settings changed, and only infrastructure as a service gives access to the operating system. The other orders put the company’s own code on a software service, or the operating system changes on a service that hides it.',
      },
      {
        key: 'payroll',
        difficulty: 5,
        question:
          'A company must leave its datacenter within three months. Its payroll application cannot be changed: it requires one specific operating system version, and its vendor installs a monitoring agent with administrator access to that operating system. The company would also like to do less patching. Which cloud service type should it choose for this application?',
        correct: 'Infrastructure as a service: it allows the required operating system and agent',
        wrong: [
          'Platform as a service: it removes the patching the company wants to avoid',
          'Software as a service: it removes all management of the application',
          'Platform as a service: it lets the vendor configure the operating system',
        ],
        why: 'The requirements are a specific operating system version and administrator access to it, for an application that cannot be changed. Only infrastructure as a service gives the customer control of the operating system. Platform as a service would deliver the wish for less patching, but a wish does not outrank a requirement, and the provider controls the operating system there, so the vendor could not configure it. Software as a service would mean a different product.',
      },
      {
        key: 'donor-system',
        difficulty: 5,
        question:
          'A charity with no IT staff needs a donor management system working by next week. A ready-made online product covers everything it needs. A volunteer offers instead to write a custom system and host it on a platform as a service offering, which would also mean no servers to manage. Which choice meets the charity’s needs with the least effort?',
        correct:
          'Software as a service: the finished product is ready now and needs no development',
        wrong: [
          'Platform as a service: there are no servers to manage and the system is made to fit',
          'Infrastructure as a service: the charity gets the greatest control over the system',
          'Platform as a service: the provider writes and maintains the application code',
        ],
        why: 'Both the product and the platform free the charity from servers, so that does not decide. The difference is the application: with platform as a service the customer still writes and maintains its own code, which a charity without IT staff cannot do by next week, and the provider never writes it for them. Software as a service is the easiest type to get running. Greater control through infrastructure as a service is something nobody asked for.',
      },
    ],
  ),
  ...selectFamily(
    'azf-service-types-tradeoffs',
    3,
    'Moving from one service type to the next hands work to the provider, and control goes with it.',
    [
      {
        key: 'statements',
        question: 'Which statements about the cloud service types are correct?',
        right: [
          'IaaS offers the most control and leaves the most to manage',
          'SaaS is the quickest to adopt and the least flexible',
        ],
        wrong: [
          'PaaS customers patch the operating system themselves',
          'SaaS customers are no longer responsible for their data',
          'IaaS customers maintain the physical servers themselves',
        ],
        why: 'Control and effort travel together: infrastructure as a service gives maximum control and the largest operational responsibility, and software as a service is the easiest to start with and the least flexible. In platform as a service the provider patches the operating system. Data is the customer’s responsibility in every type. Physical servers are the provider’s in every type, including infrastructure as a service.',
      },
      {
        key: 'vm-to-platform',
        difficulty: 4,
        question:
          'A team moves a web application from virtual machines that it managed to a platform as a service offering. Which consequences follow from the move?',
        right: [
          'The team no longer patches an operating system',
          'The team gives up control of operating system settings',
        ],
        wrong: [
          'The team no longer maintains its application code',
          'The team no longer decides who may sign in',
          'The provider becomes responsible for the team’s data',
        ],
        why: 'The move has a gain and a price, and both concern the same layer: the provider now manages the operating system, so the team stops patching it and also loses the ability to configure it. Nothing above that layer moves. The application code is still the team’s, and accounts and data stay with the customer in every service type.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-service-types-combined',
    3,
    'Service types describe individual services, not a whole company.',
    [
      {
        key: 'three-at-once',
        question:
          'A company uses Microsoft 365 for email, Azure App Service for its website and Azure Virtual Machines for an older application. Which statement about this arrangement is correct?',
        correct:
          'It is normal to mix service types, and responsibility is judged service by service',
        wrong: [
          'It is not allowed: a subscription may contain only one cloud service type',
          'It is normal, and the company carries the same responsibility for all three',
          'It makes the company’s setup a hybrid cloud, since three types are combined',
        ],
        why: 'Many solutions combine service types, and the split of responsibility follows each service: the company patches the operating system of its virtual machines, but not the one under App Service, and maintains nothing of Microsoft 365 except its data, accounts and settings. No rule limits a customer to one type. Hybrid cloud means combining a private cloud with a public one; it has nothing to do with mixing service types.',
      },
    ],
  ),
  ...selectFamily(
    'azf-service-types-examples',
    2,
    'For each offering, ask whether you would manage an operating system, deploy something of your own, or just sign in and use it.',
    [
      {
        key: 'paas-examples',
        difficulty: 3,
        question: 'Which of these Microsoft offerings are examples of platform as a service?',
        right: ['Azure App Service', 'Azure SQL Database'],
        wrong: ['Azure Virtual Machines', 'Microsoft 365', 'Dynamics 365'],
        why: 'Azure App Service and Azure SQL Database are platform services: the customer deploys its own application or data without managing virtual machines or operating systems. Azure Virtual Machines is infrastructure as a service, because the customer manages the operating system. Microsoft 365 and Dynamics 365 are software as a service: finished applications that the customer uses as they are.',
      },
      {
        key: 'saas-examples',
        question: 'Which of these Microsoft offerings are examples of software as a service?',
        right: ['Microsoft 365', 'Dynamics 365'],
        wrong: ['Azure Virtual Machines', 'Azure App Service', 'Azure SQL Database'],
        why: 'Microsoft 365 and Dynamics 365 are ready-made applications that customers sign in to and use, which is software as a service. Azure Virtual Machines is infrastructure as a service: the customer manages operating systems and applications. Azure App Service and Azure SQL Database are platform as a service: the customer brings its own application or data and Microsoft runs what lies beneath.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const cloudConceptsQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'azf-cloud-computing': cloudComputing,
  'azf-cloud-benefits': cloudBenefits,
  'azf-service-types': serviceTypes,
};
