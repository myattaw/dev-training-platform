import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Cloud concepts (CLF-C02 domain 1): the benefits of the AWS Cloud, the
 * Well-Architected Framework, cloud adoption and migration, and cloud
 * economics. Recognition and scenario items only; names and service status
 * checked against docs.aws.amazon.com in December 2026.
 */

const PILLARS = {
  ops: 'Operational excellence',
  sec: 'Security',
  rel: 'Reliability',
  perf: 'Performance efficiency',
  cost: 'Cost optimization',
  sus: 'Sustainability',
} as const;

const DMS = 'AWS Database Migration Service (AWS DMS)';
const SCT = 'AWS Schema Conversion Tool (AWS SCT)';
const MGN = 'AWS Transform MGN (Application Migration Service)';
const EVALUATOR = 'Migration Evaluator';
const ADS = 'AWS Application Discovery Service';

const cloudBenefits: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-cloud-benefits-definition',
    1,
    'Think about three things: who owns the hardware, how quickly you can get it, and what you pay when you stop using it.',
    [
      {
        key: 'what-it-is',
        question: 'Which statement best describes what cloud computing is?',
        correct: 'On-demand delivery of IT resources over the internet with pay-as-you-go pricing',
        wrong: [
          'Renting a fixed number of servers in a provider’s building on a multi-year contract',
          'Running virtual machines on hardware that the company owns in its own server room',
          'Buying software licenses once and installing the software on office computers',
        ],
        why: 'Cloud computing means getting compute, storage, databases and other IT resources when you ask for them, over the internet, and paying only for what you use. A multi-year rental of fixed servers is a hosting or colocation contract: nothing is on demand and the cost does not follow usage. Virtual machines on your own hardware are virtualization, which the cloud uses but which is not the cloud by itself. Installed, licensed software is the traditional model.',
      },
      {
        key: 'what-moves',
        difficulty: 2,
        question:
          'A company moves an application from its own data center to AWS. Which responsibility does the company no longer have for that application?',
        correct: 'Buying, housing, powering and replacing the physical servers',
        wrong: [
          'Deciding which employees may read the application’s data',
          'Writing, testing and fixing the application’s own code',
          'Choosing how much capacity the application should use',
        ],
        why: 'AWS owns and operates the data centers and the hardware in them, so purchasing, housing, powering and replacing servers stops being the customer’s job. The customer still decides who may access its data, still owns its application code, and still chooses how much capacity to run (the cloud only makes that choice quick to change). Moving to the cloud removes the facility work, not the decisions about the application.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-benefits-elasticity',
    2,
    'Ask whether capacity only has to grow, or has to go up and come back down with demand.',
    [
      {
        key: 'ticket-spike',
        question:
          'A ticket seller’s website is quiet most days, but traffic jumps fifty-fold for one hour when a popular concert goes on sale and then drops back. The site adds servers for that hour and removes them afterward. Which cloud benefit is this?',
        correct: 'Elasticity',
        wrong: ['High availability', 'Global reach', 'Fault tolerance'],
        why: 'Elasticity is acquiring resources when they are needed and releasing them when they are not, so capacity follows demand in both directions. High availability and fault tolerance are about surviving failures, and nothing has failed here. Global reach is about serving users in distant places from infrastructure near them; the scenario is about a change in volume, not in location.',
      },
      {
        key: 'steady-growth',
        difficulty: 3,
        question:
          'A payroll system gains about ten percent more users every year. Demand never falls, and the team adds capacity once a year and never removes any. Which term describes the ability this system needs?',
        correct: 'Scalability',
        wrong: ['Elasticity', 'Fault tolerance', 'Agility'],
        why: 'Scalability is the ability of a system to grow to handle more demand. Elasticity goes further: it also releases capacity when demand drops, usually automatically, and this system never needs that. Fault tolerance is about continuing to work when a component fails, and agility is about how quickly an organization can build and try things. An elastic system is scalable, but a scalable system does not have to be elastic.',
      },
      {
        key: 'peak-purchase',
        question:
          'A retailer owns enough servers for its busiest week of the year, so most of them sit idle for the other fifty-one weeks. How does elasticity in the cloud change this?',
        correct:
          'Capacity is added for the busy week and released afterward, so it is paid for only then',
        wrong: [
          'AWS guarantees that the application cannot fail at any time during the busy week',
          'The retailer gets a lower price per server by committing to the peak for a full year',
          'The servers are moved closer to the retailer’s customers during the busy week',
        ],
        why: 'With elastic capacity the retailer runs a small fleet most of the year, grows it for the busy week and shrinks it again, paying for the extra servers only while they exist. Elasticity is not a guarantee against failure (that is a matter of availability design), it is the opposite of committing to peak capacity for a year, and it has nothing to do with where the servers are located.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-benefits-availability',
    2,
    'Both terms are about failures. One accepts a short interruption while the system recovers; the other accepts none.',
    [
      {
        key: 'two-zones',
        question:
          'A booking site runs on servers in two separate Availability Zones. When one zone loses power, the servers in the other zone keep answering requests, and users notice at most a brief slowdown. Which cloud benefit does this design provide?',
        correct: 'High availability',
        wrong: ['Elasticity', 'Agility', 'Economies of scale'],
        why: 'High availability means the system stays usable, with little or no downtime, when a part of it fails; running in more than one Availability Zone is the standard way to get it on AWS. Elasticity is about matching capacity to demand, agility about the speed of building and changing things, and economies of scale about the lower prices a very large provider can offer. None of those three is about surviving a failure.',
      },
      {
        key: 'no-interruption',
        difficulty: 3,
        question:
          'A system that controls railway signals must keep operating with no interruption at all when any single component fails. The owner accepts the cost of fully duplicated components that run at the same time. Which design goal does this describe?',
        correct: 'Fault tolerance',
        wrong: ['High availability', 'Elasticity', 'Scalability'],
        why: 'Fault tolerance is the ability to keep operating without interruption when a component fails, which takes redundant components that are already running and therefore costs more. High availability aims for minimal downtime and normally allows a short recovery, which this system cannot accept. Elasticity and scalability describe how capacity responds to demand, not how a system behaves when part of it breaks.',
      },
      {
        key: 'compare',
        difficulty: 3,
        question: 'Which statement correctly compares high availability with fault tolerance?',
        correct:
          'High availability limits downtime through fast recovery; fault tolerance continues with no interruption',
        wrong: [
          'High availability continues with no interruption; fault tolerance limits downtime through fast recovery',
          'High availability is about failures; fault tolerance is about handling a rise in demand',
          'High availability applies to a single Region; fault tolerance needs two or more Regions',
        ],
        why: 'A highly available system is designed so that failures cause little downtime: something takes over or is replaced quickly. A fault-tolerant system has enough active redundancy that a component failure causes no interruption at all, which is a stricter and more expensive goal. Handling a rise in demand is scalability or elasticity, and neither term is defined by the number of Regions used.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-benefits-agility',
    2,
    'This benefit is about the organization, not the application: how long does it take to go from an idea to something running?',
    [
      {
        key: 'ten-weeks',
        question:
          'Developers at a bank used to wait ten weeks for a test server to be ordered and installed. On AWS they create one in minutes, so they now try several new ideas each month instead of one or two a year. Which cloud benefit does this show?',
        correct: 'Agility',
        wrong: ['High availability', 'Fault tolerance', 'Global reach'],
        why: 'Agility is the ability to move quickly: because resources are available in minutes, experiments cost little time and money, and the organization can try, learn and change direction faster. High availability and fault tolerance describe how a running system copes with failure. Global reach is about deploying near users around the world. The story here is only about how fast the developers can start work.',
      },
      {
        key: 'clearest-example',
        difficulty: 3,
        question: 'Which outcome is the clearest example of agility as a benefit of the cloud?',
        correct:
          'A team tries a new idea on real infrastructure in an afternoon and deletes it when it fails',
        wrong: [
          'An application keeps serving its users when one data center has a power outage',
          'A website adds servers automatically when the number of visitors triples',
          'A company pays a lower hourly price because AWS buys hardware in bulk',
        ],
        why: 'Agility is speed of experimentation and change: an idea can be tested the same day and thrown away at almost no cost. Surviving a data center outage is high availability. Adding servers as visitors increase is elasticity. Lower prices from bulk purchasing are economies of scale. All four are real benefits, but only the first is about how quickly the organization can try something new.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-benefits-global',
    2,
    'The AWS infrastructure is already built around the world. What does that save a customer who needs to be somewhere new?',
    [
      {
        key: 'distant-players',
        question:
          'A game studio in Canada hears from players in Japan that the game responds slowly. The same afternoon, the studio deploys a copy of its servers in an AWS Region near those players. Which benefit of the AWS global infrastructure does this show?',
        correct: 'Global reach: deploying close to distant users lowers the delay they experience',
        wrong: [
          'Fault tolerance: a second copy guarantees that the game is never interrupted',
          'Economies of scale: running in two Regions lowers the price of each server',
          'Elasticity: the servers in Japan are removed whenever the players log off',
        ],
        why: 'Network delay (latency) grows with distance, so serving users from a Region near them makes the application feel faster. The global infrastructure lets a customer do that without building anything. A second deployment does not by itself guarantee uninterrupted service, prices do not fall because two Regions are used, and nothing in the scenario adds or removes capacity as demand changes.',
      },
      {
        key: 'why-fast',
        question:
          'A company wants to start serving customers on another continent next week. Opening its own data center there would take more than a year. What makes the expansion fast on AWS?',
        correct: 'The Regions already exist, so the company only launches resources in one',
        wrong: [
          'AWS builds a new data center for each customer that asks for one',
          'AWS ships preconfigured servers to the company’s new local office',
          'AWS relocates the company’s existing servers to the new continent',
        ],
        why: 'Speed of deployment comes from infrastructure that is already in place: AWS has built and operates Regions around the world, and a customer can launch resources in any of them it has enabled within minutes. AWS does not build a data center per customer, does not need to send hardware to an office for this, and does not physically move a customer’s servers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-benefits-capacity',
    3,
    'On premises, capacity has to be chosen before demand is known. What can be postponed in the cloud?',
    [
      {
        key: 'unknown-demand',
        question:
          'Before a product launch, a company cannot tell whether its new application will attract five hundred users or five hundred thousand. How does the cloud remove the need to guess?',
        correct: 'It can start small and add or remove capacity as real demand becomes known',
        wrong: [
          'AWS forecasts the demand and bills a fixed amount based on its forecast',
          'It can reserve the largest size, and AWS refunds whatever goes unused',
          'Capacity is locked at the launch size, which keeps the cost predictable',
        ],
        why: 'In the cloud, capacity is a setting that can change in minutes, so a company can launch with a little and follow actual demand up or down. That avoids both failure modes of guessing: paying for idle hardware, or running out. AWS does not forecast a customer’s demand and bill on it, does not refund unused capacity that a customer chose to run, and does not lock capacity at launch.',
      },
      {
        key: 'two-benefits',
        difficulty: 4,
        question:
          'A news site normally needs twenty servers. On election nights it needs ten times as many for about six hours. It must also stay online if one data center fails. Which pair of cloud benefits meets these two needs?',
        correct:
          'Elasticity for the election-night peaks, and high availability from using several Availability Zones',
        wrong: [
          'Agility for the election-night peaks, and economies of scale for the failure of a data center',
          'Global reach for the election-night peaks, and elasticity for the failure of a data center',
          'High availability for the election-night peaks, and agility for the failure of a data center',
        ],
        why: 'A short peak that comes and goes is an elasticity problem: add servers for six hours, then release them. Staying online through a data center failure is a high availability problem, solved by spreading the servers over more than one Availability Zone. Agility is about speed of change, economies of scale about price, and global reach about distance to users; none of them answers either requirement.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-cloud-benefits-value',
    2,
    'Separate what the cloud changes (speed, payment model, facilities) from what stays the customer’s job (design, security of its own data, its own code).',
    [
      {
        key: 'versus-on-premises',
        question:
          'Which of the following are benefits of the AWS Cloud compared with running your own data center?',
        right: [
          'Capacity can be added or removed in minutes as demand changes',
          'Large up-front hardware purchases give way to paying for what is used',
        ],
        wrong: [
          'The customer no longer has any responsibility for securing its data',
          'Applications never experience downtime, however they are designed',
          'The cost is the same every month, however much capacity is used',
        ],
        why: 'Two core parts of the value proposition are elasticity (capacity in minutes, in both directions) and trading up-front purchases for pay-as-you-go spending. Security remains a shared job: the customer always protects its own data and access. Availability has to be designed, for example by using several Availability Zones; it is not automatic. And cloud spending varies with usage, which is the point of pay-as-you-go.',
      },
      {
        key: 'realistic-expectations',
        difficulty: 3,
        question:
          'A company is planning its first move to AWS. Which of these expectations are realistic?',
        right: [
          'New environments can be created in minutes instead of after a hardware order',
          'It can stop maintaining data center facilities for the systems it migrates',
          'It can deploy in several parts of the world without building facilities there',
        ],
        wrong: [
          'Every application becomes highly available with no change to its design',
          'The monthly bill can never be higher than the old data center budget',
          'AWS takes over writing and patching the company’s application code',
        ],
        why: 'Speed of deployment, no facilities to run, and global reach are real benefits. The other three are common misunderstandings. High availability comes from how an application is deployed, such as across Availability Zones. A pay-as-you-go bill follows usage and can grow if resources are left running or oversized. The customer keeps full responsibility for its own application code.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-cloud-benefits-terms',
    3,
    'Match each statement to a term first (elasticity, availability, reach, scale), then keep only the ones that fit the term asked about.',
    [
      {
        key: 'elasticity',
        question: 'Which statements describe elasticity as a benefit of the cloud?',
        right: [
          'Resources are released automatically when demand falls',
          'Capacity follows demand up and down with no hardware purchase',
        ],
        wrong: [
          'The system keeps working when a data center has an outage',
          'Users far away get fast responses from a location near them',
          'Bulk purchasing by the provider lowers the price per unit',
        ],
        why: 'Elasticity is about capacity tracking demand in both directions: acquired when needed, released when not. Continuing to work through a data center outage is high availability, fast responses for distant users come from global reach, and lower unit prices from bulk purchasing are economies of scale. The release of resources is what separates elasticity from plain scalability.',
      },
      {
        key: 'availability',
        question: 'Which design choices increase the availability of an application on AWS?',
        right: [
          'Running the application in more than one Availability Zone',
          'Automatically replacing a server that stops responding',
        ],
        wrong: [
          'Moving the whole application onto one larger server',
          'Choosing the AWS Region that has the lowest prices',
          'Stopping the test servers every night to save money',
        ],
        why: 'Availability comes from removing single points of failure and recovering quickly: several Availability Zones mean one failure does not take everything down, and automatic replacement shortens recovery. One larger server is still a single point of failure. Picking a Region by price is a cost decision, and stopping test servers at night saves money but does nothing for the production application’s uptime.',
      },
    ],
  ),
];

const wellArchitected: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-well-architected-purpose',
    1,
    'The Framework is guidance for people to apply. It does not change, certify or price anything by itself.',
    [
      {
        key: 'what-it-is',
        question: 'Which statement correctly describes the AWS Well-Architected Framework?',
        correct: 'Best practices and questions for evaluating a workload against six pillars',
        wrong: [
          'A managed service that rebuilds workloads to follow AWS best practices',
          'A compliance certificate that AWS awards to audited customer workloads',
          'A pricing program that lowers the cost of workloads that pass a review',
        ],
        why: 'The Framework is a body of guidance: design principles, best practices and questions, organized into six pillars, that teams use to judge their architecture and find improvements. It does not rebuild anything, it is explicitly not an audit or a certification, and it has no effect on prices. Applying its recommendations is the customer’s decision and the customer’s work.',
      },
      {
        key: 'pillar-list',
        question: 'Which list contains only pillars of the AWS Well-Architected Framework?',
        correct: 'Security, reliability, sustainability',
        wrong: [
          'Security, scalability, sustainability',
          'Reliability, elasticity, cost optimization',
          'Operational excellence, agility, governance',
        ],
        why: 'The six pillars are operational excellence, security, reliability, performance efficiency, cost optimization and sustainability. Scalability, elasticity and agility are properties or benefits of cloud systems, not pillars, and governance is a perspective of the AWS Cloud Adoption Framework, a different framework. Only the first list is made up entirely of pillars.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-well-architected-protect',
    2,
    'Ask what the practice protects against: misuse of data, a failure, or a system that works but responds too slowly.',
    [
      {
        key: 'backups',
        question:
          'After an outage, a team starts backing up its data automatically and practices restoring it every month to prove that recovery works. Which pillar of the Well-Architected Framework do these practices belong to?',
        correct: PILLARS.rel,
        wrong: [PILLARS.sec, PILLARS.perf, PILLARS.cost],
        why: 'Reliability is about a workload performing its function correctly and consistently, including recovering from failure: backing up data and testing recovery procedures are two of its core practices. Security protects data and systems from unauthorized use, performance efficiency is about using resources efficiently to meet requirements, and cost optimization is about delivering value at the lowest appropriate price.',
      },
      {
        key: 'least-privilege',
        question:
          'A company gives every person and application only the permissions it needs, and encrypts its data both when stored and when sent over the network. Which pillar do these practices belong to?',
        correct: PILLARS.sec,
        wrong: [PILLARS.rel, PILLARS.ops, PILLARS.cost],
        why: 'A strong identity foundation with least privilege, and protecting data in transit and at rest, are design principles of the security pillar. Reliability deals with failures and recovery, operational excellence with how workloads are run and improved, and cost optimization with spending. Encryption and permissions protect information; they do not make a system recover faster or cost less.',
      },
      {
        key: 'caching',
        question:
          'A team picks its database type from the way the data is read, adds a cache in front of it, and compares several instance types by measurement before choosing one. Which pillar do these practices belong to?',
        correct: PILLARS.perf,
        wrong: [PILLARS.rel, PILLARS.sec, PILLARS.ops],
        why: 'Performance efficiency is about selecting the right resource types and configurations for the job and keeping that efficiency as needs change: matching data stores to access patterns, caching and experimenting with options are its typical practices. Nothing here deals with failure (reliability), with protecting data (security) or with the processes for running the workload (operational excellence).',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-well-architected-run',
    2,
    'Ask what the team is trying to improve: the way it works, what it spends, or its environmental impact.',
    [
      {
        key: 'small-changes',
        question:
          'A team defines its deployments as code, releases small changes that are easy to undo, and holds a review after every incident to improve its procedures. Which pillar do these practices belong to?',
        correct: PILLARS.ops,
        wrong: [PILLARS.perf, PILLARS.cost, PILLARS.sus],
        why: 'Operational excellence covers how a team runs, observes and continuously improves its workload: automating operations, making frequent, small, reversible changes and learning from operational events are among its design principles. Performance efficiency, cost optimization and sustainability each concern the resources a workload uses, not the working practices of the team that runs it.',
      },
      {
        key: 'team-spend',
        question:
          'A company tags every resource with the team that owns it so that each team can see what it spends, and it picks a pricing model for each workload from the way the workload is used. Which pillar do these practices belong to?',
        correct: PILLARS.cost,
        wrong: [PILLARS.ops, PILLARS.rel, PILLARS.sec],
        why: 'Cost optimization is about delivering business value at the lowest appropriate price: attributing spending to its owners and matching pricing models to usage are central practices of that pillar. Operational excellence is about running and improving workloads, reliability about failures, and security about protecting data and systems. Tags may help operations too, but the goal stated here is visibility of spending.',
      },
      {
        key: 'energy',
        question:
          'A team measures the resources its workload uses for each customer order, sets a goal to lower that figure every year to reduce energy consumption, and deletes stored data that no longer has a business purpose. Which pillar is the team applying?',
        correct: PILLARS.sus,
        wrong: [PILLARS.rel, PILLARS.sec, PILLARS.ops],
        why: 'Sustainability is about reducing the environmental impact of a workload, mainly its energy use: understanding the impact per unit of work, setting goals, raising utilization and minimizing stored data are its design principles. Reliability, security and operational excellence do not have the reduction of energy consumption as their goal, which is what the team states here.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-well-architected-close-pillars',
    3,
    'Decide first what is actually wrong or what actually improved: did something fail, is something slow, or is something wasted?',
    [
      {
        key: 'slow-not-broken',
        question:
          'An application returns correct results and has never failed, but every page takes nine seconds to load, even when traffic is normal. Which pillar’s practices address this problem most directly?',
        correct: PILLARS.perf,
        wrong: [PILLARS.rel, PILLARS.sec, PILLARS.sus],
        why: 'The workload does what it should and does not fail, so this is not a reliability problem. It uses its resources poorly for the response time required, which is the subject of performance efficiency: choosing suitable compute, data stores and network options and measuring the result. Security and sustainability do not address response time.',
      },
      {
        key: 'single-server',
        question:
          'A workload runs on one server in one Availability Zone. It is fast, but whenever the hardware fails the application is down for hours. Which pillar’s practices address this problem most directly?',
        correct: PILLARS.rel,
        wrong: [PILLARS.perf, PILLARS.cost, PILLARS.sec],
        why: 'Hours of downtime after a hardware failure is a reliability problem: the pillar covers withstanding component failures, isolating faults and recovering automatically, for example by using several smaller servers in more than one Availability Zone. The workload is already fast, so performance efficiency is not the gap, and neither cost nor security practices would shorten the outage.',
      },
      {
        key: 'second-benefit',
        difficulty: 4,
        question:
          'A team replaces oversized instances with smaller ones that match measured usage, and the bill falls. The same change also supports a second pillar. Which one, and why?',
        correct: 'Sustainability, because less idle capacity means less energy for the same work',
        wrong: [
          'Security, because smaller instances expose fewer open network ports',
          'Reliability, because smaller instances fail less often than large ones',
          'Operational excellence, because smaller instances need no monitoring',
        ],
        why: 'Maximizing utilization is a sustainability design principle: hardware that sits mostly idle still draws power, so matching size to need lowers the energy used per unit of work as well as the cost. Instance size does not decide which network ports are open, smaller instances are not less likely to fail, and every workload needs monitoring whatever its size.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-well-architected-principles',
    3,
    'Read the principle as a goal. Is it about how teams work, protecting something, surviving failure, speed, or spending?',
    [
      {
        key: 'reversible',
        question:
          'Which pillar of the Well-Architected Framework has “make frequent, small, reversible changes” as a design principle?',
        correct: PILLARS.ops,
        wrong: [PILLARS.rel, PILLARS.perf, PILLARS.cost],
        why: 'This is an operational excellence principle: small, frequent changes that can be undone limit the damage of a bad release and let a team improve steadily. Reliability has a related but different principle, managing change through automation, which is about how changes are applied and not about their size. Performance efficiency and cost optimization are not about the release process.',
      },
      {
        key: 'people-data',
        question:
          'Which pillar of the Well-Architected Framework has “keep people away from data” as a design principle?',
        correct: PILLARS.sec,
        wrong: [PILLARS.ops, PILLARS.rel, PILLARS.sus],
        why: 'Reducing direct human access to data, by using tools and automation in place of manual handling, lowers the risk of mishandling, modification and human error; it is a security design principle. Operational excellence encourages automation for consistency, but the purpose named here is protecting the data. Reliability and sustainability are not concerned with who touches data.',
      },
      {
        key: 'horizontal',
        question:
          'Which pillar of the Well-Architected Framework has “scale horizontally to increase aggregate workload availability” as a design principle?',
        correct: PILLARS.rel,
        wrong: [PILLARS.perf, PILLARS.cost, PILLARS.ops],
        why: 'The principle replaces one large resource with several small ones so that a single failure affects only part of the workload: its stated purpose is availability, which makes it a reliability principle. Performance efficiency also talks about scaling, but in order to meet performance requirements as demand varies, not to reduce the impact of a failure.',
      },
      {
        key: 'consumption',
        question:
          'Which pillar of the Well-Architected Framework has “adopt a consumption model” as a design principle?',
        correct: PILLARS.cost,
        wrong: [PILLARS.perf, PILLARS.rel, PILLARS.sec],
        why: 'A consumption model means paying only for the resources a workload actually needs and letting usage rise and fall with demand, for example by stopping components that do not have to run all the time. That is a cost optimization principle. The other three pillars may benefit from elastic capacity, but none of them is defined by how spending follows usage.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-well-architected-tool',
    2,
    'Distinguish a guided review of one workload, answered by its team, from automated checks or documents.',
    [
      {
        key: 'guided-review',
        question:
          'A team wants a consistent process for reviewing one of its workloads: answer the Framework’s questions pillar by pillar, record the answers, and save the state of the review to compare with later ones. Which AWS offering is built for this?',
        correct: 'AWS Well-Architected Tool',
        wrong: ['AWS Trusted Advisor', 'AWS Config', 'AWS Artifact'],
        why: 'The AWS Well-Architected Tool guides a team through the Framework’s questions for a workload it defines, records the answers and lets the team save milestones to track progress. Trusted Advisor runs automated checks on an account and does not conduct a question-based workload review. AWS Config records resource configurations, and AWS Artifact provides compliance reports and agreements.',
      },
      {
        key: 'review-output',
        difficulty: 3,
        question:
          'What does a team receive from the AWS Well-Architected Tool after it completes a review?',
        correct: 'A list of high and medium risk issues, with an improvement plan',
        wrong: [
          'A certificate that the workload has passed an official AWS audit',
          'Templates that rebuild the workload to follow every best practice',
          'A forecast of the monthly bill for the workload that was reviewed',
        ],
        why: 'From the answers, the tool identifies where best practices are not followed, classed as high or medium risk issues, and gives an improvement plan with guidance for each. A review is a conversation about design decisions, not an audit, so there is no certificate. The tool does not generate replacement infrastructure, and estimating a bill is the job of the pricing and cost tools.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-well-architected-general',
    2,
    'The Framework gives principles and expects teams to weigh them for their own business; it does not hand out one fixed design.',
    [
      {
        key: 'capacity',
        question:
          'One general design principle of the Framework is to stop guessing your capacity needs. Which practice follows it?',
        correct: 'Scaling capacity automatically according to measured demand',
        wrong: [
          'Buying enough servers for the highest forecast of the next three years',
          'Fixing the number of servers at launch and reviewing it once a year',
          'Keeping a spare data center idle in case the forecast proves wrong',
        ],
        why: 'In the cloud a workload can use as much or as little capacity as it needs and scale automatically, so there is nothing to guess. Buying for a three-year forecast, fixing capacity at launch and keeping an idle spare site are all ways of coping with a guess: each one leads either to paying for unused resources or to running short.',
      },
      {
        key: 'trade-off',
        difficulty: 3,
        question:
          'To save money, a team runs its development environment on a single small instance with no redundancy, while production runs in several Availability Zones. How does the Well-Architected Framework regard this decision?',
        correct: 'As a reasonable trade-off: pillars are weighed according to the business context',
        wrong: [
          'As a violation: every environment must score equally in all six pillars',
          'As out of scope: the Framework has nothing to say about cost decisions',
          'As a failed review: the Well-Architected Tool blocks such deployments',
        ],
        why: 'The Framework expects trade-offs between pillars based on business context: giving up some reliability to lower cost is sensible for a development environment and would be wrong for a critical production system. It does not demand equal scores everywhere, cost optimization is one of its pillars, and the Well-Architected Tool reports risks without blocking or changing any deployment.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-well-architected-pillars',
    2,
    'Recall the six pillar names, then sort each option: pillar, cloud property, or something from another framework.',
    [
      {
        key: 'names',
        question: 'Which of the following are pillars of the AWS Well-Architected Framework?',
        right: [PILLARS.sus, PILLARS.ops],
        wrong: ['Elasticity', 'Governance', 'Agility'],
        why: 'Sustainability and operational excellence are two of the six pillars; the others are security, reliability, performance efficiency and cost optimization. Elasticity and agility are benefits of the cloud that well-architected workloads use, but they are not pillars. Governance is one of the six perspectives of the AWS Cloud Adoption Framework, which deals with an organization’s readiness and not with workload design.',
      },
      {
        key: 'security-practices',
        question: 'Which practices belong to the security pillar?',
        right: [
          'Granting each identity only the permissions it needs',
          'Logging and auditing changes to the environment',
        ],
        wrong: [
          'Choosing an instance type from benchmark results',
          'Deploying across more than one Availability Zone',
          'Stopping non-production servers every evening',
        ],
        why: 'Least privilege (a strong identity foundation) and traceability through logging and auditing are security design principles. Choosing instance types by measurement is performance efficiency, deploying across Availability Zones is reliability, and stopping servers that are not needed is cost optimization (and helps sustainability). Each of those is good practice, but for a different pillar.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-well-architected-principles-mix',
    3,
    'For each option, name the pillar it serves before you look at which pillar the question asks about.',
    [
      {
        key: 'reliability',
        question: 'Which of the following are design principles of the reliability pillar?',
        right: ['Automatically recover from failure', 'Test recovery procedures'],
        wrong: ['Adopt a consumption model', 'Keep people away from data', 'Experiment more often'],
        why: 'Reliability’s design principles include recovering from failure automatically and testing recovery procedures, alongside scaling horizontally, not guessing capacity and managing change through automation. Adopting a consumption model is a cost optimization principle, keeping people away from data is a security principle, and experimenting more often is a performance efficiency principle.',
      },
      {
        key: 'sustainability',
        question: 'Which practices support the sustainability pillar?',
        right: [
          'Deleting stored data that has no business purpose',
          'Raising utilization so that fewer resources sit idle',
          'Adopting more efficient hardware as it becomes available',
        ],
        wrong: [
          'Keeping spare servers running in every Region, just in case',
          'Keeping every log forever in the fastest storage available',
          'Adding a second sign-in method for the administrators',
        ],
        why: 'Sustainability aims to reduce the resources, and so the energy, needed for a unit of work: minimize the data footprint, maximize utilization, and adopt more efficient offerings. Idle spare servers everywhere and keeping all logs forever on fast storage increase resource use without matching need. A second sign-in method is a security measure with no effect on environmental impact.',
      },
      {
        key: 'two-findings',
        difficulty: 4,
        question:
          'A review of a startup’s workload finds that all engineers share one administrator password, and that each release is done by hand from a list of copy-and-paste steps. Which pillars do these two findings fall under?',
        right: [PILLARS.sec, PILLARS.ops],
        wrong: [PILLARS.perf, PILLARS.sus, PILLARS.cost],
        why: 'A shared administrator password breaks the security principles of a strong identity foundation and traceability: nobody can tell who did what, and everyone has full access. Manual, error-prone releases are an operational excellence gap, since that pillar calls for automating operations safely and making small, reversible changes. Neither finding concerns response time, energy use or spending.',
      },
    ],
  ),
];

const migrationCaf: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-migration-caf-purpose',
    1,
    'This framework looks at the whole organization (its people, processes and plans), not at one workload or one server.',
    [
      {
        key: 'what-it-is',
        question: 'What is the AWS Cloud Adoption Framework (AWS CAF)?',
        correct: 'Guidance that helps an organization find and close gaps in its cloud readiness',
        wrong: [
          'A service that copies servers from a data center into an AWS Region',
          'A set of six pillars for reviewing the architecture of one workload',
          'A support plan that assigns a migration engineer to the customer',
        ],
        why: 'AWS CAF is guidance built from AWS experience and best practices: it groups the capabilities an organization needs into six perspectives so that it can see where it is not yet ready for the cloud and plan how to improve. It is not a migration service or a support plan. The six pillars for reviewing a workload belong to the Well-Architected Framework.',
      },
      {
        key: 'outcome',
        difficulty: 2,
        question:
          'Which of the following is a business outcome that the AWS Cloud Adoption Framework aims for?',
        correct: 'Improved environmental, social and governance (ESG) performance',
        wrong: [
          'A guaranteed reduction of spending within the first year',
          'The end of the customer’s responsibility for security',
          'Automatic compliance with the regulations of every country',
        ],
        why: 'AWS CAF names four business outcomes of a cloud transformation: reduced business risk, improved ESG performance, increased revenue and increased operational efficiency. It guarantees nothing about spending in a given year, the customer always keeps part of the security responsibility, and compliance depends on how the customer builds and operates its own systems.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-migration-caf-perspectives',
    2,
    'Look at who is doing the work in the scenario and what they are responsible for: strategy, staff, control, building, protecting or running.',
    [
      {
        key: 'training',
        question:
          'Before a migration, a company’s human resources director plans training so that staff gain cloud skills, and redesigns team structures and roles for the new way of working. Which AWS CAF perspective covers this work?',
        correct: 'People',
        wrong: ['Business', 'Governance', 'Operations'],
        why: 'The people perspective deals with culture, organizational structure, leadership and workforce: building cloud skills and reshaping teams are its capabilities. The business perspective ties cloud investment to business strategy and outcomes, governance orchestrates the initiatives and manages risk and spending, and operations is about delivering the running cloud services at the level the business needs.',
      },
      {
        key: 'spend-and-risk',
        difficulty: 3,
        question:
          'A program office sets up cloud financial management, tracks the risks of the transformation and coordinates the migration projects across departments. Which AWS CAF perspective covers this work?',
        correct: 'Governance',
        wrong: ['Business', 'Operations', 'Platform'],
        why: 'The governance perspective orchestrates cloud initiatives while maximizing benefits and minimizing transformation risk; its capabilities include program and project management, risk management and cloud financial management. The business perspective sets strategy and outcomes but does not run the programs or manage the spending. Operations and platform are about running and building the technical environment.',
      },
      {
        key: 'building',
        question:
          'Architects and engineers design the multi-account cloud environment, the data architecture and the pipelines that deliver application changes. Which AWS CAF perspective covers this work?',
        correct: 'Platform',
        wrong: ['Operations', 'Business', 'People'],
        why: 'The platform perspective is about building a scalable cloud platform, modernizing existing workloads and implementing new solutions; platform and data architecture and continuous integration and delivery are among its capabilities. Operations takes over once things run: monitoring, incidents, changes. Business and people are not technical building work.',
      },
      {
        key: 'running',
        question:
          'A team sets up monitoring, incident handling and patching so that the company’s cloud services are delivered at the level agreed with the business. Which AWS CAF perspective covers this work?',
        correct: 'Operations',
        wrong: ['Platform', 'Governance', 'Security'],
        why: 'The operations perspective makes sure cloud services are delivered at a level that meets business needs; observability, incident and problem management and patch management are among its capabilities. Platform is about designing and building the environment, governance about steering initiatives, risk and spending, and security about confidentiality, integrity and availability of data and workloads.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-migration-caf-phases',
    3,
    'The journey runs from deciding why, through finding what is missing and proving it on a small scale, to rolling it out widely.',
    [
      {
        key: 'gaps',
        question:
          'AWS CAF describes a cloud transformation journey in four phases. In which phase does an organization identify capability gaps across the six perspectives and get its stakeholders to agree on how to close them?',
        correct: 'Align',
        wrong: ['Envision', 'Launch', 'Scale'],
        why: 'The align phase finds capability gaps across the six perspectives and the dependencies between parts of the organization, and builds agreement on a plan to improve readiness. Envision comes before it and links cloud opportunities to business objectives. Launch delivers pilot initiatives in production, and scale expands those pilots to the size the business wants.',
      },
      {
        key: 'pilot',
        question:
          'A company has agreed on its goals and its readiness plan. It now delivers two pilot projects in production to show business value early and to learn before going further. Which phase of the AWS CAF cloud transformation journey is this?',
        correct: 'Launch',
        wrong: ['Envision', 'Align', 'Scale'],
        why: 'The launch phase delivers pilot initiatives in production and demonstrates incremental business value; what is learned from the pilots adjusts the approach. Envision and align come earlier: they set the objectives and identify the gaps. Scale comes afterward, when successful pilots are expanded and the business benefits are sustained across the organization.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-migration-caf-strategy',
    2,
    'Ask how much of the application changes: nothing, the platform under it, its whole design, or the product itself.',
    [
      {
        key: 'lease-ends',
        question:
          'A company must leave its data center in four months, when the lease ends. It decides to move two hundred servers to AWS exactly as they are, with no changes to the applications. Which migration strategy is this?',
        correct: 'Rehost',
        wrong: ['Refactor', 'Repurchase', 'Retire'],
        why: 'Rehost, also called lift and shift, moves an application to the cloud without changing it; it is the usual choice when speed matters most. Refactor redesigns the application to use cloud-native features, which takes far longer. Repurchase replaces the application with a different product, and retire switches it off instead of moving it.',
      },
      {
        key: 'managed-database',
        question:
          'A team moves a MySQL database that it runs on its own server to Amazon RDS for MySQL, so that AWS handles backups and patching. The application code stays the same apart from the database address. Which migration strategy is this?',
        correct: 'Replatform',
        wrong: ['Rehost', 'Refactor', 'Relocate'],
        why: 'Replatform, sometimes called lift, tinker and shift, moves the application and makes a limited optimization on the way, such as switching to a managed database, without redesigning it. Rehost would have kept the self-managed database on a virtual server. Refactor would change the application’s architecture, and relocate moves servers in bulk to a cloud version of the same platform.',
      },
      {
        key: 'cloud-native',
        difficulty: 3,
        question:
          'An online store’s single large application can no longer keep up with demand, and each release takes months. The company decides to redesign it as small independent services that use serverless features while moving it to AWS. Which migration strategy is this?',
        correct: 'Refactor',
        wrong: ['Replatform', 'Rehost', 'Repurchase'],
        why: 'Refactor, or re-architect, changes the application’s design to take full advantage of cloud-native features for agility, performance and scalability. Replatform would make only limited changes and keep the architecture. Rehost changes nothing, and repurchase would replace the application with a product bought from a vendor instead of redesigning the company’s own code.',
      },
      {
        key: 'saas',
        question:
          'A company stops running its self-hosted customer relationship management system and subscribes to a software-as-a-service product that does the same job. Which migration strategy is this?',
        correct: 'Repurchase',
        wrong: ['Replatform', 'Retire', 'Retain'],
        why: 'Repurchase, also called drop and shop, replaces an application with a different product, typically moving from a traditional license to software as a service. Replatform would keep the existing application and change what it runs on. Retire would end the capability altogether with no replacement, and retain would leave the old system where it is.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-migration-caf-strategy-stay',
    2,
    'Not every application has to be migrated as an application. Does this one still deliver value, and can it move at all right now?',
    [
      {
        key: 'unused',
        question:
          'While taking inventory for a migration, a company finds a reporting application that nobody has opened for more than a year. Which migration strategy fits this application?',
        correct: 'Retire',
        wrong: ['Retain', 'Rehost', 'Repurchase'],
        why: 'Retire means decommissioning an application that no longer has business value, which removes its hosting, maintenance and security costs without migrating anything. Retain would keep paying to run it in the data center. Rehosting it would move an unused application to the cloud, and repurchasing would buy a replacement for something nobody uses.',
      },
      {
        key: 'factory',
        question:
          'An application controls machines on a factory floor through special hardware that has no cloud equivalent, and it was upgraded only last quarter. Which migration strategy fits this application for now?',
        correct: 'Retain',
        wrong: ['Retire', 'Relocate', 'Refactor'],
        why: 'Retain keeps an application in its current environment, either permanently or until a later review; physical dependencies on hardware without a cloud equivalent and a recent upgrade are both typical reasons. The application is in use, so retiring it is wrong. Relocate and refactor both move it to the cloud, which the hardware dependency prevents today.',
      },
      {
        key: 'same-platform',
        difficulty: 3,
        question:
          'A company runs hundreds of virtual machines on a virtualization platform in its data center. It transfers them in bulk to a version of the same platform that runs on AWS, buying no new hardware and changing neither the machines nor its operating procedures. Which migration strategy is this?',
        correct: 'Relocate',
        wrong: ['Rehost', 'Replatform', 'Repurchase'],
        why: 'Relocate moves many servers at once from an on-premises platform to a cloud version of the same platform, with no new hardware, no rewriting and no change to existing operations. Rehost also avoids application changes, but it moves each server onto native AWS compute such as Amazon EC2. Replatform adds an optimization, and repurchase swaps the product.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-migration-caf-strategy-compare',
    3,
    'Effort and benefit rise together across the strategies. Which constraint matters most in the scenario: time, or the result?',
    [
      {
        key: 'most-effort',
        question:
          'Which migration strategy usually takes the most effort and cost but gives an application the greatest use of cloud-native features?',
        correct: 'Refactor',
        wrong: ['Rehost', 'Replatform', 'Relocate'],
        why: 'Refactoring redesigns the application during the migration, which makes it the most complex and expensive of the strategies and also the one that gains the most from cloud-native features. Rehost and relocate change nothing in the application and are the quickest. Replatform sits between them: a limited optimization with limited effort.',
      },
      {
        key: 'deadline',
        difficulty: 4,
        question:
          'A company has three months to leave its data center, but in the long run it wants its main applications redesigned to be cloud-native. Which approach fits both the deadline and the goal?',
        correct:
          'Rehost now to meet the deadline, then modernize the applications once they run on AWS',
        wrong: [
          'Refactor every application first, because a rehosted application can never be changed',
          'Retain every application in the data center until each one has been fully redesigned',
          'Repurchase every application, because custom code cannot be made to run on AWS',
        ],
        why: 'Rehosting is the fastest way out of a data center, and applications are easier to optimize or redesign once they already run in the cloud, so migrating first and modernizing afterward is the common approach for large migrations. Rehosted applications can be changed later, retaining everything misses the deadline, and custom code runs on AWS without difficulty.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-migration-caf-services',
    2,
    'Decide what is being moved or produced: whole servers, the data in a database, the structure of a database, or a cost estimate.',
    [
      {
        key: 'database-online',
        question:
          'A company wants to move a large PostgreSQL database from its data center to AWS. The application must stay online during the move, and changes made in the meantime must be copied until the switch. Which AWS service is built for this?',
        correct: DMS,
        wrong: [SCT, MGN, EVALUATOR],
        why: 'AWS DMS migrates the data in databases and other data stores, and it can keep replicating ongoing changes so that source and target stay in sync until the cutover, while the source remains in use. AWS SCT converts schemas and code but does not move the data. AWS Transform MGN rehosts whole servers, and Migration Evaluator produces a business case.',
      },
      {
        key: 'engine-change',
        difficulty: 3,
        question:
          'A team is moving from a commercial database engine to Amazon Aurora PostgreSQL. Before any data is copied, the table definitions, views and stored procedures must be converted into a form that the new engine accepts. Which AWS offering does this conversion?',
        correct: SCT,
        wrong: [MGN, EVALUATOR, ADS],
        why: 'The AWS Schema Conversion Tool converts a database schema and its code objects from one engine to another and reports what it cannot convert automatically. AWS Transform MGN replicates servers as they are and does not change a database engine. Migration Evaluator builds a cost-based business case, and Application Discovery Service gathered data about on-premises servers.',
      },
      {
        key: 'servers-as-is',
        question:
          'A company wants to rehost one hundred and fifty physical and virtual servers on AWS as they are. The servers should be replicated continuously so that the final switch takes only minutes. Which AWS service is built for this?',
        correct: MGN,
        wrong: [DMS, SCT, EVALUATOR],
        why: 'AWS Transform MGN, which AWS previously named AWS Application Migration Service, automates lift-and-shift migration: it continuously replicates source servers at block level and converts them to run on AWS, so cutover windows are short. AWS DMS and AWS SCT work on databases, not on whole servers, and Migration Evaluator estimates costs without migrating anything.',
      },
      {
        key: 'business-case',
        question:
          'Before deciding whether to migrate, a finance director asks for a data-driven business case: what the company’s current on-premises servers would cost to run on AWS, based on how they are actually used. Which AWS offering produces this?',
        correct: EVALUATOR,
        wrong: [DMS, MGN, SCT],
        why: 'Migration Evaluator analyzes an on-premises inventory and its utilization and produces a business case with projected AWS costs, which supports the decision to migrate. The other three do the migration work itself: AWS DMS moves database data, AWS Transform MGN rehosts servers, and AWS SCT converts database schemas. None of them builds a financial case.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-migration-caf-discovery',
    3,
    'Planning comes before moving. Which offering gathers facts about the existing servers, which one tracks progress, and what replaced them?',
    [
      {
        key: 'discovery-role',
        question:
          'A migration plan written in 2024 lists AWS Application Discovery Service as its first step. What was the role of that service in the plan?',
        correct: 'Collecting configuration, usage and dependency data about on-premises servers',
        wrong: [
          'Replicating the disks of servers to AWS and launching them as instances',
          'Converting database schemas and stored code from one engine to another',
          'Estimating a monthly AWS bill from a list of services chosen by hand',
        ],
        why: 'Application Discovery Service gathered information about on-premises servers (their configuration, how heavily they were used and how they depended on each other) to plan a migration. Replicating and launching servers is the job of AWS Transform MGN, converting schemas is the job of AWS SCT, and estimating a bill from chosen services is what AWS Pricing Calculator does.',
      },
      {
        key: 'tracking-role',
        difficulty: 2,
        question:
          'A team that began its migration in 2025 uses AWS Migration Hub. What does Migration Hub give the team?',
        correct: 'One place to track the progress of migrations across several migration tools',
        wrong: [
          'Continuous replication of database changes from the source to the target',
          'A dedicated private network connection from the data center to AWS',
          'Automatic conversion of the application code into serverless functions',
        ],
        why: 'Migration Hub is a central location for tracking the status of application migrations that are carried out with different tools. It does not move anything itself: replicating database changes is AWS DMS, a dedicated network connection is AWS Direct Connect, and no AWS service converts an application into serverless functions automatically.',
      },
      {
        key: 'successor',
        question:
          'In December 2026 a company new to AWS wants a service for discovering its servers, planning migration waves and carrying out the migration. AWS Migration Hub and AWS Application Discovery Service no longer accept new customers. Which service does AWS recommend instead?',
        correct: 'AWS Transform',
        wrong: [DMS, SCT, 'AWS Well-Architected Tool'],
        why: 'AWS closed Migration Hub and Application Discovery Service to new customers in November 2025 and recommends AWS Transform, which covers discovery, migration planning and execution with the help of AI agents. AWS DMS and AWS SCT handle only database migration, and the Well-Architected Tool reviews the architecture of a workload against best practices.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-migration-caf-framework',
    2,
    'Keep the two frameworks apart: one has perspectives and business outcomes for an organization, the other has pillars for a workload.',
    [
      {
        key: 'perspectives',
        question: 'Which of the following are perspectives of the AWS Cloud Adoption Framework?',
        right: ['People', 'Platform'],
        wrong: ['Reliability', 'Sustainability', 'Performance efficiency'],
        why: 'The six AWS CAF perspectives are business, people, governance, platform, security and operations. Reliability, sustainability and performance efficiency are pillars of the Well-Architected Framework, which reviews a workload’s architecture. Security is the one name the two frameworks share; the other names tell them apart.',
      },
      {
        key: 'outcomes',
        question:
          'Which of the following are business outcomes that the AWS Cloud Adoption Framework targets?',
        right: ['Reduced business risk', 'Increased operational efficiency'],
        wrong: [
          'No remaining security duties',
          'A fixed monthly infrastructure cost',
          'Guaranteed regulatory compliance',
        ],
        why: 'AWS CAF names four outcomes: reduced business risk, improved ESG performance, increased revenue and increased operational efficiency. The customer always keeps security duties under the shared responsibility model, cloud costs vary with usage instead of being fixed, and compliance depends on how the customer designs and operates its own systems.',
      },
      {
        key: 'security-capabilities',
        difficulty: 3,
        question:
          'Which capabilities belong to the security perspective of the AWS Cloud Adoption Framework?',
        right: ['Threat detection', 'Identity and access management'],
        wrong: ['Cloud financial management', 'Workforce transformation', 'Patch management'],
        why: 'Threat detection and identity and access management are security perspective capabilities, alongside data protection and incident response. Cloud financial management belongs to the governance perspective and workforce transformation to the people perspective. Patch management is an operations perspective capability, although the security perspective has the related vulnerability management.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-migration-caf-select',
    3,
    'Check each option on its own against what the strategy, service or resource actually does.',
    [
      {
        key: 'no-change',
        question:
          'Which migration strategies move an application to AWS without changing the application or its architecture?',
        right: ['Rehost', 'Relocate'],
        wrong: ['Refactor', 'Repurchase', 'Retire'],
        why: 'Rehost moves an application as it is onto AWS compute, and relocate moves servers in bulk to a cloud version of the platform they already run on; neither changes the application. Refactor redesigns it, repurchase replaces it with another product, and retire does not move it at all: the application is switched off.',
      },
      {
        key: 'dms-facts',
        question: 'Which statements about AWS Database Migration Service (AWS DMS) are true?',
        right: [
          'The source database can stay in use while its data is migrated',
          'It can keep copying ongoing changes until the final switch',
        ],
        wrong: [
          'It converts application servers into Amazon EC2 instances',
          'It can migrate only between two databases of the same engine',
          'It requires the source database to be shut down beforehand',
        ],
        why: 'AWS DMS copies data while the source stays operational and can replicate ongoing changes to keep source and target in sync, which keeps downtime short. It supports migrations between different engines as well as the same engine. Moving whole servers onto Amazon EC2 is the job of AWS Transform MGN, not of a database migration service.',
      },
      {
        key: 'resources',
        difficulty: 2,
        question: 'Which resources help an organization plan and carry out its migration to AWS?',
        right: [
          'AWS Prescriptive Guidance',
          'AWS Partners that specialize in migration',
          'AWS Professional Services',
        ],
        wrong: ['AWS Artifact', 'Amazon Inspector', 'AWS Shield'],
        why: 'AWS Prescriptive Guidance publishes migration strategies, guides and patterns; AWS Partners and AWS Professional Services bring people with migration experience. AWS Artifact provides compliance reports and agreements, Amazon Inspector scans workloads for software vulnerabilities, and AWS Shield protects against denial-of-service attacks. Those three are useful services, but they do not support a migration project.',
      },
    ],
  ),
];

const cloudEconomics: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-cloud-economics-capex-opex',
    1,
    'Ask when the money is spent (before use or during use) and whether the amount changes when usage changes.',
    [
      {
        key: 'trade',
        question:
          'How does paying for compute on demand in the cloud differ from buying servers for a data center?',
        correct: 'An up-front capital expense becomes an operating expense that follows usage',
        wrong: [
          'An operating expense becomes an up-front capital expense spread over years',
          'A variable cost becomes a fixed cost that is the same in every month',
          'The cost of compute disappears and only software licenses are paid for',
        ],
        why: 'Buying servers is a capital expense: money spent up front on assets that are then used for years. On-demand cloud resources are an operating expense paid as they are consumed, so the cost varies with usage. The second and third options state the trade backward, and compute in the cloud is of course still paid for.',
      },
      {
        key: 'usage-zero',
        difficulty: 2,
        question: 'Which of these costs stays the same when usage falls to zero for a month?',
        correct: 'The monthly lease of a data center room',
        wrong: [
          'On-demand compute billed per second of use',
          'Object storage billed per gigabyte stored',
          'Data transfer billed per gigabyte sent out',
        ],
        why: 'A lease is a fixed cost: the same amount is due whether the room is full of busy servers or empty. The other three are variable costs, billed per unit of use, so they shrink as usage shrinks and stop when nothing is running, stored or sent. Replacing fixed costs with variable ones is a central idea of cloud economics.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-economics-tco',
    2,
    'A server’s purchase price is only one line. List everything that has to exist around a server before it does useful work.',
    [
      {
        key: 'missing-lines',
        question:
          'A manager compares the purchase price of one server with a year of an equivalent Amazon EC2 instance and concludes that buying is cheaper. Which on-premises costs does this comparison leave out?',
        correct: 'Power, cooling, floor space, networking, staff time and hardware replacement',
        wrong: [
          'The charges that AWS adds for network traffic inside the company’s data center',
          'The AWS Support plan that a company must also buy for its own servers',
          'The discount that the hardware vendor gives when a server is paid for up front',
        ],
        why: 'A server needs a building, power, cooling, network equipment, people to install, patch and repair it, and a replacement every few years; a fair comparison includes all of these. AWS does not charge for traffic inside a customer’s own data center or require a Support plan for on-premises servers, and a vendor discount would lower the on-premises cost, not add to it.',
      },
      {
        key: 'what-tco-is',
        difficulty: 3,
        question:
          'What is a total cost of ownership (TCO) analysis used for when a company considers moving to the cloud?',
        correct: 'Comparing all direct and indirect costs of each option over the same period',
        wrong: [
          'Comparing the purchase price of hardware with the first monthly AWS bill',
          'Calculating the tax value of servers that the company has already bought',
          'Setting the spending limit that AWS will enforce on the company’s account',
        ],
        why: 'TCO adds up everything it costs to own and run a system over a period, including indirect costs such as facilities and staff, so that on-premises and cloud options are compared on equal terms. Comparing a hardware price with one bill ignores most of the costs, depreciation for tax is an accounting exercise, and AWS does not enforce a spending limit derived from an analysis.',
      },
      {
        key: 'idle-capacity',
        difficulty: 3,
        question:
          'A company’s servers were sized for the busiest day of the year and run at fifteen percent of their capacity on average. Which cost of an on-premises environment does this illustrate?',
        correct: 'Paying all year for capacity that is needed only at the peak',
        wrong: [
          'Paying twice for licenses of the same piece of software',
          'Paying a fee for network traffic between racks of servers',
          'Paying for staff training whenever hardware is replaced',
        ],
        why: 'Hardware has to be bought for peak demand, and it costs the same whether it is busy or idle, so low average utilization means most of the investment sits unused. This over-provisioning is a hidden cost of fixed capacity. The other options name costs that may exist but have nothing to do with servers running far below their capacity.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-economics-licensing',
    2,
    'Start from what the company already owns and how long it needs the software.',
    [
      {
        key: 'owned-licenses',
        question:
          'A company owns database licenses with three years of use left, and the vendor’s terms allow them to be used in the cloud. It is moving the database to Amazon EC2. Which licensing approach avoids paying for the software twice?',
        correct: 'Bring your own license (BYOL), using the licenses it already owns',
        wrong: [
          'License included, with the license fee as part of the hourly price',
          'A second set of licenses bought from the vendor for use on AWS',
          'A Savings Plan, which replaces the licenses with a commitment',
        ],
        why: 'With BYOL the customer uses licenses it has already paid for and pays AWS only for the infrastructure, so the earlier investment is not wasted. License included would add a license charge to every hour although valid licenses exist, and buying a second set does the same. A Savings Plan is a discount for committed compute usage and has nothing to do with software licenses.',
      },
      {
        key: 'short-project',
        question:
          'For a two-month project, a company needs a few Windows Server instances on AWS. It owns no Windows Server licenses and does not want a long-term commitment. Which licensing approach fits?',
        correct: 'License included: the license is part of the price of each instance',
        wrong: [
          'Bring your own license, using the licenses the company holds today',
          'Perpetual licenses bought now and brought to AWS for the project',
          'A Dedicated Host, since software on it needs no license at all',
        ],
        why: 'With a license-included instance, AWS provides the license and its cost is part of the pay-as-you-go price, which suits short or unpredictable needs: when the instances are terminated, the license cost ends. The company has no licenses to bring, perpetual licenses would be a long-term purchase for a two-month need, and a Dedicated Host never removes the need for a license.',
      },
      {
        key: 'per-core',
        difficulty: 3,
        question:
          'A company wants to bring software licenses to AWS that are tied to the physical cores and sockets of a server. Which Amazon EC2 option gives it a physical server whose cores and sockets it can see and license against?',
        correct: 'Dedicated Hosts',
        wrong: ['Spot Instances', 'On-Demand Instances on shared hardware', 'Reserved Instances'],
        why: 'A Dedicated Host is a physical server fully dedicated to one customer, with visibility of its sockets and cores, which is what licenses bound to physical hardware require. Spot, On-Demand and Reserved Instances are ways of paying for instances that normally run on shared hardware, where the customer cannot tie a license to a specific physical server.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-economics-rightsizing',
    2,
    'Rightsizing starts from measurements of what a workload really uses, not from what it was given.',
    [
      {
        key: 'oversized',
        question:
          'Over three months, an instance with sixteen virtual CPUs has used six percent of its CPU on average and never more than twenty percent. Which action is rightsizing?',
        correct: 'Moving the workload to a smaller instance type that matches its measured usage',
        wrong: [
          'Buying a three-year commitment for the instance type that is in use today',
          'Adding a second identical instance in a different Availability Zone',
          'Moving the instance to another Region where the hourly price is lower',
        ],
        why: 'Rightsizing means matching the type and size of a resource to what the workload actually needs, at the lowest cost that still meets its requirements. A commitment to the oversized type locks in the waste. A second instance improves availability and doubles the cost, and changing Region may lower the price but leaves the instance just as oversized.',
      },
      {
        key: 'when',
        difficulty: 3,
        question: 'At which point should a company rightsize the resources it runs on AWS?',
        correct: 'When planning a migration, and regularly afterward as usage changes',
        wrong: [
          'Once, during the migration, because sizes cannot be changed later',
          'Only after buying commitments, so that the discount is not lost',
          'Only when AWS announces a new price for the instance type',
        ],
        why: 'Rightsizing is continuous: size resources from measured on-premises usage when planning the move instead of copying the old hardware sizes, then review regularly because workloads and available instance types change. Sizes can be changed at any time in the cloud. It is best done before buying commitments, so that the commitment covers what is actually needed.',
      },
      {
        key: 'recommendations',
        difficulty: 3,
        question:
          'Which AWS service analyzes how resources such as Amazon EC2 instances have actually been used and recommends better-fitting sizes?',
        correct: 'AWS Compute Optimizer',
        wrong: ['AWS Budgets', 'AWS Pricing Calculator', 'AWS Artifact'],
        why: 'AWS Compute Optimizer studies the utilization history of resources and recommends configurations that would reduce cost or improve performance, which is rightsizing advice. AWS Budgets sends alerts when spending or usage crosses a threshold, AWS Pricing Calculator estimates the cost of an architecture before it is built, and AWS Artifact provides compliance documents.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-economics-automation',
    2,
    'Automation pays off twice: resources run only when needed, and people stop repeating manual work.',
    [
      {
        key: 'office-hours',
        question:
          'A company’s development and test servers are used only during office hours but run all week. Which change uses automation to lower their cost?',
        correct: 'A schedule that stops the servers each evening and starts them each morning',
        wrong: [
          'A weekly email that reminds developers to stop the servers they started',
          'A larger instance type, so that the developers’ work finishes sooner',
          'A yearly meeting to review which development servers are still needed',
        ],
        why: 'A stopped instance does not incur compute charges, so a schedule that runs the servers only in office hours removes most of the weekly cost without relying on anyone’s memory. A reminder email and a yearly meeting are manual processes that people forget or postpone, and a larger instance costs more per hour while the idle nights and weekends remain.',
      },
      {
        key: 'by-hand',
        difficulty: 3,
        question:
          'A team builds each new environment by hand from a long document; it takes two days and often contains mistakes. The team starts creating environments from templates with AWS CloudFormation. Which economic benefit of automation does this bring?',
        correct: 'Environments are created the same way in minutes, with less labor and rework',
        wrong: [
          'AWS charges nothing for resources that are created from a template',
          'Resources created from templates cannot be affected by hardware failures',
          'The team no longer needs to control who has access to the environments',
        ],
        why: 'Automation replaces slow, error-prone manual work with a repeatable process: the same template produces the same environment every time, in minutes, which lowers labor cost and the cost of fixing mistakes. Resources cost the same however they are created, a template does not protect against failures, and access control remains the customer’s responsibility.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-economics-scale',
    2,
    'Think about what happens to the cost of one unit when a provider buys and operates for a very large number of customers.',
    [
      {
        key: 'why-lower',
        question:
          'Why can AWS offer pay-as-you-go prices lower than the cost a single company could reach in its own data center?',
        correct: 'It aggregates the usage of many customers, and that scale lowers its unit costs',
        wrong: [
          'It sells compute at a loss and recovers the money through its Support plans',
          'It uses hardware of lower quality than companies would buy for themselves',
          'It charges all customers a fixed membership fee that subsidizes their usage',
        ],
        why: 'Economies of scale: because the usage of a very large number of customers is combined, AWS buys and operates infrastructure in volumes no single company reaches, which lowers the cost of each unit and is passed on as lower pay-as-you-go prices. The explanation is neither selling at a loss, nor inferior hardware, nor a membership fee, which AWS does not charge.',
      },
      {
        key: 'small-company',
        difficulty: 3,
        question: 'How do economies of scale benefit a ten-person company that uses AWS?',
        correct: 'It pays prices that reflect volumes it could never purchase by itself',
        wrong: [
          'It gets a volume discount because its own usage is very large',
          'It splits each server’s cost with other customers on a shared bill',
          'It pays a lower rate each time another customer leaves AWS',
        ],
        why: 'A small company has no purchasing power with hardware vendors, power suppliers or network carriers, but through AWS it benefits from prices based on AWS’s total volume. Its own usage is small, so the benefit is not a discount for its own size. Customers do not share bills, and prices do not fall when other customers leave.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-economics-fixed-variable',
    3,
    'A variable cost helps most when usage varies. What does the pattern of usage look like in this scenario?',
    [
      {
        key: 'seasonal',
        question:
          'A company that sells holiday decorations earns nearly all of its revenue in November and December. Why does a variable cost model for its infrastructure suit this business?',
        correct:
          'Spending falls in the quiet months with usage instead of staying at the peak level',
        wrong: [
          'Spending is identical in every month, which makes the yearly budget simple',
          'Spending for the whole year is paid in January, before the season starts',
          'Spending stops being affected by the number of customers that visit the site',
        ],
        why: 'With variable costs the company pays a lot only while it uses a lot: infrastructure spending rises in the busy season, when revenue is high, and falls for the rest of the year. Fixed capacity would cost the peak amount every month. Identical monthly spending and payment in advance describe fixed, up-front models, the opposite of what suits a seasonal business.',
      },
      {
        key: 'steady-load',
        difficulty: 4,
        question:
          'A workload runs around the clock at a constant load and will do so for years. A manager says, “The cloud is always cheaper, because its costs are variable.” Which reply is accurate?',
        correct:
          'Not always: with constant usage, savings depend on a full cost comparison and commitment discounts',
        wrong: [
          'Yes: a variable cost is always lower than a fixed cost, whatever the pattern of usage',
          'No: a workload with a constant load cannot be run in the cloud in any useful way',
          'Yes: AWS bills a constant workload only for the hours in which users are active',
        ],
        why: 'Variable pricing saves the most when demand goes up and down. A constant workload uses the same capacity all the time, so whether the cloud costs less depends on comparing the total cost of ownership of both options, and on pricing models that give a discount for a usage commitment. Steady workloads run well in the cloud, and they are billed for every hour that they run.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-cloud-economics-costs',
    2,
    'Sort each item: is it paid whatever the usage, or only for what is used? Is it part of owning infrastructure, or part of building the application?',
    [
      {
        key: 'removed',
        question:
          'Which costs of an on-premises environment does a move to pay-as-you-go cloud services remove or reduce?',
        right: [
          'Buying server hardware before it is needed',
          'Power and cooling for a room full of servers',
        ],
        wrong: [
          'Time spent writing the application’s features',
          'Fees for the company’s internet domain names',
          'Salaries of the people who support end users',
        ],
        why: 'Hardware purchases in advance of need and the facility costs of running servers, such as power and cooling, are costs of owning infrastructure; in the cloud they are part of the provider’s operation and are paid for only through usage. Building features, registering domain names and supporting end users are costs of the business and its application, wherever the servers are.',
      },
      {
        key: 'variable',
        question: 'Which statements about variable costs are true?',
        right: [
          'They rise and fall with the amount that is used',
          'They can fall to almost nothing when a workload is switched off',
        ],
        wrong: [
          'They must be paid before the resources are delivered',
          'They are recorded as assets and depreciated over years',
          'They are the same every month, whatever the demand',
        ],
        why: 'A variable cost changes with consumption: more usage costs more, less usage costs less, and a workload that is switched off costs little or nothing. Paying before delivery and recording assets that are depreciated over years describe capital expenses, and a cost that is the same every month whatever the demand is a fixed cost.',
      },
      {
        key: 'tco-items',
        difficulty: 3,
        question:
          'A company is adding up the total cost of ownership of its on-premises environment. Which items belong in that total?',
        right: [
          'Replacing server hardware every few years',
          'Data center space and its physical security',
          'Staff who install, patch and repair servers',
        ],
        wrong: [
          'Charges for data transferred out of AWS',
          'Fees for an AWS Support plan',
          'Payments for a Savings Plan',
        ],
        why: 'The on-premises total covers everything needed to own and run the infrastructure: hardware and its periodic replacement, the facility with its security, and the people who keep the servers working. Data transfer charges, Support plan fees and Savings Plans are costs of using AWS; they belong on the cloud side of the comparison, not in the on-premises total.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-cloud-economics-actions',
    4,
    'Look for actions that remove waste: capacity nobody uses, hours nobody needs, and software paid for twice.',
    [
      {
        key: 'lower-bill',
        question:
          'A company wants a lower AWS bill without redesigning its applications. Which actions apply rightsizing or automation to reach that goal?',
        right: [
          'Downsizing instances whose measured usage stays low',
          'Stopping non-production resources automatically after hours',
        ],
        wrong: [
          'Keeping the largest instance type everywhere to be safe',
          'Buying new licenses although owned ones could be brought',
          'Running every workload in two Regions regardless of need',
        ],
        why: 'Downsizing instances to their measured needs is rightsizing, and automatically stopping resources outside the hours they are used is automation; both cut waste without touching the application design. The largest instance type everywhere is over-provisioning, buying licenses the company already owns pays twice, and a second Region for everything doubles the infrastructure whether or not the business needs it.',
      },
    ],
  ),
];

/*
 * Harder tiers (difficulty 4 and 5) and the remaining definition items. The
 * hard questions state several constraints; the conditions in the stem decide
 * between the two closest options.
 */

const cloudBenefitsMore: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-cloud-benefits-pay-as-you-go',
    1,
    'Look for the option in which the amount paid depends on how much is used and for how long.',
    [
      {
        key: 'meaning',
        question: 'What does pay-as-you-go pricing mean for a customer of the AWS Cloud?',
        correct: 'Paying only for the resources used, for as long as they are used',
        wrong: [
          'Paying one fixed yearly fee that covers an unlimited amount of usage',
          'Paying for hardware up front and then using it at no further cost',
          'Paying only in the months when the application earns revenue',
        ],
        why: 'Pay-as-you-go means charges follow consumption: a resource costs money while it exists or runs, and the charges stop when it is deleted. A fixed yearly fee and an up-front hardware purchase are the fixed models the cloud replaces. The bill depends on what the customer uses, not on whether the customer’s business earned anything that month.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-cloud-benefits-requirements',
    4,
    'Take the requirements one at a time and discard every option that breaks one of them. Only then compare what is left.',
    [
      {
        key: 'one-country',
        question:
          'An online tutoring company has all of its users in one country, and the law requires their data to stay there. Traffic is eight times higher on weekday evenings than at other times, and the service must stay online if a data center fails. Which approach meets all of these needs?',
        correct:
          'One Region in that country, several Availability Zones, capacity that follows demand',
        wrong: [
          'Two Regions on different continents, each with capacity fixed at the evening peak',
          'One Availability Zone in that country, with capacity that follows demand',
          'One Region in that country, several Availability Zones, capacity fixed at the average',
        ],
        why: 'A Region in the country keeps the data there, several Availability Zones survive the failure of a data center, and elastic capacity covers the evening peak without paying for it all day. A Region on another continent breaks the data requirement. A single Availability Zone is a single point of failure. Capacity fixed at the average is too small every weekday evening.',
      },
      {
        key: 'nightly-job',
        question:
          'An analytics job needs forty servers for three hours every night and none for the rest of the day. The team has shown that the job can grow to forty servers, and a manager concludes: “It is scalable, so the cost is under control.” Which property is still missing, and what happens without it?',
        correct:
          'Elasticity: unless the servers are released after the job, they are paid for all day',
        wrong: [
          'Scalability: without it, the job cannot be given forty servers in the first place',
          'High availability: without it, stopped servers are billed as if they were running',
          'Agility: without it, the job cannot be started at the same time every night',
        ],
        why: 'Scalability only says the job can grow to forty servers, which it already does. The saving comes from elasticity: acquiring the servers for three hours and releasing them afterward, so that twenty-one idle hours are not paid for. High availability concerns failures and has no effect on billing, and agility is about how quickly an organization can try new things.',
      },
      {
        key: 'two-minutes',
        difficulty: 5,
        question:
          'A clinic’s appointment site must be usable again within two minutes of any single failure; a short interruption during that time is acceptable. The clinic wants the lowest-cost design that meets this requirement. Which goal should the design aim for, and why?',
        correct:
          'High availability: a short recovery is allowed, and it costs less than fault tolerance',
        wrong: [
          'Fault tolerance: a design that survives a failure must never show an interruption',
          'Fault tolerance: it is the lower-cost way to be usable again within two minutes',
          'Elasticity: adding servers when demand rises is what restores a failed service',
        ],
        why: 'The requirement allows a brief interruption, which is exactly what high availability provides: quick recovery, for example with servers in two Availability Zones and automatic replacement. Fault tolerance would also meet the requirement, but its fully duplicated, active components cost more, so it is not the lowest-cost design. Elasticity responds to changes in demand, not to failures.',
      },
      {
        key: 'local-customers',
        difficulty: 5,
        question:
          'A retailer whose customers all live in Germany had an outage when its only data center failed. It now wants to survive the failure of a data center, keep response times short for its customers, and do so with the least cost and complexity. Which design is best by those three measures?',
        correct: 'Several Availability Zones in one Region near Germany, close to the customers',
        wrong: [
          'A second copy in a Region in Asia, because only a distant Region survives a failure',
          'One Availability Zone near Germany, with a much larger server that fails less often',
          'Regions on three continents, because global reach is what keeps a local site online',
        ],
        why: 'Availability Zones are physically separate, so spreading the application over several in one nearby Region survives a data center failure and keeps it close to the German customers. A copy in Asia adds cost and complexity and is far from every customer; a distant Region is not needed to survive one data center failing. One larger server remains a single point of failure, and three continents serve nobody the retailer has.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-cloud-benefits-matching',
    4,
    'Check every statement in two steps: is the benefit real, and is it the benefit that answers this particular need?',
    [
      {
        key: 'moved-unchanged',
        question:
          'A company moves its website to AWS without changing anything: one server of a fixed size in one Availability Zone, running all the time. Which benefits does it get even without any design change?',
        right: [
          'It no longer buys or maintains physical server hardware',
          'It can change the size of the server in minutes if it chooses to',
        ],
        wrong: [
          'The site stays online if that Availability Zone has an outage',
          'Capacity follows the number of visitors with no further setup',
          'Visitors on other continents get much shorter response times',
        ],
        why: 'Moving to AWS removes hardware ownership at once, and resources become changeable in minutes. The other three benefits have to be designed: availability needs more than one Availability Zone, elasticity needs capacity that is set up to scale with demand, and short response times for distant visitors need a deployment near them. One fixed server in one zone has none of these.',
      },
      {
        key: 'streaming-launch',
        difficulty: 5,
        question:
          'A streaming startup must launch within a month in countries on two continents. It cannot predict the size of its audience, it has no money for hardware, and every viewer should experience a short delay. Which statements match a requirement to the cloud benefit that meets it?',
        right: [
          'The short delay on both continents is met by global reach: Regions near the viewers',
          'The unpredictable audience is met by elasticity: capacity follows actual demand',
        ],
        wrong: [
          'The one-month deadline is met by economies of scale: bulk buying speeds up delivery',
          'The lack of money for hardware is met by high availability: failures cost nothing',
          'The short delay is met by elasticity: more servers in one Region shorten the distance',
        ],
        why: 'Delay depends on distance, so it is solved by deploying in Regions near the viewers, and an unknown audience is solved by elastic capacity. The deadline is met by speed of deployment, because the infrastructure already exists; economies of scale explain prices, not delivery times. The lack of capital is answered by pay-as-you-go pricing, and adding servers in one Region does not bring them closer to anyone.',
      },
    ],
  ),
];

const wellArchitectedMore: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-well-architected-trade-offs',
    4,
    'The Framework lets business context decide between pillars, with a general exception for two of them. Which pillars are being weighed here?',
    [
      {
        key: 'skip-encryption',
        question:
          'To make pages load a few milliseconds faster, a team proposes to stop encrypting the customer data that travels between its services. How does the Well-Architected Framework regard trading security for performance in this way?',
        correct:
          'Security is generally not traded against other pillars, so the data stays encrypted',
        wrong: [
          'Any pillar may be traded for any other, so performance wins if users notice the delay',
          'Encryption is a reliability practice, so it may be dropped where failures are rare',
          'The trade is acceptable once it has been recorded in the Well-Architected Tool',
        ],
        why: 'The Framework expects trade-offs between pillars according to business context, but it notes that security and operational excellence are generally not traded off against the others. Protecting data in transit is a security design principle, not a reliability practice, and recording a decision in the Well-Architected Tool documents a risk without making it acceptable.',
      },
      {
        key: 'idle-standby',
        difficulty: 5,
        question:
          'A payment system keeps duplicate capacity in a second Availability Zone, and that capacity is mostly idle. The finance team calls it wasteful. The business has stated that an hour of outage costs far more than a year of the duplicate capacity. Which conclusion is consistent with the Well-Architected Framework?',
        correct:
          'Keep it: for a critical workload, reliability can outweigh cost and sustainability',
        wrong: [
          'Remove it: cost optimization takes priority over reliability in every workload',
          'Remove it: idle capacity is a high risk issue whatever the workload is used for',
          'Keep it: the Framework does not allow cost to be weighed against reliability',
        ],
        why: 'Trade-offs between pillars are decided by business context, and for a mission-critical workload the Framework accepts higher cost and sustainability impact in exchange for reliability. No pillar has a fixed priority, and idle capacity is a deliberate choice here, not automatically a high risk. The last option reaches the right decision for the wrong reason: weighing cost against reliability is exactly what the Framework asks for, and in a test environment the answer would differ.',
      },
      {
        key: 'six-small-servers',
        difficulty: 5,
        question:
          'A team replaces one large server with six small ones behind a load balancer. Total capacity, total cost and response times are measured and are the same as before. Which pillar does the change improve, and why?',
        correct:
          'Reliability: one failure now removes a sixth of the capacity instead of all of it',
        wrong: [
          'Performance efficiency: six servers respond faster than one of the same total size',
          'Cost optimization: small servers are billed only while requests are arriving',
          'Operational excellence: six servers need fewer deployments than a single one',
        ],
        why: 'Scaling horizontally to increase the availability of the whole workload is a reliability design principle: several small resources do not share a single point of failure. Performance efficiency is the tempting answer, because it also talks about scaling, but the scenario states that response times did not change. The servers are billed while they run, as before, and six servers do not mean fewer deployments.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-well-architected-in-practice',
    4,
    'Keep in mind what a review is for (finding and weighing risks) and what each pillar’s principles actually claim.',
    [
      {
        key: 'after-review',
        question:
          'A review in the AWS Well-Architected Tool reports three high risk issues and nine medium risk issues for a workload that launches in two months. Which actions fit the intended use of a review?',
        right: [
          'Address the high risk issues first, guided by the improvement plan',
          'Save a milestone, and review again after the changes to compare',
        ],
        wrong: [
          'Treat the result as a failed audit and start the design again',
          'Ask AWS to certify the workload once the issues are closed',
          'Wait for the tool to apply the improvement plan to the resources',
        ],
        why: 'A review exists to find risks and prioritize improvements: high risk issues come first, and a milestone records the state so that a later review shows progress. A review is not an audit and cannot be failed, AWS does not certify workloads through it, and the tool only reports and advises; the team makes every change itself.',
      },
      {
        key: 'managed-queue',
        difficulty: 5,
        question:
          'A team plans to replace a message queue that it runs on its own servers with a managed queue service. It writes down one expected benefit per pillar. Which of these claims are supported by the design principles of the pillar named?',
        right: [
          'Operational excellence: managed services reduce the team’s operational burden',
          'Performance efficiency: managed services reduce the complexity of running technology',
        ],
        wrong: [
          'Security: with a managed service, the customer has no security duties left',
          'Reliability: with a managed service, recovery procedures need no testing',
          'Cost optimization: a managed service always has the lowest price per hour',
        ],
        why: 'Using managed services is a design principle of operational excellence (less operational burden) and of performance efficiency (less complexity in running specialized technology). The customer keeps security duties such as controlling access, and testing recovery remains a reliability principle. Cost optimization also favors managed services, but for the total cost including labor; nothing says the hourly price is always the lowest.',
      },
    ],
  ),
];

const migrationCafMore: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-migration-caf-terms',
    1,
    'The phrase describes picking something up and putting it down somewhere else, as it is.',
    [
      {
        key: 'lift-and-shift',
        question: 'In cloud migration, what does the phrase “lift and shift” mean?',
        correct: 'Moving an application to the cloud without changing it (rehost)',
        wrong: [
          'Replacing an application with a software-as-a-service product',
          'Redesigning an application so that it uses cloud-native features',
          'Switching off an application that the business no longer needs',
        ],
        why: 'Lift and shift is the everyday name for rehosting: the application is moved to the cloud as it is. Replacing it with a software-as-a-service product is repurchase (drop and shop), redesigning it is refactor, and switching it off is retire. The phrase for a move with limited optimization, replatform, is lift, tinker and shift.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-migration-caf-constraints',
    4,
    'Separate what must be true on the deadline from what would be nice later. The strategy has to satisfy the first list.',
    [
      {
        key: 'upkeep-only',
        question:
          'An inventory application works well and keeps up with demand. Its only problem is that the team spends ten hours a week backing up and patching the database server. The budget is small and no new features are wanted. Which migration strategy removes the problem with the least change?',
        correct: 'Replatform',
        wrong: ['Rehost', 'Refactor', 'Repurchase'],
        why: 'Replatforming moves the application and swaps the self-managed database for a managed database service, which takes over backups and patching while the application stays as it is. Rehosting would move the database server unchanged, upkeep included. Refactoring redesigns an application that has no design problem, at high cost, and repurchasing replaces software that works well.',
      },
      {
        key: 'engine-and-uptime',
        question:
          'A company is moving a database from a commercial engine in its data center to Amazon Aurora PostgreSQL. The application must stay online until the moment of the switch. Which combination of AWS offerings fits both the engine change and the uptime requirement?',
        correct: 'AWS SCT to convert the schema, then AWS DMS to copy data and ongoing changes',
        wrong: [
          'AWS Transform MGN to copy the database server, then AWS SCT to switch its engine',
          'AWS SCT alone, because converting the schema also copies the rows of every table',
          'Migration Evaluator to convert the schema, then AWS DMS to copy the stored data',
        ],
        why: 'A change of engine needs the schema and code translated, which AWS SCT does, and staying online needs the data copied while changes keep being replicated, which AWS DMS does. AWS Transform MGN rehosts a server as it is and keeps the old engine. AWS SCT does not replicate ongoing changes, and Migration Evaluator builds a business case; it converts nothing.',
      },
      {
        key: 'six-weeks',
        difficulty: 5,
        question:
          'An order system must leave the data center in six weeks, and the two-person team has no time to test application or database changes before then. The company would also like to stop patching the database itself, but says that this can wait. Which plan meets the deadline with the fewest changes and still reaches the later goal?',
        correct: 'Rehost now, then replatform the database to a managed service after the move',
        wrong: [
          'Replatform now, because a managed database always migrates faster than a server',
          'Refactor now, so that the system never needs a second migration project',
          'Retain the system in the data center until the team has time for testing',
        ],
        why: 'Rehosting changes nothing, so it needs the least testing and meets the six-week deadline; the managed database can follow once the system runs on AWS, which is the order AWS guidance recommends. Replatforming now is close, but it changes the database before a deadline with no time to test, and it is not always faster. Refactoring takes far longer, and retaining the system misses the deadline.',
      },
      {
        key: 'same-tooling',
        difficulty: 5,
        question:
          'A company runs nine hundred virtual machines on a virtualization platform, and its operations team works entirely with that platform’s tools. It must leave its data center in three months, cannot retrain the team this year, and will not change the applications. A version of the same platform is available on AWS. Which strategy fits all of these conditions?',
        correct: 'Relocate: the platform, the machines and the team’s procedures stay the same',
        wrong: [
          'Rehost: each machine becomes an Amazon EC2 instance, operated with the same tools',
          'Replatform: the machines move, and the platform is optimized during the move',
          'Retain: virtual machines on such a platform cannot be transferred to AWS',
        ],
        why: 'Relocate transfers servers in bulk to a cloud version of the platform they already run on, without new hardware and without modifying existing operations, so no retraining is needed. Rehost also leaves the applications alone, but the machines become Amazon EC2 instances that are managed with AWS tooling, not the platform’s. Replatform introduces changes, and retaining the machines misses the deadline.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-migration-caf-planning',
    4,
    'For each option, ask whether it removes a real obstacle or adds work that the situation does not require.',
    [
      {
        key: 'stalled',
        question:
          'A migration has stalled for two reasons: the engineers lack cloud skills, and nobody tracks cloud spending against the budget. Which AWS CAF perspectives contain the capabilities that are missing?',
        right: ['People', 'Governance'],
        wrong: ['Platform', 'Operations', 'Business'],
        why: 'Building cloud skills is a people perspective capability, and cloud financial management belongs to the governance perspective. Business is the tempting wrong answer for spending, but that perspective decides what the investment should achieve, not how spending is tracked. Platform and operations cover building and running the technical environment, which is not where these two gaps lie.',
      },
      {
        key: 'four-months',
        difficulty: 5,
        question:
          'A company has four months to move three hundred applications out of its data center. Which decisions are consistent with AWS guidance for large migrations?',
        right: [
          'Retire the applications that the inventory shows nobody uses',
          'Rehost most applications now and modernize chosen ones later',
        ],
        wrong: [
          'Refactor each application during the move, to migrate it only once',
          'Rehost the unused applications too, to keep the inventory complete',
          'Retain every application whose code the team would like to improve',
        ],
        why: 'For large migrations AWS guidance favors the simpler strategies (rehost, relocate, replatform and retire) and recommends modernizing after the move. Retiring unused applications shrinks the work. Refactoring during the move is the slowest strategy and puts the deadline at risk, moving unused applications wastes effort and money, and a wish to improve code is not a reason to leave an application behind in a data center that is closing.',
      },
    ],
  ),
];

const cloudEconomicsMore: readonly QuestionSource[] = [
  ...scenarioFamily('awsf-cloud-economics-terms', 1, 'The name says who supplies the license.', [
    {
      key: 'byol',
      question: 'What does bring your own license (BYOL) mean when software runs on AWS?',
      correct: 'Using software licenses that the company already owns on AWS infrastructure',
      wrong: [
        'Paying for the license as part of the hourly price of the resource',
        'Receiving licenses from AWS at no charge for the first year of use',
        'Selling licenses that the company no longer needs to other customers',
      ],
      why: 'With BYOL a company uses licenses it has already bought, where the vendor’s terms permit, and pays AWS only for the infrastructure. A license charged within the hourly price is the license-included model, the alternative to BYOL. AWS does not hand out licenses at no charge for a year, and BYOL has nothing to do with reselling licenses.',
    },
  ]),
  ...scenarioFamily(
    'awsf-cloud-economics-decisions',
    4,
    'A price per hour is one input. Which other costs or conditions does the scenario state, and which option respects all of them?',
    [
      {
        key: 'managed-database',
        question:
          'A managed database costs about thirty percent more per hour than a virtual server of the same size on which a team would install and run the database itself. The team spends fifteen hours a month on backups and patching. What must a total cost of ownership comparison of the two options include?',
        correct: 'The staff time for backups and patching, which the managed service takes over',
        wrong: [
          'Only the two hourly prices, because staff are paid whatever they work on',
          'The purchase price of the old servers, which the managed service refunds',
          'Only the license costs, because labor is never part of a total cost',
        ],
        why: 'Total cost of ownership counts indirect costs such as the labor of operating a system. The self-managed option carries fifteen hours of staff time a month that the managed service removes, so comparing hourly prices alone favors the wrong option. Staff time has a cost even if salaries are fixed, because it could go to other work. No service refunds past hardware purchases.',
      },
      {
        key: 'bound-to-cores',
        difficulty: 5,
        question:
          'A company owns database licenses that are paid for until 2029. The licenses are tied to physical processor cores, and the vendor permits cloud use only on hardware dedicated to the company. The company wants the lowest cost without paying for the software twice. Which option fits?',
        correct: 'Bring the licenses to Amazon EC2 Dedicated Hosts',
        wrong: [
          'Bring the licenses to On-Demand Instances on shared hardware',
          'Use license-included instances and leave the owned licenses unused',
          'Use license-included instances on Dedicated Hosts as well',
        ],
        why: 'Bringing the owned licenses avoids paying for the software again, and Dedicated Hosts provide physical servers dedicated to one customer with visible cores, which the license terms require. Bringing the licenses to shared hardware is the tempting option, since it is cheaper, but it breaks the vendor’s terms. Both license-included options pay for the software a second time.',
      },
      {
        key: 'before-committing',
        difficulty: 5,
        question:
          'A company runs sixty instances around the clock at about ten percent average utilization. Twenty of them are test systems that are used only in office hours. It is about to buy a three-year commitment for all sixty at their current sizes to obtain a discount. Which sequence gives the lowest cost over the three years?',
        correct:
          'Rightsize and schedule the test systems first, then commit to what still runs steadily',
        wrong: [
          'Commit to all sixty at their current sizes first, then rightsize under the discount',
          'Rightsize all sixty first, then commit to all sixty, the test systems included',
          'Schedule all sixty to stop every night, and buy no commitment for any of them',
        ],
        why: 'A commitment should cover only what is really needed, so the waste is removed first: smaller sizes for everything, and a schedule for the test systems. What remains running steadily is then worth a commitment. Committing first locks in three years of oversized capacity. Rightsizing and then committing to all sixty is close, but it pays for test systems during nights and weekends. Production cannot simply stop every night.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-cloud-economics-analysis',
    4,
    'Ask of each statement whether it describes costs that follow usage, and whether a comparison treats both sides the same way.',
    [
      {
        key: 'young-company',
        question:
          'A young company has little cash and cannot predict the demand for its product. Which statements explain why the economics of the cloud suit it?',
        right: [
          'It avoids a large purchase before it knows what demand will be',
          'Its infrastructure spending grows only when its usage grows',
        ],
        wrong: [
          'Its monthly cost is fixed, so it is known a year in advance',
          'Its own purchasing volume earns it lower hardware prices',
          'Its software licenses cost nothing once they run on AWS',
        ],
        why: 'Two ideas combine here: no capital expense before demand is known, and a variable cost that rises only with usage, so a slow start is cheap. Cloud costs are not fixed, which is the point. A young company has no purchasing volume of its own; the low prices come from the scale of AWS. Licenses still have to be paid for, brought or included.',
      },
      {
        key: 'fair-comparison',
        difficulty: 5,
        question:
          'An analyst compares three years on premises with three years in the cloud. The on-premises side lists hardware and licenses only. The cloud side copies the sizes of the existing servers, which run at twelve percent utilization on average. Which corrections make the comparison fair?',
        right: [
          'Add facilities, power and staff costs to the on-premises side',
          'Size the cloud resources from measured usage, not from old hardware',
        ],
        wrong: [
          'Remove staff costs from both sides, since people are not infrastructure',
          'Add the on-premises hardware purchase to the cloud side as well',
          'Compare one month in the cloud with the three years on premises',
        ],
        why: 'The on-premises total is understated without facilities, power and staff, and the cloud total is overstated when it copies oversized hardware instead of being rightsized from measurements. Staff time is a real cost on both sides and belongs in a total cost of ownership. Hardware that the cloud option does not buy has no place on the cloud side, and both sides must cover the same period.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const cloudConceptsQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsf-cloud-benefits': [...cloudBenefits, ...cloudBenefitsMore],
  'awsf-well-architected': [...wellArchitected, ...wellArchitectedMore],
  'awsf-migration-caf': [...migrationCaf, ...migrationCafMore],
  'awsf-cloud-economics': [...cloudEconomics, ...cloudEconomicsMore],
};
