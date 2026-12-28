import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text } from '../helpers';

const VERSIONS = 'AWS services and exam guide SOA-C03 as of December 2026';

const vpcConnectivityLesson: LessonSource = {
  skillId: 'awso-vpc-connectivity',
  version: 1,
  versions: VERSIONS,
  summary:
    'How an operator configures a VPC so that the intended traffic flows and nothing else does: subnets and routes, gateways, the two packet filters, private paths to AWS services and other VPCs, the network protection services to audit, and the parts of the network that cost money.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A virtual private cloud (VPC) is a private network in one AWS Region, defined by an IPv4 CIDR block between /16 and /28 (and optionally an IPv6 block). It is divided into subnets, and each subnet lives in one Availability Zone. AWS keeps five addresses in every subnet for itself: the first four (network address, the VPC router, the DNS server, one for future use) and the last. A /26 subnet therefore offers 59 usable addresses, not 62. The size of a block cannot be changed later, but a VPC can be given additional, non-overlapping secondary CIDR blocks from which new subnets are created.',
    },
    {
      kind: 'paragraph',
      text: 'Whether a packet leaves a subnet, and where to, is decided by the route table associated with that subnet. Each route pairs a destination range with a target. When several routes match, the most specific one wins (longest prefix match): a route for a /24 beats a route for a /16, which beats the default route `0.0.0.0/0`. Every route table has a `local` route for the VPC itself. A subnet that is not explicitly associated with a route table uses the main route table of the VPC, so the main route table should never contain a route that only some subnets are meant to have.',
    },
    {
      kind: 'list',
      items: [
        'Internet gateway: the door between a VPC and the internet, in both directions. A subnet is public when its route table has a route to an internet gateway; a resource in it also needs a public address.',
        'NAT gateway: lets resources with only private IPv4 addresses open connections to the internet while nothing can connect in. A public NAT gateway is created in a public subnet with an Elastic IP address; private route tables send `0.0.0.0/0` to it.',
        'Egress-only internet gateway: the same outbound-only idea for IPv6. Amazon-provided IPv6 addresses are public, so no translation is needed, only a stateful gateway that refuses connections from outside. It is the target of a `::/0` route.',
        'Virtual private gateway and transit gateway: the targets for routes to a data center or to many VPCs. They are covered in the troubleshooting lesson.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TB
  net([Internet])
  igw[Internet gateway]
  s3[(Amazon S3)]
  subgraph vpc [VPC 10.16.0.0/16]
    subgraph pub [Public subnet: default route to the internet gateway]
      nat[NAT gateway with Elastic IP]
      lb[Load balancer]
    end
    subgraph priv [Private subnet: default route to the NAT gateway]
      app[Application instances]
    end
    gwe[Gateway endpoint: prefix-list route]
  end
  net <--> igw
  igw <--> lb
  lb --> app
  app -->|"0.0.0.0/0"| nat
  nat --> igw
  app -->|"S3 prefix list"| gwe
  gwe --> s3`,
      caption:
        'A VPC with a public and a private subnet. The load balancer and the NAT gateway sit in the public subnet, whose default route points at the internet gateway. Application instances in the private subnet reach the internet through the NAT gateway and reach Amazon S3 through a gateway endpoint, which is a more specific route than the default route.',
    },
    {
      kind: 'paragraph',
      text: 'Two filters decide which packets are accepted. A security group is attached to a network interface, contains allow rules only, and is stateful: the reply to an allowed connection is always let through. A rule can name an address range, a prefix list or another security group as its source, which is how "only the application tier may reach the database" is written without knowing any address. A network ACL is attached to a subnet, contains numbered allow and deny rules that are evaluated from the lowest number until one matches, and is stateless: the reply is checked on its own, so the rules must also allow the ephemeral ports that replies use (1024-65535 covers every client type). The default network ACL allows everything; a custom one denies everything until rules are added.',
    },
    {
      kind: 'paragraph',
      text: 'Private subnets often need AWS services and other VPCs without touching the internet. A VPC endpoint gives a private path to a service. A VPC peering connection joins two VPCs so that their resources talk over private addresses. AWS PrivateLink publishes a single service to other VPCs without joining the networks at all. The concepts below describe each, followed by the protection services an operator is asked to audit and the network charges worth watching.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'When traffic fails, check in the order a packet travels: a route out of the source subnet, the filters at both ends in both directions, and a route back. Most configuration faults are a missing route on one side or a stateless rule that forgot the reply.',
    },
  ],
  concepts: [
    {
      term: 'NAT gateway, zonal and regional',
      text: 'A classic NAT gateway is zonal: it lives in one Availability Zone and is redundant only there, so the usual setup is one per zone, used by the private subnets of the same zone. It supports TCP, UDP and ICMP, cannot have a security group, and is billed per hour and per gigabyte processed. A newer regional NAT gateway is a single resource that expands across zones automatically and needs no public subnet. A NAT instance is the self-managed predecessor: an EC2 instance you patch and fail over yourself, with the source/destination check turned off; it can do port forwarding, which the managed gateway cannot.',
    },
    {
      term: 'Gateway endpoint',
      text: 'Available for Amazon S3 and DynamoDB. Associating the endpoint with a route table adds a route whose destination is the prefix list of the service, so traffic to the service leaves through the endpoint instead of the default route. It has no additional charge and supports an endpoint policy. It serves only traffic that starts in its own VPC: not a data center, not a peered VPC, not traffic arriving through a transit gateway.',
    },
    {
      term: 'Interface endpoint',
      text: 'A network interface with a private address in each subnet you choose, available for most AWS services and powered by AWS PrivateLink. It has a security group (which must allow HTTPS from the clients), optionally an endpoint policy, and private DNS: with both VPC attributes `enableDnsSupport` and `enableDnsHostnames` on, the normal service name resolves to the endpoint. Because it is an ordinary private address, it is reachable from connected networks. It is billed per hour in each zone and per gigabyte.',
    },
    {
      term: 'Endpoint service (AWS PrivateLink)',
      text: 'Your own service, placed behind a Network Load Balancer (or Gateway Load Balancer) and published for other VPCs. Consumers create interface endpoints to it; connections start only on the consumer side, the provider can require acceptance of each request and limit which principals may connect, and no routes between the two networks exist.',
    },
    {
      term: 'VPC peering',
      text: 'A one-to-one connection between two VPCs, in the same or different accounts and Regions, whose CIDR blocks must not overlap. Nothing is routed until each side adds a route to the other. It is not transitive (traffic cannot pass through a VPC to a third one) and gives no access to the gateways, VPN connections or gateway endpoints of the peer. A security group rule may reference a group in the peer VPC only when both are in the same Region.',
    },
    {
      term: 'AWS WAF',
      text: 'A web application firewall for HTTP and HTTPS requests. A web ACL (the newer console calls it a protection pack) holds rules evaluated in priority order, lowest number first. Allow and Block end the evaluation; Count records the match and continues, which is how a rule is tested. Requests that no rule ended receive the default action. A web ACL is associated with resources such as an Application Load Balancer, an API Gateway REST API or an AppSync API in its Region; for a CloudFront distribution it must have the global scope, created through `us-east-1`. Logging is optional and its destination name must start with `aws-waf-logs-`.',
    },
    {
      term: 'AWS Shield',
      text: 'Protection against distributed denial of service. Shield Standard is automatic and free for every account and covers common network and transport layer attacks. Shield Advanced is a paid subscription for resources you name (CloudFront distributions, Route 53 hosted zones, Global Accelerator accelerators, load balancers, Elastic IP addresses). It adds detailed attack visibility, credits for attack-driven scaling charges, application layer mitigation through AWS WAF, and access to the Shield Response Team for accounts with Business or Enterprise support.',
    },
    {
      term: 'AWS Network Firewall',
      text: 'A managed stateful firewall and intrusion prevention service for a VPC. Firewall endpoints are placed in dedicated subnets, one per zone, and route tables are changed so that traffic passes through them. Rule groups filter by address, port, protocol, domain name and Suricata-compatible signatures. Alert and flow logs exist but must be turned on. It is the tool when any protocol leaving or entering the VPC has to be inspected.',
    },
    {
      term: 'Route 53 Resolver DNS Firewall',
      text: 'Filters the DNS queries that resources in a VPC send through the resolver AWS provides. A rule group, associated with VPCs, pairs domain lists (your own or managed by AWS) with an action: allow, alert (answer and log) or block (answer with no data, a non-existent domain, or an override). It sees DNS only: a connection to a hard-coded address or a query sent to some other resolver is not evaluated. If the firewall cannot evaluate a query, the VPC setting decides: fail closed (the default) or fail open.',
    },
    {
      term: 'What the network costs',
      text: 'Four charges recur in cost reviews. NAT gateways bill per hour and per gigabyte, so bulk traffic to S3 or DynamoDB belongs on a gateway endpoint. Traffic between Availability Zones and between Regions is charged, so a NAT gateway or an interface endpoint in another zone adds transfer on top. Every public IPv4 address is charged, whether it is an Elastic IP address or auto-assigned, attached or idle. Interface endpoints bill per hour and per gigabyte, so one per service per zone adds up.',
    },
  ],
  examples: [
    {
      title: 'Route tables for a two-tier VPC',
      goal: 'Give a web tier internet access in both directions and a worker tier outbound access only, for IPv4 and IPv6.',
      code: text(`rtb-web   (subnet-web-a, subnet-web-b)
  10.16.0.0/16               local
  2001:db8:1a2b:3c00::/56    local
  0.0.0.0/0                  igw-0aa1bb2cc3dd4ee5f
  ::/0                       igw-0aa1bb2cc3dd4ee5f

rtb-work-a   (subnet-work-a)
  10.16.0.0/16               local
  2001:db8:1a2b:3c00::/56    local
  0.0.0.0/0                  nat-0a1a1a1a1a1a1a1a1     (NAT gateway in subnet-web-a)
  ::/0                       eigw-0b2b2b2b2b2b2b2b2
  pl-0example1               vpce-0c3c3c3c3c3c3c3c3    (S3 gateway endpoint)`),
      steps: [
        'The web route table sends both address families to the internet gateway, which makes those subnets public.',
        'The worker route table sends IPv4 to a NAT gateway in the same zone and IPv6 to an egress-only internet gateway, so workers can open connections and nothing can connect to them.',
        'A packet for Amazon S3 matches the default route and the prefix-list route. The prefix list is more specific, so it goes through the gateway endpoint and is never processed by the NAT gateway.',
        'A second worker subnet in another zone gets its own route table pointing at the NAT gateway of that zone. The main route table of the VPC is left with the local routes only.',
      ],
    },
    {
      title: 'A network ACL that remembers the reply',
      goal: 'Allow HTTPS into a subnet of web servers, let the servers call out over HTTPS, and block one abusive range.',
      code: text(`INBOUND
 90   TCP   443          192.0.2.0/24   DENY
100   TCP   443          0.0.0.0/0      ALLOW
110   TCP   1024-65535   0.0.0.0/0      ALLOW    (replies to calls the servers start)
  *   All   All          0.0.0.0/0      DENY

OUTBOUND
100   TCP   1024-65535   0.0.0.0/0      ALLOW    (replies to inbound HTTPS)
110   TCP   443          0.0.0.0/0      ALLOW
  *   All   All          0.0.0.0/0      DENY`),
      steps: [
        'The deny has the lowest number. With a higher number than the allow for port 443 it would never be reached, because evaluation stops at the first match.',
        'A client connects from an ephemeral port to port 443. The reply goes from port 443 back to that ephemeral port, so the outbound list needs the ephemeral range.',
        'When a server calls an external API, the roles swap: outbound to port 443, and the reply comes in to an ephemeral port, which inbound rule 110 allows.',
        'The security groups of the servers need none of the reply rules. They only say: allow 443 in, allow 443 out.',
      ],
    },
    {
      title: 'An endpoint policy that narrows what the endpoint may be used for',
      goal: 'Let workloads in a VPC use an S3 endpoint for one bucket only.',
      code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": "*",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::harbor-invoices-archive/*"
    }
  ]
}`),
      steps: [
        'An endpoint policy does not grant anything by itself. A request through the endpoint must be allowed by the identity policy of the caller, by the bucket policy and by this policy.',
        'A role with full S3 access that tries to list another bucket through this endpoint is denied, because the endpoint policy allows two actions on one bucket.',
        'The bucket can add the other half: a bucket policy condition on `aws:sourceVpce` accepts requests only when they arrive through this endpoint.',
      ],
    },
    {
      title: 'Reading a network cost summary',
      goal: 'Find the cheapest change for a VPC whose network charges doubled (illustrative units, not prices).',
      code: text(`Elastic IP addresses, not associated        6 addresses
Public IPv4 addresses on instances         48 addresses   (instances are behind a load balancer)
NAT gateway hours                           2 gateways
NAT gateway data processed                410 units       (about 85 % to DynamoDB, same Region)
Inter-zone data transfer                   95 units       (zone c has no NAT gateway of its own)`),
      steps: [
        'The largest line is NAT data processing, and most of it goes to DynamoDB. A gateway endpoint for DynamoDB in the private route tables takes that traffic off the NAT gateways at no additional charge.',
        'The 54 public IPv4 addresses are all charged. The idle Elastic IP addresses can be released, and instances that are reached only through a load balancer do not need public addresses.',
        'Zone c sends its internet traffic to a NAT gateway in another zone, which adds inter-zone transfer. Whether a third gateway is cheaper depends on the volume left after the endpoint is in place, so measure again first.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Calling a subnet private because its instances have no public IPv4 address',
      text: 'Privacy is a property of routing. If the route table sends `::/0` to an internet gateway and the subnet has an IPv6 block, every instance in it is reachable over IPv6 as far as routing is concerned. Audit both default routes, and use an egress-only internet gateway for outbound IPv6.',
    },
    {
      title: 'Putting the NAT gateway in the private subnet',
      text: 'It feels natural to place it next to the instances it serves, but a public NAT gateway needs a subnet whose own default route goes to the internet gateway. In a private subnet it is created without complaint and forwards nothing.',
    },
    {
      title: 'Expecting a peering connection to pass traffic along',
      text: 'Peering connects exactly two VPCs. A route that points traffic for a third network, the internet or Amazon S3 at a peering connection is accepted by the route table and the packets are then dropped. Use a peering connection per pair, a transit gateway for many VPCs, and an endpoint or NAT gateway in each VPC that needs one.',
    },
    {
      title: 'Leaving a WAF rule in count mode',
      text: 'Count is for testing: the web ACL reports matches and still lets the requests through. Dashboards full of matches look like protection. An audit should read the action of every rule and rule group override, the default action, and the order, because an early allow rule exempts its matches from everything behind it.',
    },
    {
      title: 'Sending S3 traffic through a NAT gateway',
      text: 'It works, which is why it goes unnoticed until the bill arrives: every gigabyte is processed and charged by the NAT gateway. A gateway endpoint is a route change with no additional charge and no change to the applications.',
    },
  ],
  docs: [
    doc(
      'Amazon VPC User Guide: Configure route tables',
      'https://docs.aws.amazon.com/vpc/latest/userguide/VPC_Route_Tables.html',
    ),
    doc(
      'Amazon VPC User Guide: NAT gateways',
      'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-nat-gateway.html',
    ),
    doc(
      'Amazon VPC User Guide: Network ACLs',
      'https://docs.aws.amazon.com/vpc/latest/userguide/vpc-network-acls.html',
    ),
    doc(
      'AWS PrivateLink: Gateway endpoints',
      'https://docs.aws.amazon.com/vpc/latest/privatelink/gateway-endpoints.html',
    ),
    doc(
      'Amazon VPC Peering: How VPC peering works',
      'https://docs.aws.amazon.com/vpc/latest/peering/vpc-peering-basics.html',
    ),
    doc(
      'AWS WAF Developer Guide: How AWS WAF works',
      'https://docs.aws.amazon.com/waf/latest/developerguide/how-aws-waf-works.html',
    ),
    doc(
      'Amazon Route 53: Resolver DNS Firewall',
      'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resolver-dns-firewall.html',
    ),
  ],
};

