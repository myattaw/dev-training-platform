import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const CURRENT = 'AWS services and exam guide CLF-C02 as of December 2026';

export const cloudConceptsLessons: readonly LessonSource[] = [
  {
    skillId: 'awsf-cloud-benefits',
    version: 1,
    versions: CURRENT,
    summary:
      'What cloud computing is, and the benefits that make organizations choose the AWS Cloud: resources on demand, payment by use, elasticity, high availability, agility and a global infrastructure that is already built.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Every application needs computers to run on, disks to keep its data and a network to reach its users. For decades an organization that wanted those things had to buy them. It rented or built a room (a data center), ordered servers, waited weeks for delivery, installed them, connected power, cooling and network, and hired people to keep everything working. Running your own equipment this way is called on-premises computing.',
      },
      {
        kind: 'paragraph',
        text: 'Cloud computing turns this around. A cloud provider such as Amazon Web Services (AWS) builds and operates very large data centers and rents out their capacity as services over the internet. You ask for a server, a database or storage space through a web page or a program, you get it within minutes, and you pay for the time or amount you use. When you no longer need it you delete it, and the charges stop. Two phrases sum this up and are worth remembering exactly:',
      },
      {
        kind: 'list',
        items: [
          'On demand: resources are available when you ask, without ordering hardware or signing a long contract first.',
          'Pay as you go: you pay for what you use, while you use it, instead of paying for equipment up front.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The cloud does not remove all work. You still decide what to run, how much of it, who may access it, and you still write and maintain your own applications. What disappears is the facility work: buying, housing, powering, cooling and replacing physical machines. AWS calls that work undifferentiated heavy lifting, because it is hard, necessary and does nothing to make your product different from a competitor’s.',
      },
      {
        kind: 'paragraph',
        text: 'The reasons organizations move to the cloud are usually grouped as six advantages. They are the value proposition of the AWS Cloud:',
      },
      {
        kind: 'list',
        items: [
          'Trade fixed expense for variable expense: no large purchase before you know what you need; you pay per use.',
          'Benefit from massive economies of scale: AWS buys and operates at a volume no single customer reaches, which lowers prices.',
          'Stop guessing capacity: start with what you need today and change it in minutes, instead of predicting demand years ahead.',
          'Increase speed and agility: new resources are minutes away, so trying an idea is cheap and fast.',
          'Stop spending money running and maintaining data centers: your people work on your product, not on racks and cabling.',
          'Go global in minutes: deploy in other parts of the world without building anything there.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'The AWS global infrastructure is what makes the last point possible. AWS has built groups of data centers in many geographic areas, each called a Region. Inside a Region, the data centers are organized into several Availability Zones, which are physically separate from each other so that a fire, flood or power failure in one does not affect the others. Because all of this already exists, a customer in one country can start running servers on another continent the same day. That gives two benefits: speed of deployment (nothing to build or ship) and global reach (you can place your application near your users, wherever they are, which shortens the network delay they experience).',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Exam questions on this topic describe a situation and ask which benefit it shows. Read for the key fact: capacity following demand is elasticity, surviving a failure is availability, speed of trying things is agility, and nearness to distant users is global reach.',
      },
    ],
    concepts: [
      {
        term: 'Cloud computing',
        text: 'The on-demand delivery of IT resources (compute power, storage, databases, networking and more) over the internet with pay-as-you-go pricing. Renting a fixed set of servers on a multi-year contract is not cloud computing, and neither is running virtual machines on hardware you own: in both cases you cannot get more in minutes or stop paying when you stop using.',
      },
      {
        term: 'Scalability',
        text: 'The ability of a system to grow so that it can handle more work. A scalable application can serve ten times as many users if it is given more or larger resources. Scalability says nothing about shrinking again.',
      },
      {
        term: 'Elasticity',
        text: 'The ability to acquire resources when you need them and release them when you do not, usually automatically. Elasticity is scalability in both directions and on short notice: capacity follows demand up and down, and so does the bill. It is the answer to workloads with peaks, such as a shop on a sale day or a school portal on the first day of term.',
      },
      {
        term: 'High availability',
        text: 'A highly available system stays usable when one of its parts fails, with little or no downtime, because another part takes over or the broken part is replaced quickly. On AWS the usual technique is to run copies of an application in more than one Availability Zone. A short interruption during the takeover is acceptable.',
      },
      {
        term: 'Fault tolerance',
        text: 'A stricter goal than high availability: the system keeps operating with no interruption at all when a component fails. This takes fully redundant components that are already active, so it costs more. Think of an aircraft with two engines that can fly on one: the passengers notice nothing.',
      },
      {
        term: 'Agility',
        text: 'The speed at which an organization can build, test and change things. When a test environment takes minutes instead of weeks, a team can run many experiments, keep the ones that work and delete the rest at almost no cost. Agility is a benefit for the business as a whole, not a technical property of one application.',
      },
      {
        term: 'Global reach and speed of deployment',
        text: 'Benefits of the global infrastructure. Regions and Availability Zones are already built and operated by AWS, so launching in a new geography is a matter of choosing a Region. Users get faster responses from a nearby deployment, because data travels a shorter distance; the delay is called latency. Choose Regions by where the users are and where the data is allowed to be stored. Several Availability Zones inside one Region are enough to survive the loss of a data center, so more Regions are added to reach users elsewhere or to prepare for the loss of a whole Region, not as the first step toward availability.',
      },
    ],
    examples: [
      {
        title: 'Naming the benefit in a situation',
        goal: 'A food delivery company describes four things that changed after it moved to AWS. Match each one to the cloud benefit it shows.',
        code: text(`Situation                                             Benefit
----------------------------------------------------  -----------------
Orders triple at dinner time; servers are added       Elasticity
at 5 pm and removed again at 10 pm.
One Availability Zone has an outage; customers        High availability
can still order from servers in another zone.
The team tests a new loyalty feature on Tuesday       Agility
and removes it on Thursday when few people use it.
The company opens in Brazil and runs servers in       Global reach
the South America Region for local customers.`),
        steps: [
          'Capacity that goes up and comes back down with demand is elasticity. If the servers were only ever added, the word would be scalability.',
          'A failure happened and users could still work: that is high availability. Nothing here says the takeover was invisible, so fault tolerance would claim too much.',
          'Trying something quickly and dropping it cheaply is agility. No failure and no change in demand is involved.',
          'Placing servers near users in another part of the world is global reach, and being able to do it without building a data center is speed of deployment.',
        ],
      },
      {
        title: 'Fixed capacity against elastic capacity',
        goal: 'A cinema chain sells most of its tickets on Friday and Saturday evenings. Compare owning servers for the peak with using elastic capacity. The numbers are invented for the example.',
        code: text(`Demand:  Monday to Thursday      2 servers are enough
         Friday and Saturday    12 servers are needed for 6 hours each evening
         Sunday                  4 servers

On premises:  buy 12 servers.
              They exist all week; most hours, 8 to 10 of them are idle.

In the cloud: run 2 servers all week.
              Add 10 more for 12 hours a week, 2 more on Sunday.
              Pay for each server only while it runs.`),
        steps: [
          'On premises, capacity must cover the highest demand, because hardware cannot be ordered for a Friday evening and returned on Monday.',
          'The peak lasts 12 of the 168 hours in a week, so the extra 10 servers are idle more than 90 percent of the time and still cost the full amount.',
          'With elastic capacity the company pays for the extra servers for those 12 hours only. The benefit grows with the difference between normal and peak demand.',
          'If demand were the same every hour of the week, elasticity would bring little, and the comparison would rest on the other benefits.',
        ],
      },
      {
        title: 'High availability or fault tolerance?',
        goal: 'Decide which goal two systems need, from how much interruption each can accept.',
        code: text(`System A: an internal holiday-request site
  If a server fails, staff can wait a minute and try again.
  Goal: high availability
  Design: servers in two Availability Zones; a failed server is replaced.

System B: a payment authorization service
  A failed component must not interrupt a single transaction.
  Goal: fault tolerance
  Design: every component duplicated and active at the same time.`),
        steps: [
          'Both goals are about failure, so first ask how much interruption is acceptable, not whether failures will happen. They will.',
          'System A tolerates a brief recovery. High availability keeps downtime small at a moderate cost.',
          'System B tolerates none. Fault tolerance needs redundant parts that are already doing the work, which is more expensive, so it is chosen only where the business requires it.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using scalability and elasticity as the same word',
        text: 'Both involve adding capacity, so they blur together. Scalability is the ability to grow. Elasticity adds the ability to shrink again automatically when demand falls. If a description mentions resources being released, or demand that rises and falls, the word is elasticity.',
      },
      {
        title: 'Believing the cloud makes every application highly available',
        text: 'AWS provides the building blocks, such as separate Availability Zones, but an application that runs on one server in one zone is as fragile in the cloud as anywhere else. High availability comes from how you deploy: more than one copy, in more than one zone, with automatic replacement.',
      },
      {
        title: 'Treating high availability and fault tolerance as equal',
        text: 'A highly available system may pause briefly while it recovers. A fault-tolerant system does not pause at all. Fault tolerance is the stronger and more costly promise, so a requirement of zero interruption points to it and a requirement of minimal downtime points to high availability.',
      },
      {
        title: 'Thinking pay-as-you-go always means paying less',
        text: 'Pay-as-you-go means the bill follows usage. That is a saving when you switch off what you do not need, and a surprise when resources are left running or are much larger than necessary. The benefit is the removal of up-front purchases and idle capacity, not an automatic discount.',
      },
      {
        title: 'Calling a rented server room the cloud',
        text: 'Placing your own servers in someone else’s building (colocation) or leasing fixed servers by the year moves the hardware but keeps the old model: capacity is fixed and paid for whether used or not. Without on-demand access and payment by use, it is not cloud computing.',
      },
    ],
    docs: [
      doc(
        'What is cloud computing? (Overview of Amazon Web Services)',
        'https://docs.aws.amazon.com/whitepapers/latest/aws-overview/what-is-cloud-computing.html',
      ),
      doc(
        'Six advantages of cloud computing',
        'https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html',
      ),
      doc(
        'Global infrastructure',
        'https://docs.aws.amazon.com/whitepapers/latest/aws-overview/global-infrastructure.html',
      ),
      doc(
        'Definitions: availability, scalability and elasticity (Well-Architected Framework)',
        'https://docs.aws.amazon.com/wellarchitected/latest/framework/definitions.html',
      ),
    ],
  },
  {
    skillId: 'awsf-well-architected',
    version: 1,
    versions: `${CURRENT}; pillar design principles as in the Framework revision of November 2026`,
    summary:
      'The AWS Well-Architected Framework is a shared way to judge whether a system in the cloud is designed and run well, organized into six pillars with design principles for each.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Getting an application to run in the cloud is easy. Knowing whether it is built well is harder: will it survive a failure, is the data protected, is money being wasted, can the team change it safely? AWS has reviewed a very large number of customer systems, and it wrote down what the good ones have in common. That written guidance is the AWS Well-Architected Framework.',
      },
      {
        kind: 'paragraph',
        text: 'The Framework uses the word workload for the thing being judged: a set of resources and code that together deliver business value, such as an online store or a payroll system. For a workload it offers design principles, best practices and a list of questions. Answering the questions honestly shows where the workload follows best practice and where it carries risk. A review is meant as a constructive conversation about design decisions. It is not an audit, nobody passes or fails, and AWS does not certify the result.',
      },
      {
        kind: 'paragraph',
        text: 'The guidance is divided into six pillars. Each pillar looks at the workload from one angle:',
      },
      {
        kind: 'list',
        items: [
          'Operational excellence: running and monitoring the workload, and continually improving the way the team works.',
          'Security: protecting data, systems and assets.',
          'Reliability: doing the intended job correctly and consistently, and recovering when something fails.',
          'Performance efficiency: using computing resources efficiently to meet requirements, and staying efficient as demand and technology change.',
          'Cost optimization: delivering business value at the lowest price point.',
          'Sustainability: reducing the environmental impact of the workload, especially the energy it consumes.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Besides the pillars, the Framework lists general design principles that apply everywhere in the cloud: stop guessing your capacity needs, test systems at production scale, automate so that experiments are cheap, let architectures evolve instead of fixing them once, base decisions on data, and practice for failures with game days (rehearsals of incidents).',
      },
      {
        kind: 'paragraph',
        text: 'The pillars can pull in different directions. A second copy of everything improves reliability and raises cost. The Framework expects teams to make such trade-offs deliberately, according to business context: a test environment may give up reliability to save money, while a payment system does the reverse. Security and operational excellence are generally not traded away for the others.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'To place a practice in a pillar, ask what it is for. Preventing misuse is security. Surviving failure is reliability. Speed and fit of resources is performance efficiency. Spending is cost optimization. Energy and waste is sustainability. The way the team runs and improves things is operational excellence.',
      },
    ],
    concepts: [
      {
        term: 'Operational excellence',
        text: 'How well a team runs its workload and improves over time. Its design principles: implement observability so that you can see what the workload is doing and act on it; safely automate where possible, treating operations as code; make frequent, small, reversible changes; refine operations procedures often; anticipate failure by rehearsing it; learn from all operational events; and use managed services to reduce the operational burden.',
      },
      {
        term: 'Security',
        text: 'Protecting information and systems. Its design principles: implement a strong identity foundation (least privilege, meaning each person or program gets only the permissions it needs); maintain traceability by logging and auditing actions; apply security at all layers; automate security best practices; protect data in transit and at rest, for example with encryption; keep people away from data by reducing direct manual access; and prepare for security events.',
      },
      {
        term: 'Reliability',
        text: 'The workload does what it should, when it should, including after something breaks. Its design principles: automatically recover from failure; test recovery procedures; scale horizontally (several small resources in place of one large one) to increase the availability of the workload as a whole; stop guessing capacity; and manage change through automation. Backups, multiple Availability Zones and disaster recovery plans belong here.',
      },
      {
        term: 'Performance efficiency',
        text: 'Choosing the right kind and size of resource for the job and keeping that choice current. Its design principles: use managed services to reduce operational complexity; deploy workloads closer to your customers; build scalable architectures; experiment more often; consider mechanical sympathy (pick the technology that fits how the data is used, and cache where it helps); and design for change and variable demand.',
      },
      {
        term: 'Cost optimization',
        text: 'Getting the business result without paying for more than is needed. Its design principles: implement cloud financial management; adopt a consumption model (pay only for what is needed, and stop what is not in use); measure business outcomes relative to costs; use managed services and automation; and implement granular cost allocation, so that every cost can be traced to the team or product that caused it.',
      },
      {
        term: 'Sustainability',
        text: 'The newest pillar, about environmental impact. Its design principles: understand your impact; establish sustainability goals; maximize utilization, because idle hardware still draws power; anticipate and adopt new, more efficient hardware and software offerings; align the computational approach to the complexity of the problem; and minimize the footprint of data and its processing by keeping only data that has a purpose.',
      },
      {
        term: 'AWS Well-Architected Tool',
        text: 'A service in the AWS Management Console that provides a consistent process for a review. A team defines a workload, answers the Framework’s questions pillar by pillar and receives the risks found, classed as high risk issues and medium risk issues, together with an improvement plan. Saving a milestone records the state of the review so that progress can be compared later. Lenses add questions for specific kinds of workload. The tool records and advises; it changes nothing in the workload.',
      },
    ],
    examples: [
      {
        title: 'Sorting review findings by pillar',
        goal: 'A travel agency reviews its booking system and writes down six findings. Assign each finding to the pillar it belongs to.',
        code: text(`Finding                                                  Pillar
-------------------------------------------------------  ----------------------
1. The database has no backup that was ever restored.    Reliability
2. Two former employees can still sign in.               Security
3. Nobody is alerted when bookings start to fail.        Operational excellence
4. Search runs on a server type chosen years ago         Performance efficiency
   and never compared with newer ones.
5. Nobody knows which team causes which costs.           Cost optimization
6. Ten years of search logs are kept, never read.        Sustainability`),
        steps: [
          'Finding 1 is about recovering from failure, and an untested backup is not a recovery plan: reliability.',
          'Finding 2 is about who can access the system: security, specifically the identity foundation.',
          'Finding 3 is about seeing what the workload does and reacting, which is observability: operational excellence.',
          'Finding 4 is about fitting resources to the job, finding 5 about attributing spending, and finding 6 about data kept without purpose. Finding 6 also costs money; many practices help two pillars, and the stated concern decides which one is meant.',
        ],
      },
      {
        title: 'Reliability or performance efficiency?',
        goal: 'Two complaints arrive about the same video service. Decide which pillar each one concerns before choosing a remedy.',
        code: text(`Complaint 1: "On Saturday the service was unreachable for two hours
              after a disk failed."
  Question to ask: did the workload stop doing its job?   Yes.
  Pillar: reliability
  Typical remedy: more than one copy, automatic recovery.

Complaint 2: "Videos always take 15 seconds to start, although
              nothing is broken."
  Question to ask: did the workload stop doing its job?   No, it is slow.
  Pillar: performance efficiency
  Typical remedy: better-suited resources, caching, serving
                  from a location closer to viewers.`),
        steps: [
          'These two pillars are confused more than any others, because users describe both problems as the service being bad.',
          'Reliability is about failure and recovery: whether the workload works at all, and how soon it works again.',
          'Performance efficiency is about a working system that uses resources poorly for the speed required.',
          'Adding servers can help either, for different reasons: against failure, they remove a single point of failure; against slowness, they add capacity.',
        ],
      },
      {
        title: 'One decision, several pillars',
        goal: 'A team proposes to run its reporting job on demand instead of keeping a server on all month. Write out how the decision looks from each pillar it touches.',
        code: text(`Decision: start the reporting server only when a report is requested.

Cost optimization:       pays for about 20 hours a month, not 730.
Sustainability:          no idle server drawing power.
Performance efficiency:  the first report waits 2 minutes for the start.
Operational excellence:  the start and stop must be automated and monitored.

Outcome: accepted, because reports are not urgent.`),
        steps: [
          'Few decisions affect one pillar only. Listing the effects is what a Well-Architected review does.',
          'Two pillars gain, one loses a little, and one gets extra work. The business context (reports are not urgent) settles the trade-off.',
          'For a dashboard that customers watch live, the same proposal would be rejected, with the same analysis.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting the Framework or the tool to fix the workload',
        text: 'The Framework is guidance, and the AWS Well-Architected Tool is a guided questionnaire that reports risks and suggests improvements. Neither changes any resource. Acting on the improvement plan is the team’s work.',
      },
      {
        title: 'Treating a review as an audit',
        text: 'The words review and risk make it sound like an inspection with a pass mark. A Well-Architected review produces a list of risks to weigh and no certificate. Teams are expected to accept some risks on purpose where the business context justifies it.',
      },
      {
        title: 'Mixing up reliability and performance efficiency',
        text: 'Both show up as unhappy users. Ask whether the workload failed (reliability) or worked slowly (performance efficiency). Scaling appears in both pillars: horizontally to survive the loss of one resource, and elastically to keep response times steady under changing load.',
      },
      {
        title: 'Counting cloud benefits or other frameworks’ terms as pillars',
        text: 'Elasticity, scalability and agility are properties and benefits, not pillars. Governance, people, platform and operations are perspectives of the AWS Cloud Adoption Framework. Only security appears in both lists. The six pillars are operational excellence, security, reliability, performance efficiency, cost optimization and sustainability.',
      },
      {
        title: 'Seeing cost optimization and sustainability as one pillar',
        text: 'Removing waste often helps both, which is why they are confused. Their goals differ: cost optimization is about money and who spends it, sustainability about energy and resources consumed per unit of work. A practice described in terms of spending is cost optimization; one described in terms of impact or energy is sustainability.',
      },
    ],
    docs: [
      doc(
        'AWS Well-Architected Framework',
        'https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html',
      ),
      doc(
        'The pillars of the Framework and definitions',
        'https://docs.aws.amazon.com/wellarchitected/latest/framework/definitions.html',
      ),
      doc(
        'Framework design principles',
        'https://docs.aws.amazon.com/wellarchitected/latest/framework/design-principles.html',
      ),
      doc(
        'What is AWS Well-Architected Tool?',
        'https://docs.aws.amazon.com/wellarchitected/latest/userguide/tool.html',
      ),
    ],
  },
  {
    skillId: 'awsf-migration-caf',
    version: 1,
    versions: `${CURRENT}; AWS Migration Hub and AWS Application Discovery Service are closed to new customers and retire on March 31, 2027`,
    summary:
      'How organizations prepare for the cloud with the AWS Cloud Adoption Framework, how they choose a migration strategy for each application, and which AWS services and resources help with the move.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Moving existing systems from a data center to the cloud is called migration. It is rarely only a technical project. Budgets change from purchases to monthly bills, staff need new skills, security rules must be rewritten, and somebody has to decide which of several hundred applications moves first. Organizations that treat migration as a matter of copying servers tend to stall. AWS therefore offers two kinds of help: guidance for getting the organization ready, and strategies and services for moving the applications.',
      },
      {
        kind: 'paragraph',
        text: 'The guidance is the AWS Cloud Adoption Framework (AWS CAF). It describes the capabilities an organization needs in order to succeed in the cloud and groups them into six perspectives, each owned by a different set of people. Working through the perspectives shows where the organization is not ready yet, so that it can plan how to close the gaps. AWS CAF names four business outcomes that a cloud transformation should produce:',
      },
      {
        kind: 'list',
        items: [
          'Reduced business risk, for example through better reliability and security.',
          'Improved environmental, social and governance (ESG) performance.',
          'Increased revenue, from new products and new markets.',
          'Increased operational efficiency, from lower operating costs and higher productivity.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'AWS CAF also describes the journey as four phases that repeat: envision (link cloud opportunities to business objectives), align (find capability gaps across the six perspectives and agree on how to close them), launch (deliver pilot projects in production and show value) and scale (expand what worked across the organization).',
      },
      {
        kind: 'paragraph',
        text: 'For the applications themselves, each one gets a migration strategy. There are seven, all starting with the letter R, so they are known as the 7 Rs. They range from doing nothing to rebuilding completely:',
      },
      {
        kind: 'list',
        items: [
          'Retire: switch the application off, because it no longer has value.',
          'Retain: leave it where it is, for now or for good.',
          'Rehost (lift and shift): move it to AWS without changing it.',
          'Relocate: move many servers at once from an on-premises platform to a cloud version of the same platform, with no change to the servers or to how they are operated.',
          'Repurchase (drop and shop): replace it with a different product, typically software as a service.',
          'Replatform (lift, tinker and shift): move it and make a limited improvement, such as switching to a managed database, without redesigning it.',
          'Refactor (re-architect): redesign it to use cloud-native features.',
        ],
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TD
  A[Application in the inventory] --> B{Still has business value?}
  B -- No --> R1[Retire]
  B -- Yes --> C{Can and should move now?}
  C -- No --> R2[Retain]
  C -- Yes --> D{Replace with a bought product?}
  D -- Yes --> R3[Repurchase]
  D -- No --> E{How much change?}
  E -- None --> R4[Rehost or relocate]
  E -- Limited --> R5[Replatform]
  E -- Redesign --> R6[Refactor]`,
        caption:
          'Choosing among the 7 Rs: an application without value is retired; one that cannot or should not move yet is retained; one that will be replaced by a bought product is repurchased; the others are rehosted or relocated (no change), replatformed (limited change) or refactored (redesign).',
      },
      {
        kind: 'paragraph',
        text: 'Effort and benefit rise together. Rehost and relocate are quickest and gain least from the cloud; refactor is the most complex and costly and gains most. For large migrations AWS guidance recommends moving first with the simpler strategies and modernizing afterward, because an application is easier to improve once it already runs in the cloud.',
      },
    ],
    concepts: [
      {
        term: 'Business, people and governance perspectives',
        text: 'Business makes sure cloud investments serve the organization’s strategy and outcomes; its stakeholders are executives such as the chief executive and chief financial officer. People covers culture, organizational structure, leadership and the workforce, including training in cloud skills. Governance orchestrates the cloud initiatives while maximizing benefits and minimizing risk: program and project management, risk management and cloud financial management belong to it.',
      },
      {
        term: 'Platform, security and operations perspectives',
        text: 'Platform is about building a scalable cloud environment, modernizing existing workloads and delivering new solutions; architects and engineers own it. Security is about the confidentiality, integrity and availability of data and workloads: identity and access management, threat detection, data protection, incident response. Operations makes sure cloud services are delivered at the level the business needs: observability, incident and problem management, change management, patch management.',
      },
      {
        term: 'AWS Database Migration Service (AWS DMS)',
        text: 'Moves the data of databases and other data stores into AWS. The source database stays in operation during the migration, and AWS DMS can keep replicating ongoing changes so that source and target stay in sync until the switch, which keeps downtime short. It works between databases of the same engine and between different engines.',
      },
      {
        term: 'AWS Schema Conversion Tool (AWS SCT)',
        text: 'When a migration changes the database engine, the structure of the database (tables, views, stored procedures) has to be translated before the data can move. AWS SCT is a downloadable application that converts a schema and its code to the target engine and reports what needs manual work. AWS DMS also offers a built-in feature for the same job, DMS Schema Conversion. Remember the division of labor: schema conversion translates the structure, AWS DMS moves the data.',
      },
      {
        term: 'AWS Transform MGN (formerly AWS Application Migration Service)',
        text: 'The rehosting service. It continuously replicates physical, virtual or cloud servers to AWS at block level and converts them to run as Amazon EC2 instances, so the final cutover takes minutes. AWS renamed AWS Application Migration Service to AWS Transform MGN; the exam guide and much older material still use the earlier name, and the abbreviation MGN is common to both.',
      },
      {
        term: 'Migration Evaluator',
        text: 'Builds the business case before a migration. It takes an inventory of on-premises servers with their real utilization and projects what running them on AWS would cost, so that decision makers can compare. It plans and estimates; it moves nothing.',
      },
      {
        term: 'Discovery and tracking: Application Discovery Service, Migration Hub and AWS Transform',
        text: 'AWS Application Discovery Service collects configuration, usage and dependency data about on-premises servers for planning. AWS Migration Hub is a single place to track the progress of migrations across tools. Both stopped accepting new customers in November 2025 and retire on March 31, 2027; existing customers can finish their projects. AWS recommends AWS Transform for new work: a service that uses AI agents for discovery, migration planning, server rehosting and modernization. The exam guide still lists the older names, so learn what each one does.',
      },
      {
        term: 'Resources for the migration journey',
        text: 'AWS Prescriptive Guidance publishes strategies, guides and patterns for migration. AWS Partners with migration experience and AWS Professional Services supply people who have done it before. The AWS Migration Acceleration Program (MAP) offers a methodology, tools, training and investment incentives for larger migrations. Migrations are commonly run in three stages: assess (inventory and business case), mobilize (prepare the organization and the landing environment) and migrate and modernize.',
      },
    ],
    examples: [
      {
        title: 'Choosing a strategy for each application',
        goal: 'A hospital group lists six applications before leaving its data center. Pick one of the 7 Rs for each, from the facts given.',
        code: text(`Application                 Facts                                      Strategy
--------------------------  -----------------------------------------  ----------
Staff rota                  Works well; no time to change it           Rehost
Old fax gateway             No traffic for two years                   Retire
Email server                Vendor sells the same thing as a service   Repurchase
Patient portal              Database upkeep takes too much time;       Replatform
                            code is fine
Appointment booking         Cannot keep up with demand; releases       Refactor
                            take months
Lab analyzer controller     Wired to instruments in the lab            Retain`),
        steps: [
          'Start with the two strategies that move nothing. The fax gateway has no value, so it is retired; the lab controller depends on physical equipment, so it is retained.',
          'The email server is replaced by a product bought as a service: repurchase. The hospital’s own software is not moved.',
          'The staff rota moves unchanged (rehost). The patient portal moves with one limited improvement, a managed database (replatform).',
          'Appointment booking has problems that only a new design solves, which justifies the cost of refactoring. Using refactor for all six would take years.',
        ],
      },
      {
        title: 'Which service for which part of a migration',
        goal: 'A publisher plans to move forty servers and one large database, changing the database engine on the way. Assign a service to each task.',
        code: text(`Task                                               Service
-------------------------------------------------  --------------------------
Estimate what the servers would cost on AWS        Migration Evaluator
Move forty servers unchanged, short cutover        AWS Transform MGN
Translate tables and stored procedures to the      AWS SCT (or DMS Schema
new database engine                                Conversion)
Copy the data and keep it in sync until cutover    AWS DMS
Find guides and patterns for each step             AWS Prescriptive Guidance`),
        steps: [
          'Separate planning from moving. The cost estimate comes first and uses a tool that migrates nothing.',
          'Whole servers moved as they are means rehosting, which is the job of AWS Transform MGN.',
          'A change of database engine needs two steps: translate the structure, then move the data. The two database tools are easy to swap by mistake; schema conversion never copies rows.',
          'AWS DMS keeps replicating changes while the old database stays in use, so the publisher can switch at a quiet moment.',
        ],
      },
      {
        title: 'Placing concerns in AWS CAF perspectives',
        goal: 'At a kickoff meeting, six people raise one concern each. Name the perspective each concern belongs to.',
        code: text(`Concern raised                                           Perspective
-------------------------------------------------------  -----------
"Which new services could we sell once we are there?"    Business
"Our administrators have never used AWS."                People
"Who approves the spending and tracks the risks?"        Governance
"How do we set up accounts, networks and pipelines?"     Platform
"How will we detect an intrusion?"                       Security
"Who is on call, and how do we patch?"                   Operations`),
        steps: [
          'Business, people and governance concerns are about the organization: strategy, staff and control.',
          'Platform, security and operations concerns are about technology: building it, protecting it and running it.',
          'Money questions are a common trap: cloud financial management is a governance capability, while the business perspective asks what the investment should achieve.',
          'Building belongs to platform and running belongs to operations, even when the same engineers do both.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Confusing AWS CAF with the Well-Architected Framework',
        text: 'Both are frameworks with six parts. AWS CAF has perspectives and is about an organization’s readiness to adopt the cloud. The Well-Architected Framework has pillars and is about the design of one workload. Security is the only name they share.',
      },
      {
        title: 'Mixing up rehost, relocate and replatform',
        text: 'All three move an application without a redesign. Rehost moves servers as they are onto AWS compute. Relocate moves them in bulk to a cloud version of the platform they already run on, keeping operations the same. Replatform changes one part for something better, usually a managed service. If anything was optimized, it is replatform.',
      },
      {
        title: 'Expecting AWS DMS to convert a schema, or AWS SCT to move data',
        text: 'The names are similar and the two are used together. AWS SCT translates the database structure and code to another engine. AWS DMS migrates the data and can replicate ongoing changes. A migration that keeps the same engine needs no schema conversion at all.',
      },
      {
        title: 'Assuming every application must be migrated',
        text: 'Retire and retain are full members of the 7 Rs. An inventory usually finds applications that nobody uses, which are cheaper to switch off than to move, and applications that cannot move yet because of hardware, regulations or a recent investment.',
      },
      {
        title: 'Refactoring everything first',
        text: 'Refactoring promises the most, so it is tempting to plan it for every application. It is also the slowest and most expensive strategy. The usual advice for a large migration is to rehost, relocate or replatform first and modernize once the applications run in the cloud.',
      },
    ],
    docs: [
      doc(
        'An Overview of the AWS Cloud Adoption Framework',
        'https://docs.aws.amazon.com/whitepapers/latest/overview-aws-cloud-adoption-framework/welcome.html',
      ),
      doc(
        'AWS CAF perspectives and foundational capabilities',
        'https://docs.aws.amazon.com/whitepapers/latest/overview-aws-cloud-adoption-framework/foundational-capabilities.html',
      ),
      doc(
        'About the migration strategies (AWS Prescriptive Guidance)',
        'https://docs.aws.amazon.com/prescriptive-guidance/latest/large-migration-guide/migration-strategies.html',
      ),
      doc(
        'What is AWS Database Migration Service?',
        'https://docs.aws.amazon.com/dms/latest/userguide/Welcome.html',
      ),
      doc(
        'What is AWS Transform MGN?',
        'https://docs.aws.amazon.com/mgn/latest/ug/what-is-application-migration-service.html',
      ),
      doc(
        'AWS Migration Hub availability change',
        'https://docs.aws.amazon.com/migrationhub/latest/ug/migrationhub-availability-change.html',
      ),
      doc(
        'What is AWS Transform?',
        'https://docs.aws.amazon.com/transform/latest/userguide/what-is-service.html',
      ),
    ],
  },
  {
    skillId: 'awsf-cloud-economics',
    version: 1,
    versions: CURRENT,
    summary:
      'Why computing costs behave differently in the cloud: fixed purchases become variable spending, hidden on-premises costs disappear, and licensing choices, rightsizing, automation and economies of scale decide how much is saved.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'To decide whether the cloud is worth it, a business has to compare money, and the comparison is less obvious than putting a server’s price next to a monthly bill. Cloud economics is the set of ideas that makes the comparison fair. It starts with two pairs of terms from accounting.',
      },
      {
        kind: 'list',
        items: [
          'Capital expense (CapEx): money spent up front on things the business will own and use for years, such as servers and buildings.',
          'Operating expense (OpEx): money spent continuously to run the business, such as electricity or a monthly service bill.',
          'Fixed cost: a cost that stays the same however much is used. A data center lease is due in full even when the servers are idle.',
          'Variable cost: a cost that rises and falls with usage, like a taxi fare that depends on the distance.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'An on-premises environment is mostly capital expense and fixed cost. The hardware is bought before it is used, in a quantity based on a forecast, and it costs the same whether the forecast was right or wrong. The cloud turns this into operating expense and variable cost: nothing is bought, and the bill follows what is actually used. AWS describes this as trading fixed expense for variable expense. It matters most to businesses whose demand changes or cannot be predicted, and to young companies that cannot afford a large purchase.',
      },
      {
        kind: 'paragraph',
        text: 'The second idea is that a server’s price is a small part of what an on-premises server costs. The full amount is the total cost of ownership (TCO): every direct and indirect cost of owning and running a system over a period. For on-premises infrastructure that includes:',
      },
      {
        kind: 'list',
        items: [
          'Hardware: servers, storage and network equipment, and their replacement every few years.',
          'Facilities: floor space, power, cooling and physical security.',
          'Software: operating system and other licenses, and maintenance contracts.',
          'People: staff who install, patch, monitor and repair the equipment.',
          'Idle capacity: hardware bought for the peak that sits unused the rest of the time.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A TCO analysis adds these up for the on-premises option and compares them with the full cost of the cloud option over the same period. Only then is the comparison fair. The remaining ideas in this lesson are the levers that decide how the cloud side comes out: how software is licensed, whether resources are the right size, how much is automated, and the scale at which AWS operates.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Variable cost is not a promise of lower cost. A workload moved to the cloud at its old, oversized dimensions and left running all the time can cost more than before. The savings come from using the levers.',
      },
    ],
    concepts: [
      {
        term: 'Bring your own license (BYOL)',
        text: 'Many organizations have already paid for software licenses. With BYOL they use those licenses on AWS, where the vendor’s terms allow it, and pay AWS only for the infrastructure. This protects the earlier investment. Licenses that are tied to physical processor cores or sockets need hardware reserved for one customer, which Amazon EC2 Dedicated Hosts provide. AWS License Manager helps keep track of licenses so that the terms are not exceeded.',
      },
      {
        term: 'License included',
        text: 'The alternative to BYOL: AWS supplies the license and its cost is part of the pay-as-you-go price of the instance or database. There is nothing to buy or track, and the license cost ends when the resource is deleted. It suits organizations without existing licenses and needs that are short or hard to predict.',
      },
      {
        term: 'Rightsizing',
        text: 'Matching the type and size of each resource to what the workload really needs, at the lowest cost that still meets its requirements. On-premises servers are usually oversized to be safe; copying those sizes into the cloud copies the waste. Rightsizing uses measured utilization, is done when planning a migration and then repeated regularly, and should come before buying long-term pricing commitments (discounts given in return for a promise to keep using a steady amount for one or three years), so that the promise covers only what is really needed. AWS Compute Optimizer analyzes past usage and recommends better-fitting sizes.',
      },
      {
        term: 'Benefits of automation',
        text: 'Automation lowers cost in two ways. Resources run only when needed: capacity is added and removed automatically with demand, and non-production systems are stopped on a schedule. And people stop repeating manual work: environments created from templates, with infrastructure as code tools such as AWS CloudFormation, are built in minutes, identically each time, with fewer costly mistakes.',
      },
      {
        term: 'Economies of scale',
        text: 'The cost of one unit falls when very many units are bought and operated together. AWS combines the usage of a very large number of customers, so it purchases hardware, power and network capacity in volumes no single organization reaches, and passes savings on as lower pay-as-you-go prices. Every customer benefits, including the smallest.',
      },
      {
        term: 'Managed services and total cost',
        text: 'A managed service, such as a managed database, costs more per hour than a bare virtual server of the same size, because AWS does the backups, patching and failure handling. In a TCO comparison that labor is part of the on-premises cost, so the managed service is often the cheaper option overall. Price per hour and total cost are different questions.',
      },
    ],
    examples: [
      {
        title: 'A fair cost comparison for one application',
        goal: 'A furniture maker’s owner compares buying a server with using the cloud for a design application. Complete the comparison over three years. All amounts are invented to show the method.',
        code: text(`Three-year cost, on premises              Three-year cost, cloud
----------------------------------------  ------------------------------
Server purchase                 9,000     Compute, rightsized      7,800
Spare parts and replacement     1,500     Storage and backups      1,400
Power and cooling               2,400     Data transfer              300
Share of server room rent       3,000     Staff time (operating)   1,500
Operating system licenses       1,800
Staff time (install, patch)     6,000
                               ------                             ------
Total                          23,700     Total                   11,000

First comparison made by the owner: 9,000 against 7,800.`),
        steps: [
          'The owner’s first comparison used one line from each side. It made the two options look nearly equal.',
          'Adding the indirect on-premises costs (parts, power, space, licenses and above all staff time) more than doubles that side.',
          'The cloud side also needs every line: storage, data transfer and the staff time that remains. Leaving those out would be the same mistake in reverse.',
          'The result depends on the inputs. The method, comparing complete totals over the same period, is what a TCO analysis is.',
        ],
      },
      {
        title: 'Choosing between BYOL and license included',
        goal: 'Two departments of a university move database servers to AWS. Decide the licensing approach for each from what it already owns and how long it needs the software.',
        code: text(`Department   Owns licenses?            Need               Approach
-----------  ------------------------  -----------------  ----------------
Admissions   Yes, paid for until 2029  Permanent system   BYOL
             (cloud use permitted)
Research     No                        A 10-week study    License included`),
        steps: [
          'Admissions has already paid. Choosing license included would charge for the software a second time in every hourly price, so it brings its licenses.',
          'Before relying on BYOL, the department checks that the vendor’s terms allow cloud use and whether the license is bound to physical cores, which would call for a Dedicated Host.',
          'Research owns nothing and needs the database briefly. License included has no purchase and stops costing when the study ends.',
        ],
      },
      {
        title: 'Rightsizing and a schedule for a test environment',
        goal: 'A test environment was created with the same sizes as production and never switched off. Apply rightsizing and automation, and see what changes. The figures are invented.',
        code: text(`Before
  4 instances, each 8 virtual CPUs, running 168 hours a week
  Measured CPU use: 5 percent on average, 20 percent at most
  Weekly instance-hours: 4 x 168 = 672, at the large size

After rightsizing
  4 instances, each 2 virtual CPUs (still enough for the 20 percent peak)

After adding a schedule (weekdays, 7 am to 7 pm)
  Weekly instance-hours: 4 x 60 = 240, at the small size`),
        steps: [
          'Rightsizing starts from measurements. A peak of 20 percent of 8 virtual CPUs is 1.6 virtual CPUs of work per instance, which an instance with 2 virtual CPUs handles.',
          'Smaller instances cost less for every hour they run. This step changes the price per hour, not the number of hours.',
          'The schedule changes the number of hours: 60 a week in place of 168. Testers work in the daytime on weekdays, so nothing is lost.',
          'The two levers multiply: a lower price per hour for about a third of the hours. Both were applied without changing the application.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Comparing a server’s price with a cloud bill',
        text: 'The purchase price is the most visible on-premises cost and one of the smaller ones. Facilities, power, licenses, replacement and staff are missing from it. A comparison is fair only when it uses the total cost of ownership on both sides for the same period.',
      },
      {
        title: 'Migrating at the old sizes',
        text: 'Hardware is bought large because it cannot grow later. In the cloud a size can be changed whenever needed, so there is no reason to start oversized. Size from measured usage, and review regularly.',
      },
      {
        title: 'Treating rightsizing as a one-time task',
        text: 'Workloads change, and AWS introduces new instance types. A size that fitted last year may be too large or too small now. Rightsizing is a recurring activity, and it comes before long-term commitments so that the commitment covers what is really needed.',
      },
      {
        title: 'Paying for licenses twice, or assuming licenses always transfer',
        text: 'Choosing license-included resources while valid licenses sit unused wastes money. The opposite error is assuming any license may be used in the cloud: that depends on the vendor’s terms, and some licenses require dedicated hardware. Check the terms first.',
      },
      {
        title: 'Thinking economies of scale depend on your own size',
        text: 'The scale is that of AWS, built from all its customers together. A company with three employees pays prices that reflect that combined volume. A customer’s own usage level is a separate matter that some pricing options reward.',
      },
    ],
    docs: [
      doc(
        'Six advantages of cloud computing',
        'https://docs.aws.amazon.com/whitepapers/latest/aws-overview/six-advantages-of-cloud-computing.html',
      ),
      doc(
        'Cost optimization pillar (Well-Architected Framework)',
        'https://docs.aws.amazon.com/wellarchitected/latest/framework/cost-optimization.html',
      ),
      doc(
        'What is AWS Compute Optimizer?',
        'https://docs.aws.amazon.com/compute-optimizer/latest/ug/what-is-compute-optimizer.html',
      ),
      doc(
        'What is AWS License Manager?',
        'https://docs.aws.amazon.com/license-manager/latest/userguide/license-manager.html',
      ),
      doc(
        'Amazon EC2 Dedicated Hosts',
        'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/dedicated-hosts-overview.html',
      ),
    ],
  },
];
