import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Billing, pricing and support (CLF-C02 domain 4): compute purchasing options
 * and other pricing models, the billing and cost management tools, and AWS
 * Support plans and technical resources.
 *
 * Prices in these questions are invented round numbers, labeled as
 * illustrative. Support plan facts were read on the official AWS Support pages
 * in December 2026 (Basic, Business Support+, Enterprise Support, Unified
 * Operations; Developer, Business and Enterprise On-Ramp end on January 1, 2027).
 */

const pricingModels: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-pricing-models-purchase-option',
    2,
    'Ask three things about the workload: how long will it run, is the usage steady, and can it survive being stopped by AWS?',
    [
      {
        key: 'steady-three-years',
        question:
          'A hospital runs a patient records database on Amazon EC2. It needs the same instance type in the same Region around the clock for the next three years and cannot tolerate interruptions. Which purchasing option gives the lowest cost?',
        correct: 'Reserved Instances with a 3-year term',
        wrong: [
          'On-Demand Instances billed by the second',
          'Spot Instances with a fallback script',
          'Dedicated Hosts paid at the On-Demand rate',
        ],
        why: 'Steady, predictable usage over a long period is what a commitment discount is for: a 3-year Reserved Instance costs much less per hour than On-Demand. On-Demand has no commitment but the highest hourly rate for always-on work. Spot is cheaper still, but AWS can reclaim the capacity, which a database that cannot be interrupted must not risk. A Dedicated Host is a whole physical server and costs more, not less.',
      },
      {
        key: 'short-trial',
        difficulty: 1,
        question:
          'A startup is launching a new web application for a two-month trial. Nobody knows how many visitors will come, the servers must not be interrupted, and the company does not want any long-term commitment. Which purchasing option fits?',
        correct: 'On-Demand Instances',
        wrong: ['Spot Instances', 'Standard Reserved Instances', 'A Compute Savings Plan'],
        why: 'On-Demand Instances are paid by the second or hour with nothing upfront and no commitment, so they suit short, unpredictable workloads that must stay up. Reserved Instances and Savings Plans need a 1-year or 3-year commitment, far longer than the trial. Spot Instances have no commitment either, but AWS can take them back at short notice, and these servers must not be interrupted.',
      },
      {
        key: 'interruptible-batch',
        question:
          'A film studio renders animation frames overnight. Each frame is an independent job, and a job that is stopped can simply be started again later. Which purchasing option gives the lowest compute cost?',
        correct: 'Spot Instances',
        wrong: ['On-Demand Instances', 'Dedicated Instances', 'Convertible Reserved Instances'],
        why: 'Spot Instances sell spare EC2 capacity at the deepest discount, in exchange for the risk that AWS reclaims an instance with a two-minute warning. Work that is fault tolerant and can restart, like independent rendering jobs, is the classic fit. On-Demand costs more for the same hours, Dedicated Instances add an isolation premium, and a Reserved Instance commits the studio for at least a year to capacity it only needs overnight.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-savings-plans',
    3,
    'A Savings Plan is a promise about spending, not about particular servers. How much freedom to change does each kind keep?',
    [
      {
        key: 'commitment-shape',
        difficulty: 2,
        question: 'What does a customer commit to when buying a Savings Plan?',
        correct: 'A steady amount of compute spend per hour for a 1-year or 3-year term',
        wrong: [
          'A fixed number of instances of one type in one Availability Zone',
          'A whole physical server reserved for the account for three years',
          'A maximum price it is willing to pay for spare EC2 capacity',
        ],
        why: 'A Savings Plan is a commitment to a consistent amount of usage, measured in dollars per hour, for one or three years; usage up to that amount is billed at discounted rates and anything above it at On-Demand rates. A fixed count of instances in one Availability Zone describes a zonal Reserved Instance, a reserved physical server describes a Dedicated Host reservation, and a maximum price belongs to Spot.',
      },
      {
        key: 'mixed-compute',
        question:
          'A company spends a steady amount on compute, but the mix keeps changing: teams move between EC2 instance families, shift workloads to AWS Fargate and AWS Lambda, and sometimes change Regions. Which option gives a commitment discount that follows all of these changes?',
        correct: 'A Compute Savings Plan',
        wrong: [
          'An EC2 Instance Savings Plan',
          'Standard Reserved Instances with zonal scope',
          'On-Demand Capacity Reservations',
        ],
        why: 'A Compute Savings Plan applies automatically to EC2 usage of any instance family, size and Region, and also to Fargate and Lambda usage. An EC2 Instance Savings Plan gives a larger discount but is tied to one instance family in one Region. Zonal Standard Reserved Instances are the least flexible of all, and a Capacity Reservation guarantees capacity without giving any discount.',
      },
      {
        key: 'one-family',
        difficulty: 4,
        question:
          'A company is sure it will keep using the same EC2 instance family in the same Region for three years, although instance sizes and operating systems may change. It wants the largest discount a Savings Plan can give. Which plan should it choose?',
        correct: 'An EC2 Instance Savings Plan',
        wrong: [
          'A Compute Savings Plan',
          'A Spot Instance request',
          'An On-Demand Capacity Reservation',
        ],
        why: 'Less flexibility buys more discount. An EC2 Instance Savings Plan is committed to one instance family in one Region (size and operating system can still change) and in return has the lowest prices of the Savings Plans. A Compute Savings Plan would also cover the usage but pays for flexibility the company does not need with a smaller discount. Spot is not a Savings Plan, and a Capacity Reservation is billed at the On-Demand rate.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-dedicated-capacity',
    3,
    'Separate three needs: control over a physical server, isolation from other customers, and a guarantee that capacity will be there.',
    [
      {
        key: 'per-socket-licenses',
        question:
          'A company wants to bring its existing database licenses to AWS. The licenses are sold per physical socket and core, so the company must see and control which physical server its instances run on. Which option does it need?',
        correct: 'Dedicated Hosts',
        wrong: ['Dedicated Instances', 'Spot Instances', 'Regional Reserved Instances'],
        why: 'A Dedicated Host is a physical server allocated entirely to one customer, with visibility of its sockets and cores and control over instance placement, which is what per-socket and per-core bring-your-own-license terms require. Dedicated Instances also run on hardware not shared with other customers, but give no view of the underlying server. Spot and Reserved Instances are pricing choices on shared hardware.',
      },
      {
        key: 'isolation-only',
        question:
          'A compliance rule says a company’s instances must not run on hardware shared with other AWS customers. The company has no licensing needs and does not want to manage physical servers. Which option meets the rule with the least management?',
        correct: 'Dedicated Instances',
        wrong: ['Dedicated Hosts', 'On-Demand Capacity Reservations', 'Zonal Reserved Instances'],
        why: 'Dedicated Instances run on hardware that serves a single customer account, and AWS decides the placement, so there are no hosts to manage. Dedicated Hosts give the same isolation but add the work of allocating and filling specific servers, which is only worth it for licensing or placement needs. Capacity Reservations and zonal Reserved Instances reserve capacity on ordinary shared hardware.',
      },
      {
        key: 'event-capacity',
        question:
          'A ticket seller must be certain it can launch forty instances of one type in one Availability Zone during a two-week sale. It does not want a 1-year or 3-year commitment. Which option gives that certainty?',
        correct: 'On-Demand Capacity Reservations',
        wrong: ['Regional Reserved Instances', 'A Compute Savings Plan', 'Spot Instances'],
        why: 'An On-Demand Capacity Reservation holds capacity for an instance type in a specific Availability Zone for as long as you keep it, with no term commitment; it is billed at the On-Demand rate whether or not instances run in it. Regional Reserved Instances and Savings Plans are billing discounts that need a 1-year or 3-year term and reserve no capacity. Spot capacity can disappear at any time.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-ri-flexibility',
    3,
    'A Reserved Instance has an offering class (Standard or Convertible) and a scope (one Region or one Availability Zone). Which attribute controls the thing being asked about?',
    [
      {
        key: 'change-family',
        question:
          'A company wants a 3-year Reserved Instance discount but expects to move to a different instance family when newer hardware appears during the term. Which kind of Reserved Instance allows that?',
        correct:
          'A Convertible Reserved Instance, which can be exchanged for another configuration',
        wrong: [
          'A Standard Reserved Instance, which can be exchanged for any other family',
          'A zonal Reserved Instance, which follows the instance to any family',
          'Any Reserved Instance, because the family is never part of the reservation',
        ],
        why: 'Convertible Reserved Instances can be exchanged during the term for Convertible Reserved Instances with a different instance family, operating system or tenancy, at the price of a smaller discount. Standard Reserved Instances give the larger discount but cannot be exchanged for another family. Scope (zonal or regional) decides capacity and placement flexibility, not the family, and the family is always an attribute of a reservation.',
      },
      {
        key: 'capacity-scope',
        difficulty: 2,
        question:
          'Which Reserved Instance also reserves capacity, so that the instance can always be launched?',
        correct: 'A zonal Reserved Instance, bought for a specific Availability Zone',
        wrong: [
          'A regional Reserved Instance, bought for a whole Region',
          'A Convertible Reserved Instance, whatever its scope',
          'Any Reserved Instance that is paid All Upfront',
        ],
        why: 'Scope decides this. A zonal Reserved Instance is tied to one Availability Zone and reserves capacity there. A regional Reserved Instance applies its discount in any Availability Zone of the Region and to other sizes in the family, but reserves no capacity. The offering class (Standard or Convertible) and the payment option (All, Partial or No Upfront) change the price, not the capacity guarantee.',
      },
      {
        key: 'size-flexibility',
        difficulty: 4,
        question:
          'A team owns one regional Linux Reserved Instance for an `m7g.large` with default tenancy. In that Region it runs two `m7g.medium` Linux instances in different Availability Zones and nothing else. A `large` counts as twice a `medium`. How does the discount apply?',
        correct: 'It covers both `medium` instances in full',
        wrong: [
          'It covers nothing, because no `large` instance is running',
          'It covers one `medium` instance and half of the reservation is wasted',
          'It covers only the instance in the Availability Zone that was reserved',
        ],
        why: 'A regional Linux Reserved Instance with default tenancy has instance size flexibility: the discount applies to any size in the same family, by relative size. One `large` equals two `medium` (1 large = 2 x 1 medium), so both instances are covered and nothing is wasted. A regional reservation is not tied to an Availability Zone. Size flexibility does not apply to zonal Reserved Instances.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-ri-organizations',
    3,
    'With consolidated billing, AWS treats the accounts of an organization as one account when it applies discounts.',
    [
      {
        key: 'unused-in-owner',
        question:
          'Account A and account B belong to the same organization in AWS Organizations, with discount sharing left on. Account A owns a Reserved Instance but no longer runs a matching instance. Account B runs a matching instance On-Demand. What happens on the bill?',
        correct: 'Account B’s matching usage receives the Reserved Instance discount',
        wrong: [
          'The discount is lost until account A launches a matching instance',
          'Account B is charged On-Demand and account A is refunded for the unused hours',
          'The Reserved Instance moves to account B and account A can no longer use it',
        ],
        why: 'Under consolidated billing, a Reserved Instance discount applies first to matching usage in the account that owns it and then to matching usage in other accounts of the organization. So account B’s instance is billed at the discounted rate. Nothing is refunded for unused hours, and ownership does not move: if account A launches a matching instance again, it gets the discount first.',
      },
      {
        key: 'turn-off-sharing',
        question:
          'A business unit bought Reserved Instances from its own budget and does not want other accounts in the organization to benefit from them. Who can stop the discount from being shared?',
        correct: 'The management account, by turning off discount sharing for that account',
        wrong: [
          'Any member account, by removing itself from the consolidated bill',
          'Nobody, because sharing is a fixed property of AWS Organizations',
          'AWS Support only, through a service quota increase request',
        ],
        why: 'The management account of the organization controls Reserved Instance and Savings Plans discount sharing in its billing preferences and can deactivate it for individual accounts. With sharing off for an account, its discounts apply only to its own usage, which can raise the total bill. Member accounts cannot change this themselves, and it is a billing preference, not a quota.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-commitment-math',
    4,
    'A reservation is paid for every hour of the term, whether or not an instance is running. Count the hours each option bills.',
    [
      {
        key: 'part-time-server',
        question:
          'Illustrative prices: an instance costs $0.10 per hour On-Demand, or an effective $0.06 per hour as a 1-year Reserved Instance. A reporting server is needed only 8 hours a day, every day. Over one year (365 days, 8,760 hours), which option costs less?',
        correct: 'On-Demand, at about $292 against about $526 for the reservation',
        wrong: [
          'The reservation, at about $175 against $292 for On-Demand',
          'The reservation, at about $526 against $876 for On-Demand',
          'Neither, because both come to about $292 for the year',
        ],
        why: 'On-Demand bills only the hours used: 8 hours x 365 days = 2,920 hours x $0.10 = $292. The reservation bills every hour of the year: 8,760 hours x $0.06 = $525.60. So On-Demand is cheaper for a part-time server. $175 wrongly bills the reservation for used hours only (2,920 x $0.06), and $876 compares against an On-Demand instance left running all year (8,760 x $0.10).',
      },
      {
        key: 'always-on-server',
        question:
          'Illustrative prices: an instance costs $0.20 per hour On-Demand, or an effective $0.12 per hour as a 1-year Reserved Instance. A server must run every hour of a 30-day month (720 hours). How much does the reservation save in that month?',
        correct: '$57.60',
        wrong: ['$86.40', '$144.00', '$28.80'],
        why: 'On-Demand: 720 hours x $0.20 = $144.00. Reserved: 720 hours x $0.12 = $86.40. The saving is $144.00 - $86.40 = $57.60 for the month, which is $0.08 x 720 hours. $86.40 and $144.00 are the two monthly costs, not the difference, and $28.80 halves the saving as if the server ran half the time. An always-on server is where a reservation pays off.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-data-transfer',
    2,
    'Think about the direction of the data and how far it travels: into AWS, out to the internet, to another Region, or to another Availability Zone.',
    [
      {
        key: 'upload-in',
        question:
          'A research lab uploads 500 GB of measurements from its own building to Amazon S3 over the internet. What does AWS charge for transferring the data in?',
        correct: 'Nothing for the transfer in; the lab pays for the storage and the requests',
        wrong: [
          'A per-gigabyte fee that is the same as for data transferred out',
          'A per-gigabyte fee that is higher than for data transferred out',
          'Nothing at all, including storage, for the first year of any bucket',
        ],
        why: 'Data transferred into AWS from the internet is generally free of data transfer charges. What the lab pays for is what it keeps and does: gigabytes stored per month and the requests that write the objects. Data transferred out to the internet is the direction that is charged per gigabyte. There is no rule that makes the storage of a new bucket free for a year.',
      },
      {
        key: 'between-regions',
        question:
          'A company copies its backups every night from a bucket in one AWS Region to a bucket in another Region for disaster recovery. How is the transfer between the Regions billed?',
        correct: 'Per gigabyte, as data transferred out of the source Region',
        wrong: [
          'It is free, because the data never leaves the AWS network',
          'It is free, because inbound data at the destination is free',
          'It is billed only if the two Regions are on different continents',
        ],
        why: 'Data sent from one Region to another is charged per gigabyte on the way out of the source Region, even though it stays on the AWS network. Inbound data at the destination is free, but that does not cancel the outbound charge at the source. The charge applies to every pair of Regions; the rate differs, the principle does not. Cross-Region designs should budget for it.',
      },
      {
        key: 'between-zones',
        difficulty: 3,
        question:
          'Two EC2 instances in the same Region exchange large amounts of data over their private IP addresses. How does the data transfer charge differ if they are in the same Availability Zone or in two different Availability Zones?',
        correct: 'Same Availability Zone: free. Different Availability Zones: charged per gigabyte',
        wrong: [
          'Both are free, because the traffic never leaves the Region',
          'Both are charged per gigabyte at the internet data transfer rate',
          'Same Availability Zone: charged. Different Availability Zones: free',
        ],
        why: 'Traffic between instances in the same Availability Zone over private IP addresses has no data transfer charge. Traffic that crosses to another Availability Zone in the Region is charged per gigabyte. Spreading a system over several Availability Zones is still the right design for availability; the transfer between them is a cost to know about, not to avoid.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-storage-pricing',
    2,
    'Storage pricing has more than one meter: the space, the requests, the retrievals, and in some services the size you asked for.',
    [
      {
        key: 'coldest-class',
        question:
          'A broadcaster must keep raw footage for ten years. It is almost never needed again, and waiting many hours for a file is acceptable. Which Amazon S3 storage class has the lowest price per gigabyte stored?',
        correct: 'S3 Glacier Deep Archive',
        wrong: ['S3 Standard', 'S3 Standard-Infrequent Access', 'S3 Glacier Instant Retrieval'],
        why: 'S3 storage classes trade storage price against access cost and speed. S3 Glacier Deep Archive has the lowest storage price, with retrievals that take hours, retrieval charges and a long minimum storage duration: fine for footage that is almost never read. S3 Standard is the most expensive to store in, and Standard-IA and Glacier Instant Retrieval sit in between because they return data in milliseconds.',
      },
      {
        key: 'provisioned-volume',
        question:
          'A team creates a 500 GB Amazon EBS volume for an EC2 instance and writes only 50 GB of data to it. Which amount of storage is the team billed for each month?',
        correct: '500 GB, the size that was provisioned',
        wrong: [
          '50 GB, the space that holds data',
          '450 GB, the space that is still empty',
          'Nothing while the instance is stopped',
        ],
        why: 'An EBS volume is billed for its provisioned size, per gigabyte-month, however much of it is filled and whether or not the instance is running. Amazon S3 and Amazon EFS, in contrast, bill for the data actually stored. This is why oversized volumes and volumes left behind by deleted instances are a common source of waste.',
      },
      {
        key: 'infrequent-access-tradeoff',
        difficulty: 3,
        question:
          'To save money, a team moves images that its website reads many times a day from S3 Standard to S3 Standard-Infrequent Access. What is the likely effect on cost?',
        correct: 'Storage gets cheaper, but per-gigabyte retrieval charges can raise the total',
        wrong: [
          'The total always falls, because every charge is lower in that class',
          'Nothing changes, because all S3 storage classes cost the same',
          'Storage gets more expensive, but reading the objects becomes free',
        ],
        why: 'Infrequent-access classes charge less per gigabyte stored and add a charge per gigabyte retrieved (plus a minimum storage duration). For data that is read constantly, the retrieval charges can outweigh the storage saving, so S3 Standard stays the better choice. The class should follow the access pattern: cheaper storage classes are for data that is rarely read.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-pricing-models-cost-factors',
    2,
    'Go through each option and ask: is this something a meter counts, or something that just exists?',
    [
      {
        key: 's3-bill',
        question: 'Which factors increase the monthly charge for an Amazon S3 bucket?',
        right: [
          'The gigabytes stored during the month in each storage class',
          'The data transferred out of the bucket to the internet',
        ],
        wrong: [
          'The data uploaded into the bucket from the internet',
          'The number of buckets that exist in the account',
          'The number of IAM users allowed to read the bucket',
        ],
        why: 'S3 charges for what is stored (gigabytes per month, at the rate of each storage class), for requests and retrievals, and for data transferred out. Uploading from the internet has no data transfer charge. Buckets themselves are free, so their number does not matter, and IAM is a free service: how many users may read the bucket changes nothing on the bill.',
      },
      {
        key: 'spot-facts',
        difficulty: 3,
        question: 'Which statements about Spot Instances are correct?',
        right: [
          'AWS can reclaim them after a two-minute warning',
          'They use spare EC2 capacity at a price below On-Demand',
        ],
        wrong: [
          'They require a 1-year or 3-year commitment',
          'They run on hardware dedicated to one customer',
          'They guarantee capacity in a chosen Availability Zone',
        ],
        why: 'Spot Instances are spare EC2 capacity sold at a large discount; when AWS needs the capacity back, the instance gets a two-minute interruption notice. There is no term commitment (that is Reserved Instances and Savings Plans), no dedicated hardware (Dedicated Instances and Dedicated Hosts) and no capacity guarantee (Capacity Reservations and zonal Reserved Instances): availability is exactly what Spot gives up.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-pricing-models-commitments',
    3,
    'Sort the options by what the customer promises: a term, an amount, or nothing at all.',
    [
      {
        key: 'term-options',
        question: 'Which purchasing options give a discount in return for a 1-year or 3-year term?',
        right: ['Reserved Instances', 'Savings Plans'],
        wrong: ['Spot Instances', 'On-Demand Instances', 'On-Demand Capacity Reservations'],
        why: 'Reserved Instances and Savings Plans are the two commitment discounts: the customer commits for one or three years and pays less than On-Demand. Spot Instances are discounted because they can be interrupted, not because of a term. On-Demand Instances and On-Demand Capacity Reservations have no term and are billed at the On-Demand rate; a Capacity Reservation can be cancelled at any time.',
      },
      {
        key: 'standard-versus-convertible',
        difficulty: 4,
        question:
          'Which statements comparing Standard and Convertible Reserved Instances are correct?',
        right: [
          'Convertible ones can be exchanged for a different instance family',
          'Standard ones give the larger discount for the same term',
        ],
        wrong: [
          'Only Convertible ones can be bought with regional scope',
          'Standard ones can be cancelled at any time for a refund',
          'Convertible ones can be sold in the Reserved Instance Marketplace',
        ],
        why: 'The trade is flexibility for discount: Convertible Reserved Instances can be exchanged for another family, operating system or tenancy, and Standard ones cost less for the same term. Both classes can be regional or zonal. Neither can be cancelled for a refund; a Standard Reserved Instance that is no longer needed can be sold in the Reserved Instance Marketplace, which Convertible ones cannot.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-pricing-models-free-transfers',
    3,
    'Data transfer charges grow with distance and are about data leaving a place. Which movements stay closest to home?',
    [
      {
        key: 'no-charge',
        question: 'Which data transfers normally have no data transfer charge?',
        right: [
          'Data sent from the internet into an AWS Region',
          'Data sent between instances in one Availability Zone over private IP addresses',
        ],
        wrong: [
          'Data sent from Amazon S3 to users on the internet',
          'Data sent from one AWS Region to another Region',
          'Data sent between Availability Zones in one Region',
        ],
        why: 'Inbound data from the internet is free, and so is traffic that stays inside one Availability Zone on private IP addresses. Everything that leaves is metered per gigabyte: out to the internet, out to another Region, and across Availability Zones within a Region. The pattern to remember is that the charge follows data going out and going far.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-pricing-principles',
    1,
    'AWS describes its pricing with a few simple principles. Which one is about usage, which about commitment, and which about volume?',
    [
      {
        key: 'pay-as-you-go',
        question: 'What does pay-as-you-go pricing mean for an AWS customer?',
        correct: 'Paying only for the resources used, with no long-term contract required',
        wrong: [
          'Paying a fixed yearly fee that covers every service in the account',
          'Paying upfront for hardware that AWS then installs for the customer',
          'Paying a lower price in return for a promise to use a service for years',
        ],
        why: 'Pay-as-you-go means the bill follows usage: resources are metered while they exist or run, nothing has to be bought in advance, and the charges stop when the resources are removed. There is no flat fee for an account and no hardware purchase. A lower price in return for a multi-year promise is a different principle, save when you commit, which is how Reserved Instances and Savings Plans work.',
      },
      {
        key: 'volume',
        question:
          'A storage service charges less per gigabyte once the amount stored in a month passes certain levels. Which AWS pricing principle is this?',
        correct: 'Pay less by using more',
        wrong: ['Save when you commit', 'Pay as you go', 'Bring your own license'],
        why: 'Pay less by using more is volume-based pricing: for services with tiers, the price per unit falls as usage grows. Save when you commit is the discount for promising usage over one or three years, whatever the volume. Pay as you go is the absence of upfront cost and contracts. Bringing your own license is a way to reuse software licenses, not a pricing principle of AWS services.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-mixed-fleet',
    5,
    'Split the workload into parts and give each part its own answer: what always runs, what runs sometimes, and what may be interrupted.',
    [
      {
        key: 'baseline-and-peak',
        question:
          'An online store needs 10 instances every hour of the year. On some afternoons, about 20 hours a week in total and at unpredictable times, it needs 6 more, and these must not be interrupted. The store accepts a 1-year commitment, but only for capacity that is in use nearly all the time. Which combination has the lowest cost within these conditions?',
        correct: 'A 1-year commitment for the 10 instances, and On-Demand for the 6',
        wrong: [
          'A 1-year commitment for all 16 instances, used or not',
          'A 1-year commitment for the 10 instances, and Spot for the 6',
          'On-Demand for all 16 instances, with no commitment at all',
        ],
        why: 'The 10 instances that always run are what a commitment discount is for. The 6 extra ones run about 20 of the 168 hours in a week (about 12%), so a commitment for them would mostly pay for idle hours, and the store excluded that. Spot would be the cheapest for the extra 6, but they must not be interrupted. On-Demand for everything meets every condition except cost: it gives up the discount on the baseline.',
      },
      {
        key: 'coordinator-and-workers',
        question:
          'For a three-month project, a research team runs a simulation every night. One coordinator instance must run through the whole night: if it stops, the night’s run is lost. Dozens of worker instances save their progress and can resume after a stop. Which combination has the lowest cost without putting a run at risk?',
        correct: 'On-Demand for the coordinator, and Spot for the workers',
        wrong: [
          'Spot for the coordinator and for the workers',
          'On-Demand for the coordinator and for the workers',
          'A 1-year Reserved Instance for the coordinator, and Spot for the workers',
        ],
        why: 'The workers tolerate interruption, so they belong on Spot, the cheapest capacity. The coordinator does not, so it needs capacity AWS will not reclaim: On-Demand. Spot for everything is cheaper but risks losing a night’s run. On-Demand for everything is safe but pays full price for interruptible work. A 1-year Reserved Instance would keep billing for nine months after the three-month project has ended.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-reserved-capacity-choice',
    5,
    'Check each option against every requirement in turn: the price, the capacity guarantee, and whether any flexibility is being paid for without being needed.',
    [
      {
        key: 'fixed-and-guaranteed',
        question:
          'A database server will use one instance type in one Availability Zone for three years, and nothing about it will change. After a failure it must always be possible to launch it again in that zone, so capacity has to be reserved. Which single purchase meets this at the lowest price?',
        correct: 'A Standard Reserved Instance with zonal scope',
        wrong: [
          'A Standard Reserved Instance with regional scope',
          'A Convertible Reserved Instance with zonal scope',
          'An EC2 Instance Savings Plan for that instance family',
        ],
        why: 'Two requirements decide. Capacity must be reserved, which only a zonal Reserved Instance does: a regional Reserved Instance and a Savings Plan are discounts without a capacity guarantee. And nothing will change, so the exchange right of a Convertible Reserved Instance would be paid for with a smaller discount and never used. Standard class with zonal scope gives the larger discount and the reserved capacity.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-unneeded-reservation',
    4,
    'A commitment cannot simply be handed back. What does each offering class allow instead?',
    [
      {
        key: 'project-cancelled',
        question:
          'A company bought 3-year Standard Reserved Instances. After one year the project is cancelled, and no account in its organization runs matching instances. What can the company do to recover some of the cost?',
        correct: 'Sell the remaining term in the Reserved Instance Marketplace',
        wrong: [
          'Cancel the reservations for a refund of the unused months',
          'Exchange the reservations for a different instance family',
          'Convert the reservations into a Compute Savings Plan',
        ],
        why: 'Standard Reserved Instances can be sold to other customers in the Reserved Instance Marketplace, which is the way out when they are no longer needed. AWS does not cancel or refund a reservation. Exchanging for another instance family is a right of Convertible Reserved Instances only, and those in turn cannot be sold. Reserved Instances and Savings Plans are separate purchases; one cannot be turned into the other.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-pricing-models-transfer-bill',
    5,
    'List each movement of data with its direction and destination, decide whether it is charged at all, and only then multiply.',
    [
      {
        key: 'upload-download-replicate',
        question:
          'Illustrative prices: data transfer out to the internet costs $0.10 per GB and data transfer from one Region to another costs $0.02 per GB. In one month, users upload 2,000 GB to a bucket from the internet and download 500 GB from it, and the 2,000 GB of uploads are copied to a bucket in a second Region. What is the data transfer charge?',
        correct: '$90',
        wrong: ['$290', '$50', '$130'],
        why: 'Uploads from the internet are free: 2,000 GB x $0 = $0. Downloads go out to the internet: 500 GB x $0.10 = $50. The copy leaves the first Region: 2,000 GB x $0.02 = $40, and arriving in the second Region is free. Total: $0 + $50 + $40 = $90. $290 charges the uploads as if they were downloads (+$200), $50 forgets the copy between Regions, and $130 charges the copy twice, on leaving and on arriving.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-pricing-models-licensed-steady',
    5,
    'There are two separate decisions here: which kind of tenancy the license terms demand, and how steady usage is paid for.',
    [
      {
        key: 'per-core-three-years',
        question:
          'A company brings software to AWS whose licenses are counted per physical core. The servers will run around the clock for three years and must not be interrupted. Which actions together meet the license terms at the lowest cost?',
        right: [
          'Run the instances on Dedicated Hosts',
          'Cover the steady usage with a 3-year Savings Plan',
        ],
        wrong: [
          'Run the instances as Dedicated Instances',
          'Run the instances as Spot Instances',
          'Cover the usage with an On-Demand Capacity Reservation',
        ],
        why: 'Per-core licenses need the physical cores to be visible, which only Dedicated Hosts provide; Dedicated Instances isolate the hardware but do not show it. Steady, always-on usage for three years calls for a commitment discount, and Savings Plans also apply to usage on Dedicated Hosts. Spot Instances can be interrupted, and a Capacity Reservation holds capacity at the On-Demand rate without lowering the price.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-pricing-models-storage-plan',
    4,
    'Match the storage class to how often the data is read at each stage of its life, and let the data move when the pattern changes.',
    [
      {
        key: 'aging-logs',
        question:
          'A company writes logs to Amazon S3. Each log is read many times a day during its first month and almost never afterwards, but must be kept for seven years; waiting hours for an old log is acceptable. Which actions together give the lowest storage cost?',
        right: [
          'Keep new logs in S3 Standard during their first month',
          'Move older logs to an S3 Glacier archive class with a lifecycle rule',
        ],
        wrong: [
          'Store all logs in S3 Standard for the seven years',
          'Store new logs in an archive class from the first day',
          'Copy older logs to Amazon EBS volumes sized for seven years',
        ],
        why: 'While logs are read constantly, S3 Standard is right: it has no retrieval charge. Once they are rarely read, an archive class has a far lower storage price, and a lifecycle rule moves them automatically. Seven years in S3 Standard pays the highest storage price for data nobody reads. Archiving from day one adds retrieval charges and hours of delay to every daily read. EBS bills for provisioned size and is not cheaper archive storage.',
      },
    ],
  ),
];

const billingCostManagement: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-billing-cost-management-tool-choice',
    2,
    'Place the need in time: before anything is built, while money is being spent, or looking back at what was spent.',
    [
      {
        key: 'forecast-alert',
        question:
          'A finance manager wants an email as soon as the month’s spending is forecasted to pass $8,000, without having to look at any report. Which tool does this?',
        correct: 'AWS Budgets',
        wrong: ['AWS Cost Explorer', 'AWS Pricing Calculator', 'AWS Cost and Usage Report'],
        why: 'AWS Budgets lets you set a custom amount and sends alerts when actual or forecasted cost or usage crosses a threshold you choose. Cost Explorer shows and forecasts spending in charts, but you have to go and look. Pricing Calculator estimates the cost of things you have not built yet, and the Cost and Usage Report is a detailed data export, not an alerting tool.',
      },
      {
        key: 'explore-history',
        question:
          'Last quarter’s bill was higher than expected. An engineer wants to chart the past six months of spending, group it by service and then by Region, and see what grew. Which tool is built for this?',
        correct: 'AWS Cost Explorer',
        wrong: ['AWS Budgets', 'AWS Pricing Calculator', 'AWS Trusted Advisor'],
        why: 'Cost Explorer is the interactive analysis tool: it charts past cost and usage, filters and groups it by dimensions such as service, Region, account or tag, and forecasts future spending. Budgets watches a target and alerts but does not explore history. Pricing Calculator works on planned, not actual, usage, and Trusted Advisor recommends improvements instead of breaking down a bill.',
      },
      {
        key: 'estimate-before',
        question:
          'An architect is preparing a proposal for a system that does not exist yet: a few EC2 instances, a database and some storage. Management wants an estimated monthly cost before approving it. Which tool should the architect use?',
        correct: 'AWS Pricing Calculator',
        wrong: ['AWS Cost Explorer', 'AWS Budgets', 'AWS Cost Anomaly Detection'],
        why: 'AWS Pricing Calculator builds an estimate from the services and quantities you plan to use, before any resource exists, and the estimate can be saved and shared. Cost Explorer, Budgets and Cost Anomaly Detection all work on the cost and usage an account already has, so they have nothing to show for a system that has not been built.',
      },
      {
        key: 'line-items',
        difficulty: 3,
        question:
          'A data team wants the most detailed billing data AWS provides, with a line for each resource and hour, delivered as files to an Amazon S3 bucket so that it can query them with its own analytics tools. Which should it set up?',
        correct: 'The AWS Cost and Usage Report',
        wrong: [
          'A saved report in AWS Cost Explorer',
          'A monthly cost budget in AWS Budgets',
          'A shared estimate in AWS Pricing Calculator',
        ],
        why: 'The AWS Cost and Usage Report (created today through Data Exports) is the most comprehensive billing data set: line items down to the resource and hour, including activated cost allocation tags, delivered to an S3 bucket for tools such as Amazon Athena. Cost Explorer shows aggregated charts in the console, a budget tracks one target, and a Pricing Calculator estimate contains no actual usage.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-billing-cost-management-budgets',
    3,
    'A budget compares something measured with a target you set, and then tells someone or does something.',
    [
      {
        key: 'capabilities',
        question: 'Which of the following can AWS Budgets do?',
        right: [
          'Send an alert when actual or forecasted cost passes a threshold',
          'Track Savings Plans or Reserved Instance utilization against a target',
        ],
        wrong: [
          'Deliver hourly line-item billing files to an Amazon S3 bucket',
          'Recommend a smaller instance type from CPU utilization metrics',
          'Estimate the cost of a design before any resource is created',
        ],
        why: 'AWS Budgets tracks cost, usage, and the utilization and coverage of Reserved Instances and Savings Plans against targets you set, and alerts on actual or forecasted values. Line-item files in S3 are the Cost and Usage Report, instance size recommendations from utilization come from AWS Compute Optimizer, and estimates for designs that are not built yet come from AWS Pricing Calculator.',
      },
      {
        key: 'behavior',
        difficulty: 4,
        question: 'Which statements about AWS Budgets are correct?',
        right: [
          'A budget can be set on usage as well as on cost',
          'A budget action can apply a restrictive policy at a threshold',
        ],
        wrong: [
          'By default, AWS stops all resources once a budget is reached',
          'A budget lists every charge of the account by resource and hour',
          'A budget can be created only by the AWS Support team',
        ],
        why: 'Budgets can watch cost or usage, and an optional budget action can respond when a threshold is crossed, for example by applying an IAM policy or a service control policy that prevents new resources. Without an action, a budget only notifies: reaching it stops nothing, a common and expensive misunderstanding. Resource-level detail lives in the Cost and Usage Report, and customers create budgets themselves.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-billing-cost-management-optimization-tools',
    2,
    'Each tool answers a different question: what is unusual, what is oversized, or what do I owe?',
    [
      {
        key: 'anomaly',
        question:
          'A team’s spending varies from week to week, so a fixed alert threshold is hard to choose. It wants AWS to learn the normal pattern and notify it when spending rises unusually, with the likely cause. Which feature does this?',
        correct: 'AWS Cost Anomaly Detection',
        wrong: ['AWS Budgets', 'AWS Compute Optimizer', 'AWS Pricing Calculator'],
        why: 'AWS Cost Anomaly Detection uses machine learning on an account’s spending history to spot unusual increases and sends an alert with the likely root cause, such as the service, account or Region responsible. AWS Budgets needs a threshold that you choose in advance. Compute Optimizer looks at resource utilization, not spending patterns, and Pricing Calculator only estimates planned usage.',
      },
      {
        key: 'rightsizing',
        question:
          'A company suspects that many of its EC2 instances are larger than their workloads need. Which service analyzes utilization metrics and recommends better-fitting resource sizes?',
        correct: 'AWS Compute Optimizer',
        wrong: ['AWS Budgets', 'AWS Cost and Usage Report', 'AWS Pricing Calculator'],
        why: 'AWS Compute Optimizer analyzes the utilization history of resources such as EC2 instances and recommends configurations that fit the workload, flagging over-provisioned and under-provisioned ones. Budgets alerts against a target, the Cost and Usage Report records what was billed without advising, and Pricing Calculator prices a configuration you enter yourself.',
      },
      {
        key: 'invoices',
        difficulty: 1,
        question:
          'An accountant needs to download last month’s AWS invoice and check which payment method is on file. Where is this done?',
        correct: 'In the AWS Billing and Cost Management console',
        wrong: [
          'In AWS Artifact, with the compliance reports',
          'In the AWS Health Dashboard, under account events',
          'In the IAM console, under account settings',
        ],
        why: 'The Billing and Cost Management console is the home for bills, invoices, payments and payment methods, and it is also where Cost Explorer, Budgets and the other cost tools are found. AWS Artifact holds compliance reports and agreements, the Health Dashboard reports service events, and IAM manages identities and permissions, not payments.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-billing-cost-management-consolidated-billing',
    2,
    'In an organization, one account pays for all of them, and AWS adds the usage of the accounts together before it applies prices.',
    [
      {
        key: 'one-bill',
        question:
          'A company has nine AWS accounts, each paid with a different credit card and each producing its own invoice. Finance wants a single bill that still shows what each account spent. What provides this?',
        correct: 'Consolidated billing in AWS Organizations',
        wrong: [
          'A shared budget in AWS Budgets',
          'A cost allocation tag on every account',
          'A cross-account role in IAM',
        ],
        why: 'Consolidated billing is a feature of AWS Organizations: the management account receives and pays one bill for all member accounts, and the bill still itemizes the charges of each account. A budget tracks spending but does not combine invoices, cost allocation tags label resources, not accounts’ invoices, and IAM roles grant access, which has nothing to do with payment.',
      },
      {
        key: 'no-fee',
        difficulty: 1,
        question: 'What does AWS charge for using consolidated billing in AWS Organizations?',
        correct: 'Nothing; it is offered at no additional cost',
        wrong: [
          'A fixed monthly fee for each member account',
          'A percentage of the organization’s combined bill',
          'Nothing, but only with a paid AWS Support plan',
        ],
        why: 'AWS Organizations and its consolidated billing feature have no additional charge; the organization pays only for the resources its accounts use. There is no per-account fee or percentage, and no support plan is required. Since combined usage can also reach volume pricing tiers and share commitment discounts, consolidated billing usually lowers the total.',
      },
      {
        key: 'volume-tiers',
        difficulty: 4,
        question:
          'Illustrative prices: a service costs $10 per TB for the first 100 TB in a month and $8 per TB above that. In one month, account A uses 80 TB and account B uses 60 TB. Both are in one organization with consolidated billing. What is the combined charge?',
        correct: '$1,320',
        wrong: ['$1,400', '$1,120', '$1,280'],
        why: 'Consolidated billing adds the usage together before applying tiers: 80 TB + 60 TB = 140 TB. The first 100 TB cost 100 x $10 = $1,000 and the remaining 40 TB cost 40 x $8 = $320, in total $1,320. Billed separately, neither account reaches the cheaper tier: 80 x $10 + 60 x $10 = $1,400. $1,120 wrongly prices all 140 TB at $8, and $1,280 prices all of account B at $8.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-billing-cost-management-organization-benefits',
    3,
    'Consolidated billing changes how accounts are billed. It does not change who can sign in or what resources can reach each other.',
    [
      {
        key: 'benefits',
        question: 'Which are benefits of consolidated billing in AWS Organizations?',
        right: [
          'One bill covers the charges of every account',
          'Usage is combined across accounts toward volume pricing tiers',
        ],
        wrong: [
          'IAM users of one account can sign in to all the others',
          'A paid AWS Support plan is included for every account',
          'Service quotas are pooled across all of the accounts',
        ],
        why: 'Consolidated billing gives one bill, tracks each account’s charges on it, and treats the accounts as one for pricing, so combined usage reaches volume tiers sooner and commitment discounts can be shared. It is purely a billing feature: identities stay separate in each account, support plans are bought separately, and service quotas still apply per account.',
      },
      {
        key: 'account-roles',
        question:
          'Which statements about the accounts of an organization that uses consolidated billing are correct?',
        right: [
          'The management account pays the charges of the member accounts',
          'The bill still shows the charges of each member account separately',
        ],
        wrong: [
          'Each member account receives and pays its own invoice',
          'An account can be a member of several organizations at once',
          'Consolidated billing must be bought as a paid add-on',
        ],
        why: 'The management account is the payer for the whole organization, and the consolidated bill breaks the charges down by member account so that costs can be allocated. Member accounts do not pay separate invoices. An AWS account can belong to only one organization at a time, and consolidated billing comes with AWS Organizations at no additional cost.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-billing-cost-management-cost-allocation-tags',
    3,
    'A tag on a resource is only a label. What has to happen before the billing tools treat it as a way to split costs?',
    [
      {
        key: 'activate',
        question:
          'A team has tagged its resources with a `project` key for months, but Cost Explorer does not offer `project` as a way to group costs. What is missing?',
        correct: 'The tag key must be activated as a cost allocation tag in the Billing console',
        wrong: [
          'The tag must be renamed so that its key starts with the `aws:` prefix',
          'The resources must be moved into an account of their own first',
          'The tag must be attached to an IAM policy for the billing tools',
        ],
        why: 'Tags do not reach the billing tools on their own. A tag key has to be activated as a cost allocation tag in the Billing and Cost Management console (by the management account in an organization); after that it appears in Cost Explorer and in the Cost and Usage Report. The `aws:` prefix is reserved for AWS-generated tags, and neither separate accounts nor IAM policies are needed.',
      },
      {
        key: 'aws-generated',
        difficulty: 2,
        question: 'Which statement describes an AWS-generated cost allocation tag?',
        correct: 'AWS defines and applies it, as with `aws:createdBy`, once it is activated',
        wrong: [
          'A user defines its key and value and attaches it to resources',
          'It is active in every account from the moment the account opens',
          'It lowers the price of every resource that carries the tag',
        ],
        why: 'There are two types of cost allocation tags. AWS-generated tags, such as `aws:createdBy`, are defined and applied by AWS and carry the `aws:` prefix. User-defined tags are created and applied by the customer. Both types must be activated before they show up in billing reports. Tags only label costs; they never change a price.',
      },
      {
        key: 'department-report',
        question:
          'All of a company’s resources are in one account and must stay there. Finance wants the billing reports to show a column for each department’s spending. What should the company do?',
        correct: 'Tag resources with a `department` key and activate it for cost allocation',
        wrong: [
          'Create one IAM group for each department’s employees',
          'Place each department’s resources in its own Availability Zone',
          'Create one Pricing Calculator estimate for each department',
        ],
        why: 'A user-defined tag such as `department`, applied to resources and activated as a cost allocation tag, appears as its own column in the Cost and Usage Report and as a grouping in Cost Explorer, so costs can be attributed within a single account. IAM groups organize people, not charges; Availability Zones are about availability; and a Pricing Calculator estimate contains no actual spending.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-billing-cost-management-pricing-information',
    2,
    'Prices that AWS publishes for everyone are one thing; what your own account has spent is another.',
    [
      {
        key: 'calculator-nature',
        question: 'Which statement about AWS Pricing Calculator is correct?',
        correct: 'It is free and produces an estimate, not a bill or a guaranteed price',
        wrong: [
          'It requires a paid AWS Support plan before estimates can be saved',
          'It produces the invoice that the account pays at the end of the month',
          'It buys the Savings Plans that would cover the estimated usage',
        ],
        why: 'AWS Pricing Calculator is a free planning tool: you enter services and quantities and get an estimate to save or share. It is not a quote, a bill or a purchase; the real charge depends on actual usage (and excludes things such as taxes). Invoices come from the Billing and Cost Management console, and commitment purchases are made separately.',
      },
      {
        key: 'price-list-api',
        difficulty: 3,
        question:
          'A developer is writing a script that compares the current public list prices of several AWS services in different Regions. Which source provides these prices programmatically?',
        correct: 'The AWS Price List API',
        wrong: ['The AWS Cost Explorer API', 'The AWS Budgets API', 'The AWS Health API'],
        why: 'The AWS Price List API returns the published prices of AWS services, the same information as the public pricing pages, in a form a program can query. The Cost Explorer API returns what your own account has spent, not list prices. The Budgets API manages budgets, and the AWS Health API reports service events.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-billing-cost-management-billing-help',
    2,
    'Which kinds of support case are open to every AWS customer, whatever plan they have?',
    [
      {
        key: 'unexpected-charge',
        question:
          'A hobbyist on the Basic Support plan finds a charge on the bill that she does not understand and wants AWS to explain it. What can she do?',
        correct: 'Open an account and billing case in the AWS Support Center at no cost',
        wrong: [
          'Upgrade to a paid support plan first, then open a billing case',
          'Report the charge to the AWS Trust and Safety team as abuse',
          'Ask in AWS Marketplace, which handles billing for AWS services',
        ],
        why: 'Help with account and billing questions is included for every AWS customer, including on Basic Support: the case is opened in the AWS Support Center. A paid plan is needed for technical cases, not billing ones. Trust and Safety handles abuse of AWS resources, and AWS Marketplace sells third-party software; neither explains an AWS bill.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-billing-cost-management-tool-pairs',
    2,
    'For each pairing, check whether the tool works on planned usage, on a target, or on what was actually billed.',
    [
      {
        key: 'need-and-tool',
        question: 'Which pairings of a need with a tool are correct?',
        right: [
          'Estimate costs before building: AWS Pricing Calculator',
          'Be alerted when spending nears a limit: AWS Budgets',
        ],
        wrong: [
          'Chart last year’s spending by service: AWS Pricing Calculator',
          'Receive line-item billing files in Amazon S3: AWS Cost Explorer',
          'Find instances that are larger than needed: AWS Budgets',
        ],
        why: 'Pricing Calculator estimates planned usage, and Budgets alerts against a limit you set. Charting past spending by service is Cost Explorer, not the calculator. Line-item files delivered to S3 are the Cost and Usage Report; Cost Explorer shows charts instead. Oversized instances are found by AWS Compute Optimizer from utilization data, which Budgets does not examine.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-billing-cost-management-tool-combination',
    4,
    'Take the needs one at a time. For each, ask whether it concerns a plan, a fixed target, a learned pattern, or billed detail.',
    [
      {
        key: 'before-and-after-launch',
        question:
          'A team is about to launch a new product. It needs a cost figure for approval before anything is built, and after launch it wants to be told about unusual spending without having to choose a threshold. Which tools meet these two needs?',
        right: ['AWS Pricing Calculator', 'AWS Cost Anomaly Detection'],
        wrong: ['AWS Budgets', 'AWS Cost Explorer', 'AWS Compute Optimizer'],
        why: 'Before anything exists, only Pricing Calculator can produce a figure, because it works from planned quantities. After launch, Cost Anomaly Detection learns the spending pattern and reports unusual increases with no threshold to set. Budgets also alerts, but against an amount the team would have to choose. Cost Explorer has to be opened and read, and Compute Optimizer recommends resource sizes instead of watching spending.',
      },
      {
        key: 'data-lake-and-limit',
        question:
          'A finance team has two needs: billing data for every resource and hour, with its cost allocation tags, loaded into the company’s own data lake; and a message when the forecast for a quarter passes an approved amount. Which tools meet these two needs?',
        right: ['AWS Cost and Usage Report', 'AWS Budgets'],
        wrong: ['AWS Cost Explorer', 'AWS Cost Anomaly Detection', 'AWS Pricing Calculator'],
        why: 'The Cost and Usage Report delivers line items per resource and hour, including activated tags, as files that a data lake can load. Budgets compares the forecast with an approved amount and sends the message. Cost Explorer shows forecasts and tag groupings in the console, but neither exports that detail nor notifies. Anomaly detection has no approved amount to compare with, and Pricing Calculator holds no billing data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-billing-cost-management-alert-design',
    5,
    'Two things differ between the options: whether the alert compares with a number you chose, and whether it fires before or after the money is spent.',
    [
      {
        key: 'approved-ceiling',
        question:
          'A team’s monthly bill moves between $4,000 and $6,000 with the seasons. Management has approved at most $7,000 in any month and wants to be warned while there is still time to act, before that amount has been spent. Which setup does this?',
        correct: 'A $7,000 cost budget in AWS Budgets with an alert on the forecasted amount',
        wrong: [
          'A $7,000 cost budget in AWS Budgets with an alert at 100% of the actual amount',
          'A monitor in AWS Cost Anomaly Detection for the services the team uses',
          'A forecast chart in AWS Cost Explorer that is saved as a report',
        ],
        why: 'The need has a fixed number and a timing: warn before $7,000 is spent. A budget with a forecasted alert fires when AWS predicts the month will end above the amount, while there is time to act. An alert at 100% of actual cost fires only when the money is gone. Anomaly detection knows nothing about the approved amount and may not flag a seasonal rise. A saved Cost Explorer report notifies nobody.',
      },
      {
        key: 'sudden-jump',
        difficulty: 4,
        question:
          'A team spends far less than its monthly budget, so a mistake such as a test that starts many large instances on a Friday night would not trigger the budget alert for days. The team wants to hear about such a jump soon, without guessing a threshold. What should it add?',
        correct: 'AWS Cost Anomaly Detection',
        wrong: [
          'A second budget in AWS Budgets with a higher amount',
          'A rightsizing review in AWS Compute Optimizer',
          'A daily cost chart in AWS Cost Explorer',
        ],
        why: 'Cost Anomaly Detection compares spending with the learned normal pattern, so a sudden jump stands out even when the total is far below any budget, and it sends an alert by itself. A budget with a higher amount would fire even later. Compute Optimizer judges whether resources fit their workload, not whether spending changed. A Cost Explorer chart shows the jump only to someone who happens to look.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-billing-cost-management-allocation-strategy',
    5,
    'Costs can be split by account or by tag. Which of the two is complete without any effort, and which works inside one account?',
    [
      {
        key: 'units-and-projects',
        question:
          'Two business units each have their own AWS accounts in one organization. Inside each account, several projects share the account. Finance wants a total per business unit that includes every charge, even for resources nobody tagged, and a breakdown per project. Which approach gives both?',
        correct:
          'Per-account charges on the consolidated bill for units; activated tags for projects',
        wrong: [
          'Activated cost allocation tags for units and for projects alike',
          'Per-account charges on the consolidated bill for units and for projects',
          'One cost budget in AWS Budgets for each unit and for each project',
        ],
        why: 'The consolidated bill itemizes every charge by account, so adding up a unit’s accounts is complete with no tagging at all. Projects share accounts, so only cost allocation tags can separate them. Tags for the unit totals would miss whatever is untagged, which finance ruled out. Account charges cannot split projects inside one account. Budgets track targets; they do not attribute costs.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-billing-cost-management-shared-discount-math',
    5,
    'Count what is paid in any case first, then see which running instances that already covers, and price only the rest.',
    [
      {
        key: 'one-hour',
        question:
          'Illustrative prices: an instance costs $1.00 per hour On-Demand. Account A owns Reserved Instances for 10 such instances at an effective $0.60 per hour each, but runs only 6. Account B, in the same organization with discount sharing on, runs 7 matching instances and owns no reservations. What does the organization pay for one hour?',
        correct: '$9.00',
        wrong: ['$13.00', '$10.60', '$7.80'],
        why: 'The 10 reservations are paid whether used or not: 10 x $0.60 = $6.00. They cover account A’s 6 instances first; the remaining 4 are shared and cover 4 of account B’s 7. The other 3 run On-Demand: 3 x $1.00 = $3.00. Total: $6.00 + $3.00 = $9.00. $13.00 ignores sharing ($6.00 + 7 x $1.00), $10.60 pays for only 6 reservations and no sharing, and $7.80 prices all 13 instances at $0.60.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-billing-cost-management-estimate-versus-actual',
    4,
    'One part of the question is about where the money went; the other is about whether the resources fit their workload.',
    [
      {
        key: 'over-estimate',
        question:
          'An architect estimated $3,000 a month for a system. Two months after launch the bill is $4,200. She wants to see which services account for the difference and to find out whether the instances are larger than the workload needs. Which tools answer these two questions?',
        right: ['AWS Cost Explorer', 'AWS Compute Optimizer'],
        wrong: ['AWS Pricing Calculator', 'AWS Budgets', 'AWS Organizations'],
        why: 'Cost Explorer breaks the actual spending down by service, so it shows where the extra $1,200 went. Compute Optimizer compares each instance with its measured utilization and recommends a better fit. Pricing Calculator would only repeat the estimate, since it knows nothing of real usage. Budgets would have warned about the overrun but explains nothing, and Organizations groups accounts.',
      },
    ],
  ),
];

const supportResources: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-support-resources-plan-choice',
    2,
    'Start from what the business needs (technical cases, a named contact, the fastest response) and find the lowest plan that includes it.',
    [
      {
        key: 'technical-case',
        difficulty: 1,
        question:
          'A startup on the Basic Support plan wants a Cloud Support Engineer to look into an EC2 instance that keeps failing. What does it have to do first?',
        correct: 'Move to Business Support+ or a higher plan, which include technical cases',
        wrong: [
          'Nothing; technical cases are part of Basic Support for every customer',
          'Report the instance to the AWS Trust and Safety team for investigation',
          'Buy a support ticket for the instance from a seller in AWS Marketplace',
        ],
        why: 'Basic Support covers account and billing questions and service quota increases, but not technical support cases. Technical cases with Cloud Support Engineers start with Business Support+ and are also part of Enterprise Support and Unified Operations. Trust and Safety deals with abuse coming from AWS resources, and AWS Marketplace sells third-party software, not AWS Support cases.',
      },
      {
        key: 'production-minimum',
        question:
          'A retailer is about to run its first production workload on AWS. It wants 24/7 access to Cloud Support Engineers and the full set of Trusted Advisor checks, at the lowest plan that offers them. Which plan is that?',
        correct: 'AWS Business Support+',
        wrong: ['Basic Support', 'AWS Enterprise Support', 'AWS Unified Operations'],
        why: 'Business Support+ is the lowest paid plan and the minimum AWS recommends for production workloads: it adds technical cases with 24/7 access to Cloud Support Engineers and all Trusted Advisor checks. Basic Support has neither. Enterprise Support and Unified Operations include both as well, but add services (and cost) beyond what the retailer asked for.',
      },
      {
        key: 'account-manager',
        question:
          'A bank wants a designated Technical Account Manager (TAM) who knows its environment and gives proactive guidance. Which is the lowest AWS Support plan that includes one?',
        correct: 'AWS Enterprise Support',
        wrong: ['AWS Business Support+', 'Basic Support', 'AWS Unified Operations'],
        why: 'A designated Technical Account Manager is one of the things Enterprise Support adds on top of Business Support+, along with a shorter response target for critical cases. Basic Support and Business Support+ have no designated TAM. Unified Operations includes one too, but it is the plan above Enterprise Support, so it is not the lowest that qualifies.',
      },
      {
        key: 'mission-critical',
        difficulty: 3,
        question:
          'An airline runs a mission-critical booking system. It wants the plan with the shortest response target for critical incidents and a designated team that includes domain specialist engineers who know its applications. Which plan is designed for this?',
        correct: 'AWS Unified Operations',
        wrong: ['AWS Enterprise Support', 'AWS Business Support+', 'Basic Support'],
        why: 'Unified Operations is the top plan, meant for mission-critical workloads: it has the shortest response target for critical incidents and a designated team with a Technical Account Manager and domain specialist engineers who learn the customer’s applications. Enterprise Support has a designated TAM and a longer critical response target; Business Support+ has neither; Basic has no technical support.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-plan-changes',
    3,
    'The plan lineup was reorganized: three older names end on January 1, 2027. Where does each one lead?',
    [
      {
        key: 'current-lineup',
        question:
          'An older study guide lists the plans Developer, Business and Enterprise On-Ramp. Which statement describes AWS Support plans in commercial Regions from January 1, 2027?',
        correct:
          'Those three are discontinued; the plans are Basic, Business Support+, Enterprise and Unified Operations',
        wrong: [
          'All three remain on sale next to Business Support+ and Unified Operations',
          'Developer was renamed Basic, and Business was renamed Enterprise Support',
          'Enterprise On-Ramp was renamed Unified Operations; the other two are unchanged',
        ],
        why: 'AWS discontinues Developer Support, Business Support and Enterprise On-Ramp on January 1, 2027 (they remain only in the AWS GovCloud (US) Regions). The lineup is Basic Support, AWS Business Support+, AWS Enterprise Support and AWS Unified Operations. None of the old plans was simply renamed: Business Support+ and Unified Operations are new plans with their own features.',
      },
      {
        key: 'on-ramp-customers',
        question:
          'A company was on the Enterprise On-Ramp plan and took no action during 2026. According to AWS, which plan do Enterprise On-Ramp customers end up on?',
        correct: 'AWS Enterprise Support, through an automatic upgrade',
        wrong: [
          'AWS Business Support+, through an automatic downgrade',
          'Basic Support, until the company chooses a paid plan',
          'AWS Unified Operations, as the direct replacement',
        ],
        why: 'AWS upgrades Enterprise On-Ramp customers to Enterprise Support automatically during 2026, at contract renewal or in batches, with notice by email. Developer and Business customers are handled differently: they can stay until the end date or choose Business Support+ themselves. Unified Operations is a separate top plan, not the replacement for On-Ramp.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-support-resources-plan-features',
    3,
    'Sort each feature by the plan where it first appears: free for everyone, the first paid plan, or the plans above it.',
    [
      {
        key: 'basic-includes',
        difficulty: 2,
        question: 'Which of the following are included in Basic Support for every AWS customer?',
        right: [
          'Help with account and billing questions',
          'Documentation, whitepapers and AWS re:Post',
        ],
        wrong: [
          'Technical cases with Cloud Support Engineers',
          'A designated Technical Account Manager',
          'The full set of AWS Trusted Advisor checks',
        ],
        why: 'Basic Support is included for all customers: customer service for account and billing questions, the public documentation and whitepapers, the AWS re:Post community, the Health Dashboard and a core set of Trusted Advisor checks. Technical cases and all Trusted Advisor checks begin with Business Support+, and a designated Technical Account Manager begins with Enterprise Support.',
      },
      {
        key: 'enterprise-adds',
        difficulty: 4,
        question: 'Which of the following does AWS Enterprise Support add to Business Support+?',
        right: [
          'A designated Technical Account Manager',
          'A shorter response target for critical cases',
        ],
        wrong: [
          'Help with account and billing questions',
          'The full set of AWS Trusted Advisor checks',
          'Technical cases with Cloud Support Engineers',
        ],
        why: 'Enterprise Support builds on Business Support+ with a designated Technical Account Manager, a shorter response target for critical cases and further proactive services. The other three are not additions at this level: account and billing help is already in Basic Support, and both technical cases and the full set of Trusted Advisor checks already come with Business Support+.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-trusted-advisor',
    2,
    'Trusted Advisor compares how your account is set up with best practices. What kinds of findings does that produce, and for whom?',
    [
      {
        key: 'what-it-does',
        question:
          'A company wants a tool that inspects its AWS environment and points out, for example, idle resources that waste money, security settings that are too open and service quotas that are nearly reached. Which tool is this?',
        correct: 'AWS Trusted Advisor',
        wrong: ['AWS Health Dashboard', 'AWS Knowledge Center', 'AWS Support Center'],
        why: 'Trusted Advisor checks an account against AWS best practices and gives recommendations in categories that include cost optimization, security, fault tolerance, performance and service limits. The Health Dashboard reports events in AWS services, not how well your resources are configured. The Knowledge Center is a collection of articles, and the Support Center is where cases are managed.',
      },
      {
        key: 'checks-by-plan',
        difficulty: 3,
        question: 'How does the AWS Support plan affect what Trusted Advisor shows?',
        correct: 'Basic shows a limited set of checks; Business Support+ and higher show all',
        wrong: [
          'Every plan, including Basic, shows the same full set of checks',
          'Trusted Advisor is unavailable on Basic and on Business Support+',
          'Only Unified Operations shows the cost optimization checks',
        ],
        why: 'On Basic Support, Trusted Advisor shows the service limit checks and a selection of security and fault tolerance checks. The full set, including the cost optimization checks, comes with Business Support+, Enterprise Support and Unified Operations. So Trusted Advisor is available to everyone, but a customer who wants its cost recommendations needs a paid plan.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-health',
    2,
    'One tool is about the state of AWS services and events; another is about how you have configured your own resources.',
    [
      {
        key: 'my-resources',
        question:
          'An operations team wants to know whether maintenance that AWS has scheduled will affect the specific resources in its own account, and to see past and upcoming events for them. Where should it look?',
        correct: 'AWS Health Dashboard',
        wrong: ['AWS Trusted Advisor', 'AWS Knowledge Center', 'AWS Pricing Calculator'],
        why: 'The AWS Health Dashboard shows the status of AWS services and, when you are signed in, a personalized view of events that affect your own account and resources, such as service issues and scheduled changes. Trusted Advisor reviews your configuration against best practices instead. The Knowledge Center answers common questions, and Pricing Calculator estimates costs.',
      },
      {
        key: 'health-api',
        difficulty: 3,
        question:
          'A company wants its own ticketing system to call an API and list the AWS Health events that affect its accounts. What does it need?',
        correct: 'The AWS Health API, which requires Business Support+ or a higher plan',
        wrong: [
          'The AWS Health API, which is included in Basic Support at no cost',
          'The AWS Price List API, which reports events for every service',
          'A Trusted Advisor check, because AWS Health has no API of its own',
        ],
        why: 'The AWS Health API gives programmatic access to the same event information as the Health Dashboard, so it can feed other systems. Calling it requires a Business Support+, Enterprise Support or Unified Operations plan; the dashboard itself is available to everyone. The Price List API returns prices, and Trusted Advisor checks are recommendations, not service events.',
      },
      {
        key: 'health-versus-advisor',
        difficulty: 3,
        question:
          'Which statement correctly tells AWS Trusted Advisor and the AWS Health Dashboard apart?',
        correct: 'Trusted Advisor recommends improvements; the Health Dashboard reports AWS events',
        wrong: [
          'Trusted Advisor reports AWS outages; the Health Dashboard recommends savings',
          'Both report the same events; Trusted Advisor is the version for paid plans',
          'Trusted Advisor manages support cases; the Health Dashboard manages invoices',
        ],
        why: 'Trusted Advisor looks at your account and recommends changes for cost, security, fault tolerance, performance and service limits. The Health Dashboard tells you what is happening on the AWS side: service issues, scheduled changes and notifications that affect you. They are different tools on every plan; cases are managed in the Support Center and invoices in the Billing and Cost Management console.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-trust-and-safety',
    2,
    'Is the problem with your own use of AWS, or with something that somebody else is doing from AWS resources?',
    [
      {
        key: 'incoming-abuse',
        question:
          'A company that does not use AWS notices that its servers are being port-scanned from IP addresses that belong to Amazon EC2. Whom should it contact?',
        correct: 'The AWS Trust and Safety team',
        wrong: [
          'An AWS solutions architect',
          'AWS Professional Services',
          'The AWS Partner Network',
        ],
        why: 'The AWS Trust and Safety team handles reports that AWS resources are being used for abusive or illegal purposes, such as port scanning, spam, denial-of-service attacks or hosting malware. Anyone can report abuse, AWS customer or not. Solutions architects and Professional Services help customers design and build on AWS, and the Partner Network is a program for companies that work with AWS.',
      },
      {
        key: 'what-to-report',
        difficulty: 1,
        question: 'Which situation should be reported to the AWS Trust and Safety team?',
        correct: 'A website hosted on AWS is distributing malware to its visitors',
        wrong: [
          'A company’s own EC2 instance responds slowly under heavy load',
          'A customer does not understand a charge on the monthly invoice',
          'An architect wants a review of a design before a migration',
        ],
        why: 'Trust and Safety is the place to report abuse that comes from AWS resources: malware, spam, attacks, and other prohibited content or behavior. A slow instance is a technical question for AWS Support (on a plan with technical cases), a billing question goes to an account and billing case, and design reviews are for solutions architects, partners or Professional Services.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-partners',
    2,
    'Partners are independent companies. Does this one sell its own software, or its people’s skills?',
    [
      {
        key: 'system-integrator',
        question:
          'A manufacturer has no cloud specialists and wants to hire an outside company with proven AWS skills to plan and carry out its migration. Where should it look?',
        correct: 'For a system integrator in the AWS Partner Network',
        wrong: [
          'For an article in the AWS Knowledge Center',
          'For a check in AWS Trusted Advisor',
          'For a case with the AWS Trust and Safety team',
        ],
        why: 'The AWS Partner Network (APN) is the global program of companies that build on or work with AWS. System integrators and consulting partners in it offer professional services: they design, migrate and manage workloads for customers. The Knowledge Center and Trusted Advisor give information and recommendations but do not do the work, and Trust and Safety handles abuse reports.',
      },
      {
        key: 'software-vendor',
        question:
          'A software company builds a monitoring product that runs on AWS and sells it to other AWS customers. Which kind of AWS Partner is it?',
        correct: 'An independent software vendor (ISV)',
        wrong: ['A system integrator', 'A Technical Account Manager', 'A solutions architect'],
        why: 'An independent software vendor is a partner that develops and sells its own software, often listing it in AWS Marketplace. A system integrator is a partner too, but sells services: design, migration and operations work. A Technical Account Manager and a solutions architect are roles of AWS employees, not kinds of partner.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-technical-assistance',
    3,
    'Who would do the work or give the advice: AWS’s own people, an independent company, or the community?',
    [
      {
        key: 'professional-services',
        question:
          'An insurer is planning a large, multi-year migration and wants a team of AWS’s own experts to work alongside its staff on the project until agreed business outcomes are reached. Which AWS offering is this?',
        correct: 'AWS Professional Services',
        wrong: ['AWS re:Post', 'AWS Marketplace', 'The AWS Trust and Safety team'],
        why: 'AWS Professional Services is AWS’s own global team of experts that works with customers, often together with AWS Partners, on projects such as large migrations, aiming at specific business outcomes. AWS re:Post is a community question-and-answer site, AWS Marketplace is a catalog of third-party software and services, and Trust and Safety handles abuse reports.',
      },
      {
        key: 'solutions-architect',
        difficulty: 2,
        question:
          'A company exploring AWS wants someone from AWS to discuss its requirements and advise how to design an architecture that follows AWS best practices. Which AWS role provides this technical guidance?',
        correct: 'An AWS solutions architect',
        wrong: [
          'An AWS Trust and Safety analyst',
          'An AWS Marketplace seller',
          'An AWS billing support agent',
        ],
        why: 'AWS solutions architects are AWS technical specialists who help customers design solutions on AWS in line with best practices. Trust and Safety staff investigate abuse of AWS resources, a Marketplace seller is a third party offering a product, and billing support answers account and payment questions; none of them advise on architecture.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-support-resources-partner-marketplace',
    2,
    'Separate what a program gives to the companies in it from what it gives to their customers.',
    [
      {
        key: 'partner-benefits',
        question: 'Which are benefits that a company gets from being an AWS Partner?',
        right: [
          'Access to partner training and certification',
          'Volume discounts available to partners',
        ],
        wrong: [
          'Enterprise Support at no cost for its customers',
          'Exemption from the shared responsibility model',
          'Administrative access to its customers’ accounts',
        ],
        why: 'AWS Partners get benefits such as partner-specific training and certification, partner events and partner volume discounts, which help them build and sell their offerings. Partnership does not give their customers a free support plan, does not change the shared responsibility model, and gives no access to customer accounts: a customer grants access explicitly if it wants a partner to work in its account.',
      },
      {
        key: 'marketplace-buyers',
        difficulty: 3,
        question:
          'Which of the following does AWS Marketplace offer to organizations that buy software?',
        right: [
          'Software charges that appear on the AWS bill',
          'A private catalog limited to approved products',
        ],
        wrong: [
          'AWS engineers who operate the purchased software',
          'Reports of abuse coming from AWS resources',
          'Compliance reports about AWS data centers',
        ],
        why: 'AWS Marketplace is a catalog of third-party software, data and services. For buyers it supports cost management (purchases are charged on the AWS bill), governance (a private marketplace restricts users to approved products) and entitlement management (tracking what the organization is licensed to use). Operating the software is up to the buyer or seller, abuse goes to Trust and Safety, and compliance reports are in AWS Artifact.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-official-resources',
    1,
    'Think about who writes the content (AWS staff, the community) and what form it takes (short answer, long paper, step-by-step guide).',
    [
      {
        key: 'knowledge-center',
        question:
          'Where does AWS publish articles and videos that answer the questions its customers ask AWS Support most often?',
        correct: 'AWS Knowledge Center',
        wrong: ['AWS Health Dashboard', 'AWS Marketplace', 'AWS Artifact'],
        why: 'The AWS Knowledge Center collects answers to the most frequent questions and requests that AWS Support receives, written by AWS. It is the first place to look for a common how-to or error. The Health Dashboard reports service events, AWS Marketplace sells third-party products, and AWS Artifact provides compliance reports and agreements.',
      },
      {
        key: 'community',
        question:
          'A developer on Basic Support wants to post a technical question and get answers from other AWS users and AWS experts in the community. Which official resource is for this?',
        correct: 'AWS re:Post',
        wrong: ['AWS Support Center', 'AWS Prescriptive Guidance', 'AWS Trusted Advisor'],
        why: 'AWS re:Post is the community question-and-answer site run by AWS, open to everyone, where users and AWS experts answer each other’s questions. The Support Center is for cases with AWS Support, and technical cases need a paid plan. Prescriptive Guidance is published guidance, not a forum, and Trusted Advisor produces automated recommendations.',
      },
      {
        key: 'prescriptive-guidance',
        difficulty: 2,
        question:
          'A team planning a database migration wants tested strategies, step-by-step guides and patterns written by AWS experts and AWS Partners. Which resource provides these?',
        correct: 'AWS Prescriptive Guidance',
        wrong: ['AWS re:Post', 'AWS Health Dashboard', 'AWS Pricing Calculator'],
        why: 'AWS Prescriptive Guidance is a library of strategies, guides and patterns for migration, modernization and optimization, written by AWS experts and partners from real projects. re:Post holds community questions and answers of varying depth, the Health Dashboard reports service events, and Pricing Calculator estimates costs.',
      },
      {
        key: 'whitepapers',
        difficulty: 2,
        question:
          'An architect wants an in-depth paper written by AWS that explains a broad topic, such as how AWS pricing works or how to design reliable systems. Which kind of official resource is this?',
        correct: 'AWS whitepapers',
        wrong: ['AWS re:Post answers', 'AWS Health notifications', 'AWS Marketplace listings'],
        why: 'AWS whitepapers are long-form technical papers by AWS and the AWS community of experts on architecture, security, economics and similar topics. Together with the service documentation and the AWS blogs they are the official written sources on the AWS websites. re:Post answers are short community replies, Health notifications are about service events, and Marketplace listings describe products for sale.',
      },
      {
        key: 'support-center',
        difficulty: 2,
        question:
          'A company with an Enterprise Support plan wants to open a new support case and follow the progress of its existing ones. Where is this done?',
        correct: 'In the AWS Support Center',
        wrong: [
          'In the AWS Knowledge Center',
          'In the AWS Health Dashboard',
          'In AWS Prescriptive Guidance',
        ],
        why: 'The AWS Support Center, in the AWS Management Console, is where customers create and manage their support cases: account and billing cases on every plan, technical cases on the paid plans. The Knowledge Center and Prescriptive Guidance are reading material, and the Health Dashboard shows events in AWS services, not the customer’s cases.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-basic-coverage',
    5,
    'Go through the needs one by one and place each on the plan where it first appears. Do not assume they all sit on the same step.',
    [
      {
        key: 'three-needs',
        question:
          'A small company on Basic Support wants three things while paying as little as possible for support: an explanation of a charge on its bill, an AWS engineer to investigate a production API that fails now and then, and the cost optimization checks in Trusted Advisor. Which statement is correct?',
        correct: 'Only the billing question is covered; the other two need Business Support+',
        wrong: [
          'The billing question and the cost checks are covered; only the engineer needs Business Support+',
          'All three are covered, because Basic Support includes Trusted Advisor and the Support Center',
          'None is covered, because every kind of support case needs a paid plan',
        ],
        why: 'Basic Support includes account and billing cases, so the charge can be explained at no cost. Technical cases start with Business Support+. The detail that decides is Trusted Advisor: Basic shows the service limit checks and selected security and fault tolerance checks, but the cost optimization checks belong to the full set on paid plans. So one need is met and two require Business Support+.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-plan-requirements',
    5,
    'List what is required and what is explicitly not wanted. The lowest plan that includes every requirement is the answer, even if a higher one also would.',
    [
      {
        key: 'manager-without-extras',
        question:
          'A company needs engineers reachable at any hour, a designated Technical Account Manager and strategic reviews with AWS experts. It does not need specialist engineers assigned to its applications or the shortest response target AWS offers, and wants the lowest plan that meets its needs. Which plan is that?',
        correct: 'AWS Enterprise Support',
        wrong: ['AWS Unified Operations', 'AWS Business Support+', 'Basic Support'],
        why: 'Enterprise Support is the first plan with a designated Technical Account Manager and strategic reviews, and it includes the 24/7 engineers of Business Support+. Unified Operations would meet every need too, but adds the domain specialists and shortest response target the company said it does not need, so it is not the lowest. Business Support+ has the engineers but no designated TAM, and Basic has no technical support.',
      },
      {
        key: 'automation-without-manager',
        difficulty: 4,
        question:
          'A software company wants technical support cases, plus its own tools calling the AWS Support API and the AWS Health API. It does not want a designated Technical Account Manager. Which is the lowest plan that meets these needs?',
        correct: 'AWS Business Support+',
        wrong: ['AWS Enterprise Support', 'AWS Unified Operations', 'Basic Support'],
        why: 'Technical cases, the AWS Support API and the AWS Health API all begin with Business Support+, the first paid plan. Enterprise Support and Unified Operations include them as well, but their main addition is the designated Technical Account Manager and faster critical response, which the company does not want to pay for. Basic Support has no technical cases and no access to these APIs.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-delivery-help',
    5,
    'Separate advising from delivering, and AWS employees from independent companies.',
    [
      {
        key: 'aws-led-project',
        question:
          'A company with Enterprise Support already gets ongoing guidance from its Technical Account Manager. It now wants a team from AWS itself to work hands-on with its staff for nine months and deliver a data platform to agreed outcomes, with its usual consulting partner taking part. Which offering is this?',
        correct: 'AWS Professional Services',
        wrong: [
          'An AWS solutions architect',
          'A system integrator from the AWS Partner Network',
          'The Technical Account Manager of the support plan',
        ],
        why: 'AWS Professional Services is the AWS team that takes on project work with a customer toward agreed outcomes, and it commonly works alongside AWS Partners. A solutions architect is also AWS staff but advises on design and does not deliver a project. A system integrator delivers projects but is an independent company, not AWS itself. A Technical Account Manager guides and advocates within the support plan and does not build.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-incident-path',
    4,
    'First find out on whose side the problem is. Which place shows what AWS itself is reporting about your resources?',
    [
      {
        key: 'aws-or-us',
        question:
          'Customers report errors from a company’s application. The company has Business Support+. Before changing anything, the operations team wants to know whether an AWS service event is affecting its resources, and to get help from AWS if not. Which sequence fits?',
        correct: 'Check the AWS Health Dashboard, then open a technical case in the Support Center',
        wrong: [
          'Check AWS Trusted Advisor for outages, then open a billing case in the Support Center',
          'Check the AWS Knowledge Center for outages, then report to Trust and Safety',
          'Check AWS Marketplace for outages, then ask an AWS Partner for a refund',
        ],
        why: 'The Health Dashboard shows events in AWS services that affect the account’s own resources, so it answers the first question. If AWS reports nothing, the fault needs investigating, and Business Support+ allows a technical case in the Support Center. Trusted Advisor reviews configuration and does not report outages; the Knowledge Center holds articles; Trust and Safety handles abuse; and a billing case is the wrong kind of case.',
      },
      {
        key: 'someone-elses-resource',
        question:
          'A company with Enterprise Support finds a website that imitates its brand to steal passwords. The site is hosted on AWS, in an account that belongs to someone else. Where should the company turn to have AWS act on it?',
        correct: 'To the AWS Trust and Safety team, with an abuse report',
        wrong: [
          'To the AWS Support Center, with a technical case',
          'To its Technical Account Manager, to close the account',
          'To the AWS Health Dashboard, to raise an event',
        ],
        why: 'Abuse of AWS resources by another party is reported to the AWS Trust and Safety team, whatever support plan the reporter has. A technical case is about the company’s own resources, and no plan gives a customer or its Technical Account Manager control over someone else’s account. The Health Dashboard only displays events that AWS publishes; customers cannot raise events in it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-support-resources-procurement',
    4,
    'Look for the one place that covers buying, paying and controlling third-party software together.',
    [
      {
        key: 'three-rules',
        question:
          'A procurement team has three rules for third-party software used on AWS: employees may subscribe only to products the team has approved, the charges must arrive on the AWS bill, and the team must be able to see which subscriptions and licenses the company holds. What meets all three?',
        correct: 'AWS Marketplace, with a private marketplace of approved products',
        wrong: [
          'AWS Organizations, with consolidated billing for all accounts',
          'AWS Budgets, with a cost budget for software purchases',
          'AWS Partner Network, with a system integrator as the buyer',
        ],
        why: 'AWS Marketplace covers all three: a private marketplace limits users to approved products (governance), purchases are charged on the AWS bill (cost management), and the organization can see what it is entitled to use (entitlement). Consolidated billing combines bills but approves nothing and tracks no licenses. A budget only watches an amount. The Partner Network is a program for companies, not a purchasing control.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-support-resources-signal-sources',
    4,
    'For each pairing ask: is this a finding about how the account is set up, an event that AWS announces, or neither?',
    [
      {
        key: 'pairings',
        question:
          'Which pairings of a piece of information with the place that shows it are correct?',
        right: [
          'A service quota that is nearly reached: AWS Trusted Advisor',
          'Maintenance scheduled for one of your instances: AWS Health Dashboard',
        ],
        wrong: [
          'The progress of an open support case: AWS Knowledge Center',
          'A disruption of an AWS service in a Region: AWS Trusted Advisor',
          'A security group that is open to everyone: AWS Health Dashboard',
        ],
        why: 'Trusted Advisor reports findings about the account’s setup, such as quotas close to their limit and security groups that are too open. The Health Dashboard reports what AWS announces: service disruptions and scheduled changes such as maintenance on your instances. So the disruption and the security group are paired the wrong way round, and case progress is followed in the Support Center, not the Knowledge Center.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-support-resources-plan-transition',
    4,
    'The three older plans end on the same date, but AWS does not treat their customers the same way.',
    [
      {
        key: 'developer-customer',
        question:
          'In December 2026, a company in a commercial AWS Region is still on Developer Support and relies on technical cases for a production workload. Which statements are correct?',
        right: [
          'Developer Support is discontinued on January 1, 2027',
          'To keep technical cases, it should choose Business Support+',
        ],
        wrong: [
          'It is upgraded automatically to Enterprise Support',
          'Developer Support continues under the name Basic Support',
          'Technical cases stay available to it on Basic Support',
        ],
        why: 'Developer Support ends on January 1, 2027, and AWS points its customers to Business Support+, now the lowest plan with technical cases; the company has to choose it. The automatic upgrade to Enterprise Support applies to Enterprise On-Ramp customers only. Basic Support is not a renamed Developer plan: it has never included technical cases, so a customer left on Basic loses them.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const billingSupportQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsf-pricing-models': pricingModels,
  'awsf-billing-cost-management': billingCostManagement,
  'awsf-support-resources': supportResources,
};
