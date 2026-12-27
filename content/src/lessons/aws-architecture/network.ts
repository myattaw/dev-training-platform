import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text } from '../helpers';

const VERSIONS = 'AWS services and exam guide SAA-C03 (version 1.1) as of December 2026';

const vpcSecurityLesson: LessonSource = {
  skillId: 'awsa-vpc-security',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to lay out a VPC so that each tier can reach exactly what it needs: subnets and routes decide where traffic can go, security groups and network ACLs decide what is allowed, and endpoints, VPN and Direct Connect keep traffic to AWS services and to your own network private.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Network security in a VPC is built from two separate questions. Routing asks: is there a path from here to there at all? Filtering asks: on a path that exists, is this packet allowed? A secure design answers the first question as narrowly as possible, so that a tier with no business on the internet has no route to it, and then uses filters for the paths that remain. Filters can be misconfigured; a route that does not exist cannot.',
    },
    {
      kind: 'paragraph',
      text: 'Every subnet is associated with one route table. The table always has a `local` route for the VPC range, and what else it contains gives the subnet its character. The targets you will meet are these:',
    },
    {
      kind: 'list',
      items: [
        'Internet gateway (`igw-`): two-way IPv4 and IPv6 access to the internet for resources that have a public address. A subnet whose route table points at it is a public subnet.',
        'NAT gateway (`nat-`): lets resources with private addresses start IPv4 connections to the outside and receive the replies, and nothing more. The classic (zonal) kind sits in a public subnet with an Elastic IP address; a subnet that routes to it is private with outbound access.',
        'Egress-only internet gateway (`eigw-`): the same outbound-only idea for IPv6, where addresses are public and there is nothing to translate.',
        'Gateway endpoint (`vpce-`): a private path to Amazon S3 or DynamoDB.',
        'Virtual private gateway (`vgw-`) or transit gateway (`tgw-`): the way to your own network over VPN or Direct Connect.',
        'Nothing but `local`: an isolated subnet, the right home for databases.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TB
  users([Internet users])
  igw[Internet gateway]
  subgraph vpc [VPC 10.50.0.0/16]
    subgraph pub [Public subnets]
      alb[Load balancer]
      nat[NAT gateway]
    end
    subgraph app [Private application subnets]
      ec2[Application servers]
    end
    subgraph data [Isolated database subnets]
      db[(Database)]
    end
    s3e[S3 gateway endpoint]
  end
  s3[(Amazon S3)]
  dc[Data center]
  users --> igw --> alb
  alb --> ec2
  ec2 --> db
  ec2 -- "0.0.0.0/0" --> nat --> igw
  ec2 -- "S3 prefix list" --> s3e --> s3
  dc -- "VPN or Direct Connect" --- ec2`,
      caption:
        'A three-tier VPC. Users reach only the load balancer in the public subnets through the internet gateway. Application servers in private subnets receive traffic from the load balancer, reach the internet outbound through the NAT gateway, reach Amazon S3 through a gateway endpoint, and reach the data center over VPN or Direct Connect. The database subnets have only the local route.',
    },
    {
      kind: 'paragraph',
      text: 'Two filters act on the paths that exist. They are easy to confuse, and nearly every design question turns on their differences:',
    },
    {
      kind: 'list',
      items: [
        'A security group is attached to a network interface (an instance, a load balancer, a database, an interface endpoint). It has allow rules only. It is stateful: when a connection is allowed in one direction, its replies pass automatically. All of its rules are considered together.',
        'A network ACL is attached to a subnet. It has numbered allow and deny rules, read from the lowest number, and the first match decides. It is stateless: the request and the reply are judged separately, so both directions need rules.',
        'A new security group allows nothing in and everything out. The default network ACL of a VPC allows everything; a network ACL that you create contains only the closing deny until you add rules.',
        'A security group rule can name another security group as its source. That means "whatever carries that group", regardless of address, which is how tiers are chained.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Because a network ACL is stateless, the reply to a client goes out to the port the client picked for its side of the connection, an ephemeral port (commonly somewhere in 1024-65535). An ACL that allows a service port inbound must allow the ephemeral range outbound, or the service appears dead.',
    },
    {
      kind: 'paragraph',
      text: 'AWS services such as Amazon S3, Amazon SQS or AWS Secrets Manager are called at service endpoints: public HTTPS addresses per Region. From a private subnet you can reach them through a NAT gateway, but the cleaner design brings the service into the VPC with a VPC endpoint. There are two kinds. A gateway endpoint exists only for S3 and DynamoDB, is a route table target, and has no additional charge. An interface endpoint (AWS PrivateLink) exists for most services: it is a network interface with a private address in your subnets, protected by a security group, and billed per hour and per gigabyte. With private DNS turned on, the usual service name resolves to that private address, so applications need no change.',
    },
    {
      kind: 'paragraph',
      text: 'Finally, the connection to your own network. AWS Site-to-Site VPN builds two IPsec tunnels across the internet between a virtual private gateway (or transit gateway) and your customer gateway device: encrypted, quick to set up, but subject to the internet’s moods. AWS Direct Connect is a dedicated circuit that bypasses the internet: consistent, and private in the sense that nobody else shares it, but not encrypted by default.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Private does not mean encrypted. If a requirement says traffic to the data center must be encrypted in transit, Direct Connect alone does not satisfy it. Add a VPN that runs over the Direct Connect connection, or use MACsec, which encrypts at layer 2 on supported dedicated connections of 10 Gbps and faster.',
    },
  ],
  concepts: [
    {
      term: 'Public, private and isolated subnets',
      text: 'The names describe routing, not a setting. Public: a route to an internet gateway. Private: no such route, usually a default route to a NAT gateway for outbound access. Isolated: the local route only. Put in public subnets only what the internet must be able to call, typically load balancers and NAT gateways.',
    },
    {
      term: 'NAT gateway',
      text: 'A managed address translation service for outbound IPv4 connections from private subnets. It cannot have a security group and never accepts connections that start outside. A zonal NAT gateway lives in one Availability Zone, in a public subnet; a regional NAT gateway, a newer mode, spans the zones where the workload runs and needs no public subnet. A private NAT gateway translates toward other VPCs or on-premises networks instead of the internet.',
    },
    {
      term: 'Egress-only internet gateway',
      text: 'Outbound-only internet access for IPv6. IPv6 addresses in a VPC are globally routable, so routing them to an ordinary internet gateway would also let the internet in. The egress-only gateway is stateful and passes only connections that start inside.',
    },
    {
      term: 'Security group referencing',
      text: 'A rule whose source is a security group ID admits every network interface that carries that group. A database group that allows the application group, and an application group that allows the load balancer group, form a chain that survives scaling, replacement and address changes, and that neighbors in the same subnet cannot use.',
    },
    {
      term: 'Network ACL rule evaluation',
      text: 'Rules are numbered; evaluation starts at the lowest number and stops at the first rule the packet matches. A deny must therefore have a lower number than the allow it is meant to override. Network ACLs are the only place in a VPC where you can write an explicit deny for an address range.',
    },
    {
      term: 'Gateway and interface endpoints',
      text: 'Both keep traffic to an AWS service off the internet path. A gateway endpoint (S3, DynamoDB) serves only traffic that starts in the VPC’s own subnets: it cannot be used from on-premises networks, peered VPCs or other Regions. An interface endpoint has a private address, so anything that can route to that address can use it, including a data center connected by VPN or Direct Connect.',
    },
    {
      term: 'Endpoint policy',
      text: 'A resource policy on a VPC endpoint that limits what can be done through it, for example "only these two buckets". It applies whatever credentials the caller holds, which makes it a guard against copying data out to a foreign account. Its mirror image is a bucket policy with the `aws:sourceVpce` condition, which makes a bucket refuse requests that did not come through a named endpoint.',
    },
    {
      term: 'Session Manager instead of a bastion',
      text: 'A bastion host is a server in a public subnet that administrators hop through, with an open SSH port and keys to hand out. AWS Systems Manager Session Manager replaces it: the agent on the instance connects outbound to Systems Manager, IAM decides who may open a session, and sessions can be logged. No inbound port, no public address, no keys. In subnets without internet access the agent reaches the service through interface endpoints.',
    },
    {
      term: 'Encrypting hybrid connections',
      text: 'Site-to-Site VPN is IPsec by design. For Direct Connect choose between a VPN over the circuit (works on any connection, limited by tunnel throughput) and MACsec (hop-by-hop encryption between your router and the AWS device at full port speed, on supported dedicated connections only).',
    },
    {
      term: 'AWS Network Firewall',
      text: 'A managed firewall and intrusion prevention service that you place in the traffic path of a VPC with routes to its endpoints. Recognize it when a requirement goes beyond addresses and ports: filtering outbound traffic by domain name, or inspecting traffic for attack signatures.',
    },
  ],
  examples: [
    {
      title: 'Route tables for a three-tier workload',
      goal: 'An online bookshop needs a load balancer reachable from the internet, application servers that call a shipping API and store invoices in Amazon S3, and a database that nothing outside the VPC can reach. Derive the route tables.',
      code: text(`Public subnets (load balancer, NAT gateway)
  10.50.0.0/16      local
  0.0.0.0/0         igw-0aa11bb22cc33dd44

Application subnets
  10.50.0.0/16      local
  0.0.0.0/0         nat-0123456789abcdef0
  pl-6da54004 (S3)  vpce-0f1e2d3c4b5a69788

Database subnets
  10.50.0.0/16      local`),
      steps: [
        'Start from who must be called from outside: only the load balancer. So only its subnets get a route to the internet gateway.',
        'The application servers call out to the shipping API. Outbound-only IPv4 means a NAT gateway, which itself needs the internet gateway and so lives in the public subnets.',
        'Invoices go to S3. A gateway endpoint adds a route for the S3 prefix list; because it is more specific than the default route, S3 traffic stops using the NAT gateway and stays on the AWS network at no extra charge.',
        'The database needs to answer the application servers and nothing else. The local route is enough, so no other route is added.',
        'Rejected: giving the application subnets a route to the internet gateway "to keep it simple". Without public addresses the servers could not use it, and with them they would be exposed.',
      ],
    },
    {
      title: 'Chaining security groups',
      goal: 'Allow exactly this flow: internet to load balancer on 443, load balancer to application on 8443, application to MySQL on 3306. The application tier is an Auto Scaling group.',
      code: text(`sg-edge (load balancer)
  inbound   TCP 443    from 0.0.0.0/0

sg-shop (application servers)
  inbound   TCP 8443   from sg-edge

sg-store (database)
  inbound   TCP 3306   from sg-shop`),
      steps: [
        'Give each tier its own security group, and write each inbound rule with the previous tier’s group as the source.',
        'No address appears after the first rule. When the Auto Scaling group launches a server, it carries `sg-shop` and is admitted to the database at once; nothing has to be edited.',
        'No outbound rules or reply rules are needed for these flows: security groups are stateful.',
        'Rejected: using the application subnets’ CIDR as the database source. It would also admit any other resource that is ever placed in those subnets.',
      ],
    },
    {
      title: 'A network ACL that does not break replies',
      goal: 'A compliance team wants a second layer on the public subnets: allow HTTPS in from anywhere, block a range that has been scanning the site, deny the rest.',
      code: text(`Inbound
  50    DENY    TCP  443          from 192.0.2.0/24
  200   ALLOW   TCP  443          from 0.0.0.0/0
  *     DENY    all

Outbound
  200   ALLOW   TCP  1024-65535   to 0.0.0.0/0
  210   ALLOW   TCP  8443         to 10.50.16.0/20
  *     DENY    all`),
      steps: [
        'The deny for the scanning range is numbered 50, below the general allow at 200, because the first match wins.',
        'Outbound rule 200 lets replies leave toward the clients’ ephemeral ports. Without it, every HTTPS request would arrive and no answer would return.',
        'Outbound rule 210 lets the load balancer open its own connections to the application tier. A full design also needs an inbound allow for the replies from that tier, which arrive on ephemeral ports.',
        'This is the cost of statelessness: each flow needs thought in both directions. Use network ACLs for coarse subnet-level rules and explicit denies, and security groups for the fine-grained allow list.',
      ],
    },
    {
      title: 'Choosing how to encrypt the path to a data center',
      goal: 'An insurer has a 1 Gbps Direct Connect connection. A new rule demands encryption in transit for everything between the offices and AWS.',
      code: text(`Option                         Encrypted   Keeps dedicated path   Available here
Leave Direct Connect as it is  no          yes                    yes
Internet VPN instead           yes         no                     yes
VPN over Direct Connect        yes         yes                    yes
MACsec on the connection       yes         yes                    no (needs 10 Gbps or faster)`),
      steps: [
        'Direct Connect alone fails the new rule: it is private but not encrypted.',
        'Replacing it with an internet VPN encrypts, but gives up the consistent performance the insurer pays for.',
        'MACsec would be ideal for raw speed, but it is offered on dedicated connections of 10 Gbps and above, not on this port.',
        'A Site-to-Site VPN that runs over the Direct Connect connection meets the rule and keeps the dedicated path. That is the design.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Putting application servers in public subnets "behind a security group"',
      text: 'It works until one rule is too wide. Segmentation means the route is absent: servers that are only called by a load balancer belong in private subnets, where a mistaken rule still cannot expose them to the internet.',
    },
    {
      title: 'Trying to deny with a security group',
      text: 'Security groups have allow rules only. To block one address range while allowing others, use a network ACL deny (or AWS WAF for web requests). Looking for a deny option in a security group is a sign that the wrong tool was picked.',
    },
    {
      title: 'Forgetting the return direction in a network ACL',
      text: 'Learners carry the stateful habit over from security groups and allow only the service port. A network ACL needs the reply direction as well, to the ephemeral port range.',
    },
    {
      title: 'Expecting a gateway endpoint to serve the data center',
      text: 'A gateway endpoint is a route in the VPC’s own route tables, so only the VPC’s own subnets can use it. For access to S3 from on-premises over VPN or Direct Connect with private addresses, use an interface endpoint.',
    },
    {
      title: 'Placing a zonal NAT gateway in a private subnet',
      text: 'The NAT gateway must itself reach the internet gateway. If its own subnet has no route to the internet gateway, translated traffic has nowhere to go, even though the private subnets’ routes look correct.',
    },
  ],
  patterns: [
    {
      title: 'One route table per tier and zone',
      text: 'Production VPCs usually have a public, a private and an isolated route table, with the private one repeated per Availability Zone so that each zone uses its own NAT gateway. Endpoints for S3 and for the services the workload calls most are added to the private tables.',
    },
    {
      title: 'Central inspection',
      text: 'Larger organizations route outbound traffic from many VPCs through one inspection VPC that holds AWS Network Firewall, so that domain filtering and intrusion prevention are configured once.',
    },
  ],
  docs: [
    doc(
      'Security group rules',
      'https://docs.aws.amazon.com/vpc/latest/userguide/security-group-rules.html',
    ),
    doc(
      'Control subnet traffic with network ACLs',
      'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html',
    ),
    doc('NAT gateways', 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html'),
    doc(
      'Gateway endpoints',
      'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html',
    ),
    doc(
      'Control access to VPC endpoints using endpoint policies',
      'https://docs.aws.amazon.com/vpc/latest/privatelink/vpc-endpoints-access.html',
    ),
    doc(
      'Encryption in AWS Direct Connect',
      'https://docs.aws.amazon.com/directconnect/latest/UserGuide/encryption-in-transit.html',
    ),
    doc(
      'AWS Systems Manager Session Manager',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/session-manager.html',
    ),
  ],
};

const applicationProtectionLesson: LessonSource = {
  skillId: 'awsa-application-protection',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to protect an application and the people who use it: stop floods and malicious requests at the edge, make sure the origin cannot be reached around that protection, give the application its credentials safely, let users sign in, and detect what still goes wrong.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Threats to an application come in layers, and each AWS security service works at one of them. A distributed denial of service (DDoS) attack tries to drown the application in traffic. An injection attack such as SQL injection or cross-site scripting hides hostile input inside a request that looks normal to the network. Stolen credentials let an attacker walk in through the front door. A design is protected when each layer has an answer, and when no path leads around the answers.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  u([Users and attackers])
  subgraph edge [AWS edge]
    r53[Route 53]
    cf["CloudFront + web ACL"]
    sh[Shield]
  end
  subgraph region [Region]
    alb["Load balancer: only from CloudFront"]
    app[Application]
    sm[Secrets Manager]
    db[(Database)]
    s3[("S3 bucket: only this distribution")]
  end
  cog[Cognito user pool]
  u --> r53
  u --> cf
  sh -.-> cf
  cf --> alb --> app --> db
  cf --> s3
  app -- "reads secret at run time" --> sm
  u -- "sign in" --> cog`,
      caption:
        'Protection in layers. Users resolve the site with Route 53 and connect to CloudFront, where Shield absorbs floods and an AWS WAF web ACL filters requests. CloudFront forwards to a load balancer that accepts traffic only from CloudFront and to an S3 bucket that allows only this distribution. The application reads its database password from Secrets Manager at run time, and users sign in through a Cognito user pool.',
    },
    {
      kind: 'paragraph',
      text: 'AWS Shield answers the flood. Shield Standard is applied to every AWS customer automatically and without charge, and handles the common network and transport layer attacks. Shield Advanced is a subscription for the resources you choose (CloudFront distributions, Route 53 hosted zones, Global Accelerator accelerators, load balancers, Elastic IP addresses). It adds stronger and application-layer mitigation, attack visibility, access to the Shield Response Team, and credits for the scaling charges an attack causes.',
    },
    {
      kind: 'paragraph',
      text: 'AWS WAF answers the hostile request. It is a web application firewall: a web ACL (the current documentation also calls it a protection pack) holds rules that inspect HTTP requests and allow, block or count them. Three kinds of rule matter at design level:',
    },
    {
      kind: 'list',
      items: [
        'Managed rule groups: rule sets written and updated by AWS (or by vendors) for common exploits, SQL injection, known bad inputs, bots and more. The least-effort way to get baseline protection.',
        'Rate-based rules: count requests per source over a short window and act only while a source is above the limit. The answer to floods of ordinary-looking requests. The source is the client address by default, or a forwarded address from a header when a proxy sits in front.',
        'Your own rules: match on addresses, countries, headers, paths, sizes and patterns.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'A web ACL attaches to resources that speak HTTP: a CloudFront distribution, an Application Load Balancer, an Amazon API Gateway REST API, an AWS AppSync API, an Amazon Cognito user pool, and a few others such as AWS App Runner and AWS Verified Access. It cannot attach to a Network Load Balancer or an EC2 instance. A web ACL for CloudFront has the global scope and is created in US East (N. Virginia); a Regional web ACL protects Regional resources in its own Region.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Edge protection is worthless if the origin can be called directly. Always close the side door: origin access control for an S3 origin, and for a load balancer either a private origin (CloudFront VPC origins) or the combination of the CloudFront managed prefix list and a secret header.',
    },
    {
      kind: 'paragraph',
      text: 'Inside the Region, two questions remain. How does the application get its own credentials, and how do users prove who they are? For the first, never place a password in code, an image, user data or a template. AWS Secrets Manager stores secrets, hands them to a role at run time and rotates them on a schedule. AWS Systems Manager Parameter Store keeps configuration values (and encrypted `SecureString` values) in a hierarchy, with no additional charge for standard parameters, but it has no rotation of its own. For the second, Amazon Cognito serves the application’s customers and AWS IAM Identity Center serves the company’s workforce.',
    },
    {
      kind: 'paragraph',
      text: 'Detection services complete the picture. They do not block; they tell you. Amazon GuardDuty finds threats from account and network activity, Amazon Inspector finds vulnerable software, Amazon Macie finds sensitive data in S3, and Amazon Detective helps investigate a finding. AWS Firewall Manager is different again: it is administration, rolling out AWS WAF, Shield Advanced, security group and other firewall policies across all accounts of an organization.',
    },
  ],
  concepts: [
    {
      term: 'Shield Standard and Shield Advanced',
      text: 'Standard: automatic, free, common layer 3 and 4 attacks. Advanced: paid, per protected resource, with enhanced detection, application-layer mitigation that works through a web ACL, the Shield Response Team and cost protection. Choose Advanced when the business case mentions expert help during attacks, attack reporting, or protection from attack-driven bills.',
    },
    {
      term: 'Where AWS WAF sits',
      text: 'On the distribution when there is one, because requests are then filtered at the edge before they reach the Region. On the load balancer or API otherwise. If the application is behind a Network Load Balancer, add a CloudFront distribution or an Application Load Balancer to carry the web ACL.',
    },
    {
      term: 'Origin access control (OAC)',
      text: 'The recommended way to make an S3 bucket readable by CloudFront only. CloudFront signs its origin requests, and the bucket policy allows the CloudFront service principal on condition that the request is for one named distribution. The bucket stays private. The older origin access identity (OAI) does the same job and is legacy.',
    },
    {
      term: 'Restricting a load balancer origin',
      text: 'Best: an internal Application Load Balancer in private subnets as a CloudFront VPC origin, so it has no public address at all. For an internet-facing load balancer, combine a security group that allows only the AWS-managed prefix list of CloudFront’s origin-facing addresses with a secret custom header that CloudFront adds and a listener rule checks. The prefix list alone admits any CloudFront customer; the header alone leaves the load balancer reachable.',
    },
    {
      term: 'Secrets Manager and Parameter Store',
      text: 'Secrets Manager: for real secrets, with automatic rotation (built-in support for Amazon RDS, Aurora, Redshift and DocumentDB credentials, Lambda functions for others), replication to other Regions, billed per secret and per call. Parameter Store: for configuration, and for encrypted values that do not need rotation, at the lowest cost. In both cases access is granted to an IAM role and the value is fetched at run time.',
    },
    {
      term: 'Cognito user pools and identity pools',
      text: 'A user pool is a user directory: sign-up, sign-in, multi-factor authentication, federation with social and enterprise identity providers, and tokens as the result. An identity pool takes a token (from a user pool or another provider) and returns temporary AWS credentials for an IAM role, optionally also for guests. Sign-in is a user pool; direct access from the app to an AWS service is an identity pool.',
    },
    {
      term: 'IAM Identity Center',
      text: 'Single sign-on for the workforce: employees sign in once, with identities from Identity Center’s own directory, Active Directory or an external identity provider, and get the AWS accounts and applications assigned to them through permission sets. Customers of an application belong in Cognito; employees who operate AWS belong here.',
    },
    {
      term: 'GuardDuty, Inspector, Macie, Detective',
      text: 'GuardDuty: continuous threat detection from CloudTrail events, VPC flow logs and DNS logs, with no agents to deploy. Inspector: vulnerability scanning of EC2 instances, container images in Amazon ECR and Lambda functions. Macie: discovery of sensitive data such as personal information in S3 buckets. Detective: graphs and timelines for investigating the cause and extent of a finding.',
    },
    {
      term: 'AWS Firewall Manager',
      text: 'Central policy for many accounts. It requires AWS Organizations, a designated administrator account and AWS Config enabled in the accounts it should cover, and it applies policies automatically to new accounts and resources. A service control policy can forbid actions but cannot deploy a web ACL; Firewall Manager can.',
    },
  ],
  examples: [
    {
      title: 'Protecting a web shop end to end',
      goal: 'A furniture shop has a React front end in S3 and an API on an Application Load Balancer. It has suffered scripted attacks on its search form and a flood on its checkout. Requirements: filter attacks before they reach the Region, no way around the filter, least operational work.',
      code: text(`Layer            Decision                                   Why
Edge             CloudFront in front of S3 and the API      one entry point, Shield at the edge
Request filter   Web ACL (global scope) on the distribution  filters before the Region
Rules            AWS managed rule groups + rate-based rule   no signatures to maintain
S3 origin        Origin access control, bucket stays private no direct object URLs
API origin       Internal load balancer as VPC origin        no public address to attack`),
      steps: [
        'One entry point first: CloudFront in front of both origins. Shield Standard mitigates common floods there at no charge.',
        'The web ACL goes on the distribution, with the global scope. Managed rule groups cover injection and scripting; a rate-based rule covers the checkout flood.',
        'Then close the side doors. The bucket gets origin access control. The load balancer becomes internal and is attached as a VPC origin.',
        'Rejected: a web ACL on the load balancer only. It would filter inside the Region, leave the bucket unprotected, and leave the load balancer open to floods.',
        'If the shop later needs expert help during attacks and protection from attack-driven bills, it subscribes to Shield Advanced for the distribution and the hosted zone.',
      ],
    },
    {
      title: 'A bucket policy for origin access control',
      goal: 'Read the policy that lets exactly one distribution read a private bucket.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "OnlyOurDistribution",
      "Effect": "Allow",
      "Principal": { "Service": "cloudfront.amazonaws.com" },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::oakline-storefront/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::123456789012:distribution/E1OAKLINE9XYZ"
        }
      }
    }
  ]
}`),
      steps: [
        'The principal is the CloudFront service, not everyone: the bucket is not public and Block Public Access can stay on.',
        'The condition is what makes it safe. Without it, any distribution, including one in an attacker’s account, could be pointed at the bucket.',
        'Viewers never see this: they call CloudFront, and CloudFront signs the request to S3.',
      ],
    },
    {
      title: 'Where should this value live?',
      goal: 'A team reviews what its order service reads at startup and decides where each value belongs.',
      code: text(`Value                           Secret?  Rotation needed?  Store