const dnsContentDeliveryLesson: LessonSource = {
  skillId: 'awso-dns-content-delivery',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to configure names and delivery in front of a workload: Route 53 hosted zones, records, routing policies and query logs, the Resolver endpoints that join VPC and data center DNS, CloudFront distributions, and AWS Global Accelerator.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'The Domain Name System (DNS) turns names into answers, usually addresses. Amazon Route 53 stores the answers for a domain in a hosted zone. A public hosted zone answers the whole internet. A private hosted zone answers only inside the VPCs associated with it, and those VPCs must have both DNS attributes, `enableDnsSupport` and `enableDnsHostnames`, turned on. The same domain can exist as both (split-view DNS): instances in an associated VPC are then answered from the private zone only. If the private zone lacks a name, the lookup fails; the resolver does not go on to try the public zone.',
    },
    {
      kind: 'paragraph',
      text: 'A record has a name, a type and a time to live (TTL), the number of seconds a resolver may cache the answer. The common types: A (IPv4 address), AAAA (IPv6 address), CNAME (another name), MX (mail servers), TXT (text, often for verification), NS (the name servers of a zone). A CNAME cannot exist at the top of a zone (the zone apex, such as `example.com` itself). An alias record is the Route 53 answer to that: an A or AAAA record that Route 53 fills in from an AWS resource such as a load balancer, a CloudFront distribution or an S3 website endpoint. It is allowed at the apex, costs nothing per query for AWS targets, and takes its TTL from the target.',
    },
    {
      kind: 'paragraph',
      text: 'Several records with the same name and type can coexist when a routing policy tells Route 53 which to answer with:',
    },
    {
      kind: 'list',
      items: [
        'Simple: one record, no logic. Several values in it are all returned, in random order, without health checking.',
        'Weighted: a share per record, weight divided by the sum of weights (0 to 255). Used for gradual shifts and tests.',
        'Latency: the record whose AWS Region gives the user the lowest network latency.',
        'Failover: a primary record while it is healthy, otherwise a secondary (active-passive).',
        'Geolocation: by the location of the user (continent, country, US state). Without a matching record and without a default record, the user gets no answer.',
        'Geoproximity: by distance to the resource, shifted with a bias to enlarge or shrink a catchment area.',
        'Multivalue answer: up to eight healthy records chosen at random, each with an optional health check.',
        'IP-based: by the source address range of the query, using CIDR collections you define.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Inside a VPC, names are resolved by Route 53 VPC Resolver (called Route 53 Resolver until recently, and still under that name in the exam guide), reachable at the base address of the VPC range plus two. It answers private hosted zones, VPC-internal names and public names. It knows nothing about a data center, and a data center cannot query it directly. Resolver endpoints close both gaps, as the diagram shows.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  subgraph dc [Data center]
    dcdns[On-premises DNS servers]
    srv[Servers]
  end
  subgraph vpc [VPC]
    inst[Instances]
    res[VPC Resolver]
    inb[Inbound endpoint]
    outb[Outbound endpoint]
    phz[(Private hosted zone)]
  end
  srv --> dcdns
  dcdns -->|"forwards AWS names"| inb
  inb --> res
  inst --> res
  res --> phz
  res -->|"forwarding rule matches"| outb
  outb -->|"over VPN or Direct Connect"| dcdns`,
      caption:
        'Hybrid DNS with Resolver endpoints. On-premises DNS servers forward queries for AWS names to an inbound endpoint, which hands them to the VPC Resolver and its private hosted zones. In the other direction, the Resolver sends queries that match a forwarding rule through an outbound endpoint to the on-premises DNS servers.',
    },
    {
      kind: 'paragraph',
      text: 'Delivery is the second half of this skill. Amazon CloudFront is a content delivery network: viewers connect to a nearby edge location, which answers from its cache or fetches from your origin. A distribution has origins (where content comes from), cache behaviors (which settings apply to which paths) and a domain name such as `d111111abcdef8.cloudfront.net`, to which you add your own names. AWS Global Accelerator solves a different problem: it gives an application fixed entry addresses and carries TCP or UDP connections over the AWS network to endpoints in one or more Regions, with no caching.',
    },
  ],
  concepts: [
    {
      term: 'Health checks and failover',
      text: 'Route 53 only stops answering with a record when it has a health signal for it. Three sources exist: a health check that connects to an endpoint, a calculated health check that combines others, and a health check that follows a CloudWatch alarm. Endpoint checkers run outside your VPC and cannot reach private addresses, so internal resources are usually checked through an alarm. An alias record can instead use Evaluate Target Health, which for a load balancer means "healthy while it has healthy targets". When no record at all is healthy, Route 53 treats all of them as healthy and answers anyway.',
    },
    {
      term: 'Query logging',
      text: 'Two different logs. Query logging on a public hosted zone records the queries that resolvers on the internet send to Route 53 for that zone; it writes to a CloudWatch Logs group that must be in `us-east-1` and must permit Route 53 through a resource policy. Answers served from a resolver cache never reach Route 53 and are not logged. Resolver query logging records the lookups that resources in chosen VPCs make, for any name, plus what DNS Firewall did with them, and delivers to CloudWatch Logs, Amazon S3 or Amazon Data Firehose.',
    },
    {
      term: 'Resolver endpoints and rules',
      text: 'An inbound endpoint is a set of network interfaces in your subnets that outside resolvers forward to. An outbound endpoint is the set of interfaces that forwarded queries leave from; its security group must allow TCP and UDP port 53 to the target servers. A forwarding rule names a domain and target addresses and takes effect only in the VPCs it is associated with. When several rules match a name, the most specific domain wins. Rules can be shared with other accounts through AWS Resource Access Manager (AWS RAM), so one outbound endpoint can serve many VPCs.',
    },
    {
      term: 'Origins and origin access control',
      text: 'An S3 bucket used through its REST endpoint is an S3 origin; anything else that speaks HTTP, including an S3 static website endpoint, is a custom origin. For an S3 origin, origin access control (OAC) lets CloudFront sign its requests so that the bucket can stay private: the bucket policy allows the service principal `cloudfront.amazonaws.com` on condition that the request comes from your distribution. OAC replaces the older origin access identity (OAI). An origin group pairs a primary and a secondary origin and retries on the status codes you select, for GET, HEAD and OPTIONS requests only.',
    },
    {
      term: 'Cache behaviors',
      text: 'A behavior ties a path pattern such as `/media/*` to an origin and to policies. CloudFront checks the patterns in the order they are listed and uses the first that matches; the default behavior (`*`) is always last. Per behavior you set the viewer protocol policy (HTTP and HTTPS, Redirect HTTP to HTTPS, or HTTPS only, which answers HTTP with a 403), the allowed methods, and whether viewer access is restricted to signed URLs or signed cookies.',
    },
    {
      term: 'Cache policy and origin request policy',
      text: 'The cache policy defines the cache key (which headers, cookies and query strings distinguish one cached object from another, beyond the path) and the minimum, default and maximum TTL. The origin request policy lists extra values to send to the origin without making them part of the key. Managed policies cover the common cases: `CachingOptimized` for static files, `CachingDisabled` for dynamic paths, and `AllViewer` as an origin request policy that passes everything on.',
    },
    {
      term: 'Alternate domain names and certificates',
      text: 'To serve `www.example.com` from a distribution, add it as an alternate domain name (CNAME) and attach a certificate that covers it. The certificate must be in AWS Certificate Manager in `us-east-1`, wherever the origin is. Then create the DNS record: an alias record in Route 53, which also works at the apex. A name that points at a distribution without being listed on it is answered with a 403.',
    },
    {
      term: 'Restricting viewers',
      text: 'Geographic restriction allows or denies whole countries for a distribution. Signed URLs (one file each) and signed cookies (many files, unchanged URLs) let your application decide who may fetch content and until when; CloudFront verifies them with public keys in a trusted key group. These restrict viewers. OAC restricts who may read the origin. A private site needs both.',
    },
    {
      term: 'Global Accelerator',
      text: 'An accelerator provides two static anycast IPv4 addresses. A listener accepts TCP or UDP on chosen ports and forwards to endpoint groups, one per Region, containing load balancers, EC2 instances or Elastic IP addresses. The traffic dial of an endpoint group (0 to 100) scales down the share of traffic a Region receives; endpoint weights divide traffic among the endpoints inside one group. Health checks move connections away from failed endpoints without waiting for DNS caches.',
    },
  ],
  examples: [
    {
      title: 'A weighted shift with a safety net',
      goal: 'Send a tenth of DNS answers to a new stack and take it out of rotation automatically if it fails.',
      code: json(`[
  {
    "Name": "orders.example.org.", "Type": "A", "SetIdentifier": "stable", "Weight": 180,
    "AliasTarget": { "DNSName": "dualstack.orders-stable-111222333.eu-south-1.elb.amazonaws.com.", "EvaluateTargetHealth": true }
  },
  {
    "Name": "orders.example.org.", "Type": "A", "SetIdentifier": "candidate", "Weight": 20,
    "AliasTarget": { "DNSName": "dualstack.orders-candidate-444555666.eu-south-1.elb.amazonaws.com.", "EvaluateTargetHealth": true }
  }
]`),
      steps: [
        'The weights add up to 200, so the candidate receives 20 in 200 answers: a tenth.',
        'Both records are alias records, so they need no TTL and can sit at any name, including the apex.',
        'Target health evaluation ties each record to its load balancer. If the candidate has no healthy targets, Route 53 answers with the stable record only.',
        'To finish the rollout, raise the candidate weight step by step. Setting a weight to 0 takes a record out of normal answers; it is used again only if every record with a weight above zero is unhealthy.',
      ],
    },
    {
      title: 'Forwarding one domain to a data center',
      goal: 'Let instances resolve names under `plant.example.corp`, which only on-premises DNS servers know.',
      code: text(`Outbound endpoint  rslvr-out-7c1d0e9f8a2b3c4d
  subnets          subnet-shared-a, subnet-shared-b      (one address in each)
  security group   outbound TCP and UDP 53 to 172.31.250.0/28

Resolver rule      to-plant
  type             FORWARD
  domain name      plant.example.corp
  targets          172.31.250.4:53, 172.31.250.5:53
  outbound endpoint rslvr-out-7c1d0e9f8a2b3c4d
  associated VPCs  vpc-shared, vpc-analytics (shared through AWS RAM)`),
      steps: [
        'The endpoint has addresses in two zones so that forwarding survives the loss of one.',
        'The rule matches `plant.example.corp` and everything below it. All other names are still answered by the VPC Resolver, including private hosted zones.',
        'The rule works only in VPCs it is associated with. The analytics VPC belongs to another account, which received the rule through AWS RAM and associated it; no second endpoint was needed.',
        'For the opposite direction (on-premises servers resolving a private hosted zone) an inbound endpoint is added and the on-premises DNS servers forward to its addresses.',
      ],
    },
    {
      title: 'A distribution with a static and a dynamic part',
      goal: 'Serve a single-page application from a private bucket and its API from a load balancer under one domain.',
      code: text(`Alternate domain name   app.example.org        certificate: ACM, us-east-1
Origins
  spa-bucket   harbor-spa-prod.s3.eu-south-1.amazonaws.com    origin access control: yes
  api-alb      api-origin.example.org                         custom origin, HTTPS only
Behaviors (in order)
  /api/*       api-alb      CachingDisabled   origin request policy AllViewer   all methods
  Default (*)  spa-bucket   CachingOptimized  Redirect HTTP to HTTPS                            GET, HEAD`),
      steps: [
        'The bucket origin uses the REST endpoint, so OAC applies and the bucket policy admits only this distribution.',
        'The API behavior is listed first. Requests under `/api/` skip the cache and are forwarded with their headers, cookies and query strings.',
        'Everything else matches the default behavior and is cached with a key of path only, which gives a high hit ratio for static files.',
        'The certificate lives in `us-east-1` although the bucket and the load balancer are in Milan. An alias record for `app.example.org` points at the distribution.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Lowering the TTL at the moment of the change',
      text: 'Resolvers that already hold the record keep it for the old TTL. A lower TTL helps only after the old one has run out everywhere, so publish it at least one old TTL before the migration, and raise it again afterwards.',
    },
    {
      title: 'A failover record without a health signal',
      text: 'A primary record with no health check and no target health evaluation is always considered healthy, so the secondary is never used. Every record that should be able to fail needs a signal; the last resort usually does not.',
    },
    {
      title: 'Requesting the CloudFront certificate in the Region of the origin',
      text: 'ACM certificates are regional, and CloudFront only reads `us-east-1`. The same rule applies to a WAF web ACL for a distribution. A load balancer origin needs its own certificate in its own Region.',
    },
    {
      title: 'Putting everything the origin needs into the cache key',
      text: 'Each distinct value in the cache key creates another cached copy. Values the origin wants to see but that do not change the response belong in an origin request policy.',
    },
    {
      title: 'Using an S3 website endpoint and expecting a private bucket',
      text: 'The website endpoint is a custom origin over plain HTTP and cannot receive signed requests, so the bucket has to be public. Use the REST endpoint with OAC when the bucket must be private.',
    },
  ],
  docs: [
    doc(
      'Amazon Route 53: Choosing a routing policy',
      'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/routing-policy.html',
    ),
    doc(
      'Amazon Route 53: Choosing between alias and non-alias records',
      'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-choosing-alias-non-alias.html',
    ),
    doc(
      'Amazon Route 53: What is Route 53 VPC Resolver?',
      'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resolver.html',
    ),
    doc(
      'Amazon Route 53: Public DNS query logging',
      'https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/query-logs.html',
    ),
    doc(
      'Amazon CloudFront: Restrict access to an Amazon S3 origin',
      'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html',
    ),
    doc(
      'Amazon CloudFront: Control the cache key with a policy',
      'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/controlling-the-cache-key.html',
    ),
    doc(
      'AWS Global Accelerator: What is AWS Global Accelerator?',
      'https://docs.aws.amazon.com/global-accelerator/latest/dg/what-is-global-accelerator.html',
    ),
  ],
};

const networkTroubleshootingLesson: LessonSource = {
  skillId: 'awso-network-troubleshooting',
  version: 1,
  versions: VERSIONS,
  summary:
    'A method and a set of evidence sources for finding why traffic does not arrive: routes, flow logs, Reachability Analyzer, load balancer, WAF and CloudFront logs, CloudFront caching, VPN and Direct Connect, and the CloudWatch network monitoring features.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Network faults look alike from the outside: something times out. The way through is to follow the packet and ask, at each step, for evidence instead of guesses. Work from the bottom up: is there a route from the source toward the destination, do the filters at both ends allow the packet and its reply, is there a route back, and only then, does the application answer? A timeout usually means a packet was dropped silently (a route or a filter). An immediate refusal or an HTTP error means something answered, so the network delivered the packet.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  start([Connection fails]) --> kind{Timeout or an answer?}
  kind -->|"Refused or HTTP error"| app[Host or application: listener, service, status code]
  kind -->|Timeout| route{Route from source to destination?}
  route -->|No| fixroute[Route table, transit gateway, NAT or VPN route]
  route -->|Yes| logs{Flow log at the destination interface}
  logs -->|"No record"| upstream[Dropped before arrival: routing or a gateway on the way]
  logs -->|"REJECT on the request"| inbound[Security group or network ACL inbound]
  logs -->|"ACCEPT, then REJECT on the reply"| nacl[Network ACL outbound: stateless]
  logs -->|"ACCEPT both ways"| app`,
      caption:
        'A decision path for a failed connection. An answer of any kind points at the host or application. A timeout leads to routing first, then to the flow log of the destination interface: no record means the packet was lost on the way, a rejected request points at an inbound filter, an accepted request with a rejected reply points at a network ACL, and accepted records in both directions lead back to the application.',
    },
    {
      kind: 'paragraph',
      text: 'VPC Flow Logs are the main evidence inside a VPC. A flow log is created for a network interface, a subnet or a whole VPC and delivers records to CloudWatch Logs, Amazon S3 or Amazon Data Firehose. Each record summarizes one flow during a capture window. The default format has these fields, in this order: version, account ID, interface ID, source address, destination address, source port, destination port, protocol number (6 is TCP, 17 UDP, 1 ICMP), packets, bytes, start, end, action and log status. The action is `ACCEPT` or `REJECT`. The log status `OK` means logging worked, `NODATA` that the interface saw no traffic, `SKIPDATA` that records were lost.',
    },
    {
      kind: 'paragraph',
      text: 'Two rules make flow logs readable. First, the direction is whatever the addresses say: if the destination is the address of the interface, the record is inbound. Second, security groups are stateful and network ACLs are not. A request that is accepted while its reply is rejected can only be the work of a network ACL. A flow log cannot be edited after creation, so extra fields such as `pkt-srcaddr` and `pkt-dstaddr` (the original addresses when a NAT gateway or load balancer is in between) or `tcp-flags` require a new flow log with a custom format.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Flow logs do not record everything. Queries to the Amazon DNS server, the instance metadata and time services at `169.254.169.254` and `169.254.169.123`, DHCP and Windows license activation are left out, and records arrive minutes late. For DNS evidence use Resolver query logging.',
    },
    {
      kind: 'paragraph',
      text: 'Above the VPC, each service on the path keeps its own evidence. An Application Load Balancer writes access logs to S3 and publishes metrics that separate its own errors from those of the targets. AWS WAF logs name the rule that decided each request. CloudFront has standard logs and real-time logs with a result type per request. For connections to a data center, Site-to-Site VPN publishes a tunnel state metric and tunnel activity logs. The concepts below go through them one by one.',
    },
  ],
  concepts: [
    {
      term: 'Reachability Analyzer and Network Access Analyzer',
      text: 'Reachability Analyzer answers "can this source reach that destination on this port?" by analyzing configuration: route tables, security groups, network ACLs, load balancers, NAT gateways, peering connections and transit gateways. It returns the path hop by hop or names the blocking component. It sends no packets, so it cannot see a stopped service or a host firewall. Network Access Analyzer asks the opposite question: given a rule such as "nothing from the internet may reach the database subnets", it finds every path that violates it.',
    },
    {
      term: 'NAT gateway faults',
      text: 'Check four things. The private route table must have a default route to the NAT gateway. The NAT gateway must be in a subnet whose default route goes to an internet gateway. The gateway must be in the `available` state. And its metrics must be clean: `ErrorPortAllocation` above zero means it ran out of source ports, because one address supports about 55,000 simultaneous connections to a single destination; add secondary addresses or reduce concurrent connections. An idle connection is dropped after 350 seconds, which `IdleTimeoutCount` counts; long-lived idle connections need TCP keepalive below that.',
    },
    {
      term: 'Transit gateway routing',
      text: 'A transit gateway connects VPCs, VPN connections and Direct Connect gateways through attachments. Each attachment is associated with exactly one transit gateway route table, in which its traffic is looked up, and can propagate its routes into one or more route tables. A destination is reachable only if the route table associated with the source attachment contains a route for it, and the VPC route tables on both sides point at the transit gateway. The most specific route wins, static routes beat propagated routes of the same prefix, and a blackhole route drops whatever matches it. A VPC attachment uses one subnet per Availability Zone; zones without one cannot use the attachment.',
    },
    {
      term: 'Load balancer 5xx codes',
      text: 'For an Application Load Balancer the code names the failing leg. 502: the target answered badly or closed the connection, for example a target keep-alive shorter than the idle timeout of the load balancer. 503: the target group has no registered targets. 504: no connection to the target within ten seconds, or no response before the idle timeout; security groups or network ACLs between load balancer and targets are common causes. In access logs, `elb_status_code` is what the client received and `target_status_code` what the target sent (`-` if nothing). The metric `HTTPCode_ELB_5XX_Count` counts errors the load balancer generated; `HTTPCode_Target_5XX_Count` counts errors from the application.',
    },
    {
      term: 'AWS WAF logs',
      text: 'A web ACL log record contains the `action` taken, the `terminatingRuleId` and `terminatingRuleType` of the rule that ended the evaluation (`Default_Action` when no rule did), `nonTerminatingMatchingRules` for rules in count mode that matched, and the request itself (client address, country, URI, headers). Blocked requests surface as 403 at the client, so the log is how a false positive is traced to a rule.',
    },
    {
      term: 'CloudFront caching problems',
      text: 'Three recurring ones. A low cache hit ratio comes from a cache key that is too wide: headers, cookies or query strings that differ per viewer but do not change the response. Stale content comes from long TTLs on names that are reused: remove the old copy with an invalidation (`/path` or `/path/*`), or better, publish under versioned file names. Sticky errors come from error caching: CloudFront caches error responses for the error caching minimum TTL, ten seconds by default. In the logs, `x-edge-result-type` shows `Hit`, `RefreshHit`, `Miss` or `Error` per request; the additional metric `CacheHitRate` shows the trend. Standard logs go to CloudWatch Logs, Firehose or S3 with a delay; real-time logs go to Kinesis Data Streams within seconds.',
    },
    {
      term: 'Site-to-Site VPN',
      text: 'A connection between a virtual private gateway or transit gateway and a customer gateway device. It always has two tunnels that end in different Availability Zones; configure both. Routing is static (you list the on-premises ranges) or dynamic (BGP). The VPC route tables need routes to the on-premises ranges, added by hand or by enabling route propagation. By default the customer gateway must start the tunnel by sending traffic, so an idle tunnel can be down until the data center side talks. The `TunnelState` metric is 1 when a tunnel is up and 0 when it is down, and tunnel activity logs in CloudWatch Logs show IKE negotiation errors such as a pre-shared key mismatch.',
    },
    {
      term: 'Client VPN and Direct Connect',
      text: 'AWS Client VPN connects individual users. Its endpoint has a client address range (which must not overlap the networks it reaches), associated subnets, a route table and authorization rules. A destination needs both a route and an authorization rule; access is denied by default. With split-tunnel off, all traffic of the client goes through the VPN; with it on, only traffic for the endpoint routes does. AWS Direct Connect is a dedicated physical link. Diagnose it by layer: light levels and the cross-connect, then the VLAN, then the BGP session (ASNs, peer addresses, MD5 key). Its traffic is not encrypted unless MACsec or a VPN over the link is added.',
    },
    {
      term: 'CloudWatch network monitoring',
      text: 'Four features, told apart by the path they watch. Internet Monitor: availability and performance between your application and its users on the internet, by city and network provider, from data AWS already collects. Network Synthetic Monitor: packet loss and round-trip time of probes from a VPC subnet to an on-premises address, with nothing to install. Network Flow Monitor: TCP performance of your own workload traffic, gathered by agents on instances, with a network health indicator that says whether the AWS network was the cause. Performance Monitor: degradation on AWS network paths between zones, Regions and services for selected VPCs.',
    },
  ],
  examples: [
    {
      title: 'Two flow log records and what they prove',
      goal: 'Find out why a monitoring server cannot poll an agent on TCP 9100.',
      code: text(`2 111122223333 eni-0d4c3b2a1f0e9d8c7 10.3.7.20 10.3.1.15 38412 9100 6 5 300 1766900000 1766900058 ACCEPT OK
2 111122223333 eni-0d4c3b2a1f0e9d8c7 10.3.1.15 10.3.7.20 9100 38412 6 5 280 1766900000 1766900058 REJECT OK`),
      steps: [
        'The interface belongs to the agent at `10.3.1.15`. In the first record that address is the destination, so it is the request arriving on port 9100, and it was accepted by the network ACL and the security group.',
        'In the second record the agent is the source and port 9100 the source port: it is the reply. It was rejected.',
        'The security group cannot be the cause, because it lets the reply to an accepted connection out automatically. The outbound rules of the network ACL on the agent subnet do not allow the ephemeral port 38412.',
        'Had there been a single rejected record for the request, the inbound side would be at fault, and the next step would be to compare the security group with the network ACL.',
      ],
    },
    {
      title: 'A transit gateway route table that explains a one-way failure',
      goal: 'Find why the tools VPC reaches the staging VPC but not the other way around.',
      code: text(`tgw-rtb-tools       associated: attach-tools
  10.72.0.0/16   attach-staging   propagated   active

tgw-rtb-staging     associated: attach-staging
  (no routes)

VPC route tables
  tools    10.72.0.0/16 -> tgw     staging    10.71.0.0/16 -> tgw`),
      steps: [
        'Packets from the tools attachment are looked up in the route table associated with it, which has a route for the staging range. They arrive.',
        'Replies from the staging attachment are looked up in its own route table, which is empty, so they are dropped at the transit gateway.',
        'The fix is to propagate the tools attachment into `tgw-rtb-staging` or add a static route for `10.71.0.0/16` there.',
        'Flow logs in the staging VPC would show the request and the reply both accepted, which is the sign that the loss happens beyond the VPC.',
      ],
    },
    {
      title: 'Load balancer metrics that name the failing leg',
      goal: 'Decide whether a wave of errors is an application problem or a connectivity problem.',
      code: text(`Application Load Balancer  app/checkout-prod   14:00-14:10
  HTTPCode_ELB_5XX_Count        Sum   2,310
  HTTPCode_ELB_504_Count        Sum   2,310
  HTTPCode_Target_5XX_Count     Sum   0
  TargetConnectionErrorCount    Sum   2,290
  UnHealthyHostCount            Max   6    (of 6)

Access log sample
  elb_status_code 504   target_status_code -   target_processing_time -1`),
      steps: [
        'Every error was generated by the load balancer; the targets returned no error of their own. The application did not fail a request it received.',
        'Connection errors match the 504 count, and no target status exists: the load balancer could not open connections to the targets.',
        'All targets turned unhealthy at once, which points at something shared: a security group rule on the targets, a network ACL on their subnets, or the service being down on all of them.',
        'The next check is the target security group (does it still allow the load balancer security group on the application port?) and the most recent change to the network ACL.',
      ],
    },
    {
      title: 'A CloudFront log excerpt with a poor hit ratio',
      goal: 'Explain why identical images are fetched from the origin again and again.',
      code: text(`x-edge-result-type  cs-uri-stem          cs-uri-query
Miss                /img/hero.webp       ref=newsletter-0412
Miss                /img/hero.webp       ref=partner-site
Miss                /img/hero.webp       ref=newsletter-0412&session=8f31
Hit                 /img/hero.webp       ref=newsletter-0412`),
      steps: [
        'The path is the same in every line, but the query string differs, and each new query string is a miss. The cache policy includes all query strings in the cache key.',
        'The `ref` and `session` parameters do not change the image, so they should not be in the key. A cache policy with no query strings (or an allow list of the ones that matter) makes all four requests share one object.',
        'If the origin wants `ref` for its statistics, an origin request policy can still pass it on.',
        'After the change, watch the cache hit rate metric for the behavior instead of sampling log lines.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Reading a flow log record without working out its direction',
      text: 'The same record means opposite things depending on which address is the interface. Decide first which side is local, then which port is the service port; only then does `REJECT` say which rule list to open.',
    },
    {
      title: 'Treating "reachable" as "working"',
      text: 'Reachability Analyzer and accepted flow log records prove that the VPC delivers packets. They say nothing about a service that is not listening, a host firewall, a full disk or an expired certificate. When the network evidence is clean, move to the host.',
    },
    {
      title: 'Invalidating on every release',
      text: 'Invalidation fixes one bad file. As a release process it is slow, leaves browser caches untouched, cannot be rolled back and is charged beyond a monthly allowance of paths. Versioned file names with a short TTL on the page that references them avoid all four.',
    },
    {
      title: 'Configuring one VPN tunnel',
      text: 'The connection works with one tunnel until AWS performs maintenance on that endpoint. Configure both tunnels and alarm on `TunnelState`, so that the loss of one is noticed while the other still carries traffic.',
    },
    {
      title: 'Adding a Client VPN route and forgetting the authorization rule',
      text: 'The two look redundant, so one is often skipped. A route without an authorization rule delivers nothing; an authorization rule without a route has nowhere to send the traffic. Destinations beyond the VPC need both.',
    },
  ],
  docs: [
    doc(
      'Amazon VPC User Guide: Flow log records',
      'https://docs.aws.amazon.com/vpc/latest/userguide/flow-log-records.html',
    ),
    doc(
      'Amazon VPC User Guide: Troubleshoot NAT gateways',
      'https://docs.aws.amazon.com/vpc/latest/userguide/nat-gateway-troubleshooting.html',
    ),
    doc(
      'Reachability Analyzer: What is Reachability Analyzer?',
      'https://docs.aws.amazon.com/vpc/latest/reachability/what-is-reachability-analyzer.html',
    ),
    doc(
      'Elastic Load Balancing: Troubleshoot your Application Load Balancers',
      'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/load-balancer-troubleshooting.html',
    ),
    doc(
      'Amazon CloudFront: Invalidate files to remove content',
      'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/Invalidation.html',
    ),
    doc(
      'AWS Site-to-Site VPN: Troubleshooting',
      'https://docs.aws.amazon.com/vpn/latest/s2svpn/Troubleshooting.html',
    ),
    doc(
      'Amazon CloudWatch: Network monitoring',
      'https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch-Network-Monitoring-Sections.html',
    ),
  ],
};

export const networkingLessons: readonly LessonSource[] = [
  vpcConnectivityLesson,
  dnsContentDeliveryLesson,
  networkTroubleshootingLesson,
];
