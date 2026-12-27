import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS = 'AWS services and exam guide CLF-C02 as of December 2026';

export const billingSupportLessons: readonly LessonSource[] = [
  {
    skillId: 'awsf-pricing-models',
    version: 1,
    versions: VERSIONS,
    summary:
      'How AWS charges for compute, data transfer and storage, and how to pick the purchasing option that matches a workload instead of paying the default price for everything.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'AWS pricing rests on one idea: you pay for what you use, measured by a meter, with no contract needed to start. For a virtual server on Amazon EC2 (an instance), the meter counts running time. That default is called On-Demand. It is the most flexible way to buy and, per hour, the most expensive one. Every other purchasing option is a trade: you give AWS something it values (a promise to keep paying, permission to interrupt you) and get a lower price, or you pay extra for something you value (your own physical server, guaranteed capacity).',
      },
      {
        kind: 'paragraph',
        text: 'The purchasing options for compute, from the exam guide:',
      },
      {
        kind: 'list',
        items: [
          'On-Demand Instances: pay per second or hour, start and stop whenever you like, no commitment. For short, spiky or unpredictable workloads and for anything new.',
          'Reserved Instances (RIs): commit to a specific instance configuration for 1 or 3 years and get a discount on matching usage. For steady workloads that will not change.',
          'Savings Plans: commit to a steady amount of spending per hour (in dollars) for 1 or 3 years. The discount follows your usage as it changes, which makes them more flexible than RIs.',
          'Spot Instances: use spare EC2 capacity at the largest discount. AWS can take the instance back after a two-minute notice. For work that can be interrupted and restarted.',
          'Dedicated Hosts: a whole physical server for you alone, with its sockets and cores visible. For software licenses tied to physical hardware and for strict placement rules.',
          'Dedicated Instances: instances on hardware that is not shared with other customers, without control of a particular server. For isolation requirements.',
          'On-Demand Capacity Reservations: hold capacity for an instance type in one Availability Zone for as long as you want. No discount and no term; you pay the On-Demand rate whether you use it or not.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'To choose, ask three questions. How long will the workload run? Is its usage steady or unpredictable? Can it be interrupted? Steady and long-lived points to a commitment (RIs or Savings Plans). Interruptible points to Spot. Unknown, short or brand new points to On-Demand. Licensing and compliance needs point to the Dedicated options, and a must-not-fail launch on a given day points to a Capacity Reservation. Real systems mix them: a commitment for the baseline that always runs, On-Demand for peaks, Spot for batch work.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A commitment is billed for every hour of its term, used or not. A Reserved Instance for a server that runs only part of the day can cost more than paying On-Demand for the hours you need.',
      },
      {
        kind: 'paragraph',
        text: 'Compute is not the whole bill. Data transfer is metered by direction and distance: data coming into AWS from the internet is free, while data going out to the internet, to another Region, or to another Availability Zone is charged per gigabyte. Storage is metered by amount and by class: colder classes cost less to store in and more to read from. The rest of this lesson fills in the details.',
      },
      {
        kind: 'paragraph',
        text: 'AWS sums all of this up in three pricing principles. Pay as you go: no upfront cost and no contract, the bill follows usage. Save when you commit: promise usage for one or three years and pay less (Reserved Instances and Savings Plans). Pay less by using more: where a service has volume tiers, the price per unit drops as your usage grows.',
      },
    ],
    concepts: [
      {
        term: 'Reserved Instance offering class: Standard or Convertible',
        text: 'A Standard Reserved Instance gives the bigger discount but its instance family is fixed for the term; if you stop needing it, you can sell it in the Reserved Instance Marketplace. A Convertible Reserved Instance gives a smaller discount and can be exchanged during the term for a Convertible RI with another instance family, operating system or tenancy. Neither can be cancelled. Payment can be All Upfront, Partial Upfront or No Upfront: the more you pay upfront, the lower the total.',
      },
      {
        term: 'Reserved Instance scope: regional or zonal',
        text: 'A regional RI applies its discount to matching usage in any Availability Zone of its Region, but reserves no capacity. A zonal RI is bought for one Availability Zone: the discount applies only there, and in return capacity is reserved in that zone. Choose regional for flexibility and zonal when being able to launch matters.',
      },
      {
        term: 'Instance size flexibility',
        text: 'A regional RI for Linux with default (shared) tenancy is not tied to one size: the discount spreads over any sizes of the same instance family according to their relative size. Each size step doubles: an `xlarge` counts as two `large`, a `large` as two `medium`. So one `xlarge` reservation can cover two `large` instances, or half of a `2xlarge`. Zonal RIs, RIs with dedicated tenancy and RIs for licensed operating systems such as Windows do not have this flexibility.',
      },
      {
        term: 'Savings Plans: Compute and EC2 Instance',
        text: 'A Compute Savings Plan is the most flexible commitment: it discounts EC2 usage whatever the instance family, size, operating system or Region, and also covers AWS Fargate and AWS Lambda. An EC2 Instance Savings Plan is tied to one instance family in one Region (size and operating system may change) and gives a larger discount in return. In both, usage beyond the committed amount is billed at On-Demand rates. Savings Plans apply whatever the tenancy, so they can also lower the cost of Dedicated Instances and Dedicated Hosts.',
      },
      {
        term: 'Discount sharing in AWS Organizations',
        text: 'AWS Organizations groups accounts under one management account, which receives one consolidated bill. For billing, the accounts are treated as one: an RI or Savings Plan discount is applied first in the account that bought it, and any part that account does not use goes to matching usage in the other accounts. The management account can switch sharing off for individual accounts, for example when a team wants to keep the benefit of what it paid for; doing so can raise the organization’s total bill.',
      },
      {
        term: 'Data transfer charges',
        text: 'Transfer into AWS from the internet: free. Transfer out to the internet: charged per gigabyte, with a lower rate per gigabyte as monthly volume grows. Transfer between Regions: charged on leaving the source Region. Transfer between Availability Zones in a Region: charged. Transfer inside one Availability Zone over private IP addresses: free. The further data travels outward, the more it costs.',
      },
      {
        term: 'Storage pricing',
        text: 'Amazon S3 bills for the gigabytes stored per month in each storage class, for requests, for retrievals from the colder classes, and for data transferred out. From S3 Standard through the infrequent-access classes to the S3 Glacier archive classes, the storage price falls while retrieval charges, retrieval time and minimum storage durations rise. An S3 lifecycle rule can move objects to a colder class automatically as they age, so data starts where reading is cheap and ends where keeping is cheap. Amazon EBS volumes are different: you pay for the size you provision, full or empty. Amazon EFS, like S3, bills for what is actually stored.',
      },
    ],
    examples: [
      {
        title: 'Reserve or pay as you go?',
        goal: 'Compare On-Demand with a 1-year reservation for two servers of the same type: a web server that never stops and a test server used on working days only. The prices are invented round numbers for illustration, not AWS prices.',
        code: text(`Illustrative prices (not real AWS prices)
  On-Demand:          $0.50 per hour, billed only while running
  1-year reservation: $0.30 per hour, billed for all 8,760 hours of the year

Web server, runs all year (8,760 hours)
  On-Demand:   8,760 h x $0.50 = $4,380
  Reservation: 8,760 h x $0.30 = $2,628   -> saves $1,752

Test server, 10 hours on 250 working days (2,500 hours)
  On-Demand:   2,500 h x $0.50 = $1,250
  Reservation: 8,760 h x $0.30 = $2,628   -> costs $1,378 more

Break-even: $2,628 / $0.50 = 5,256 hours, which is 60% of the year`),
        steps: [
          'The On-Demand cost depends on the hours the server runs; the reservation cost does not. That is the whole comparison.',
          'For the web server the reservation wins clearly, because every hour that is paid for is also used.',
          'For the test server the reservation pays for 6,260 hours in which nothing runs, so On-Demand is cheaper.',
          'With these numbers, a reservation only pays off for a server that runs more than 60% of the time. The exact point differs with real prices, but the reasoning is the same: commit for the baseline, not for the occasional.',
        ],
      },
      {
        title: 'One reservation, several sizes',
        goal: 'See how a regional Linux Reserved Instance with default tenancy applies across sizes of one instance family.',
        code: text(`Relative sizes within one instance family
  small = 1 unit   medium = 2   large = 4   xlarge = 8   2xlarge = 16

Owned: 1 regional Reserved Instance for a c7g.xlarge (8 units per hour)

Running                         Units   Covered by the reservation
  2 x c7g.large                 8       both, in full
  4 x c7g.medium                8       all four, in full
  1 x c7g.2xlarge               16      half; the other half is On-Demand
  1 x c7g.large (and no more)   4       in full; 4 units go unused`),
        steps: [
          'The reservation is worth a number of units per hour, set by the size that was bought.',
          'Any running instances of the same family, in any Availability Zone of the Region, draw on those units.',
          'Usage beyond the units is billed On-Demand; units that nothing uses are paid for anyway.',
          'A zonal reservation would not do this: it matches exactly one size in exactly one Availability Zone, and reserves capacity there instead.',
        ],
      },
      {
        title: 'Choosing options for one company',
        goal: 'Assign a purchasing option to each workload of an online travel agency, with the reason.',
        code: text(`Workload                                        Option                  Reason
Booking API, busy day and night, family          Compute Savings Plan    steady spend, but the
  and Region may change next year                                         shape will change
Reporting database, same instance for 3 years   Standard RI, 3 years    steady and unchanging
Nightly price analysis, restartable             Spot Instances          can be interrupted
New recommendation service, unknown demand      On-Demand               nothing to commit to yet
Payment system with per-core licenses           Dedicated Host          licenses need to see
                                                                          the physical cores
Extra servers for the holiday sale, one zone    Capacity Reservation    must be able to launch`),
        steps: [
          'Start with the constraint that rules options out: interruption is unacceptable for the booking API and the database, so Spot is out for them.',
          'Then match steadiness to commitment: both steady workloads get one, and the one whose shape will change gets the more flexible kind.',
          'Unknown demand gets no commitment. After a few months of data it can be covered too.',
          'Dedicated Hosts and Capacity Reservations are not about saving money. They buy control and certainty, and can be combined with a commitment discount.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Thinking a Reserved Instance is a server',
        text: 'A Reserved Instance is a billing discount, not a machine. Nothing is launched when you buy one; AWS simply bills matching running instances at the lower rate. Stopping the instance does not stop the charge for the reservation.',
      },
      {
        title: 'Expecting a regional Reserved Instance or a Savings Plan to guarantee capacity',
        text: 'Regional RIs and Savings Plans only change the price. If being able to launch in a particular Availability Zone matters, that takes a zonal RI or an On-Demand Capacity Reservation.',
      },
      {
        title: 'Confusing Dedicated Hosts with Dedicated Instances',
        text: 'Both keep other customers off the hardware. Only a Dedicated Host gives you a specific physical server whose sockets and cores you can see, which is what bring-your-own-license terms usually ask for. If isolation is the only requirement, Dedicated Instances are simpler.',
      },
      {
        title: 'Running something that must not stop on Spot',
        text: 'The Spot discount exists because AWS may reclaim the capacity. A database or a single web server on Spot will eventually be interrupted. Use Spot where a restart costs nothing but time.',
      },
      {
        title: 'Forgetting data transfer when estimating',
        text: 'Uploading is free, so early tests look cheap. The charges appear later, when users download data, when a second Region is added for disaster recovery, or when chatty services sit in different Availability Zones.',
      },
    ],
    docs: [
      doc(
        'Amazon EC2 billing and purchasing options',
        'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/instance-purchasing-options.html',
      ),
      doc(
        'How Reserved Instance discounts are applied',
        'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/apply_ri.html',
      ),
      doc(
        'What are Savings Plans?',
        'https://docs.aws.amazon.com/savingsplans/latest/userguide/what-is-savings-plans.html',
      ),
      doc(
        'Reserved Instances and Savings Plans discount sharing',
        'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/ri-turn-off.html',
      ),
      doc(
        'How AWS Pricing Works (whitepaper)',
        'https://docs.aws.amazon.com/whitepapers/latest/how-aws-pricing-works/welcome.html',
      ),
    ],
  },
  {
    skillId: 'awsf-billing-cost-management',
    version: 1,
    versions: VERSIONS,
    summary:
      'The tools AWS gives you to estimate costs before you build, watch them while you spend, analyze them afterwards, and split them between teams and accounts.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Paying for what you use has a consequence: the bill is not known in advance, and anyone who can create resources can add to it. AWS therefore provides a set of free or low-cost tools for keeping spending visible and under control. They are easiest to remember by when you use them.',
      },
      {
        kind: 'list',
        items: [
          'Before you build: AWS Pricing Calculator turns a planned design (so many instances, so much storage) into an estimated monthly cost. The public pricing page of each service lists its prices, and the AWS Price List API offers the same list prices to programs.',
          'While you spend: AWS Budgets compares cost or usage with a target you set and alerts you. AWS Cost Anomaly Detection learns your normal spending and alerts you to unusual jumps without any threshold.',
          'Looking back: AWS Cost Explorer charts what was spent, lets you filter and group it, and forecasts what comes next. The AWS Cost and Usage Report (CUR) delivers the full detail as data files.',
          'Splitting the cost: AWS Organizations combines many accounts on one bill (consolidated billing), and cost allocation tags label resources so that costs can be attributed to teams or projects.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'All of these live in, or are reached from, the AWS Billing and Cost Management console. That console is also where you find the bill itself: monthly charges by service, invoices to download, payments and payment methods. If something on the bill is unclear, every customer can open an account and billing case with AWS at no cost in the AWS Support Center, whatever support plan the account has.',
      },
      {
        kind: 'paragraph',
        text: 'Two tools are often confused. Cost Explorer is for exploring: you open it and ask questions of your past spending. Budgets is for watching: you tell it a number once, and it contacts you. A third pair is also worth separating: Pricing Calculator knows nothing about your account and works from what you type in, while Cost Explorer works only from what your account really used.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'A budget is an alarm, not a brake. Unless you attach an action to it, crossing the budget only sends a notification, and resources keep running and costing money.',
      },
    ],
    concepts: [
      {
        term: 'AWS Budgets',
        text: 'A budget is a target plus alerts. The target can be an amount of cost, an amount of usage (for example instance hours), or a utilization or coverage level for Reserved Instances and Savings Plans. Alerts fire when the actual value, or the value AWS forecasts for the period, crosses a percentage you choose, and go out by email or Amazon SNS. Optionally, a budget action can respond by itself, for example by applying an IAM policy or a service control policy that blocks new resources.',
      },
      {
        term: 'AWS Cost Explorer',
        text: 'An interactive view of cost and usage over time. You can group and filter by service, account, Region, tag and more, see daily or monthly figures, and get a forecast based on past spending. It also contains recommendations for buying Savings Plans and Reserved Instances based on your usage history.',
      },
      {
        term: 'AWS Pricing Calculator',
        text: 'A free tool for estimating the cost of a solution from the services and quantities you expect to use. Estimates can be saved, shared as a link and exported. An estimate is a planning figure: it is not a quote, and the real bill follows real usage.',
      },
      {
        term: 'AWS Cost and Usage Report',
        text: 'The most detailed billing data AWS provides: line items for each service, resource and hour, with pricing, discounts and any activated cost allocation tags as columns. It is delivered as files to an Amazon S3 bucket that you own (it is set up through the Data Exports feature) and is meant to be loaded into query and business-intelligence tools, not read by eye.',
      },
      {
        term: 'AWS Organizations and consolidated billing',
        text: 'AWS Organizations manages several accounts as one organization: a management account and member accounts. Its consolidated billing feature produces a single bill, paid by the management account, that still lists each member account’s charges. It costs nothing extra. Because usage is added together, the organization reaches volume pricing tiers sooner, and unused Reserved Instance and Savings Plans discounts in one account can apply in another.',
      },
      {
        term: 'Cost allocation tags',
        text: 'A tag is a key and a value attached to a resource, such as `team` = `checkout`. To use a tag for billing, its key must be activated as a cost allocation tag in the Billing and Cost Management console (in an organization, by the management account). There are two types. User-defined tags are the ones you create and apply. AWS-generated tags are defined and applied by AWS and start with `aws:`, for example `aws:createdBy`, which records who created a resource. Once activated, tags appear as groupings in Cost Explorer and as columns in the Cost and Usage Report.',
      },
      {
        term: 'Cost Anomaly Detection, Compute Optimizer and the Billing console',
        text: 'Three names to recognize. AWS Cost Anomaly Detection uses machine learning to find unusual spending and reports the probable cause. AWS Compute Optimizer studies how heavily resources such as EC2 instances are really used and recommends sizes that fit (rightsizing). The AWS Billing and Cost Management console is the home of bills, invoices, payments and all the cost tools.',
      },
    ],
    examples: [
      {
        title: 'Why one bill can be smaller than two',
        goal: 'Show how consolidated billing lowers the total when a service has volume tiers. The prices are invented round numbers for illustration, not AWS prices.',
        code: text(`Illustrative tiered price for data transferred out (not real AWS prices)
  first 10 TB in a month:  $90 per TB
  everything above 10 TB:  $70 per TB

Usage this month:  account "shop" 8 TB,  account "media" 12 TB

Billed separately
  shop:   8 TB x $90                   = $720
  media: 10 TB x $90 + 2 TB x $70      = $900 + $140 = $1,040
  total                                = $1,760

Billed together (consolidated billing: 8 TB + 12 TB = 20 TB)
  10 TB x $90 + 10 TB x $70            = $900 + $700 = $1,600

Difference: $1,760 - $1,600 = $160 less, for the same usage`),
        steps: [
          'Separately, each account starts again at the expensive first tier.',
          'Together, the organization passes the first tier once, and all remaining usage gets the lower rate.',
          'Nothing about the workloads changed. The saving comes only from how the usage is added up.',
          'The consolidated bill still shows 8 TB for one account and 12 TB for the other, so each team can be charged its share internally.',
        ],
      },
      {
        title: 'Picking the tool for each question',
        goal: 'A small company goes through its first year on AWS. Match each question it asks to the tool that answers it.',
        code: text(`Question                                              Tool
"What would this new system cost per month?"          AWS Pricing Calculator
"Tell me when we are on course to pass $2,000."       AWS Budgets (forecasted alert)
"Why was March more expensive than February?"         AWS Cost Explorer
"Something doubled overnight. What was it?"           AWS Cost Anomaly Detection
"Are our servers bigger than they need to be?"        AWS Compute Optimizer
"Load every billing line into our data warehouse."    AWS Cost and Usage Report
"Where is the invoice for the accountant?"            Billing and Cost Management console`),
        steps: [
          'Nothing exists yet for the first question, so only a tool that works from planned quantities can answer it.',
          'The second is a target with a notification: that is what a budget is. A forecasted alert warns before the money is spent.',
          'The third and fourth both look at spending that already happened. Cost Explorer is for your own investigation; anomaly detection notices the jump for you.',
          'Compute Optimizer looks at utilization, not at money, and the Cost and Usage Report is raw data for other tools.',
        ],
      },
      {
        title: 'From tags to a cost report',
        goal: 'Attribute the spending in one shared account to two teams.',
        code: text(`1. Agree on a tag key:          team
2. Apply it to every resource:  team = checkout    or    team = search
3. Activate "team" as a cost allocation tag in the Billing and Cost Management console
4. Read the result (illustrative figures):

   Cost Explorer, grouped by tag "team"        Month
     checkout                                  $1,300
     search                                    $  900
     (no tag)                                  $  200
     total                                     $2,400`),
        steps: [
          'Steps 1 and 2 only label resources. Until step 3, the billing tools ignore the tag.',
          'After activation, the tag can be chosen as a grouping in Cost Explorer and becomes a column in the Cost and Usage Report.',
          'The "no tag" row is real life: untagged resources are still billed, and the row shows how much spending nobody has claimed.',
          'With separate accounts per team, the split would come for free from consolidated billing. Tags are the way to split costs inside an account.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Believing a budget caps spending',
        text: 'AWS does not stop or delete anything when a budget is exceeded. A budget notifies; only an explicitly configured budget action does more. Set alerts early (for example at a forecasted overrun) so there is time to react.',
      },
      {
        title: 'Using Pricing Calculator to find out what was spent',
        text: 'The calculator has no access to your usage; it multiplies the quantities you type by list prices. For actual spending use Cost Explorer or the bill.',
      },
      {
        title: 'Tagging resources and expecting reports to change',
        text: 'A tag does nothing for billing until its key is activated as a cost allocation tag. Activate tag keys as soon as a tagging scheme is agreed, so the cost data builds up from then on.',
      },
      {
        title: 'Treating consolidated billing as shared access',
        text: 'Joining accounts in an organization merges their billing, not their resources or users. Each account keeps its own identities, permissions and service quotas.',
      },
      {
        title: 'Reading the Cost and Usage Report for a quick answer',
        text: 'The report can hold millions of lines. For a question such as which service grew last month, Cost Explorer answers in a few clicks. The report is for deep or automated analysis.',
      },
    ],
    docs: [
      doc(
        'What is AWS Billing and Cost Management?',
        'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/billing-what-is.html',
      ),
      doc(
        'Managing your costs with AWS Budgets',
        'https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html',
      ),
      doc(
        'Analyzing your costs and usage with AWS Cost Explorer',
        'https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html',
      ),
      doc(
        'Consolidated billing for AWS Organizations',
        'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/consolidated-billing.html',
      ),
      doc(
        'Organizing and tracking costs using AWS cost allocation tags',
        'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html',
      ),
      doc(
        'What is AWS Pricing Calculator?',
        'https://docs.aws.amazon.com/pricing-calculator/latest/userguide/what-is-pricing-calculator.html',
      ),
      doc(
        'What are AWS Cost and Usage Reports?',
        'https://docs.aws.amazon.com/cur/latest/userguide/what-is-cur.html',
      ),
    ],
  },
  {
    skillId: 'awsf-support-resources',
    version: 1,
    versions: VERSIONS,
    summary:
      'Where to get help with AWS: free official reading and community answers, automated advice about your own account, paid AWS Support plans, and the people (AWS experts and partners) who can do work with you.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Sooner or later everyone using AWS needs help: how does this service work, why is this failing, is this design sound, who can build it for us? AWS offers help at several levels, and knowing which one fits a situation is what this lesson is about. Go from the free and self-service to the paid and personal.',
      },
      {
        kind: 'list',
        items: [
          'Read: the service documentation, AWS whitepapers (long papers on architecture, security and economics), the AWS blogs (announcements and how-to articles), the AWS Knowledge Center (answers to the questions AWS Support hears most) and AWS Prescriptive Guidance (strategies, guides and patterns for migration and modernization).',
          'Ask the community: AWS re:Post, the question-and-answer site run by AWS where users and AWS experts reply.',
          'Let AWS check your account: AWS Trusted Advisor recommends improvements, and the AWS Health Dashboard tells you about events in AWS services that affect you.',
          'Open a case with AWS Support in the AWS Support Center. What kinds of case you can open, and how fast AWS aims to respond, depends on your support plan.',
          'Bring in people: AWS solutions architects and AWS Professional Services from AWS itself, or companies from the AWS Partner Network. Third-party software is bought through AWS Marketplace.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'AWS Support is sold as plans. The current plans are Basic Support, AWS Business Support+, AWS Enterprise Support and AWS Unified Operations. Each plan includes everything in the one below it and adds more personal and faster help. Basic Support is included for every customer at no charge; the others are paid monthly.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Older material names the plans Developer, Business and Enterprise On-Ramp. AWS discontinues these three on January 1, 2027 (they stay available only in the AWS GovCloud (US) Regions). Developer and Business customers are not moved automatically: they choose Business Support+ to keep technical support, since Basic Support has none. Enterprise On-Ramp customers were upgraded to Enterprise Support automatically during 2026.',
      },
      {
        kind: 'paragraph',
        text: 'One more address is not about your own problems at all. If AWS resources are being used against you or others (spam, attacks, malware, illegal content), you report it to the AWS Trust and Safety team. Anyone can do that, with or without an AWS account.',
      },
    ],
    concepts: [
      {
        term: 'Basic Support',
        text: 'Included for all customers. It covers customer service for account and billing questions and service quota increases, around the clock, plus the self-service resources: documentation, whitepapers, AWS re:Post, the AWS Health Dashboard and a core set of Trusted Advisor checks. It does not include technical support cases: on Basic you cannot ask an AWS engineer to investigate a technical problem.',
      },
      {
        term: 'AWS Business Support+',
        text: 'The first paid plan, and the minimum that AWS recommends for production workloads. It adds technical support cases with access to Cloud Support Engineers at any hour by phone, web and chat, AI-powered assistance that understands the context of your account, the full set of Trusted Advisor checks, and programmatic access through the AWS Support API and the AWS Health API. Any number of users can open cases.',
      },
      {
        term: 'AWS Enterprise Support',
        text: 'Everything in Business Support+, plus a designated Technical Account Manager (TAM): a named AWS person who learns your environment and gives proactive guidance. It also brings a shorter response target for critical cases, strategic reviews with AWS experts, help with planning for major events, and access to AWS Security Incident Response. AWS recommends it for business-critical workloads.',
      },
      {
        term: 'AWS Unified Operations',
        text: 'The top plan, for mission-critical workloads. It has the shortest response target for critical incidents and a designated team that includes a Technical Account Manager and Domain Specialist Engineers who know your specific applications, with guidance on application architecture, reviews of critical workloads and proactive monitoring.',
      },
      {
        term: 'AWS Trusted Advisor',
        text: 'An automated reviewer of your account. It compares your resources with AWS best practices and lists recommendations by category: cost optimization (such as idle or underused resources), security (such as overly open access), fault tolerance, performance, operational excellence and service limits (quotas you are close to). Basic Support shows the service limit checks and selected security and fault tolerance checks; the paid plans show all checks.',
      },
      {
        term: 'AWS Health Dashboard and AWS Health API',
        text: 'AWS Health reports what is happening on the AWS side. The Health Dashboard shows the general status of services in each Region and, when you are signed in, the events that touch your own account: current issues, scheduled changes such as maintenance, and other notifications. It is available to everyone. The AWS Health API offers the same events to your own programs and requires Business Support+ or a higher plan.',
      },
      {
        term: 'AWS Partner Network and AWS Marketplace',
        text: 'The AWS Partner Network (APN) is the worldwide program for companies that work with AWS. Independent software vendors (ISVs) build and sell software that runs on or with AWS. System integrators (also called consulting partners) sell expertise: they design, migrate and operate workloads for customers. Partners receive benefits such as partner training and certification, partner events and volume discounts. AWS Marketplace is the catalog where customers find, buy and deploy third-party software, data and services. For buyers it helps with cost management (charges arrive on the AWS bill), governance (a private marketplace limits users to approved products) and entitlement (tracking which licenses and subscriptions the organization holds).',
      },
      {
        term: 'AWS Professional Services and solutions architects',
        text: 'Technical help from AWS’s own staff. AWS solutions architects advise customers on how to design systems on AWS according to best practices. AWS Professional Services is a team of experts that works on customer projects, such as large migrations, toward agreed outcomes, often together with partners. Neither is the same as AWS Support, which answers cases about running services.',
      },
    ],
    examples: [
      {
        title: 'Reading the plans as a staircase',
        goal: 'Summarize what each plan adds, so that the lowest plan meeting a requirement can be found. Based on the official AWS Support pages as read in December 2026; check the current pages for response targets and prices.',
        code: text(`Plan                   Adds to the plan below
Basic Support          (free) account and billing cases, quota increases,
                       documentation, whitepapers, re:Post, Health Dashboard,
                       core Trusted Advisor checks
Business Support+      technical cases, 24/7 Cloud Support Engineers,
                       all Trusted Advisor checks, Support API, Health API
Enterprise Support     designated Technical Account Manager,
                       shorter critical response target, strategic reviews
Unified Operations     shortest critical response target, designated team
                       with Domain Specialist Engineers, proactive monitoring

Requirement                                    Lowest plan that meets it
"We only need help with invoices."             Basic Support
"An engineer must be reachable at 3 a.m."      Business Support+
"We want cost checks in Trusted Advisor."      Business Support+
"We want one person who knows our setup."      Enterprise Support
"Our trading platform must never be down."     Unified Operations`),
        steps: [
          'Read each requirement and climb only as far as needed: every step up costs more.',
          'Billing help is on the bottom step, so it never justifies a paid plan.',
          'Anything technical with a human starts at Business Support+, as does the complete set of Trusted Advisor checks.',
          'A named Technical Account Manager is the marker of Enterprise Support, and application-specific specialists with the fastest response are the marker of Unified Operations.',
        ],
      },
      {
        title: 'Trusted Advisor or Health?',
        goal: 'Decide which of the two tools would raise each message.',
        code: text(`Message                                                        Raised by
"3 volumes are not attached to any instance"                   Trusted Advisor (cost optimization)
"A security group allows access from anywhere on port 22"      Trusted Advisor (security)
"You have used 90% of a service quota in this Region"          Trusted Advisor (service limits)
"A service in this Region has increased error rates"           AWS Health
"The hardware under one of your instances is scheduled         AWS Health (your account)
 for retirement next week"`),
        steps: [
          'The first three are findings about how the account is set up. They stay until you change something: that is Trusted Advisor.',
          'The last two are events that AWS announces. You did not cause them and cannot fix them; you can only react: that is AWS Health.',
          'A scheduled retirement names your own instance, which is why the signed-in view of the Health Dashboard is more useful than the public status page.',
        ],
      },
      {
        title: 'Who to turn to',
        goal: 'Route six requests from a logistics company to the right place.',
        code: text(`Request                                                   Where it goes
"How do I fix this common error message?"                 AWS Knowledge Center, then re:Post
"Is there a proven pattern for moving our database?"      AWS Prescriptive Guidance
"Our production API is down, we need an engineer now."    Support case in the AWS Support Center
                                                          (Business Support+ or higher)
"We want a firm to run the whole migration for us."       A system integrator in the AWS Partner Network
"We need a ready-made firewall product, on our AWS bill." AWS Marketplace
"Someone is attacking us from an AWS IP address."         AWS Trust and Safety team`),
        steps: [
          'Common questions are answered fastest by what is already written; the community is the next stop.',
          'An urgent technical fault in your own workload is exactly what a technical support case is for, which needs a paid plan.',
          'Work that needs people over months goes to a partner or to AWS Professional Services; a product goes to AWS Marketplace.',
          'Abuse by someone else is not a support case. It goes to Trust and Safety.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Expecting technical support on the Basic plan',
        text: 'Basic Support answers account and billing questions only. For a technical problem, a Basic customer has the documentation, the Knowledge Center and re:Post, or can move to Business Support+.',
      },
      {
        title: 'Using the old plan names',
        text: 'Developer, Business and Enterprise On-Ramp are the previous lineup and end on January 1, 2027. Business Support+ is not just a new label for Business Support: it is a new plan, and it is now the lowest paid one.',
      },
      {
        title: 'Mixing up Trusted Advisor and the Health Dashboard',
        text: 'Trusted Advisor judges your configuration and suggests improvements. The Health Dashboard reports events in AWS services. An idle resource is a Trusted Advisor finding; a service disruption is a Health event.',
      },
      {
        title: 'Assuming AWS Marketplace products are made and supported by AWS',
        text: 'Most Marketplace listings come from independent software vendors and other partners. AWS provides the catalog, the billing and the purchasing controls; the seller is responsible for the product.',
      },
      {
        title: 'Reporting abuse through a normal support case',
        text: 'Spam, attacks or malware coming from AWS resources are handled by the AWS Trust and Safety team, which has its own reporting channel. You do not need a support plan, or even an AWS account, to use it.',
      },
    ],
    docs: [
      doc(
        'AWS Support plans',
        'https://docs.aws.amazon.com/awssupport/latest/user/aws-support-plans.html',
      ),
      doc(
        'Developer, Business, and Enterprise On-Ramp end of support',
        'https://docs.aws.amazon.com/awssupport/latest/user/support-plans-eos.html',
      ),
      doc(
        'AWS Trusted Advisor',
        'https://docs.aws.amazon.com/awssupport/latest/user/trusted-advisor.html',
      ),
      doc(
        'What is AWS Health?',
        'https://docs.aws.amazon.com/health/latest/ug/what-is-aws-health.html',
      ),
      doc(
        'What is AWS Marketplace?',
        'https://docs.aws.amazon.com/marketplace/latest/buyerguide/what-is-marketplace.html',
      ),
      doc(
        'AWS Prescriptive Guidance',
        'https://docs.aws.amazon.com/prescriptive-guidance/latest/patterns/welcome.html',
      ),
    ],
  },
];