Database password               yes      yes, monthly      Secrets Manager (rotation on)
Payment provider API key        yes      yes, on demand    Secrets Manager
Log level, feature flags        no       no                Parameter Store (String)
Internal service URL            no       no                Parameter Store (String)
Licence key, never changes      yes      no                Parameter Store (SecureString)`),
      steps: [
        'Split by two questions: is it secret, and must it change on a schedule?',
        'Anything that must rotate goes to Secrets Manager, because rotation is its built-in feature.',
        'Plain configuration goes to Parameter Store, which is free for standard parameters and organizes values by path, such as `/orders/prod/log-level`.',
        'A secret that never rotates can live in either; a `SecureString` parameter is the cheaper choice.',
        'In every case the service’s IAM role is allowed to read only its own values, and nothing is baked into the image.',
      ],
    },
    {
      title: 'Sign-in for a mobile app that uploads to S3',
      goal: 'Customers sign in with email or a social account, then upload receipts directly to a bucket, each into their own folder.',
      code: text(`1. App -> Cognito user pool:      sign in, receive tokens
2. App -> Cognito identity pool:  present token, receive temporary AWS credentials
3. App -> Amazon S3:              PutObject under receipts/<identity id>/
                                  (allowed by the role's policy for that prefix only)`),
      steps: [
        'Authentication is the user pool: it stores the users and federates the social providers.',
        'Authorization to AWS is the identity pool: it turns the token into short-lived credentials for an IAM role.',
        'The role’s policy uses the caller’s identity ID in the resource path, so a user cannot touch another user’s folder.',
        'Rejected: an access key inside the app. It can be extracted from any phone and cannot be limited per user.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Treating Shield and AWS WAF as the same thing',
      text: 'Shield is about volume: floods that try to exhaust capacity. AWS WAF is about content: what a single request contains, and how often one source asks. SQL injection is an AWS WAF problem; a SYN flood is a Shield problem.',
    },
    {
      title: 'Attaching a web ACL to the wrong thing',
      text: 'There is no web ACL for a Network Load Balancer, an instance or a VPC. And a Regional web ACL cannot be attached to CloudFront: the distribution needs one with the global scope.',
    },
    {
      title: 'Leaving the origin open',
      text: 'A public bucket or an open load balancer behind CloudFront means attackers simply skip CloudFront, and with it the web ACL. Restricting the origin is part of the design, not an extra.',
    },
    {
      title: 'Using Cognito for employees or Identity Center for customers',
      text: 'Cognito user pools are for the users of your application. IAM Identity Center is for your workforce’s access to AWS accounts and business applications. The exam often offers the other one as a distractor.',
    },
    {
      title: 'Expecting a detection service to prevent',
      text: 'GuardDuty, Inspector, Macie and Detective report. To stop something you still need a control: a web ACL, a security group, a patched image, a bucket policy.',
    },
  ],
  docs: [
    doc(
      'Resources that you can protect with AWS WAF',
      'https://docs.aws.amazon.com/waf/latest/developerguide/how-aws-waf-works-resources.html',
    ),
    doc(
      'How AWS Shield and Shield Advanced work',
      'https://docs.aws.amazon.com/waf/latest/developerguide/ddos-overview.html',
    ),
    doc(
      'Restrict access to an Amazon S3 origin',
      'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html',
    ),
    doc(
      'Restrict access with VPC origins',
      'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-vpc-origins.html',
    ),
    doc(
      'Rotate AWS Secrets Manager secrets',
      'https://docs.aws.amazon.com/secretsmanager/latest/userguide/rotating-secrets.html',
    ),
    doc(
      'What is Amazon Cognito?',
      'https://docs.aws.amazon.com/cognito/latest/developerguide/what-is-amazon-cognito.html',
    ),
    doc(
      'What is Amazon GuardDuty?',
      'https://docs.aws.amazon.com/guardduty/latest/ug/what-is-guardduty.html',
    ),
    doc(
      'AWS Firewall Manager',
      'https://docs.aws.amazon.com/waf/latest/developerguide/fms-chapter.html',
    ),
  ],
};

