import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from './builders';

/*
 * AWS Cloud Foundations, "Networking, storage and other services": network
 * services, storage services, AI/ML and analytics services, and the other
 * in-scope service categories. Recognition and choice questions: which
 * service or component fits a need. Service names are the ones in the AWS
 * documentation as of December 2026 (AWS Quick, Amazon WorkSpaces
 * Applications and Amazon Connect Customer were renamed; the former names are
 * given where learners will still meet them).
 */

const WS_APPS = 'Amazon WorkSpaces Applications (formerly AppStream 2.0)';
const QUICK = 'AWS Quick (formerly Amazon QuickSight)';

const networking: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-networking-vpc-components',
    1,
    'Think about what each building block of a VPC is: a range of addresses, a set of directions, or a door.',
    [
      {
        key: 'subnet',
        question: 'Which statement best describes a subnet in an Amazon VPC?',
        correct: 'A range of IP addresses in the VPC that sits in one Availability Zone',
        wrong: [
          'A set of rules that decides where network traffic is sent next',
          'A private network that spans every AWS Region in an account',
          'A virtual firewall attached to a single EC2 instance',
        ],
        why: 'A subnet is a slice of the address range of a VPC, and each subnet lives in exactly one Availability Zone; resources such as EC2 instances are launched into subnets. The set of rules for where traffic goes is a route table, a VPC belongs to one Region rather than all of them, and the instance-level firewall is a security group.',
      },
      {
        key: 'internet-gateway',
        difficulty: 2,
        question:
          'A web server in a VPC has a public IP address, and its firewall rules allow web traffic, but nobody on the internet can reach it. Which VPC component, with a route pointing to it, is missing?',
        correct: 'An internet gateway attached to the VPC',
        wrong: [
          'A NAT gateway placed in the same subnet',
          'A VPC peering connection to another VPC',
          'A network ACL associated with the subnet',
        ],
        why: 'An internet gateway is the component that connects a VPC to the internet in both directions; a subnet whose route table sends internet-bound traffic to it is a public subnet. A NAT gateway only lets private resources start outbound connections, peering links two VPCs to each other, and a network ACL filters traffic but does not provide a path to the internet.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-public-private',
    3,
    'Separate two questions: who may start the connection, and in which direction does it go?',
    [
      {
        key: 'nat-outbound',
        question:
          'Application servers in a private subnet must download software updates from the internet, but nothing on the internet may be able to open a connection to them. What should the company add?',
        correct: 'A NAT gateway in a public subnet, with a route to it from the private subnet',
        wrong: [
          'An internet gateway route in the private subnet, with a public IP on each server',
          'An AWS Direct Connect link between the private subnet and the internet',
          'A second security group on each server that denies all inbound traffic',
        ],
        why: 'A NAT gateway lets resources in a private subnet start connections to the internet while the internet cannot start connections to them. Routing the subnet to an internet gateway and adding public IPs would make the servers public. Direct Connect links a data center to AWS, not a subnet to the internet, and a security group has no deny rules and gives no path out.',
      },
      {
        key: 'what-makes-public',
        difficulty: 2,
        question:
          'Two subnets in the same VPC look identical, but one is called public and the other private. What makes the difference?',
        correct: 'The route table of the public subnet has a route to an internet gateway',
        wrong: [
          'The public subnet is placed in an edge location instead of an Availability Zone',
          'The public subnet has no network ACL, so all traffic may pass',
          'The private subnet is encrypted, and the public subnet is not',
        ],
        why: 'Public and private are a matter of routing: a subnet is public when its route table sends internet-bound traffic to an internet gateway, and private when it has no such route. Every subnet lives in an Availability Zone, every subnet has a network ACL, and encryption has nothing to do with whether a subnet is public.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-sg-vs-nacl',
    2,
    'One of the two firewalls works around an instance and only allows; the other works around a whole subnet and can also deny.',
    [
      {
        key: 'block-address-range',
        difficulty: 3,
        question:
          'A company sees unwanted traffic from one specific range of IP addresses and wants to block that range for every resource in a subnet, while other traffic continues. Which VPC feature is designed for this?',
        correct: 'A network ACL with a deny rule for that range',
        wrong: [
          'A security group with a deny rule for that range',
          'A route table with no route for that range',
          'An internet gateway with a filter for that range',
        ],
        why: 'A network ACL is the firewall at the subnet boundary, and it supports both allow and deny rules, so it can block one address range for everything in the subnet. Security groups have only allow rules, so they cannot name a range to reject. Route tables direct traffic and are not a filter, and an internet gateway has no filtering rules at all.',
      },
      {
        key: 'instance-level',
        question:
          'Which VPC security feature acts as a virtual firewall for an individual resource such as an EC2 instance, and automatically allows the replies to traffic it has let in?',
        correct: 'A security group',
        wrong: ['A network ACL', 'A route table', 'A NAT gateway'],
        why: 'A security group is attached to a resource and is stateful: when a request is allowed in, the response is allowed out without a separate rule. A network ACL works at the subnet level and is stateless, so replies need their own rule. Route tables and NAT gateways move traffic; they are not firewalls.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-networking-firewall-facts',
    3,
    'Recall three properties for each firewall: where it applies, whether it can deny, and whether it remembers connections.',
    [
      {
        key: 'security-groups',
        question: 'Which statements about security groups are correct?',
        right: [
          'They contain allow rules only; anything not allowed is refused',
          'They are stateful: replies to allowed traffic pass automatically',
        ],
        wrong: [
          'They are applied to a whole subnet rather than to a resource',
          'They process numbered rules in order and stop at the first match',
          'They are managed by AWS and cannot be changed by the customer',
        ],
        why: 'Security groups work at the resource level, have allow rules only, and are stateful, so return traffic for an allowed request is let through. Subnet-level filtering and numbered rules evaluated in order describe network ACLs. Configuring security groups is a customer responsibility under the shared responsibility model.',
      },
      {
        key: 'network-acls',
        question: 'Which statements about network ACLs are correct?',
        right: [
          'They filter traffic entering and leaving a subnet',
          'They can contain both allow rules and deny rules',
        ],
        wrong: [
          'They are stateful, so replies never need a rule of their own',
          'They are attached to one EC2 instance at a time',
          'They replace the route table of the subnet they protect',
        ],
        why: 'A network ACL sits at the subnet boundary and supports allow and deny rules. It is stateless: inbound and outbound traffic are checked separately, so replies need a matching rule. Attaching to an individual resource describes a security group, and a network ACL filters traffic but never takes over the job of the route table.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-route53',
    1,
    'Before a browser can contact a site it has to turn a name into an address. Which service does that?',
    [
      {
        key: 'purpose',
        question:
          'A company wants users to reach its application by typing `www.example.com` instead of an IP address. Which AWS service translates the name into the address?',
        correct: 'Amazon Route 53',
        wrong: ['Amazon CloudFront', 'AWS Direct Connect', 'Amazon API Gateway'],
        why: 'Amazon Route 53 is the AWS Domain Name System (DNS) service: it answers the question of which address belongs to a name, and it can also register domain names. CloudFront delivers content from edge locations, Direct Connect is a private link from a data center, and API Gateway publishes APIs; all three rely on DNS rather than provide it.',
      },
      {
        key: 'health-failover',
        difficulty: 3,
        question:
          'An application runs in two AWS Regions. When the primary Region stops responding, new visitors should be sent to the other Region automatically. Which service can do this by checking endpoint health and changing the answers it gives?',
        correct: 'Amazon Route 53',
        wrong: ['A NAT gateway', 'AWS Site-to-Site VPN', 'A VPC peering connection'],
        why: 'Route 53 can monitor endpoints with health checks and apply routing policies such as failover or latency-based routing, so DNS answers point visitors only to healthy endpoints. A NAT gateway provides outbound internet access for private subnets, Site-to-Site VPN links a data center to a VPC, and peering connects two VPCs; none of them directs public users between Regions.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-connectivity',
    2,
    'Ask what is being connected (a whole site or one person) and whether the path may run over the public internet.',
    [
      {
        key: 'dedicated-link',
        question:
          'A company moves large amounts of data between its data center and AWS every day. It wants a private connection that does not use the public internet and gives consistent network performance. Which service fits?',
        correct: 'AWS Direct Connect',
        wrong: ['AWS Site-to-Site VPN', 'AWS Client VPN', 'Amazon CloudFront'],
        why: 'AWS Direct Connect is a dedicated physical network connection from a customer location to AWS that bypasses the public internet, which gives more consistent performance. Site-to-Site VPN is encrypted but travels over the internet, so performance varies. Client VPN connects individual users, and CloudFront delivers content to end users.',
      },
      {
        key: 'remote-staff',
        difficulty: 3,
        question:
          'Employees who work from home need secure access from their own laptops to applications in a VPC. There is no office network to connect. Which service is designed for this?',
        correct: 'AWS Client VPN',
        wrong: ['AWS Site-to-Site VPN', 'AWS Direct Connect', 'AWS Transit Gateway'],
        why: 'AWS Client VPN is a managed VPN for individual users: each person runs a VPN client on a device and connects securely from anywhere. Site-to-Site VPN joins a whole network, such as an office or data center, to AWS through a router on the customer side. Direct Connect needs a physical link to a site, and Transit Gateway connects networks to each other, not people.',
      },
      {
        key: 'fast-and-encrypted',
        difficulty: 4,
        question:
          'A company must connect its office network to a VPC within days, at low cost. The traffic must be encrypted, and the company accepts that it travels over the internet. Which option meets these requirements?',
        correct: 'AWS Site-to-Site VPN',
        wrong: ['AWS Direct Connect', 'AWS PrivateLink', 'An internet gateway alone'],
        why: 'A Site-to-Site VPN creates encrypted tunnels over the existing internet connection, so it can be set up quickly and cheaply. Direct Connect requires a physical circuit, which takes longer and costs more, and it is not encrypted by default. PrivateLink gives private access to a specific service, not a network-to-network link, and an internet gateway alone provides no encryption or private connectivity.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-networking-direct-connect-facts',
    3,
    'Direct Connect is a physical line. What follows from that for the path, the setup time and the kind of user?',
    [
      {
        key: 'statements',
        question: 'Which statements about AWS Direct Connect are correct?',
        right: [
          'It is a dedicated connection that does not travel over the public internet',
          'It needs a physical link, so it takes longer to set up than a VPN',
        ],
        wrong: [
          'It is a software client that remote employees install on a laptop',
          'It caches website content in edge locations close to visitors',
          'It is the service that resolves domain names to IP addresses',
        ],
        why: 'Direct Connect is a dedicated physical connection between a customer site and AWS: private and consistent, but slower to provision than a VPN, which only needs an internet connection. A client on a laptop describes AWS Client VPN, caching content at the edge describes Amazon CloudFront, and resolving names is the job of Amazon Route 53.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-edge',
    2,
    'Decide what has to get faster or simpler: files delivered to visitors, any kind of network traffic to an application, or the front door of an API.',
    [
      {
        key: 'content-delivery',
        question:
          'A news site hosted in one AWS Region has readers on every continent. Images and videos load slowly for readers far from that Region. Which service speeds up delivery by caching the content close to the readers?',
        correct: 'Amazon CloudFront',
        wrong: ['Amazon Route 53', 'AWS Direct Connect', 'AWS Transit Gateway'],
        why: 'Amazon CloudFront is a content delivery network: it keeps copies of content in edge locations around the world and serves each visitor from a nearby one. Route 53 only answers DNS queries, Direct Connect links a company site to AWS rather than serving the public, and Transit Gateway connects VPCs and on-premises networks.',
      },
      {
        key: 'api-front-door',
        question:
          'A team wants a managed front door through which mobile apps call its backend: a service to create, publish, secure and monitor APIs. Which service is it?',
        correct: 'Amazon API Gateway',
        wrong: ['AWS Global Accelerator', 'AWS PrivateLink', 'A NAT gateway'],
        why: 'Amazon API Gateway is the managed service for creating, publishing and managing APIs that applications call to reach backend services. Global Accelerator improves the network path to an application but knows nothing about APIs, PrivateLink gives private connectivity to a service from inside a VPC, and a NAT gateway provides outbound internet access for private subnets.',
      },
      {
        key: 'global-accelerator',
        difficulty: 3,
        question:
          'A multiplayer game uses UDP traffic, so its data cannot be cached. Players worldwide should reach the game through fixed IP addresses and travel most of the way over the AWS global network to the nearest healthy Region. Which service is designed for this?',
        correct: 'AWS Global Accelerator',
        wrong: ['Amazon CloudFront', 'Amazon API Gateway', 'AWS Client VPN'],
        why: 'AWS Global Accelerator provides static IP addresses as a fixed entry point and routes user traffic over the AWS global network to the best healthy endpoint, for TCP and UDP applications alike. CloudFront speeds things up mainly by caching web content, which does not help live game traffic. API Gateway manages APIs, and Client VPN gives employees access to private networks.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-vpc-to-vpc',
    3,
    'Count the networks, and ask whether whole networks or a single service should become reachable.',
    [
      {
        key: 'hub',
        question:
          'A company has dozens of VPCs and several on-premises networks. Connecting each pair separately has become hard to manage. Which service acts as a central hub that all of these networks attach to?',
        correct: 'AWS Transit Gateway',
        wrong: ['VPC peering', 'An internet gateway', 'Amazon Route 53'],
        why: 'AWS Transit Gateway is a network hub: each VPC, VPN or Direct Connect link attaches once, and the hub routes between them. VPC peering connects exactly two VPCs, so many VPCs need a connection per pair, which is the problem described. An internet gateway connects one VPC to the internet, and Route 53 is DNS.',
      },
      {
        key: 'private-service',
        question:
          'A software provider runs a service in its own VPC. Customers should reach that one service from their VPCs privately, without the traffic crossing the public internet and without joining the two networks together. Which service is built for this?',
        correct: 'AWS PrivateLink',
        wrong: ['Amazon CloudFront', 'A NAT gateway', 'AWS Client VPN'],
        why: 'AWS PrivateLink gives private connectivity from a VPC to a specific service, an AWS service or one hosted by another account, without exposing traffic to the public internet and without opening the whole network. CloudFront delivers public content, a NAT gateway is for outbound internet access, and Client VPN connects individual users rather than exposing a service.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-inspector',
    2,
    'The need is to find weaknesses, not to filter traffic or to watch for attackers already inside.',
    [
      {
        key: 'vulnerability-scan',
        question:
          'A company wants its EC2 instances checked automatically and continually for known software vulnerabilities and for unintended exposure to the network. Which service does this?',
        correct: 'Amazon Inspector',
        wrong: ['A network ACL', 'Amazon Route 53', 'AWS Direct Connect'],
        why: 'Amazon Inspector is a vulnerability management service that scans workloads such as EC2 instances and container images for software vulnerabilities and unintended network exposure, and reports findings. A network ACL filters subnet traffic but assesses nothing, Route 53 is DNS, and Direct Connect is a private network link.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-networking-service-pairs',
    2,
    'Split the requirement into its two separate needs and match each to one service.',
    [
      {
        key: 'domain-and-delivery',
        question:
          'A startup wants to register a domain name for its website and to serve the site quickly to visitors around the world from locations near them. Which services provide these capabilities?',
        right: ['Amazon Route 53', 'Amazon CloudFront'],
        wrong: ['AWS Site-to-Site VPN', 'AWS Transit Gateway', 'Amazon Inspector'],
        why: 'Route 53 registers domain names and answers DNS queries for them, and CloudFront delivers the site from edge locations near each visitor. Site-to-Site VPN connects an office network to AWS, Transit Gateway interconnects VPCs and on-premises networks, and Inspector scans workloads for vulnerabilities; none of these registers names or delivers content.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-tier-placement',
    4,
    'Take the tiers one at a time: which must be reached from the internet, which must not, and which still has to call out?',
    [
      {
        key: 'three-tiers',
        question:
          'A website has a load balancer that must accept requests from the internet, application servers and a database that must have no route from the internet, and application servers that must call an external payment service. Which layout meets all three requirements?',
        correct:
          'Load balancer in public subnets; servers and database in private subnets with a NAT gateway',
        wrong: [
          'Load balancer, servers and database all in private subnets with a NAT gateway',
          'Load balancer in public subnets; servers and database in private subnets with no NAT gateway',
          'Load balancer, servers and database all in public subnets behind an internet gateway',
        ],
        why: 'Only the load balancer needs a route from the internet, so only it sits in public subnets; the private subnets keep the servers and database unreachable, and the NAT gateway gives the servers their outbound path to the payment service. With everything private, nobody can reach the load balancer. Without a NAT gateway the servers cannot call out. With everything public, the servers and database have a route from the internet.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-networking-firewall-layers',
    5,
    'Follow one request through both firewalls in the order it meets them, and ask at each one whether it remembers the request.',
    [
      {
        key: 'both-layers',
        question:
          'A subnet has a network ACL that denies one range of addresses and allows all other traffic in both directions. The web servers in the subnet have a security group that allows HTTPS from anywhere and has no other rules that matter here. Which statements describe what happens?',
        right: [
          'Requests from the denied range are stopped at the subnet boundary and never reach the servers',
          'Replies to other visitors leave the servers without a matching outbound security group rule',
        ],
        wrong: [
          'The allow rule in the security group overrides the deny rule in the network ACL',
          'The network ACL lets the replies out because it remembers the requests it let in',
          'The deny rule applies only to servers that have no security group attached',
        ],
        why: 'Traffic must pass both layers: the network ACL filters at the subnet boundary first, so a deny there cannot be undone by a security group allow. For the other visitors the security group is stateful and lets the replies out by itself. The network ACL is stateless: replies leave because its outbound rules allow them, not because it remembers anything. A network ACL applies to everything in the subnet.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-networking-hybrid-design',
    4,
    'There are two kinds of thing to connect here: networks with their own router, and single devices on the move.',
    [
      {
        key: 'branches-and-travelers',
        question:
          'A company must give three small branch offices, each with its own router, and two hundred traveling salespeople with laptops secure access to applications in a VPC. Everything must be ready within a week, at low cost, and encrypted connections over the internet are acceptable. Which services should it use?',
        right: ['AWS Site-to-Site VPN', 'AWS Client VPN'],
        wrong: ['AWS Direct Connect', 'Amazon CloudFront', 'An internet gateway only'],
        why: 'Site-to-Site VPN connects each office network through its router, and Client VPN connects each laptop wherever it is; both are encrypted, use the existing internet and are quick to set up. Direct Connect needs physical circuits, which fits neither the week nor the budget and does not help travelers. CloudFront delivers public content, and an internet gateway alone would mean exposing the applications publicly.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-networking-global-design',
    4,
    'Three requirements, three different layers: delivering files, answering name lookups, and linking a building to AWS.',
    [
      {
        key: 'three-needs',
        question:
          'A retailer has three requirements: visitors worldwide must receive product images from a location near them; if the primary Region fails, the website name must start pointing to a standby Region; and the head office needs a dedicated private link to AWS for nightly database replication. Which services meet these requirements?',
        right: ['Amazon CloudFront', 'Amazon Route 53', 'AWS Direct Connect'],
        wrong: ['AWS Client VPN', 'A NAT gateway', 'AWS PrivateLink'],
        why: 'CloudFront serves the images from edge locations, Route 53 uses health checks and failover routing to change where the name points, and Direct Connect is the dedicated private connection from the office. Client VPN is for individual users, a NAT gateway gives private subnets outbound internet access, and PrivateLink exposes one service privately inside AWS rather than linking a building to AWS.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-global-entry',
    5,
    'Check each candidate against every condition: the protocol, whether anything can be cached, and what the partners have to put on their allow list.',
    [
      {
        key: 'fixed-addresses',
        question:
          'A trading application in two Regions is used worldwide. It uses its own TCP protocol, not HTTP, and every response is unique to the user. Partner firewalls must be given a small set of IP addresses that never change, and when one Region fails users must be moved to the other without waiting for cached DNS answers to expire. Which service meets all of these conditions?',
        correct: 'AWS Global Accelerator',
        wrong: ['Amazon Route 53 failover routing', 'Amazon CloudFront', 'AWS Transit Gateway'],
        why: 'Global Accelerator gives the application static IP addresses as its entry point, carries TCP and UDP traffic over the AWS network, and shifts traffic to a healthy Region without any DNS change. Route 53 failover is close, but it works by changing DNS answers, which clients cache, and the addresses behind the name change. CloudFront is built for HTTP content and caching, which this traffic cannot use. Transit Gateway connects private networks.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-private-vs-encrypted',
    5,
    'Private and encrypted are two different properties. Which option has which, by default?',
    [
      {
        key: 'both-required',
        question:
          'A bank replicates large volumes of data from its data center to AWS. It requires consistent network performance, a path that does not use the public internet, and, by policy, encryption of all data in transit. Which approach meets all three requirements?',
        correct:
          'AWS Direct Connect with added encryption, because a dedicated line is not encrypted by default',
        wrong: [
          'AWS Direct Connect alone, because a dedicated line is always encrypted',
          'AWS Site-to-Site VPN alone, because its tunnels avoid the public internet',
          'AWS Client VPN alone, because each tunnel is both dedicated and encrypted',
        ],
        why: 'Direct Connect provides the dedicated, consistent path that bypasses the internet, but it does not encrypt traffic by default, so encryption has to be added to satisfy the policy. Direct Connect alone therefore fails the encryption rule. A Site-to-Site VPN is encrypted but its tunnels run over the public internet with variable performance. Client VPN connects individual devices over the internet, not a data center.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-networking-assessment-vs-filtering',
    4,
    'Sort the options into those that filter traffic, those that watch for attacks in progress, and those that look for weaknesses before an attack.',
    [
      {
        key: 'audit-finding',
        question:
          'An audit asks a company to find, continually and automatically, which EC2 instances run software with known vulnerabilities and which can be reached from the network when they should not be. Blocking traffic and detecting attacks in progress are handled elsewhere. Which service matches this request?',
        correct: 'Amazon Inspector',
        wrong: [
          'Amazon GuardDuty',
          'A network ACL on every subnet',
          'A security group on every instance',
        ],
        why: 'Amazon Inspector scans workloads for software vulnerabilities and unintended network exposure, which is exactly the assessment requested. GuardDuty is the tempting neighbor, but it detects threats and suspicious activity that is already happening rather than weaknesses in installed software. Network ACLs and security groups filter traffic; they report nothing about vulnerable software.',
      },
    ],
  ),
];

const storage: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-storage-types',
    2,
    'Ask how the data is used: as whole items fetched by name, as a disk for one server, or as a shared folder for many.',
    [
      {
        key: 'object',
        difficulty: 1,
        question:
          'A photo-sharing application must store an ever-growing number of images and serve each one over the web by its own address. Which type of storage is the natural fit?',
        correct: 'Object storage in Amazon S3',
        wrong: [
          'Block storage on an Amazon EBS volume',
          'An instance store volume on an EC2 instance',
          'A tape library behind AWS Storage Gateway',
        ],
        why: 'Object storage keeps each file as a whole object with a key and metadata, scales without a size limit to plan for, and serves objects over HTTPS, which suits images, video, backups and static websites. An EBS volume is a disk for a server and must be sized, instance store is temporary, and tape gateways are for archive backups.',
      },
      {
        key: 'block',
        question:
          'A database installed on a single EC2 instance needs a disk that the operating system can format and that keeps its data when the instance is stopped. Which storage should be used?',
        correct: 'An Amazon EBS volume',
        wrong: [
          'An Amazon S3 bucket',
          'An instance store volume',
          'An S3 Glacier Deep Archive vault',
        ],
        why: 'Amazon EBS provides block storage: a network-attached volume that behaves like a disk, persists independently of the instance, and suits databases and boot volumes. S3 is object storage and cannot be the disk of an operating system, instance store loses its data when the instance stops, and Glacier Deep Archive is a class for archives that take hours to retrieve.',
      },
      {
        key: 'file',
        question:
          'Twenty Linux EC2 instances in several Availability Zones must read and write the same directory of files at the same time. Which storage service is designed for this?',
        correct: 'Amazon EFS',
        wrong: ['Amazon EBS', 'Instance store', 'AWS Backup'],
        why: 'Amazon EFS is a managed file system that many Linux instances can mount at once across Availability Zones, and it grows and shrinks automatically. An EBS volume lives in one Availability Zone and normally serves one instance, instance store is temporary and local to one host, and AWS Backup manages backups rather than providing a file system.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-s3-classes',
    3,
    'Two questions decide the class: how often is the data read, and how long can a reader wait for it?',
    [
      {
        key: 'unknown-pattern',
        question:
          'A company stores data in Amazon S3 whose access pattern is unpredictable: some objects are read daily for a while and then not at all. It wants costs optimized automatically, with no retrieval charges and no analysis work. Which storage class fits?',
        correct: 'S3 Intelligent-Tiering',
        wrong: ['S3 Standard-IA', 'S3 Glacier Flexible Retrieval', 'S3 One Zone-IA'],
        why: 'S3 Intelligent-Tiering watches how each object is accessed and moves it between access tiers automatically, with no retrieval fees, which suits unknown or changing patterns. Standard-IA and One Zone-IA charge for every retrieval, so guessing wrong is costly, and Glacier Flexible Retrieval needs objects to be restored before they can be read.',
      },
      {
        key: 'long-archive',
        question:
          'Regulations require a company to keep financial records for ten years. The records will almost never be read, and waiting several hours for a retrieval is acceptable. Which S3 storage class has the lowest storage cost for this?',
        correct: 'S3 Glacier Deep Archive',
        wrong: ['S3 Glacier Instant Retrieval', 'S3 Standard-IA', 'S3 Intelligent-Tiering'],
        why: 'S3 Glacier Deep Archive is the lowest-cost storage class, meant for data that is accessed less than once a year and can wait hours to be restored. Glacier Instant Retrieval and Standard-IA cost more to store because they return data in milliseconds, which is not needed here, and Intelligent-Tiering is for patterns that are unknown rather than known to be rare.',
      },
      {
        key: 'rare-but-immediate',
        question:
          'A hospital keeps medical images that are looked at about once a quarter, but when a doctor asks for one it must open within milliseconds. Which S3 storage class is designed for this at the lowest storage cost?',
        correct: 'S3 Glacier Instant Retrieval',
        wrong: ['S3 Glacier Flexible Retrieval', 'S3 Glacier Deep Archive', 'S3 Standard'],
        why: 'S3 Glacier Instant Retrieval is an archive class for rarely accessed data that still needs millisecond access. Glacier Flexible Retrieval and Glacier Deep Archive are cheaper to store but objects must be restored first, which takes minutes to hours. S3 Standard gives the same speed but at a higher storage price meant for frequently read data.',
      },
      {
        key: 'recreatable-copies',
        difficulty: 4,
        question:
          'A company keeps thumbnails that are rarely viewed but must load immediately. They can be regenerated from the originals at any time, so losing them in a rare Availability Zone failure is acceptable. Which S3 storage class gives the lowest cost while meeting these needs?',
        correct: 'S3 One Zone-IA',
        wrong: ['S3 Standard-IA', 'S3 Standard', 'S3 Glacier Flexible Retrieval'],
        why: 'S3 One Zone-IA stores infrequently accessed data in a single Availability Zone, which makes it cheaper than Standard-IA; that trade is acceptable only because the thumbnails can be recreated. Standard-IA and Standard keep data in at least three Availability Zones at a higher price, and Glacier Flexible Retrieval cannot return objects immediately.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-storage-s3-class-facts',
    3,
    'For each class recall where the data is kept and whether it can be read straight away.',
    [
      {
        key: 'statements',
        question: 'Which statements about Amazon S3 storage classes are correct?',
        right: [
          'S3 One Zone-IA keeps data in a single Availability Zone',
          'Objects in S3 Glacier Flexible Retrieval must be restored before they can be read',
        ],
        wrong: [
          'S3 Standard-IA takes several hours to return an object',
          'S3 Glacier Deep Archive returns objects within milliseconds',
          'S3 Standard is the lowest-cost class for data that is never read',
        ],
        why: 'One Zone-IA trades resilience to an Availability Zone failure for a lower price, and Glacier Flexible Retrieval is an archive whose objects need a restore that takes minutes to hours. Standard-IA returns objects in milliseconds, Deep Archive takes hours, and S3 Standard is the class for frequently accessed data, with the highest storage price of these.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-ebs-instance-store',
    2,
    'Where does the disk physically live, and what happens to it when the instance stops?',
    [
      {
        key: 'must-persist',
        question:
          'An EC2 instance is stopped every evening and started every morning to save money. Its data disk must still contain the same data each morning. Which block storage option meets this need?',
        correct: 'An Amazon EBS volume',
        wrong: [
          'An instance store volume',
          'The memory of a larger instance type',
          'A NAT gateway in the same subnet',
        ],
        why: 'An EBS volume exists independently of the instance, so its data survives a stop and start. Instance store is on disks attached to the physical host, and its data is lost when the instance stops or is terminated. Memory is cleared when an instance stops, and a NAT gateway is a networking component, not storage.',
      },
      {
        key: 'scratch-space',
        difficulty: 3,
        question:
          'A video-processing fleet needs very fast temporary disk space for intermediate files. Every file can be recreated, and nothing has to survive when an instance stops. Which option provides this with no separate storage charge?',
        correct: 'Instance store volumes',
        wrong: [
          'Amazon EBS volumes',
          'Amazon EFS file systems',
          'Amazon S3 Glacier storage classes',
        ],
        why: 'Instance store is temporary block storage on disks physically attached to the host computer; it is included in the price of the instance and is very fast, which suits caches, buffers and scratch data that can be lost. EBS and EFS persist and are billed separately, and Glacier classes are archives, the opposite of fast temporary space.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-storage-block-facts',
    3,
    'Compare the two kinds of block storage on persistence and on how a copy of the data is taken.',
    [
      {
        key: 'statements',
        question: 'Which statements about block storage for Amazon EC2 are correct?',
        right: [
          'Data on an instance store volume is lost when the instance is stopped',
          'An EBS volume can be backed up by taking a snapshot of it',
        ],
        wrong: [
          'An EBS volume is deleted from AWS every time its instance reboots',
          'An instance store volume can be detached and attached to another instance',
          'An EBS volume is object storage reached through a web address',
        ],
        why: 'Instance store is temporary: stopping or terminating the instance loses the data. EBS volumes persist and can be protected with snapshots, which are point-in-time copies. A reboot does not delete an EBS volume, instance store cannot be moved to another instance because it is part of the host, and EBS is block storage, not object storage.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-file-services',
    2,
    'Look at who mounts the file system: Linux servers, Windows servers, or a high performance computing cluster.',
    [
      {
        key: 'windows-shares',
        question:
          'A company moves Windows applications to AWS. They need shared folders that use the SMB protocol and integrate with Microsoft Active Directory. Which service provides this as a managed file system?',
        correct: 'Amazon FSx for Windows File Server',
        wrong: ['Amazon EFS', 'Amazon S3 Standard', 'Amazon EBS'],
        why: 'Amazon FSx offers managed file systems built on widely used file system software; FSx for Windows File Server provides native Windows shares over SMB with Active Directory integration. Amazon EFS is an NFS file system aimed at Linux workloads, S3 is object storage without Windows file shares, and EBS is a disk for a single instance.',
      },
      {
        key: 'hpc',
        difficulty: 3,
        question:
          'A research group runs a high performance computing cluster that needs a managed, very fast parallel file system for its simulations. Which service is built for this?',
        correct: 'Amazon FSx for Lustre',
        wrong: ['AWS Storage Gateway', 'S3 Glacier Flexible Retrieval', 'AWS Backup'],
        why: 'Amazon FSx for Lustre is a managed high-performance file system for compute-intensive workloads such as high performance computing and machine learning. Storage Gateway links on-premises environments to cloud storage, Glacier Flexible Retrieval is an archive class with slow retrieval, and AWS Backup automates backups rather than serving files.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-gateway',
    3,
    'The applications stay in the data center, yet the data should end up in AWS. What sits between the two?',
    [
      {
        key: 'hybrid-files',
        question:
          'Applications in an on-premises data center must keep using ordinary file shares, but the company wants the files stored in Amazon S3, with recently used data cached locally for fast access. Which service provides this?',
        correct: 'AWS Storage Gateway',
        wrong: ['Amazon EFS', 'AWS Direct Connect', 'Amazon EBS'],
        why: 'AWS Storage Gateway is a hybrid storage service: an appliance on premises presents standard storage protocols to local applications, keeps a local cache, and stores the data in AWS. EFS and EBS are storage for workloads running in AWS, and Direct Connect is a network link that moves no data by itself and offers no file shares.',
      },
      {
        key: 'replace-tapes',
        question:
          'A company backs up to physical tapes and wants to stop buying and transporting them, without changing its existing backup software. Which AWS service presents a virtual tape library that stores the backups in the cloud?',
        correct: 'AWS Storage Gateway',
        wrong: ['AWS Elastic Disaster Recovery', 'Amazon FSx', 'S3 Intelligent-Tiering'],
        why: 'The Tape Gateway type of AWS Storage Gateway looks like a tape library to existing backup software and keeps the virtual tapes in AWS. Elastic Disaster Recovery replicates whole servers for fast recovery, Amazon FSx provides managed file systems, and Intelligent-Tiering is a storage class, not something backup software can connect to as a tape library.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-lifecycle',
    2,
    'The data ages in a predictable way, and nobody should have to move it by hand.',
    [
      {
        key: 'automatic-transitions',
        question:
          'Log files in an S3 bucket are read often during their first month, rarely afterward, and must be deleted after one year. Which S3 feature handles the moves to cheaper storage and the deletion automatically?',
        correct: 'An S3 Lifecycle configuration',
        wrong: ['S3 Versioning', 'An AWS Backup plan', 'An Amazon EBS snapshot'],
        why: 'An S3 Lifecycle configuration is a set of rules that transitions objects to another storage class after a given age and expires (deletes) them later, with no manual work. Versioning keeps earlier versions of objects, AWS Backup creates and retains backups, and EBS snapshots copy volumes; none of them moves objects between storage classes by age.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-storage-lifecycle-actions',
    3,
    'A lifecycle rule acts on objects as they age. Which actions are about age, and which are about something else?',
    [
      {
        key: 'actions',
        question: 'Which actions can an S3 Lifecycle rule perform on objects automatically?',
        right: [
          'Move objects to a lower-cost storage class after a number of days',
          'Delete objects once they reach a specified age',
        ],
        wrong: [
          'Scan objects for software vulnerabilities each night',
          'Mount the bucket as a disk on an EC2 instance',
          'Translate text documents into another language',
        ],
        why: 'Lifecycle rules have two kinds of action: transitions, which move objects to another storage class, and expirations, which delete them. Vulnerability scanning is the work of Amazon Inspector, a bucket is object storage and is not a block device for an instance, and translation is done by Amazon Translate.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-backup-recovery',
    2,
    'Is the aim to keep scheduled copies of data in many services, or to bring whole servers back quickly after a disaster?',
    [
      {
        key: 'central-backup',
        question:
          'A company uses Amazon EBS, Amazon RDS, Amazon DynamoDB and Amazon EFS. It wants one place to define backup schedules and retention rules for all of them and to see whether backups succeeded. Which service is designed for this?',
        correct: 'AWS Backup',
        wrong: ['AWS Storage Gateway', 'S3 Lifecycle configuration', 'Amazon FSx'],
        why: 'AWS Backup centralizes and automates data protection across AWS services: one backup plan sets the schedule and retention for many resource types, and results are visible in one place. Storage Gateway connects on-premises storage to AWS, lifecycle rules only manage objects in S3, and FSx is a family of file systems.',
      },
      {
        key: 'server-recovery',
        difficulty: 3,
        question:
          'A company runs critical servers in its own data center. If the site fails, it wants to start up-to-date copies of those servers in AWS within minutes, without paying for a full duplicate site all year. Which service is built for this?',
        correct: 'AWS Elastic Disaster Recovery',
        wrong: ['AWS Backup', 'Amazon S3 Glacier Deep Archive', 'Amazon EFS'],
        why: 'AWS Elastic Disaster Recovery continuously replicates source servers into AWS and launches recovery instances from them when needed, so recovery takes minutes and full-size servers run only during a drill or a disaster. AWS Backup takes scheduled backups of AWS resources, Deep Archive takes hours to return data, and EFS is a file system.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-storage-backup-uses',
    3,
    'Think of what a central, policy-driven backup service adds over each team scripting its own copies.',
    [
      {
        key: 'use-cases',
        question: 'Which are use cases for AWS Backup?',
        right: [
          'Applying one backup schedule and retention rule to resources in several AWS services',
          'Showing auditors in one place that required backups were taken',
        ],
        wrong: [
          'Speeding up downloads by caching files in edge locations',
          'Giving on-premises servers a file share that is stored in Amazon S3',
          'Choosing the cheapest S3 storage class for each object automatically',
        ],
        why: 'AWS Backup exists to define backup policies once, apply them across services, and monitor and report on the results for compliance. Edge caching is Amazon CloudFront, a locally cached file share backed by S3 is AWS Storage Gateway, and automatic movement between access tiers is S3 Intelligent-Tiering.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-durability',
    2,
    'One word is about never losing the data; the other is about being able to reach it right now.',
    [
      {
        key: 'meaning',
        question:
          'Amazon S3 is described as designed for eleven nines of durability. What does durability measure?',
        correct: 'How unlikely it is that stored objects are lost over time',
        wrong: [
          'How large a percentage of time the service responds to requests',
          'How quickly an object is returned after it is requested',
          'How many Regions hold a copy of each object by default',
        ],
        why: 'Durability is about not losing data: S3 stores objects redundantly so that losing one is extremely unlikely. The share of time the service can be reached is availability, a separate figure that differs between storage classes. Retrieval speed is a performance property, and S3 keeps objects within one Region unless replication is configured.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-s3-basics',
    1,
    'Think of the vocabulary of object storage: the thing you store, its name, and what holds it.',
    [
      {
        key: 'bucket',
        question: 'Amazon S3 stores data in buckets. What is a bucket?',
        correct: 'A container that holds objects',
        wrong: [
          'A disk attached to one EC2 instance',
          'A scheduled copy of a database',
          'A file share mounted by many servers',
        ],
        why: 'S3 is object storage: each file is stored as an object, and objects are kept in containers called buckets. A disk attached to an instance is an Amazon EBS volume, scheduled copies are backups such as those managed by AWS Backup, and a file share that many servers mount is file storage such as Amazon EFS.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-aging-strategy',
    4,
    'Write down what the data needs in each period of its life, then check every step of each option against it.',
    [
      {
        key: 'three-phases',
        question:
          'Reports in Amazon S3 are read daily for 30 days. For the rest of the first year they are read about once a month and must open immediately. After that they are kept six more years, are almost never read, and may take hours to retrieve. Which plan gives the lowest storage cost that still meets these access needs, with no manual work?',
        correct:
          'A lifecycle rule: S3 Standard, then S3 Standard-IA after 30 days, then S3 Glacier Deep Archive after one year',
        wrong: [
          'A lifecycle rule: S3 Standard, then S3 Glacier Deep Archive after 30 days, kept there for the rest of the period',
          'A lifecycle rule: S3 Standard-IA from upload, then S3 One Zone-IA after one year, kept there for the rest of the period',
          'A lifecycle rule: S3 Glacier Flexible Retrieval from upload, then S3 Standard after one year for the archive',
        ],
        why: 'Each phase gets the cheapest class that still fits it: Standard while reports are read daily, Standard-IA while they are read rarely but must open at once, and Deep Archive when hours of waiting are fine. Moving to Deep Archive after 30 days breaks the immediate access needed for the rest of the year. Starting in Standard-IA adds retrieval fees to daily reads and never reaches archive prices. Starting in an archive class makes daily reading impossible.',
      },
      {
        key: 'known-pattern-with-deletion',
        difficulty: 5,
        question:
          'Application logs in Amazon S3 are read daily for 60 days and, as the company knows for certain, never again. They must be removed after two years, automatically. The company wants the lowest cost with no manual work. Which approach meets all of these conditions?',
        correct:
          'An S3 Lifecycle rule that transitions the logs after 60 days and expires them after two years',
        wrong: [
          'S3 Intelligent-Tiering alone, relying on it to archive unread logs and then delete them',
          'S3 Glacier Deep Archive from the moment of upload, with a reminder to delete the logs later',
          'An AWS Backup plan with two-year retention, leaving the logs in S3 Standard throughout',
        ],
        why: 'The pattern is known, so a lifecycle rule can move the logs to an archive class on day 60 and its expiration action deletes them after two years. Intelligent-Tiering is close: it lowers cost by itself, but it is meant for unknown patterns and never deletes objects, so the removal requirement is not met. Deep Archive from upload prevents the daily reads, and a backup plan adds copies while the originals stay at the highest price.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-volume-protection',
    4,
    'Surviving a stop and being able to go back to an earlier state are two separate needs.',
    [
      {
        key: 'persist-and-restore',
        question:
          'A database runs on one EC2 instance. Its data must survive the instance being stopped, and the company must be able to return to the state of the data as it was yesterday if someone deletes records by mistake. Which choice meets both needs?',
        correct: 'An Amazon EBS volume with regular EBS snapshots',
        wrong: [
          'An Amazon EBS volume alone, since it persists',
          'An instance store volume with regular snapshots',
          'An instance store volume on a larger instance',
        ],
        why: 'An EBS volume keeps the data across a stop, and snapshots are point-in-time copies from which yesterday’s state can be restored. A volume alone persists but faithfully keeps the mistaken deletion too. Instance store loses its data when the instance stops, and it is not protected by EBS snapshots; a larger instance changes nothing about that.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-storage-hybrid-and-backup',
    4,
    'One requirement lives in the data center and one lives in AWS. Match each to the service built for that side.',
    [
      {
        key: 'two-needs',
        question:
          'A company has two requirements. Applications in its data center must keep using a local file share while the files are stored in Amazon S3 with a local cache. Separately, its Amazon EBS volumes and Amazon RDS databases in AWS must be backed up under one central schedule and retention policy. Which services meet these requirements?',
        right: ['AWS Storage Gateway', 'AWS Backup'],
        wrong: ['AWS Elastic Disaster Recovery', 'Amazon FSx for Lustre', 'S3 Intelligent-Tiering'],
        why: 'Storage Gateway presents the local file share, caches data on premises and stores it in S3; AWS Backup applies one backup plan across EBS and RDS. Elastic Disaster Recovery replicates whole servers for fast recovery, which is neither a file share nor scheduled backups. FSx for Lustre is a file system for compute clusters in AWS, and Intelligent-Tiering is a storage class.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-storage-fleet-disks',
    4,
    'Split the data by one question: does it have to be there after the instance has been stopped?',
    [
      {
        key: 'two-kinds-of-data',
        question:
          'Each instance in a data-processing fleet has an operating system and configuration that must survive a stop and start, and a large amount of intermediate data that needs the fastest possible disk and can be recreated at any time. The company wants the lowest cost that meets these needs. Which choices should it make?',
        right: [
          'Keep the operating system and configuration on an Amazon EBS volume',
          'Keep the intermediate data on instance store volumes',
        ],
        wrong: [
          'Keep the operating system and configuration on instance store volumes',
          'Keep the intermediate data in S3 Glacier Flexible Retrieval',
          'Keep the intermediate data on a second, larger Amazon EBS volume',
        ],
        why: 'EBS persists across a stop, which the operating system and configuration need. Instance store is the fastest option and comes with the instance at no separate charge, and its temporary nature does not matter for data that can be recreated. Instance store would lose the configuration at a stop, an archive class cannot serve working data, and a second EBS volume works but adds a storage charge for persistence nobody needs.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-storage-shared-access',
    5,
    'Several options can hold shared data. Look at how the application insists on reaching it, and at where each option lives.',
    [
      {
        key: 'unchangeable-application',
        question:
          'An application runs on twelve Linux EC2 instances in three Availability Zones. All instances must read and write the same files at the same time through an ordinary mounted file system, because the application cannot be changed to call a storage API. Capacity must grow by itself, and the data must remain reachable if one Availability Zone fails. Which service meets all of these conditions?',
        correct: 'Amazon EFS',
        wrong: ['Amazon S3', 'Amazon EBS', 'Amazon FSx for Windows File Server'],
        why: 'Amazon EFS is a file system that many Linux instances mount at once across Availability Zones, and it grows automatically. S3 is nearly right, since it is shared, practically unlimited and resilient, but it is object storage reached through an API rather than a mounted file system, which this application cannot use. An EBS volume is tied to one Availability Zone, and FSx for Windows File Server provides Windows shares.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-storage-ia-comparison',
    5,
    'List what the two infrequent-access classes have in common first; the decision rests on the one thing that is left.',
    [
      {
        key: 'standard-ia-or-one-zone',
        question:
          'A team must choose between S3 Standard-IA and S3 One Zone-IA for reports that are read a few times a year and must open immediately. Which statements about the two classes are correct and should guide the choice?',
        right: [
          'Both return objects within milliseconds and charge a fee for each retrieval',
          'Only S3 Standard-IA is designed to withstand the loss of an Availability Zone',
        ],
        wrong: [
          'S3 One Zone-IA objects must be restored before they can be read',
          'S3 Standard-IA costs less to store because it spreads data over more zones',
          'S3 One Zone-IA is the class that moves objects between tiers automatically',
        ],
        why: 'The two classes behave alike for the reader: immediate access and a retrieval fee. They differ in where the data is kept: Standard-IA in several Availability Zones, One Zone-IA in one, which makes it cheaper and unsuitable for the only copy of data that cannot be recreated. Restores belong to the archive classes, more zones cost more rather than less, and automatic tiering is S3 Intelligent-Tiering.',
      },
    ],
  ),
];

const aiAnalytics: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-ai-analytics-language',
    2,
    'Is the job to understand what a text says, or to say the same thing in another language?',
    [
      {
        key: 'sentiment',
        question:
          'A retailer has thousands of written product reviews and wants to know automatically whether each one is positive, negative or neutral, and which topics come up. Which AI service does this?',
        correct: 'Amazon Comprehend',
        wrong: ['Amazon Translate', 'Amazon Polly', 'Amazon Textract'],
        why: 'Amazon Comprehend is the natural language processing service: it finds sentiment, key phrases, entities and topics in text. Translate converts text to another language without judging it, Polly turns text into speech, and Textract pulls text out of scanned documents but does not interpret its meaning.',
      },
      {
        key: 'translation',
        difficulty: 1,
        question:
          'A travel site wants its English hotel descriptions offered in Spanish, Japanese and German automatically. Which AI service converts text from one language to another?',
        correct: 'Amazon Translate',
        wrong: ['Amazon Transcribe', 'Amazon Comprehend', 'Amazon Lex'],
        why: 'Amazon Translate is the machine translation service for text. Transcribe sounds similar but turns spoken audio into written text in the same language. Comprehend analyzes the meaning of text, and Lex builds conversational chatbots; neither produces a translation.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-speech',
    2,
    'Work out the direction of the conversion: from sound to words, or from words to sound.',
    [
      {
        key: 'speech-to-text',
        question:
          'A company records its customer support calls and wants a written transcript of every call. Which AI service converts speech in audio files into text?',
        correct: 'Amazon Transcribe',
        wrong: ['Amazon Polly', 'Amazon Translate', 'Amazon Rekognition'],
        why: 'Amazon Transcribe is automatic speech recognition: audio goes in and text comes out. Polly works in the opposite direction, producing spoken audio from text. Translate changes the language of text, and Rekognition analyzes images and video rather than sound.',
      },
      {
        key: 'text-to-speech',
        question:
          'An e-learning application should read its lessons aloud in a natural-sounding voice. Which AI service turns written text into lifelike speech?',
        correct: 'Amazon Polly',
        wrong: ['Amazon Transcribe', 'Amazon Lex', 'Amazon Comprehend'],
        why: 'Amazon Polly synthesizes speech from text in many voices and languages. Transcribe does the reverse and writes down what is said in audio. Lex manages a conversation with a user and may use speech, but it is not the text-to-speech service, and Comprehend analyzes text.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-vision-documents',
    2,
    'Is the input a picture of a scene, or a picture of a document whose structure matters?',
    [
      {
        key: 'image-analysis',
        question:
          'A social media application must detect objects, people and inappropriate content in uploaded photos and videos without building its own model. Which AI service provides this?',
        correct: 'Amazon Rekognition',
        wrong: ['Amazon Textract', 'Amazon Comprehend', 'Amazon Polly'],
        why: 'Amazon Rekognition analyzes images and video: it identifies objects, scenes, faces and unsafe content with pre-trained models. Textract is specialized in documents, Comprehend works on text rather than pictures, and Polly generates speech.',
      },
      {
        key: 'forms',
        difficulty: 3,
        question:
          'An insurer receives scanned claim forms and wants the printed and handwritten text extracted together with the form fields and tables it belongs to. Which AI service is built for this?',
        correct: 'Amazon Textract',
        wrong: ['Amazon Rekognition', 'Amazon Comprehend', 'Amazon Transcribe'],
        why: 'Amazon Textract extracts text, handwriting and structured data such as form fields and tables from scanned documents. Rekognition can spot text in a photo but is meant for scenes, objects and faces, not document structure. Comprehend needs text that has already been extracted, and Transcribe works on audio.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-assistants',
    2,
    'Is the company building a conversational interface for its own customers, or looking for a ready-made assistant for its staff?',
    [
      {
        key: 'chatbot',
        question:
          'An airline wants a chatbot on its website and phone line that understands what customers type or say and guides them through rebooking a flight. Which service is used to build such conversational interfaces?',
        correct: 'Amazon Lex',
        wrong: ['Amazon Polly', 'Amazon Comprehend', 'Amazon Rekognition'],
        why: 'Amazon Lex is the service for building conversational interfaces (chatbots and voice bots) that understand the intent of a user and collect the details needed to fulfill it. Polly only speaks text aloud, Comprehend analyzes documents for sentiment and entities, and Rekognition analyzes images.',
      },
      {
        key: 'coding-assistant',
        question:
          'Developers want a generative AI assistant inside their code editor that suggests code as they type and answers questions about building on AWS. Which AWS offering is this?',
        correct: 'Amazon Q Developer',
        wrong: ['Amazon Lex', 'Amazon SageMaker AI', 'AWS Glue'],
        why: 'Amazon Q is the family name of the AWS generative AI assistants, and Amazon Q Developer is the one that helps with writing code and working with AWS. Lex is for building your own chatbots, SageMaker AI is a platform for building and training machine learning models, and Glue prepares data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-sagemaker',
    2,
    'Does the team want to create its own model from its own data, or call a model that AWS has already trained?',
    [
      {
        key: 'custom-model',
        question:
          'A data science team wants to build, train and deploy its own machine learning model that predicts equipment failures from sensor data. Which service gives the team a managed environment for the whole process?',
        correct: 'Amazon SageMaker AI',
        wrong: ['Amazon Rekognition', 'Amazon Comprehend', 'Amazon Athena'],
        why: 'Amazon SageMaker AI is the managed service for building, training and deploying custom machine learning models. Rekognition and Comprehend are ready-made AI services for images and text that need no model building and do not fit sensor predictions. Athena runs SQL queries; it does not train models.',
      },
      {
        key: 'no-ml-skills',
        difficulty: 3,
        question:
          'A small team with no machine learning experience needs to add face detection to its photo application as quickly as possible. Which approach requires the least effort?',
        correct: 'Call Amazon Rekognition, a pre-trained AI service',
        wrong: [
          'Train a custom vision model in Amazon SageMaker AI',
          'Run a Spark cluster on Amazon EMR to classify photos',
          'Query the photos with SQL in Amazon Athena',
        ],
        why: 'Pre-trained AI services such as Rekognition are used through an API and need no machine learning expertise, so they are the quickest route for a common task like face detection. SageMaker AI is the choice when a team must build its own model, which takes skill and time. EMR and Athena are analytics services and do not detect faces.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-ai-analytics-ai-pairs',
    3,
    'Break the pipeline into steps and name the conversion that each step performs.',
    [
      {
        key: 'call-analysis',
        question:
          'A contact center wants to turn recorded phone calls into text and then determine whether each customer sounded satisfied or frustrated. Which services perform these two steps?',
        right: ['Amazon Transcribe', 'Amazon Comprehend'],
        wrong: ['Amazon Polly', 'Amazon Rekognition', 'Amazon Textract'],
        why: 'Transcribe converts the recorded speech into text, and Comprehend then detects the sentiment of that text. Polly produces speech rather than reading it, Rekognition analyzes images and video, and Textract extracts text from scanned documents, not from audio.',
      },
      {
        key: 'read-aloud-abroad',
        question:
          'A news application wants to offer its English articles as audio in French. The text must first be converted to French and then be spoken. Which services perform these two steps?',
        right: ['Amazon Translate', 'Amazon Polly'],
        wrong: ['Amazon Transcribe', 'Amazon Lex', 'Amazon Comprehend'],
        why: 'Translate converts the English text to French, and Polly turns the French text into speech. Transcribe goes from audio to text, the wrong direction here. Lex builds conversational bots, and Comprehend analyzes text for meaning without changing its language.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-query-warehouse',
    2,
    'Where is the data, and does the company want something to run all the time or only when a question is asked?',
    [
      {
        key: 'sql-on-s3',
        question:
          'An analyst wants to run standard SQL queries directly against log files stored in Amazon S3, without setting up servers or loading the data anywhere first. Which service does this?',
        correct: 'Amazon Athena',
        wrong: ['Amazon EMR', 'Amazon Kinesis', 'Amazon OpenSearch Service'],
        why: 'Amazon Athena is a serverless query service that analyzes data in place in Amazon S3 with standard SQL, charging for the queries that are run. EMR runs big data frameworks on clusters that must be created, Kinesis collects streaming data, and OpenSearch Service is for search and log analytics rather than SQL over files in S3.',
      },
      {
        key: 'warehouse',
        question:
          'A company wants to bring structured data from many business systems into one central store built for complex analytical SQL queries over very large data sets. Which service is the AWS data warehouse?',
        correct: 'Amazon Redshift',
        wrong: ['AWS Glue', QUICK, 'Amazon Kinesis'],
        why: 'Amazon Redshift is the managed data warehouse, designed for analytical queries across large volumes of structured data. Glue prepares and moves data but is not where it is queried, AWS Quick displays results in dashboards, and Kinesis collects data streams in real time.',
      },
      {
        key: 'occasional-queries',
        difficulty: 4,
        question:
          'A company keeps years of sales files in Amazon S3. A few times a month, an analyst needs to answer a one-off question with SQL. The company wants to leave the files where they are, load nothing into another system, and pay only when a query runs. Which service meets all of these conditions?',
        correct: 'Amazon Athena',
        wrong: ['Amazon Redshift', 'Amazon EMR', 'AWS Glue'],
        why: 'Athena queries files in place in Amazon S3 and charges per query, so occasional questions cost nothing between runs and no data is moved. Redshift is a warehouse that data is normally loaded into, which is worth it for heavy, regular analysis rather than rare one-off questions. EMR needs clusters and jobs, and Glue prepares data but is not the query tool.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-streaming',
    2,
    'The data never stops arriving, and it should be used while it is still fresh.',
    [
      {
        key: 'real-time',
        question:
          'A retail website produces a continuous flow of click events and wants to collect and process them within seconds of each click to adjust recommendations. Which service is designed for streaming data in real time?',
        correct: 'Amazon Kinesis',
        wrong: ['Amazon Athena', 'Amazon Redshift', 'AWS Glue'],
        why: 'Amazon Kinesis collects and processes streaming data, such as clickstreams, logs and sensor readings, in real time. Athena queries data that is already stored in S3, Redshift is a warehouse for stored data, and Glue is mainly used for preparing data in batches rather than reacting within seconds.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-prepare-process',
    3,
    'Is the need a managed service that cleans and catalogs data, or a cluster running open-source big data frameworks?',
    [
      {
        key: 'etl',
        difficulty: 2,
        question:
          'Before analysis, raw data from several sources must be discovered, cleaned, converted to a common format and loaded into a data warehouse, without managing servers. Which service does this extract, transform and load (ETL) work?',
        correct: 'AWS Glue',
        wrong: ['Amazon Athena', QUICK, 'Amazon Polly'],
        why: 'AWS Glue is a serverless data integration service: it discovers data, records it in a data catalog, and runs ETL jobs that transform and load it. Athena queries data but is not an ETL tool, AWS Quick visualizes data that is already prepared, and Polly is a speech service.',
      },
      {
        key: 'big-data-frameworks',
        question:
          'A data engineering team already has jobs written for Apache Spark and Apache Hadoop and wants to run them on managed clusters in AWS to process huge data sets. Which service is designed for this?',
        correct: 'Amazon EMR',
        wrong: ['Amazon Redshift', 'Amazon Athena', 'Amazon Lex'],
        why: 'Amazon EMR is the managed platform for running open-source big data frameworks such as Apache Spark and Hadoop. Redshift is a SQL data warehouse and does not run Spark jobs written for a cluster, Athena runs SQL queries over data in S3, and Lex builds chatbots.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-visualize-search',
    2,
    'Who uses the result: managers reading charts, or engineers searching through text and logs?',
    [
      {
        key: 'dashboards',
        question:
          'Managers want interactive dashboards and charts of sales data that they can open in a browser, without servers for the company to run. Which service provides this business intelligence capability?',
        correct: QUICK,
        wrong: ['Amazon Redshift', 'AWS Glue', 'Amazon Kinesis'],
        why: 'AWS Quick, which grew out of Amazon QuickSight and appears in the exam guide as Amazon Quick, provides business intelligence: interactive dashboards and visualizations (its Quick Sight feature). Redshift stores and queries warehouse data, Glue prepares data, and Kinesis ingests streams; none of them is the dashboard tool.',
      },
      {
        key: 'log-search',
        question:
          'An operations team wants to search and analyze large volumes of application logs interactively, with full-text search and near real-time visual exploration. Which service is designed for this?',
        correct: 'Amazon OpenSearch Service',
        wrong: ['Amazon Redshift', 'Amazon Translate', 'Amazon SageMaker AI'],
        why: 'Amazon OpenSearch Service is a managed search and analytics engine, commonly used for log analytics, application monitoring and website search. Redshift is a data warehouse for structured SQL analysis, Translate converts languages, and SageMaker AI is for building machine learning models.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-ai-analytics-analytics-pairs',
    3,
    'Sort the services by their job: collect, prepare, query or show.',
    [
      {
        key: 'sql-services',
        question:
          'A company wants to analyze its data with SQL queries. Which services are designed to run analytical SQL queries?',
        right: ['Amazon Athena', 'Amazon Redshift'],
        wrong: ['Amazon Kinesis', 'Amazon Rekognition', 'Amazon Polly'],
        why: 'Athena runs SQL directly on data in Amazon S3 without servers, and Redshift is a data warehouse queried with SQL. Kinesis collects and processes streams as they arrive rather than serving analytical queries, and Rekognition and Polly are AI services for images and speech.',
      },
      {
        key: 'prepare-and-show',
        question:
          'A company needs to clean and combine raw data from several sources, and then present the results to executives as interactive dashboards. Which services cover these two needs?',
        right: ['AWS Glue', QUICK],
        wrong: ['Amazon Lex', 'Amazon Transcribe', 'Amazon Textract'],
        why: 'Glue performs the extract, transform and load work that cleans and combines the data, and AWS Quick presents it in dashboards. Lex, Transcribe and Textract are AI services for chatbots, speech recognition and document extraction; they neither prepare data sets nor visualize them.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-recognize',
    1,
    'Each AI service works on one kind of input. Which kind is this one known for?',
    [
      {
        key: 'rekognition-input',
        question: 'Which kind of data is Amazon Rekognition designed to analyze?',
        correct: 'Images and video',
        wrong: ['Spoken audio recordings', 'Streams of click events', 'Tables in a data warehouse'],
        why: 'Amazon Rekognition is the pre-trained AI service for images and video: it finds objects, scenes, faces and unsafe content. Spoken audio is turned into text by Amazon Transcribe, streams of events are collected by Amazon Kinesis, and warehouse tables are queried in Amazon Redshift.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-service-chains',
    4,
    'Each service accepts one kind of input. Work out what form the data is in at every step.',
    [
      {
        key: 'scanned-letters',
        question:
          'An insurer receives handwritten complaint letters as scanned images and wants to know automatically whether each letter is angry, neutral or satisfied. No model should be built. Which approach works?',
        correct: 'Extract the text with Amazon Textract, then analyze it with Amazon Comprehend',
        wrong: [
          'Analyze the scanned images directly with Amazon Comprehend',
          'Extract the text with Amazon Transcribe, then analyze it with Amazon Comprehend',
          'Detect the sentiment of the scanned images with Amazon Rekognition',
        ],
        why: 'Comprehend finds sentiment, but it needs text, and a scan is a picture; Textract is the service that reads printed and handwritten text from documents. So the two are used in sequence. Comprehend alone cannot read an image, Transcribe converts audio rather than scans, and Rekognition describes objects and faces in pictures, not the mood of a written letter.',
      },
      {
        key: 'dubbing-order',
        difficulty: 5,
        question:
          'A broadcaster has recordings of speeches in Japanese and wants to produce an English audio version automatically with ready-made AI services. In which order must the services be used?',
        correct: 'Amazon Transcribe, then Amazon Translate, then Amazon Polly',
        wrong: [
          'Amazon Translate, then Amazon Transcribe, then Amazon Polly',
          'Amazon Transcribe, then Amazon Comprehend, then Amazon Polly',
          'Amazon Polly, then Amazon Translate, then Amazon Transcribe',
        ],
        why: 'The audio must first become Japanese text (Transcribe), the text must become English text (Translate), and the English text must become speech (Polly). Starting with Translate fails because Translate works on text, not on audio. Comprehend analyzes the meaning of text but does not change its language, so the result would still be Japanese. Starting with Polly reverses the whole chain: Polly needs text as input.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-ai-analytics-multi-step',
    4,
    'Name what goes in and what must come out at each step, and discard every service whose input is a different kind of data.',
    [
      {
        key: 'contracts',
        question:
          'A law firm has scanned paper contracts in German. It wants the text read from the scans, then converted to English, and then the company names mentioned in it identified. Which services perform these three steps?',
        right: ['Amazon Textract', 'Amazon Translate', 'Amazon Comprehend'],
        wrong: ['Amazon Transcribe', 'Amazon Rekognition', 'Amazon Polly'],
        why: 'Textract reads the text from the scanned documents, Translate converts it from German to English, and Comprehend finds entities such as organization names in the text. Transcribe works on audio, not scans. Rekognition is for scenes, objects and faces rather than documents, and Polly produces speech, which nobody asked for.',
      },
      {
        key: 'video-platform',
        question:
          'A video platform wants subtitles generated from the soundtrack of each upload, in the language that is spoken, and wants uploads whose pictures show unsafe content flagged for review. Which services provide these two capabilities?',
        right: ['Amazon Transcribe', 'Amazon Rekognition'],
        wrong: ['Amazon Translate', 'Amazon Textract', 'Amazon Polly'],
        why: 'Transcribe turns the spoken soundtrack into text for subtitles, and Rekognition analyzes the video frames for unsafe content. Translate would only be needed for subtitles in another language, which is not requested. Textract reads documents, and Polly goes the other way, from text to speech.',
      },
      {
        key: 'hospital',
        question:
          'A hospital wants two things: written notes produced from the dictation its doctors record, and predictions of which patients are likely to be readmitted, learned from its own patient records by its data science team. Which services fit these two needs?',
        right: ['Amazon Transcribe', 'Amazon SageMaker AI'],
        wrong: ['Amazon Polly', 'Amazon Lex', 'Amazon Translate'],
        why: 'Dictation to text is a common task with a pre-trained service, Transcribe. Readmission risk depends on the data of this hospital alone, so a custom model has to be built and trained, which is what SageMaker AI is for. Polly speaks text aloud, Lex builds chatbots, and Translate changes languages; none of them writes down speech or trains a custom model.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-ai-analytics-analytics-tradeoffs',
    5,
    'Two of the options can do the work. Find the stated condition that only one of them satisfies.',
    [
      {
        key: 'heavy-constant-sql',
        question:
          'A retailer loads structured data from twelve business systems into one place every night. Hundreds of analysts run complex SQL joins against it all day and need consistently fast results, and dashboards are built on top. The company accepts paying for capacity that is always available. Which service is designed for this workload?',
        correct: 'Amazon Redshift',
        wrong: ['Amazon Athena', 'Amazon OpenSearch Service', 'AWS Glue'],
        why: 'A data warehouse is built for exactly this: structured data consolidated from many sources and queried heavily and constantly with complex SQL, which is Amazon Redshift. Athena is the near miss: it also speaks SQL, but it is aimed at ad hoc questions on files left in place in S3 rather than a consolidated store under constant heavy use. OpenSearch Service is for search and log analytics, and Glue prepares data.',
      },
      {
        key: 'existing-frameworks',
        question:
          'A team has years of processing jobs written for Apache Spark and Apache Hadoop with its own libraries. It wants to move them to AWS without rewriting them, and it needs control over the cluster and over which open-source frameworks are installed, while AWS provisions the machines. Which service meets these conditions?',
        correct: 'Amazon EMR',
        wrong: ['AWS Glue', 'Amazon Athena', 'Amazon Redshift'],
        why: 'Amazon EMR runs open-source frameworks such as Spark and Hadoop on managed clusters whose configuration and installed software the team controls. Glue is the near miss: it also transforms data at scale, but it is serverless and hides the cluster, so the required control and the Hadoop jobs do not fit. Athena and Redshift answer SQL queries; they do not run existing framework jobs.',
      },
    ],
  ),
];

const otherServices: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsf-other-services-messaging-choice',
    2,
    'Picture the delivery: a message that waits until one worker takes it, a message pushed to everyone who subscribed, or an event matched against rules.',
    [
      {
        key: 'queue',
        question:
          'An online shop takes orders faster than its fulfillment system can process them at peak times. Orders should wait safely until a worker is free, so that the two parts do not depend on each other being available. Which service fits?',
        correct: 'Amazon SQS',
        wrong: ['Amazon SNS', 'Amazon SES', 'AWS X-Ray'],
        why: 'Amazon SQS is a message queue: producers put messages in, the messages are stored until a consumer retrieves and processes them, and the two sides are decoupled. SNS pushes each message to subscribers immediately and does not hold a backlog for workers, SES sends email, and X-Ray traces requests.',
      },
      {
        key: 'notifications',
        question:
          'When a monitoring alarm fires, the same alert must go at once to the email addresses and mobile phones of the on-call team, and new recipients should be added just by subscribing them. Which service is designed for this?',
        correct: 'Amazon SNS',
        wrong: ['Amazon SQS', 'AWS CodePipeline', 'AWS Step Functions'],
        why: 'Amazon SNS is a publish/subscribe service: a message published to a topic is pushed to every subscriber, which can be email addresses, SMS numbers, queues or functions. SQS holds messages for a consumer to fetch instead of pushing them to people, CodePipeline automates releases, and Step Functions coordinates workflow steps.',
      },
      {
        key: 'event-bus',
        difficulty: 3,
        question:
          'A company wants to react automatically to events coming from AWS services and from software-as-a-service applications: rules should match certain events and route them to targets, and some rules should run on a schedule. Which service is built for this?',
        correct: 'Amazon EventBridge',
        wrong: ['Amazon SQS', 'Amazon SES', 'AWS IoT Core'],
        why: 'Amazon EventBridge is an event bus: it receives events from AWS services, custom applications and SaaS partners, matches them against rules, and routes them to targets; it can also trigger targets on a schedule. SQS stores messages without rule-based routing, SES is for email, and IoT Core connects devices.',
      },
      {
        key: 'fan-out',
        difficulty: 4,
        question:
          'Each new order must be handled by three separate systems: billing, shipping and analytics. Every system must receive every order, and each must be able to work through its orders at its own pace, even after being offline for a while. Which design meets these needs?',
        correct:
          'Publish each order to an Amazon SNS topic that has one Amazon SQS queue per system subscribed',
        wrong: [
          'Send each order to one Amazon SQS queue that all three systems read from',
          'Publish each order to an Amazon SNS topic that emails the three teams',
          'Send each order by Amazon SES to a mailbox owned by each system',
        ],
        why: 'SNS copies every published message to all subscribers, and a queue per system stores its copy until that system is ready, so nothing is lost while one is offline. With a single shared queue each message is taken by only one consumer, so two systems would miss it. Email to teams or mailboxes is for people, not a reliable hand-off between programs.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-other-services-integration-pairs',
    3,
    'Two separate needs are described. Match each to the delivery style it requires.',
    [
      {
        key: 'buffer-and-notify',
        question:
          'After a customer uploads a video, the request must wait in line until an encoding worker is available, and when encoding ends the customer and the support team must each receive a notification. Which services provide these two capabilities?',
        right: ['Amazon SQS', 'Amazon SNS'],
        wrong: ['AWS CodeBuild', 'AWS X-Ray', 'Amazon WorkSpaces'],
        why: 'An SQS queue holds the encoding requests until a worker takes them, and an SNS topic pushes the completion notice to every subscriber. CodeBuild compiles and tests code, X-Ray traces requests for troubleshooting, and WorkSpaces provides virtual desktops; none of them delivers messages.',
      },
      {
        key: 'statements',
        question: 'Which statements about AWS application integration services are correct?',
        right: [
          'Amazon SQS stores messages until a consumer retrieves them',
          'Amazon SNS delivers a published message to all subscribers of a topic',
        ],
        wrong: [
          'Amazon EventBridge is a virtual desktop for remote employees',
          'Amazon SQS compiles source code and runs unit tests',
          'Amazon SNS is a data warehouse for analytical queries',
        ],
        why: 'SQS is a queue that keeps messages until they are consumed, and SNS is publish/subscribe, pushing each message to all subscribers. EventBridge routes events with rules and has nothing to do with desktops, compiling and testing is AWS CodeBuild, and the data warehouse is Amazon Redshift.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-other-services-step-functions',
    2,
    'Several steps must happen in a defined order, with decisions and retries in between. What coordinates them?',
    [
      {
        key: 'workflow',
        question:
          'Processing a loan application involves several steps in order: validate the form, check credit, wait for approval, then notify the customer, with retries when a step fails. Which service coordinates such a multi-step workflow?',
        correct: 'AWS Step Functions',
        wrong: ['Amazon SNS', 'AWS CodeBuild', 'Amazon Connect Customer'],
        why: 'AWS Step Functions orchestrates workflows: it runs the steps in the defined order, handles branching, waiting and retries, and shows the state of each run. SNS only delivers notifications, CodeBuild builds and tests code, and Amazon Connect Customer is a contact center, not a workflow engine.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-other-services-business-apps',
    2,
    'Which channel reaches the customer here: a phone and chat conversation with an agent, or email sent by an application?',
    [
      {
        key: 'contact-center',
        question:
          'A company wants to set up a cloud contact center where agents answer customer phone calls and chats, without buying telephony hardware. Which AWS service provides this?',
        correct: 'Amazon Connect Customer',
        wrong: ['Amazon SES', 'Amazon SNS', 'AWS Client VPN'],
        why: 'The AWS cloud contact center is Amazon Connect, which the documentation now calls Amazon Connect Customer; the exam guide lists it as Amazon Connect. SES sends email, SNS pushes notifications to subscribers, and Client VPN gives employees network access; none of them handles calls between customers and agents.',
      },
      {
        key: 'email',
        question:
          'An application must send order confirmations and a monthly newsletter by email to hundreds of thousands of customers. Which service is designed for sending email at this scale?',
        correct: 'Amazon SES',
        wrong: ['Amazon SQS', 'Amazon Connect Customer', 'AWS Amplify'],
        why: 'Amazon Simple Email Service (SES) is built for sending transactional and marketing email in bulk. SQS queues messages between software components, Amazon Connect Customer is a contact center for calls and chats, and Amplify builds and hosts web and mobile applications.',
      },
      {
        key: 'email-or-notification',
        difficulty: 3,
        question:
          'A marketing team wants to send richly formatted promotional email campaigns to its customer list and to track how the email performs. Which service is the appropriate choice?',
        correct: 'Amazon SES',
        wrong: ['Amazon SNS', 'Amazon EventBridge', 'Amazon SQS'],
        why: 'Amazon SES is the email service for marketing and transactional messages to customers, with sending statistics. SNS can deliver plain notifications to subscribed email addresses, which suits operational alerts, but it is not an email marketing tool. EventBridge routes events, and SQS is a queue.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-other-services-developer-tools',
    2,
    'Place the need in the life of an application: writing commands, building, releasing, or finding out why something is slow.',
    [
      {
        key: 'build',
        question:
          'A team wants a managed service that compiles its source code, runs the automated tests and produces deployable packages, without maintaining build servers. Which service is this?',
        correct: 'AWS CodeBuild',
        wrong: ['AWS CodePipeline', 'AWS X-Ray', 'AWS Amplify'],
        why: 'AWS CodeBuild is the managed build service: it compiles code, runs tests and produces artifacts on demand. CodePipeline orchestrates the stages of a release and typically calls CodeBuild for the build stage, X-Ray analyzes running applications, and Amplify is for building and hosting web and mobile applications.',
      },
      {
        key: 'release',
        question:
          'Every change to an application should pass automatically through the stages source, build, test and deploy, so releases are fast and repeatable. Which service models and automates these stages?',
        correct: 'AWS CodePipeline',
        wrong: ['AWS CodeBuild', 'AWS Step Functions', 'Amazon EventBridge'],
        why: 'AWS CodePipeline is the continuous delivery service that automates the release process as a sequence of stages. CodeBuild performs only the build and test work inside one stage. Step Functions orchestrates application workflows rather than software releases, and EventBridge routes events.',
      },
      {
        key: 'trace',
        difficulty: 3,
        question:
          'Requests to an application pass through several services, and some are slow. Developers want to follow individual requests from end to end to see which component causes the delay. Which service helps?',
        correct: 'AWS X-Ray',
        wrong: ['AWS CodePipeline', 'AWS CLI', 'Amazon SQS'],
        why: 'AWS X-Ray collects traces of requests as they travel through the components of an application and shows where time is spent or errors occur, which helps troubleshoot distributed applications. CodePipeline automates releases, the AWS CLI issues commands to AWS services, and SQS is a message queue.',
      },
      {
        key: 'cli',
        difficulty: 1,
        question:
          'An administrator wants to manage AWS services by typing commands in a terminal and by putting those commands in scripts. Which tool is intended for this?',
        correct: 'AWS CLI',
        wrong: ['AWS X-Ray', 'AWS CodeBuild', 'AWS IoT Core'],
        why: 'The AWS Command Line Interface (AWS CLI) is the tool for controlling AWS services with commands from a terminal or a script. X-Ray traces application requests, CodeBuild compiles and tests code, and IoT Core connects devices to the cloud.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-other-services-delivery-pair',
    3,
    'One service does the building; another decides the order in which the stages happen.',
    [
      {
        key: 'build-and-release',
        question:
          'A company wants each code change to be compiled and tested automatically and then moved through its release stages to production without manual steps. Which services provide the build step and the release automation?',
        right: ['AWS CodeBuild', 'AWS CodePipeline'],
        wrong: ['AWS X-Ray', 'Amazon SES', 'Amazon WorkSpaces Secure Browser'],
        why: 'CodeBuild compiles and tests the code, and CodePipeline automates the sequence of release stages around it. X-Ray is for tracing and troubleshooting applications that are already running, SES sends email, and WorkSpaces Secure Browser gives users protected access to websites.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-other-services-end-user-computing',
    2,
    'How much is being delivered to the screen of the user: a whole desktop, one application, or only a browser?',
    [
      {
        key: 'full-desktop',
        question:
          'A company hires contractors who use their own computers. Each contractor should get a complete, persistent Windows desktop that runs in AWS and is reached over the network. Which service provides this?',
        correct: 'Amazon WorkSpaces',
        wrong: [WS_APPS, 'AWS Amplify', 'AWS Client VPN'],
        why: 'Amazon WorkSpaces provides managed virtual desktops: a full Windows or Linux desktop per user, running in AWS. WorkSpaces Applications streams individual applications rather than a whole persistent desktop, Amplify builds web and mobile apps, and Client VPN gives network access but no desktop.',
      },
      {
        key: 'single-application',
        difficulty: 3,
        question:
          'A university wants students to use one demanding desktop design application from any laptop through a browser. The application should run in AWS, and students do not need a full personal desktop. Which service fits?',
        correct: WS_APPS,
        wrong: ['Amazon WorkSpaces', 'Amazon WorkSpaces Secure Browser', 'AWS Amplify'],
        why: 'Amazon WorkSpaces Applications, called Amazon AppStream 2.0 in the exam guide, streams desktop applications to users without giving each a full desktop. WorkSpaces delivers whole persistent desktops, which is more than needed. WorkSpaces Secure Browser only streams a web browser for websites, and Amplify does not run desktop software.',
      },
      {
        key: 'secure-browser',
        difficulty: 3,
        question:
          'Call-center staff use unmanaged personal devices and only need to reach a few internal websites. The company wants web content to run in AWS and no company data left on the devices. Which service is designed for this?',
        correct: 'Amazon WorkSpaces Secure Browser',
        wrong: ['Amazon WorkSpaces', 'Amazon CloudFront', 'AWS IoT Core'],
        why: 'Amazon WorkSpaces Secure Browser streams a managed browser session, so internal websites and SaaS applications are reached without data landing on the device. Amazon WorkSpaces would provide a whole desktop, more than is needed. CloudFront delivers content publicly, and IoT Core connects devices such as sensors.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-other-services-euc-category',
    2,
    'End-user computing means the desktop or application runs in AWS and only its picture travels to the person.',
    [
      {
        key: 'which-services',
        question:
          'Which services run a desktop or an application in AWS and present its output on the device of the end user?',
        right: ['Amazon WorkSpaces', WS_APPS],
        wrong: ['AWS CodePipeline', 'Amazon EventBridge', 'Amazon SES'],
        why: 'WorkSpaces streams full virtual desktops, and WorkSpaces Applications streams individual applications; both are end-user computing services. CodePipeline is a developer tool for releases, EventBridge is an application integration service for events, and SES is a business application service for email.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-other-services-frontend-iot',
    2,
    'What connects to the cloud here: people through a web or mobile app, or machines that report readings?',
    [
      {
        key: 'amplify',
        question:
          'A small team of frontend developers wants to build a web and mobile application with sign-in and a backend, and to host it, without assembling the underlying AWS services by hand. Which service is aimed at this?',
        correct: 'AWS Amplify',
        wrong: ['AWS IoT Core', 'AWS CodeBuild', 'Amazon WorkSpaces'],
        why: 'AWS Amplify is the set of tools and services for frontend web and mobile developers to build, connect to a backend, and host full-stack applications. IoT Core is for connected devices, CodeBuild only compiles and tests code, and WorkSpaces provides virtual desktops for employees.',
      },
      {
        key: 'iot',
        question:
          'A manufacturer wants thousands of machines on its factory floors to connect securely to AWS and send sensor readings that other AWS services can then process. Which service is designed for this?',
        correct: 'AWS IoT Core',
        wrong: ['AWS Amplify', 'Amazon Connect Customer', 'Amazon SES'],
        why: 'AWS IoT Core lets connected devices communicate securely with the cloud and routes their messages to other AWS services. Amplify is for web and mobile applications used by people, Amazon Connect Customer is a contact center, and SES sends email.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-other-services-support',
    1,
    'The need is help from people at AWS, not another technical service.',
    [
      {
        key: 'business-assistance',
        question:
          'A company runs production workloads on AWS and wants access to AWS engineers who can help when it has a technical problem with a service. Which AWS offering provides this assistance?',
        correct: 'AWS Support',
        wrong: ['AWS X-Ray', 'Amazon Connect Customer', 'AWS Amplify'],
        why: 'AWS Support is the customer enablement offering through which customers open cases and get technical help from AWS, with plans at several levels. X-Ray is a tool the company would use itself to trace requests, Amazon Connect Customer is a product for running its own contact center, and Amplify is a development service.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-other-services-event-to-alert',
    4,
    'Two jobs are hidden in the requirement: noticing that something happened, and telling people about it.',
    [
      {
        key: 'instance-stopped',
        question:
          'Whenever any EC2 instance in an account changes to the stopped state, the operations team must receive an email and a text message. No servers should be run for this. Which combination does the job?',
        correct: 'An Amazon EventBridge rule that sends matching events to an Amazon SNS topic',
        wrong: [
          'An Amazon SQS queue that holds the events until the team reads the queue',
          'An AWS CodePipeline stage that checks the instances and calls Amazon SES',
          'An AWS X-Ray trace that publishes the state change to an Amazon SNS topic',
        ],
        why: 'EventBridge receives events from AWS services, and a rule can match the state change and send it to a target; an SNS topic then pushes the alert to the email and SMS subscribers. A queue only stores messages for a program to fetch and notifies nobody. CodePipeline automates software releases, and X-Ray traces requests through an application; neither watches for instance events.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-other-services-communication-mix',
    4,
    'For each need, ask who is on the receiving end and through which channel: a conversation, an email to a customer, or an alert to staff.',
    [
      {
        key: 'three-channels',
        question:
          'A retailer has three needs: customers must be able to phone and chat with service agents; the shop application must email a receipt for each purchase to the customer; and on-call engineers must get a text message whenever a monitoring alarm fires. Which services meet these needs?',
        right: ['Amazon Connect Customer', 'Amazon SES', 'Amazon SNS'],
        wrong: ['Amazon SQS', 'AWS Amplify', 'Amazon WorkSpaces'],
        why: 'The contact center (Amazon Connect in the exam guide, Amazon Connect Customer in current documentation) handles calls and chats with agents, SES sends the receipts by email, and SNS pushes alarm notifications to subscribed phones. SQS stores messages between programs and reaches no person, Amplify builds web and mobile applications, and WorkSpaces provides virtual desktops.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-other-services-lifecycle-tools',
    4,
    'Place each need on the timeline of a change: moving through stages, being built, and being examined once it runs.',
    [
      {
        key: 'three-tools',
        question:
          'A team wants every code change to move automatically through its release stages, to be compiled and unit-tested on the way, and, once the new version is live, wants to see which component of the application makes requests slow. Which services cover these three needs?',
        right: ['AWS CodePipeline', 'AWS CodeBuild', 'AWS X-Ray'],
        wrong: ['AWS Step Functions', 'Amazon EventBridge', 'AWS IoT Core'],
        why: 'CodePipeline automates the release stages, CodeBuild compiles and tests the code inside the pipeline, and X-Ray traces requests through the running application to show where time is lost. Step Functions orchestrates the steps of an application workflow, not a software release. EventBridge routes events, and IoT Core connects devices.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-other-services-frontend-effort',
    4,
    'Measure each option by how much the developers would still have to assemble and operate themselves.',
    [
      {
        key: 'two-developers',
        question:
          'Two frontend developers with no infrastructure experience must launch a web application with user sign-in, a data backend and hosting that rebuilds and publishes the site on every code change. Which option requires the least effort from them?',
        correct: 'AWS Amplify, which provides the backend features and the hosting together',
        wrong: [
          'AWS CodePipeline and AWS CodeBuild, with the backend assembled by hand',
          'Amazon WorkSpaces, with a web server installed on a virtual desktop',
          'AWS IoT Core, with the browser of each user registered as a device',
        ],
        why: 'Amplify is aimed at frontend developers: it adds sign-in and a data backend and hosts the application with a build and deployment on each change. CodePipeline and CodeBuild cover only the delivery part, leaving sign-in, data and hosting to be built separately, which is more effort. WorkSpaces is a desktop for employees, and IoT Core is for connected devices, not browsers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-other-services-delivery-semantics',
    5,
    'Ask two things about each message: how many receivers should act on it, and what should happen to it while no receiver is available?',
    [
      {
        key: 'one-worker-per-job',
        question:
          'An application creates image-resizing jobs. Each job must be carried out by exactly one of many identical workers, never by all of them. Jobs must wait safely, for days if necessary, when the workers are down, and the number of workers should follow the size of the backlog. Which service should carry the jobs?',
        correct: 'Amazon SQS, with all workers reading from the same queue',
        wrong: [
          'Amazon SNS, with all workers subscribed to the same topic',
          'Amazon EventBridge, with a schedule that starts every worker',
          'Amazon SES, with each job sent to a mailbox the workers share',
        ],
        why: 'In a queue each message is taken by one receiver, messages are stored until someone processes them, and the length of the queue shows the backlog. SNS is the near miss: it also delivers messages to workers, but it pushes a copy to every subscriber at once and keeps no backlog, so every worker would do every job and jobs sent during an outage would not wait. A schedule ignores the jobs, and email is for people.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsf-other-services-workflow-fit',
    5,
    'Several services can start the next piece of work. Which one keeps track of where each run is and decides what follows a failure?',
    [
      {
        key: 'order-with-refund',
        question:
          'Handling an order takes three steps in a fixed order: charge the card, reserve the stock, book the courier. If reserving the stock fails, a refund step must run instead of the courier step. Support staff must be able to see which step each order has reached. The steps already exist as separate functions. Which service should coordinate them?',
        correct: 'AWS Step Functions',
        wrong: ['Amazon EventBridge', 'AWS CodePipeline', 'Amazon SQS'],
        why: 'Step Functions runs steps in a defined order, branches when a step fails, and shows the state of every run, which covers all three conditions. EventBridge is close, since it can trigger each function from an event, but it routes independent events and keeps no picture of an order moving through steps. CodePipeline also has ordered stages, but for releasing software, and a queue only passes messages along.',
      },
    ],
  ),
  ...selectFamily(
    'awsf-other-services-euc-fit',
    5,
    'Give each group the smallest thing that satisfies it, and check what each option leaves on the device.',
    [
      {
        key: 'adjusters-and-auditors',
        question:
          'An insurer has two groups working on devices it does not manage. Claims adjusters need a complete personal Windows desktop whose files and settings are kept from one session to the next. External auditors need only the web-based claims portal, and no company data may remain on their laptops. Each group should get no more than it needs. Which choices are correct?',
        right: [
          'Amazon WorkSpaces for the claims adjusters',
          'Amazon WorkSpaces Secure Browser for the external auditors',
        ],
        wrong: [
          `${WS_APPS} for the claims adjusters`,
          'Amazon WorkSpaces for the external auditors',
          'AWS Client VPN for the external auditors',
        ],
        why: 'WorkSpaces gives each adjuster a persistent full desktop, and WorkSpaces Secure Browser gives the auditors a browser session that runs in AWS, so nothing stays on the laptop. WorkSpaces Applications streams individual applications rather than a personal desktop. A full desktop for the auditors would work but is more than they need. Client VPN would let the portal load in the browser on the laptop itself, leaving data there.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const technologyServicesQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsf-networking': networking,
  'awsf-storage': storage,
  'awsf-ai-analytics': aiAnalytics,
  'awsf-other-services': otherServices,
};