const networkPerformanceLesson: LessonSource = {
  skillId: 'awsa-network-performance',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to shape a network that is fast and can grow: an address plan without overlaps, the right load balancer for the protocol, edge services that shorten the distance to users, and the right way to connect VPCs to each other and to a data center.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Network performance is mostly decided on paper, before anything is built. Four decisions matter: which addresses each network gets, how traffic is spread over servers, how far a user’s packets must travel, and how separate networks are joined. Each of them is easy to get right at the start and painful to change later, which is why the exam asks about "future needs" so often.',
    },
    {
      kind: 'paragraph',
      text: 'Addresses first. A VPC gets an IPv4 CIDR block between `/16` (65,536 addresses) and `/28` (16 addresses), and its subnets are slices of it. Three rules drive every addressing question:',
    },
    {
      kind: 'list',
      items: [
        'Networks that must route to each other (peered VPCs, VPCs on a transit gateway, VPCs and the data center) must not overlap. A company-wide address plan prevents collisions.',
        'AWS keeps five addresses in every subnet: the first four and the last. A `/24` subnet has 256 - 5 = 251 usable addresses, a `/28` has 16 - 5 = 11.',
        'Sizes are final. You cannot grow or shrink an existing CIDR block or a subnet. You can add secondary CIDR blocks to a VPC and create new subnets in them, so leave unallocated room and size generously.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Next, spreading traffic. Elastic Load Balancing offers three current types, and the layer each works at tells you what it can do:',
    },
    {
      kind: 'list',
      items: [
        'Application Load Balancer (layer 7): understands HTTP and HTTPS. Routes by host name, path, header, query string or source address to different target groups; targets can be instances, IP addresses or Lambda functions; works with AWS WAF and can authenticate users.',
        'Network Load Balancer (layer 4): forwards TCP, UDP and TLS connections. Handles millions of requests per second and sudden bursts, and gives one static address per Availability Zone, which can be an Elastic IP address. It is also what stands in front of a service published through AWS PrivateLink.',
        'Gateway Load Balancer (layer 3): inserts a fleet of virtual appliances, such as third-party firewalls, into the traffic path transparently and balances flows across them.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Cross-zone load balancing decides whether a load balancer node may send traffic to targets in other Availability Zones. It is always on for an Application Load Balancer (it can be switched off per target group) and off by default for Network and Gateway Load Balancers. With it off, zones with few targets get the same share of traffic as zones with many, so their targets work harder.',
    },
    {
      kind: 'paragraph',
      text: 'Then distance. Two edge services bring users closer to the application, and they are not interchangeable. Amazon CloudFront is a content delivery network for HTTP and HTTPS: it caches content at edge locations, so repeat requests never reach the origin. AWS Global Accelerator gives an application two static anycast IP addresses; traffic for them enters the AWS network at the nearest edge location and travels on the AWS backbone to the closest healthy endpoint (a load balancer, an instance or an Elastic IP address) in one or several Regions. It handles any TCP or UDP protocol, caches nothing, and moves traffic between Regions in seconds without depending on DNS.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TB
  u1([Users in Europe])
  u2([Users in Asia])
  r53{{"Route 53: latency routing"}}
  cf[CloudFront edge caches]
  subgraph euw [Region eu-west-1]
    alb1[Application Load Balancer]
    app1[App tier, private subnets]
    tgw1((Transit gateway))
  end
  subgraph aps [Region ap-southeast-1]
    alb2[Application Load Balancer]
    app2[App tier, private subnets]
    tgw2((Transit gateway))
  end
  dxgw[Direct Connect gateway]
  dc[Data center]
  u1 --> cf
  u2 --> cf
  u1 --> r53
  u2 --> r53
  r53 --> alb1 --> app1
  r53 --> alb2 --> app2
  app1 --- tgw1
  app2 --- tgw2
  tgw1 --- dxgw
  tgw2 --- dxgw
  tgw1 -. "inter-Region peering" .- tgw2
  dxgw --- dc`,
      caption:
        'A global and hybrid topology. Users fetch static content from CloudFront edge caches and are sent by Route 53 latency routing to the Application Load Balancer in the nearer of two Regions. In each Region the application tier sits in private subnets and attaches to a transit gateway. The transit gateways are peered with each other and reach the data center through one Direct Connect gateway.',
    },
    {
      kind: 'paragraph',
      text: 'Amazon Route 53 can also steer users, through DNS answers. The routing policy states what should decide the answer: latency (the Region that responds fastest for this user), geolocation (where the user is, for legal or language reasons), geoproximity (distance to resources, with an adjustable bias), weighted (proportions that you set, for gradual rollouts), failover (a standby when the primary is unhealthy), multivalue answer (several healthy records at random) and simple.',
    },
    {
      kind: 'paragraph',
      text: 'Finally, joining networks. VPC peering links exactly two VPCs. AWS Transit Gateway is a hub that many VPCs, VPN connections and Direct Connect gateways attach to. AWS PrivateLink exposes one service, not a network. Toward the data center, AWS Site-to-Site VPN runs over the internet and AWS Direct Connect is a dedicated line with consistent latency and throughput.',
    },
  ],
  concepts: [
    {
      term: 'Subnet tiers',
      text: 'A multi-tier design repeats the same set of subnets in each Availability Zone: public subnets for internet-facing load balancers, private subnets for application servers, isolated subnets for databases. An internal load balancer (private addresses only) can sit between tiers, so that each tier scales behind a stable name.',
    },
    {
      term: 'Secondary CIDR blocks',
      text: 'When a VPC runs out of space you associate another, non-overlapping IPv4 block with it and build new subnets there. The original block and existing subnets keep their size. The new block must also avoid the ranges of every network the VPC is connected to.',
    },
    {
      term: 'Choosing a load balancer',
      text: 'HTTP features (content-based routing, AWS WAF, authentication, Lambda targets) mean an Application Load Balancer. Non-HTTP protocols, extreme connection rates, a fixed address per zone, or a PrivateLink service mean a Network Load Balancer. Inline security appliances mean a Gateway Load Balancer. If you need layer 7 features and fixed addresses, put Global Accelerator, or a Network Load Balancer with the Application Load Balancer as its target, in front.',
    },
    {
      term: 'CloudFront or Global Accelerator',
      text: 'Cacheable web content for scattered users: CloudFront. Non-HTTP protocols such as game or voice traffic over UDP, fixed entry addresses for allow lists, or fast failover between Regions for traffic that cannot be cached: Global Accelerator. Both improve the path for dynamic HTTP traffic; only CloudFront removes requests from the origin.',
    },
    {
      term: 'VPC peering',
      text: 'A direct, private connection between two VPCs, in the same or different Regions and accounts, with no device in the path. It is not transitive: if A peers with B and B with C, A still cannot reach C. It suits a few VPCs; a full mesh of n VPCs needs n x (n - 1) / 2 connections.',
    },
    {
      term: 'Transit Gateway',
      text: 'A network hub. Each VPC, VPN or Direct Connect gateway attaches once, and the hub’s route tables decide who can reach whom, so routing is transitive and central. Transit gateways in different Regions can be peered. For Site-to-Site VPN it also supports equal-cost multipath (ECMP) over several tunnels with dynamic routing, which raises throughput beyond one tunnel.',
    },
    {
      term: 'AWS PrivateLink',
      text: 'A provider places a Network Load Balancer in front of a service and offers it as an endpoint service; consumers create interface endpoints in their own VPCs. Only that service is reachable, only the consumer can start connections, and the two VPCs may even use the same address range, because they are never routed together.',
    },
    {
      term: 'Direct Connect, its gateway and resilience',
      text: 'Dedicated connections are physical ports of 1, 10, 100 or 400 Gbps; hosted connections, sold through partners, start at 50 Mbps. A Direct Connect gateway is a global object that lets one connection reach VPCs or transit gateways in several Regions. For resilience, AWS describes three models: development and test (two connections in one location), high resiliency (connections in two locations) and maximum resiliency (two connections on separate devices in each of two locations). A VPN is a common low-cost backup.',
    },
    {
      term: 'Placement groups',
      text: 'A placement strategy for EC2 instances. Cluster: packed together in one Availability Zone for the lowest latency and highest throughput between nodes, as in high performance computing. Spread: each instance on distinct hardware, at most seven running instances per zone per group, for a few critical instances. Partition: groups of instances on separate racks, up to seven partitions per zone, for large rack-aware systems such as HDFS, HBase or Cassandra.',
    },
  ],
  examples: [
    {
      title: 'An address plan that leaves room',
      goal: 'A logistics firm starts with two VPCs and a data center on `172.16.0.0/14`. It expects about ten VPCs in three years, all connected through a transit gateway. Plan the addresses for the first VPC with three tiers in three zones.',
      code: text(`Company plan: each VPC gets a /16 from 10.64.0.0/10; nothing overlaps 172.16.0.0/14

VPC "freight-prod"   10.64.0.0/16
  public   a / b / c   10.64.0.0/24    10.64.1.0/24    10.64.2.0/24     251 usable each
  private  a / b / c   10.64.16.0/20   10.64.32.0/20   10.64.48.0/20    4,091 usable each
  isolated a / b / c   10.64.64.0/24   10.64.65.0/24   10.64.66.0/24    251 usable each
  unallocated          10.64.67.0 - 10.64.255.255      for future tiers and zones`),
      steps: [
        'Pick a company-wide block and hand each VPC a slice. `10.64.0.0/10` holds 64 blocks of size `/16`, far more than ten, and stays clear of the data center range.',
        'Size by tier. Load balancers and databases need few addresses, so `/24` (256 - 5 = 251 usable). Application servers and containers consume addresses quickly, so `/20` (4,096 - 5 = 4,091 usable).',
        'Leave most of the VPC unallocated. Subnets cannot be resized, so growth means new subnets, and they need free space.',
        'Rejected: `10.0.0.0/16` in every VPC. It is the default everyone reaches for, and identical ranges cannot be routed to each other through a transit gateway or peering.',
      ],
    },
    {
      title: 'Picking load balancers for three services',
      goal: 'One platform team receives three requests in a week and must choose a load balancer for each.',
      code: text(`Service              Protocol        Special requirement                  Choice
Web shop             HTTPS           /api and /static to different fleets Application Load Balancer
IoT ingest           MQTT over TCP   partners allow-list fixed addresses  Network Load Balancer + Elastic IPs
Outbound inspection  all IP traffic  third-party firewalls, scaled out    Gateway Load Balancer`),
      steps: [
        'The web shop needs a decision based on the URL path. Only a layer 7 load balancer reads the path.',
        'MQTT is not HTTP, and the partners need addresses that never change. A Network Load Balancer forwards TCP and keeps one static address per zone.',
        'Firewall appliances must see every packet without the applications knowing. That is the purpose of a Gateway Load Balancer and its endpoints.',
        'For the IoT service, check cross-zone load balancing: it is off by default on a Network Load Balancer, so either keep the same number of targets in every zone or turn it on.',
      ],
    },
    {
      title: 'Global entry point for a voice service',
      goal: 'A voice chat service uses UDP and runs in Oregon and Frankfurt. Requirements: users connect to the nearer Region, failover within seconds, and corporate customers need two addresses for their firewalls.',
      code: text(`Requirement                    CloudFront   Route 53 latency   Global Accelerator
Carries UDP                    no           yes (DNS only)     yes
Fixed IP addresses             no           no                 yes (two, anycast)
Failover without DNS caching   n/a          no                 yes
Nearest healthy Region         n/a          yes                yes`),
      steps: [
        'CloudFront is out immediately: it serves HTTP and HTTPS.',
        'Route 53 latency routing does send users to the nearer Region, but it hands out the load balancers’ own addresses, and after a failure clients keep using a cached answer until it expires.',
        'Global Accelerator meets all four: static anycast addresses, UDP, health-based routing to the nearest endpoint group, and failover that does not wait for DNS.',
        'The Network Load Balancers in both Regions become its endpoints. Nothing changes inside the Regions.',
      ],
    },
    {
      title: 'Connecting a growing set of VPCs',
      goal: 'A company has three VPCs fully meshed with peering and plans fifteen more, plus a VPN to its headquarters. A partner must call one internal API. Decide the connectivity.',
      code: text(`Need                                   Peering          Transit gateway      PrivateLink
18 VPCs, any-to-any                    153 connections  18 attachments       not a fit
VPN reachable from every VPC           one VPN per VPC  one VPN attachment   not a fit
Partner calls one API, nothing else    exposes the VPC  exposes the VPC      one endpoint service`),
      steps: [
        'Count the mesh: 18 x 17 / 2 = 153 peering connections, each with routes on both sides. That does not scale operationally.',
        'A transit gateway needs one attachment per VPC and one for the VPN, and its route tables give every VPC a path to headquarters.',
        'The partner should not join the network at all. Publishing the API as a PrivateLink endpoint service gives the partner one private entry point and no route to anything else, even if the partner uses the same address range.',
        'Peering remains the right tool for a small, stable number of VPCs with heavy traffic between them, because it has no hub in the path.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Subtracting two addresses per subnet',
      text: 'On a traditional network a subnet loses the network and broadcast addresses. In a VPC it loses five. A `/27` has 27 usable addresses, not 30, which matters when a scale-out target is close to the limit.',
    },
    {
      title: 'Assuming peering is transitive',
      text: 'A hub VPC peered with spokes does not forward traffic between them, and a peer cannot use your internet gateway, NAT gateway or VPN either. For hub-and-spoke routing use a transit gateway.',
    },
    {
      title: 'Using Global Accelerator to "cache" or CloudFront for UDP',
      text: 'The two edge services solve different problems. Global Accelerator never stores content; CloudFront only speaks HTTP and HTTPS. Start from the protocol and from whether responses can be reused.',
    },
    {
      title: 'Choosing geolocation routing for speed',
      text: 'Geolocation routing sends users by where they are, which is a compliance or content decision. The nearest Region on the map is not always the fastest. When the goal is response time, use latency routing.',
    },
    {
      title: 'Putting a whole fleet in a spread placement group',
      text: 'A spread group holds at most seven running instances per Availability Zone. It is for a handful of critical instances. Large fleets that need hardware separation use a partition group; fleets that need speed between nodes use a cluster group and accept that one zone holds them all.',
    },
  ],
  docs: [
    doc(
      'How Elastic Load Balancing works',
      'https://docs.aws.amazon.com/elasticloadbalancing/latest/userguide/how-elastic-load-balancing-works.html',
    ),
    doc('VPC CIDR blocks', 'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-cidr-blocks.html'),
    doc(
      'What is AWS Global Accelerator?',
      'https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html',
    ),
    doc(
      'Choosing a routing policy',
      'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html',
    ),
    doc(
      'What is AWS Transit Gateway?',
      'https://docs.aws.amazon.com/vpc/latest/tgw/what-is-transit-gateway.html',
    ),
    doc(
      'VPC peering basics',
      'https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-basics.html',
    ),
    doc(
      'Placement strategies for your placement groups',
      'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/placement-strategies.html',
    ),
    doc(
      'AWS Direct Connect Resiliency Toolkit',
      'https://docs.aws.amazon.com/directconnect/latest/UserGuide/resiliency_toolkit.html',
    ),
  ],
};

const networkCostLesson: LessonSource = {
  skillId: 'awsa-network-cost',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to keep the network bill low without breaking the design: know which paths are charged, keep heavy traffic off NAT gateways and out of other zones and Regions, buy hybrid connectivity to fit the traffic, cache at the edge where it pays, and use the cost tools to find the next saving.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Compute and storage are billed for what you provision. Network cost is different: it is billed for where your bytes travel. The same gigabyte can be free, cheap or expensive depending on the boundaries it crosses, so cost-optimizing a network means redrawing paths. This lesson gives the relationships (what is charged, and what is cheaper than what). Every amount in the examples is invented and only shows the arithmetic; real rates are on the pricing pages and change.',
    },
    {
      kind: 'list',
      items: [
        'Into AWS from the internet: not charged.',
        'Out of AWS to the internet: charged per gigabyte. Volume tiers lower the rate as usage grows.',
        'Between Availability Zones in one Region: charged per gigabyte in each direction. Within one zone, traffic between private addresses is not charged.',
        'Private or public addressing: keep traffic between your own resources on private addresses. Traffic sent to a public or Elastic IP address is billed as data transfer even when both ends are in the same zone.',
        'Between Regions: charged per gigabyte on the way out of the source Region.',
        'Through a NAT gateway: a processing charge per gigabyte on top of everything else, wherever the traffic is going.',
        'Through a gateway endpoint (S3, DynamoDB): no additional charge. Through an interface endpoint: an hourly charge per zone plus a per-gigabyte charge.',
        'From an AWS origin to CloudFront: not charged. From CloudFront to viewers: charged, along with requests.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  net([Internet])
  subgraph region [Region]
    subgraph aza [Zone A]
      a1[Instance]
      a2[Instance]
      nat[NAT gateway]
    end
    subgraph azb [Zone B]
      b1[Instance]
    end
    gw[S3 gateway endpoint]
    s3[(Amazon S3)]
  end
  other[(Another Region)]
  net -- "in: free" --> a1
  a1 -- "out: per GB" --> net
  a1 -- "same zone, private IP: free" --- a2
  a1 -- "cross-zone: per GB each way" --- b1
  b1 -- "per GB processed + cross-zone" --> nat
  nat --> net
  a2 -- "no charge" --> gw --> s3
  a2 -- "inter-Region: per GB" --> other`,
      caption:
        'Where data transfer is charged. Traffic into AWS from the internet is free and traffic out is charged per gigabyte. Two instances in the same zone talk over private addresses for free; traffic to another zone is charged in each direction. An instance in zone B that uses a NAT gateway in zone A pays NAT processing and cross-zone transfer. Traffic to Amazon S3 through a gateway endpoint has no additional charge, and traffic to another Region is charged per gigabyte.',
    },
    {
      kind: 'paragraph',
      text: 'The NAT gateway deserves special attention because it shows up on so many bills. It has an hourly charge and a per-gigabyte processing charge. Two design questions follow. How many gateways? One shared gateway is cheapest in hours but is a single point of failure and makes other zones pay cross-zone transfer to reach it; one per zone (or a regional NAT gateway, which is billed per zone it is active in) keeps traffic zone-local and survives a zone failure. And what should not go through it at all? Traffic to AWS services, which can use VPC endpoints instead.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'The first thing to check on a high NAT bill is the destination of the traffic. If it is Amazon S3 or DynamoDB, a gateway endpoint removes the processing charge at no cost. If it is another AWS service with heavy traffic, compare the interface endpoint’s hourly and per-gigabyte charges with the NAT processing charge for the same volume.',
    },
    {
      kind: 'paragraph',
      text: 'For hybrid connectivity the trade is fixed cost against per-gigabyte cost and quality. The internet with TLS costs nothing extra and suits public endpoints. A Site-to-Site VPN adds an hourly charge per connection and uses your existing internet line; data leaving AWS is billed as ordinary data transfer out. Direct Connect adds port hours (which rise with port capacity) and a circuit from a provider, and bills data transfer out at its own Direct Connect rate, which for large, steady volumes can make the total lower than the internet path while also giving consistent performance.',
    },
    {
      kind: 'paragraph',
      text: 'Finally, you cannot optimize what you cannot see. AWS Cost Explorer charts cost by service, usage type, account or tag. AWS Budgets alerts when actual or forecasted cost passes a threshold. The AWS Cost and Usage Report (delivered through AWS Data Exports, where the current format is called CUR 2.0) holds every line item with its usage type, such as `DataTransfer-Regional-Bytes` for cross-zone traffic. Cost allocation tags, once activated in the billing console, let all three split network cost by team or application, and consolidated billing in AWS Organizations combines the usage of all accounts so that volume tiers are reached sooner.',
    },
  ],
  concepts: [
    {
      term: 'NAT gateway or NAT instance',
      text: 'A NAT gateway is managed, scales on its own and is redundant within its zone; you pay hours and processing. A NAT instance is an EC2 instance you configure for translation: you pay for the instance, and you own its patching, its sizing and its failover. For production the gateway is the recommendation. A small NAT instance can be the cheaper choice for a tiny, non-critical environment where the hourly charge dominates and downtime is acceptable.',
    },
    {
      term: 'Shared or per-zone NAT gateways',
      text: 'Production: one per Availability Zone with zone-local routes, or a regional NAT gateway. This avoids cross-zone transfer and a shared point of failure. Development and test: one shared gateway is usually enough. The more traffic the other zones send, the faster per-zone gateways pay for themselves.',
    },
    {
      term: 'VPC endpoints as a cost tool',
      text: 'Gateway endpoints are free, so they are always worth adding for S3 and DynamoDB traffic from private subnets. Interface endpoints cost an hourly amount per zone plus a per-gigabyte amount that is typically below NAT processing, so they pay off above a certain volume per service. Below that volume, leaving the traffic on the NAT gateway is cheaper.',
    },
    {
      term: 'Peering or Transit Gateway by cost',
      text: 'A VPC peering connection has no hourly charge and no processing charge; you pay only normal data transfer (nothing within one zone). A transit gateway charges per attachment hour and per gigabyte processed. Heavy traffic between a few VPCs is cheapest over peering; many networks are cheapest to operate with a transit gateway. State which "cheapest" the question means.',
    },
    {
      term: 'Bandwidth for hybrid links',
      text: 'A standard VPN tunnel carries up to about 1.25 Gbps, and a connection has two tunnels for redundancy. For more, add VPN connections on a transit gateway with ECMP, or move to Direct Connect. Direct Connect hosted connections run from 50 Mbps to 25 Gbps and dedicated ports are 1, 10, 100 or 400 Gbps; the speed of a dedicated port cannot be changed later, so choose the smallest size that covers forecast demand.',
    },
    {
      term: 'When a CDN pays',
      text: 'CloudFront lowers cost when the same content is requested many times: cached responses are not fetched from the origin again, which shrinks origin capacity and transfer. Long TTLs, versioned file names and a cache key without needless cookies or query strings raise the cache hit ratio. A price class restricts a distribution to the less expensive edge locations. For unique, per-user responses to users in one place, a CDN adds cost and saves nothing.',
    },
    {
      term: 'Global Accelerator and cost',
      text: 'Global Accelerator charges a fixed hourly fee per accelerator and a premium per gigabyte on top of normal data transfer. It buys performance and failover for traffic that cannot be cached. It is not a cost saver, and for cacheable web content CloudFront is both faster and cheaper.',
    },
    {
      term: 'Throttling',
      text: 'Limiting request rates protects the backend and its bill. Amazon API Gateway throttles at three levels: an account limit per Region, limits per stage or method, and usage plans that give each API key its own rate and quota (REST APIs only). Requests over a limit receive status 429. When clients have no keys, an AWS WAF rate-based rule limits each source address instead.',
    },
    {
      term: 'DNS choices',
      text: 'In Route 53, an alias record points a name, including the zone apex, at an AWS resource such as a load balancer or a distribution, and queries for it are not charged. A CNAME to the same resource is charged per query and cannot be used at the apex.',
    },
  ],
  examples: [
    {
      title: 'One NAT gateway or three?',
      goal: 'A production VPC has private subnets in three zones. Zone A hosts the only NAT gateway. Zones B and C each push 5,000 GB a month through it. Decide whether to add gateways. Rates are illustrative.',
      code: text(`Illustrative rates: gateway 45 per month; cross-zone transfer 0.02 per GB (both directions together)
Processing is identical in both designs and is left out.

One shared gateway
  hours        1 x 45                  =  45
  cross-zone   10,000 GB x 0.02        = 200
  total                                  245     single point of failure

One gateway per zone
  hours        3 x 45                  = 135
  cross-zone   0                       =   0
  total                                  135     zone-independent`),
      steps: [
        'List what differs between the designs: gateway hours and cross-zone transfer. Processing per gigabyte is the same either way.',
        'Shared: 45 for the gateway plus 10,000 GB x 0.02 = 200 for the traffic from the other zones, 245 in all.',
        'Per zone: 3 x 45 = 135 and no cross-zone transfer.',
        'At this volume the resilient design is also the cheaper one. The break-even is where cross-zone transfer equals the two extra gateways: 90 / 0.02 = 4,500 GB a month.',
        'For a development VPC that sends 200 GB a month, the same sum favors a single gateway: 45 + 4 = 49 against 135.',
      ],
    },
    {
      title: 'Is an interface endpoint worth it?',
      goal: 'Containers in two zones pull 6,000 GB of images a month from Amazon ECR and write 300 GB of logs to CloudWatch Logs, all through NAT gateways. Decide which service deserves an interface endpoint. Rates are illustrative.',
      code: text(`Illustrative rates: NAT processing 0.045 per GB; endpoint 7.50 per zone per month + 0.01 per GB

ECR (6,000 GB)
  via NAT        6,000 x 0.045               = 270.00
  via endpoint   2 x 7.50 + 6,000 x 0.01     =  75.00     saves 195.00

CloudWatch Logs (300 GB)
  via NAT        300 x 0.045                 =  13.50
  via endpoint   2 x 7.50 + 300 x 0.01       =  18.00     costs 4.50 more`),
      steps: [
        'For each service compare the NAT processing for its volume with the endpoint’s fixed hours plus its own per-gigabyte charge.',
        'ECR: 270.00 against 75.00. The endpoint wins clearly.',
        'CloudWatch Logs: 13.50 against 18.00. At this volume the fixed hourly charge outweighs the saving, so on cost alone it stays on NAT. A security requirement for private access could still justify it.',
        'The NAT gateways stay in either case, for the traffic that really goes to the internet.',
      ],
    },
    {
      title: 'VPN or Direct Connect for a backup job',
      goal: 'A studio copies rendered footage from AWS to its office: 20,000 GB a month today, 80,000 GB expected next year. Compare a VPN with a 1 Gbps hosted Direct Connect connection. Rates are illustrative.',
      code: text(`Illustrative rates: VPN 35 per month, internet transfer out 0.08 per GB
                    Direct Connect port and circuit 1,500 per month, transfer out 0.02 per GB

                  20,000 GB                      80,000 GB
VPN               35 + 1,600  = 1,635            35 + 6,400  = 6,435
Direct Connect    1,500 + 400 = 1,900            1,500 + 1,600 = 3,100`),
      steps: [
        'Each option has a fixed part and a part that grows with volume.',
        'Today: 1,635 for the VPN against 1,900 for Direct Connect. The VPN is cheaper.',
        'Next year: 6,435 against 3,100. Direct Connect is cheaper by more than half.',
        'Break-even: the fixed difference divided by the rate difference, (1,500 - 35) / (0.08 - 0.02), about 24,400 GB a month.',
        'Decision: stay on the VPN now, and order Direct Connect in time for the growth, since a circuit takes weeks to deliver. Size the port for the forecast, because a dedicated port’s speed cannot be changed afterwards.',
      ],
    },
    {
      title: 'Reviewing a workload’s network bill',
      goal: 'An architect is handed last month’s network lines for a media workload and must propose changes in order of value. Amounts are illustrative.',
      code: text(`Line                                         Amount   Finding                           Proposal
Data transfer out to internet (video files)   5,400   same files requested repeatedly   CloudFront with long TTLs
NAT gateway processing                        2,100   70 % goes to DynamoDB             DynamoDB gateway endpoint
Cross-zone transfer (workers <-> queue hosts) 1,300   batch workers in three zones      workers in the queue's zone
Global Accelerator                              800   site is static HTTP content       remove; CloudFront covers it
Route 53 queries                                 60   CNAMEs to the load balancer       alias records`),
      steps: [
        'Sort by amount and ask of each line which boundary the bytes cross.',
        'Repeated downloads of the same files are a caching problem: CloudFront serves repeats from the edge.',
        'NAT processing toward DynamoDB disappears with a free gateway endpoint: about 70 % of 2,100, or 1,470.',
        'Restartable batch workers gain nothing from zone redundancy; co-locating them with what they talk to removes cross-zone transfer.',
        'An accelerator in front of cacheable content pays a premium for nothing once CloudFront is in place. Alias records are a small but free saving.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Counting only the hourly charge of a NAT gateway',
      text: 'The processing charge per gigabyte, and the cross-zone transfer to reach a gateway in another zone, are often larger than the hours. A design that "saves" two gateways can cost more.',
    },
    {
      title: 'Sending S3 traffic through NAT',
      text: 'Private subnets reach S3 through the NAT gateway unless you add a gateway endpoint. The endpoint is free and removes the processing charge, so leaving it out is paying for nothing.',
    },
    {
      title: 'Assuming Direct Connect is always cheaper, or always dearer',
      text: 'It has a high fixed cost and its own per-gigabyte rate. Whether it wins depends on volume and on whether consistent performance is required. Do the sum for the stated traffic.',
    },
    {
      title: 'Spreading everything across zones by reflex',
      text: 'Multi-AZ is right for anything that must stay available. For restartable batch work, or for chatty components that could prefer a neighbor in their own zone, cross-zone traffic is a cost without a benefit.',
    },
    {
      title: 'Expecting tags to explain last quarter',
      text: 'A tag groups cost only after it has been activated as a cost allocation tag, and only for usage that carried the tag. Tag network resources and activate the keys before the question is asked.',
    },
  ],
  docs: [
    doc(
      'Pricing for NAT gateways',
      'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-pricing.html',
    ),
    doc(
      'Compare NAT gateways and NAT instances',
      'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-comparison.html',
    ),
    doc(
      'Regional NAT gateways',
      'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateways-regional.html',
    ),
    doc(
      'Understanding data transfer charges',
      'https://docs.aws.amazon.com/cur/latest/userguide/cur-data-transfers-charges.html',
    ),
    doc(
      'AWS Site-to-Site VPN quotas',
      'https://docs.aws.amazon.com/vpn/latest/s2svpn/vpn-limits.html',
    ),
    doc(
      'Throttle requests to your REST APIs in API Gateway',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html',
    ),
    doc(
      'Organizing and tracking costs using AWS cost allocation tags',
      'https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html',
    ),
    doc(
      'Choosing between alias and non-alias records',
      'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-choosing-alias-non-alias.html',
    ),
  ],
};

export const networkLessons: readonly LessonSource[] = [
  vpcSecurityLesson,
  applicationProtectionLesson,
  networkPerformanceLesson,
  networkCostLesson,
];
