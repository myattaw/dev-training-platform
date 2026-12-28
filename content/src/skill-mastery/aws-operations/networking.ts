import type { QuestionSource } from '@pracstack/content-model';
import { json, plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Networking and content delivery (SOA-C03 domain 5): configuring a VPC and
 * private connectivity, auditing network protection, network cost, Route 53,
 * CloudFront and Global Accelerator, and troubleshooting connectivity from
 * routes, flow logs, access logs and metrics. Artifacts are shown as text;
 * nothing runs against AWS, so every key is reviewed by hand.
 */

// SOA-C03 5.1.1, 5.1.2, 5.1.3, 5.1.4
const vpcConnectivity: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-vpc-connectivity-subnet-addressing',
    1,
    'Count the addresses in the block, then subtract the ones AWS keeps for itself in every subnet.',
    [
      {
        key: 'reserved-addresses',
        question:
          'An operator creates the subnet below and plans to place 254 network interfaces in it. How many addresses can resources in this subnet actually use?',
        code: plain(`aws ec2 create-subnet \\
  --vpc-id vpc-0a1b2c3d4e5f60718 \\
  --cidr-block 10.40.7.0/24 \\
  --availability-zone eu-west-1a`),
        correct: '251, because AWS reserves five addresses in every subnet',
        wrong: [
          '254, because only the network and broadcast addresses are reserved',
          '256, because a VPC subnet has no broadcast address to set aside',
          '253, because AWS reserves three addresses for the VPC router',
        ],
        why: 'A /24 block holds 256 addresses. In every subnet AWS reserves the first four (network address, VPC router, DNS, future use) and the last one (the broadcast address, which a VPC does not support), which leaves 251. The classic "minus two" rule of on-premises networks undercounts the reservation, so a plan for 254 interfaces needs a larger block.',
      },
      {
        key: 'secondary-cidr',
        difficulty: 3,
        hint: 'An existing block has a fixed size. Think about what can be added beside it.',
        question:
          'A VPC with the single CIDR block `10.60.0.0/20` has no free space left for new subnets, and a new workload needs about 2,000 more addresses in the same VPC. Which action provides them?',
        correct: 'Associate a secondary CIDR block with the VPC and create subnets from it',
        wrong: [
          'Change the prefix length of the existing VPC block from `/20` to `/19`',
          'Enlarge the largest existing subnet so that it spans a second block',
          'Detach the internet gateway so that its reserved addresses are freed',
        ],
        why: 'The size of an existing VPC CIDR block (and of a subnet) cannot be increased or decreased. A VPC can, however, take additional non-overlapping CIDR blocks, and new subnets are then cut from the secondary block; the local route covers them automatically. An internet gateway does not consume subnet addresses, so detaching it frees nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-route-tables',
    2,
    'Several routes can match one destination. Which of them describes the destination most precisely?',
    [
      {
        key: 'public-subnet',
        difficulty: 1,
        hint: 'A subnet has no "public" switch. Look for the thing that connects it to the internet.',
        question:
          'Two subnets in one VPC both contain instances with public IPv4 addresses, yet only one of them is a public subnet. What makes a subnet public?',
        correct: 'Its route table has a route whose target is an internet gateway',
        wrong: [
          'Its instances were launched with the public IP addressing attribute on',
          'Its network ACL has an inbound rule that allows traffic from `0.0.0.0/0`',
          'Its CIDR block was taken from a publicly routable address range',
        ],
        why: 'A subnet is public when the route table associated with it sends traffic directly to an internet gateway. A public IP address without that route is unreachable, a network ACL only filters traffic that the routing already delivers, and the address range of the VPC is never advertised to the internet whatever it is.',
      },
      {
        key: 'longest-prefix',
        question:
          'An instance in a subnet that uses the route table below sends a packet to `10.80.4.25`. Where is the packet sent?',
        code: plain(`Destination      Target
10.20.0.0/16     local
10.80.0.0/16     pcx-0f1e2d3c4b5a69788
10.80.4.0/24     tgw-0aa11bb22cc33dd44
0.0.0.0/0        nat-0123456789abcdef0`),
        correct: 'To the transit gateway, because `10.80.4.0/24` is the most specific match',
        wrong: [
          'To the peering connection, because its route is listed before the others',
          'To the NAT gateway, because the default route applies to non-local traffic',
          'Nowhere: two routes overlap, so the route table drops the packet',
        ],
        why: 'A route table picks the most specific route that matches the destination (longest prefix match). The address matches the /16, the /24 and the default route; the /24 wins. The order of rows has no meaning in a route table, the default route is only the fallback, and overlapping routes of different lengths are normal.',
      },
      {
        key: 'main-route-table',
        difficulty: 3,
        hint: 'A subnet always uses some route table. Which one, if nobody chose?',
        question:
          'A new subnet for database instances was created with no route table association. A scan shows that an instance in it, which received a public IP by mistake, answers from the internet. The evidence is below. What is the cause?',
        code: plain(`rtb-0main0000000000001  (Main: Yes)
  10.90.0.0/16   local
  0.0.0.0/0      igw-0b2c3d4e5f6a70819

rtb-0priv0000000000002  (Main: No)   associated: subnet-app-a, subnet-app-b
  10.90.0.0/16   local
  0.0.0.0/0      nat-0fedcba9876543210

subnet-db-a   explicit association: none`),
        correct:
          'The subnet falls back to the main route table, which routes to the internet gateway',
        wrong: [
          'A subnet without an association has no routes, so the instance is using the NAT gateway',
          'The private route table applies to every subnet that was created after it',
          'The internet gateway serves every subnet of the VPC it is attached to',
        ],
        why: 'A subnet that is not explicitly associated with a route table uses the main route table of the VPC. Here the main table has a default route to the internet gateway, so the new subnet is public. Keeping the main route table free of internet routes, and associating every subnet explicitly, prevents this. An internet gateway only serves subnets whose route table points at it.',
      },
    ],
  ),
  ...selectFamily(
    'awso-vpc-connectivity-nat-requirements',
    2,
    'Follow a packet from a private instance to the internet: every hop needs a route, and the last hop needs an address the internet can answer.',
    [
      {
        key: 'public-nat',
        question:
          'Instances in a private subnet must download operating system updates over IPv4 from the internet, and nothing on the internet may open a connection to them. An operator creates a public NAT gateway. Which conditions must be true for it to work?',
        right: [
          'The NAT gateway is in a subnet whose route table has a route to an internet gateway',
          'An Elastic IP address is associated with the NAT gateway when it is created',
        ],
        wrong: [
          'The NAT gateway is in the same private subnet as the instances it serves',
          'A security group on the NAT gateway allows outbound traffic on port 443',
          'Each private instance has a public IPv4 address for the return traffic',
          'The source/destination check is turned off on the NAT gateway',
        ],
        why: 'A public NAT gateway sits in a public subnet and reaches the internet through the internet gateway using its Elastic IP address; the private route table then sends `0.0.0.0/0` to the NAT gateway. A NAT gateway cannot have a security group, the instances keep private addresses only, and turning off the source/destination check is a task for a self-managed NAT instance, not for the managed gateway.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-nat-availability',
    4,
    'A NAT gateway lives in one Availability Zone. Ask what each private subnet depends on when another zone fails.',
    [
      {
        key: 'per-az',
        question:
          'During an Availability Zone disruption in `us-east-1a`, instances in `us-east-1b` and `us-east-1c` stayed healthy but lost all outbound internet access. The routing is shown below. Which change prevents this next time?',
        code: plain(`nat-0aaaa1111bbbb2222c   subnet-public-1a   (us-east-1a)

rtb-private-1a   0.0.0.0/0 -> nat-0aaaa1111bbbb2222c
rtb-private-1b   0.0.0.0/0 -> nat-0aaaa1111bbbb2222c
rtb-private-1c   0.0.0.0/0 -> nat-0aaaa1111bbbb2222c`),
        correct:
          'Create a NAT gateway in each zone and point each private route table at the one in its own zone',
        wrong: [
          'Add two more Elastic IP addresses to the existing NAT gateway as secondary addresses',
          'Add a second default route to the internet gateway in each private route table as a backup',
          'Move the existing NAT gateway into a private subnet so that it is shielded from the zone',
        ],
        why: 'A zonal NAT gateway is created in one Availability Zone and is redundant only inside it. When that zone is impaired, every subnet that routes through it loses internet access. One gateway per zone, each used by the private subnets of the same zone, removes the dependency (and avoids cross-zone traffic). Secondary addresses add connection capacity, not zones, and a route table cannot hold two routes for the same destination.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-egress-only',
    2,
    'IPv6 addresses assigned by AWS are public. Which gateway lets traffic out without letting connections in?',
    [
      {
        key: 'ipv6-outbound',
        question:
          'Instances in a dual-stack private subnet must reach package repositories over IPv6, but must never accept a connection that starts on the internet. Which route gives them that?',
        correct: 'A `::/0` route to an egress-only internet gateway',
        wrong: [
          'A `::/0` route to the internet gateway of the VPC',
          'A `::/0` route to a public NAT gateway with an Elastic IP',
          'A `::/0` route to a gateway VPC endpoint',
        ],
        why: 'An egress-only internet gateway is the IPv6 counterpart of the outbound-only behavior that NAT gives IPv4: it is stateful, forwards connections that start inside the VPC and blocks connections that start outside. An internet gateway would make the globally unique IPv6 addresses reachable from outside, a NAT gateway translates IPv4 addresses, and gateway endpoints serve Amazon S3 and DynamoDB only.',
      },
      {
        key: 'audit-ipv6',
        difficulty: 4,
        hint: 'Read the two default routes separately: one per address family. Which family has no translation in front of it?',
        question:
          'An audit of the "private" application subnet below finds that its instances accept HTTPS connections from the internet over IPv6. The instance security group allows inbound 443 from `::/0` because a load balancer used to be the only caller. Which change closes the exposure and keeps outbound IPv6 working?',
        code: plain(`rtb-app-private
  10.30.0.0/16              local
  2600:1f18:4a2:9d00::/56   local
  0.0.0.0/0                 nat-0c0ffee0c0ffee0c0
  ::/0                      igw-0d1e2f3a4b5c6d7e8`),
        correct: 'Replace the target of the `::/0` route with an egress-only internet gateway',
        wrong: [
          'Replace the target of the `::/0` route with the NAT gateway that IPv4 uses',
          'Remove the IPv6 CIDR block from the subnet while keeping the `::/0` route',
          'Add a network ACL outbound rule that denies all IPv6 traffic to `::/0`',
        ],
        why: 'The IPv4 default route goes through NAT, so nothing outside can start an IPv4 connection, but the IPv6 default route points at the internet gateway and IPv6 addresses are public: the subnet is public for IPv6. An egress-only internet gateway keeps outbound IPv6 and refuses inbound connections. Denying outbound IPv6 in the network ACL would break the outbound access that must be kept, and removing the IPv6 block removes IPv6 altogether.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-security-groups',
    1,
    'A security group remembers the connections it allowed. What follows for the reply?',
    [
      {
        key: 'stateful',
        question:
          'A web server security group has one inbound rule (TCP 443 from `0.0.0.0/0`) and an operator has deleted all of its outbound rules. Can the server still answer HTTPS requests from clients?',
        correct: 'Yes: replies to allowed inbound connections leave regardless of outbound rules',
        wrong: [
          'No: every reply needs an outbound rule for the ephemeral port range',
          'No: a security group without outbound rules denies all traffic in both directions',
          'Yes, but only to clients that are inside the same VPC as the server',
        ],
        why: 'Security groups are stateful: when an inbound connection is allowed, the response traffic is allowed automatically, whatever the outbound rules say. The missing outbound rules only stop connections that the server itself starts, such as calls to an update repository. Ephemeral port rules for replies are a concern of network ACLs, which are stateless.',
      },
      {
        key: 'group-reference',
        difficulty: 3,
        hint: 'The instances behind the rule change all the time. What stays the same about them?',
        question:
          'An Auto Scaling group of application instances connects to a database on TCP 5432. Instances are replaced several times a day, with new private addresses anywhere in three subnets. The database must accept connections from these instances and from nothing else in those subnets. Which inbound rule on the database security group fits?',
        correct: 'TCP 5432 with the security group of the application instances as the source',
        wrong: [
          'TCP 5432 with the CIDR blocks of the three application subnets as the source',
          'TCP 5432 with the current private addresses of the instances as `/32` sources',
          'TCP 5432 with `0.0.0.0/0` as the source and a deny rule for other instances',
        ],
        why: 'A rule can name another security group as its source: traffic is then allowed from any network interface that has that group attached, however often the instances and their addresses change. Subnet ranges would admit everything else in those subnets, a list of /32 addresses is outdated within hours, and security groups have no deny rules at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-network-acls',
    3,
    'A network ACL looks at every packet on its own and stops at the first rule that matches.',
    [
      {
        key: 'rule-order',
        question:
          'An operator adds rule 200 to the inbound network ACL below to block an abusive range, but requests from `198.51.100.0/24` still reach the web servers. Why?',
        code: plain(`Rule  Protocol  Port  Source            Action
100   TCP       443   0.0.0.0/0         ALLOW
200   TCP       443   198.51.100.0/24   DENY
*     All       All   0.0.0.0/0         DENY`),
        correct: 'Rule 100 matches first, so evaluation stops before rule 200 is reached',
        wrong: [
          'Deny rules in a network ACL only take effect for outbound traffic',
          'The more specific source of rule 200 needs a higher rule number to win',
          'A deny rule is ignored while the security group allows the same traffic',
        ],
        why: 'Network ACL rules are evaluated in ascending rule number, and the first rule that matches decides. The abusive range also matches rule 100, so the packet is allowed and rule 200 is never consulted. The deny must get a number below 100. Specificity plays no part (that is routing), and a network ACL is evaluated independently of security groups.',
      },
      {
        key: 'ephemeral-ports',
        difficulty: 4,
        hint: 'Think about the reply: which port does it leave from, and which port is it addressed to?',
        question:
          'After a custom network ACL replaced the default one on a public web subnet, every HTTPS request from the internet times out. The security groups were not changed, and the flow log shows the inbound packets accepted. Which rule is missing?',
        code: plain(`INBOUND
100   TCP   443          0.0.0.0/0   ALLOW
*     All   All          0.0.0.0/0   DENY

OUTBOUND
100   TCP   443          0.0.0.0/0   ALLOW
*     All   All          0.0.0.0/0   DENY`),
        correct: 'An outbound rule allowing TCP ports 1024-65535 to `0.0.0.0/0`',
        wrong: [
          'An inbound rule allowing TCP ports 1024-65535 from `0.0.0.0/0`',
          'An outbound rule allowing TCP port 80 to `0.0.0.0/0`',
          'An inbound rule allowing all ICMP traffic from `0.0.0.0/0`',
        ],
        why: 'A network ACL is stateless, so the reply needs its own rule. The server answers from port 443 to the ephemeral port the client chose, and the outbound list only allows destination port 443, so the reply is dropped. Allowing the ephemeral range outbound fixes it. The inbound ephemeral rule would matter for connections the servers start themselves, which is not the failure described.',
      },
    ],
  ),
  ...selectFamily(
    'awso-vpc-connectivity-filter-comparison',
    2,
    'One filter belongs to network interfaces and remembers connections; the other belongs to subnets and does not.',
    [
      {
        key: 'sg-vs-nacl',
        question:
          'A new team member asks how security groups differ from network ACLs. Which statements are correct?',
        right: [
          'A security group has allow rules only; a network ACL can allow and deny',
          'A network ACL applies to a subnet and checks the reply separately from the request',
        ],
        wrong: [
          'A security group evaluates its rules in number order and stops at the first match',
          'A network ACL is attached to individual network interfaces of an instance',
          'A security group needs an explicit rule for the reply to an allowed request',
          'A new custom network ACL allows all traffic until deny rules are added',
        ],
        why: 'Security groups are attached to network interfaces, hold only allow rules that are all considered together, and are stateful. Network ACLs are attached to subnets, hold numbered allow and deny rules evaluated in order, and are stateless, so a reply is checked on its own. A custom network ACL starts by denying everything; it is the default network ACL of a VPC that allows all traffic.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-gateway-endpoints',
    2,
    'A gateway endpoint is a routing feature. Ask which route tables know about it, and who can use those routes.',
    [
      {
        key: 's3-private',
        question:
          'Batch instances in private subnets read and write several terabytes a day in Amazon S3 buckets in the same Region. Today the traffic goes through a NAT gateway. The team wants a private path at the lowest cost. Which change fits?',
        correct:
          'Create a gateway VPC endpoint for S3 and associate it with the private route tables',
        wrong: [
          'Create an interface VPC endpoint for S3 in every private subnet of the VPC',
          'Create a second NAT gateway so that the S3 traffic is spread over two gateways',
          'Create a VPC peering connection between the VPC and the Amazon S3 service',
        ],
        why: 'A gateway endpoint for Amazon S3 adds a route for the S3 prefix list to the chosen route tables, keeps the traffic on the AWS network and has no additional charge, while a NAT gateway bills every gigabyte it processes. An interface endpoint also works but is charged per hour and per gigabyte, a second NAT gateway doubles the hourly charge, and peering connects VPCs, not services.',
      },
      {
        key: 'route-table-association',
        difficulty: 4,
        hint: 'Compare the two route tables line by line and ask which subnets can see the endpoint.',
        question:
          'A VPC has no NAT gateway. Instances in `subnet-etl-a` reach Amazon S3, but identical instances in `subnet-etl-b` time out on every S3 request. Security groups, IAM roles and the bucket policy are the same. What fixes the instances in `subnet-etl-b`?',
        code: plain(`vpce-0s3gateway00000001   com.amazonaws.eu-central-1.s3   type: Gateway
  route tables: rtb-etl-a

rtb-etl-a   (subnet-etl-a)
  10.70.0.0/16   local
  pl-0a1b2c3d4e  vpce-0s3gateway00000001

rtb-etl-b   (subnet-etl-b)
  10.70.0.0/16   local`),
        correct: 'Associate the gateway endpoint with route table `rtb-etl-b`',
        wrong: [
          'Add an inbound rule for the S3 prefix list to the instance security group',
          'Turn on private DNS names for the gateway endpoint in the VPC settings',
          'Add a route for `0.0.0.0/0` to the gateway endpoint in `rtb-etl-b`',
        ],
        why: 'A gateway endpoint only serves subnets whose route table contains its prefix-list route, and that route appears when the route table is associated with the endpoint. `rtb-etl-b` has only the local route, so S3 traffic from that subnet has nowhere to go. Private DNS is a feature of interface endpoints, the prefix-list route cannot be written by hand with another destination, and the instances start the connections, so no inbound rule is involved.',
      },
      {
        key: 'on-premises',
        difficulty: 5,
        hint: 'Who is allowed to use a prefix-list route: only traffic that starts in the VPC, or traffic passing through it?',
        question:
          'Servers in a data center reach a VPC over AWS Direct Connect. They must now upload backups to Amazon S3 without using the public internet. The VPC already has a gateway endpoint for S3 that its own instances use at no charge. The team wants to keep that and add as little as possible. Which change meets the requirement?',
        correct:
          'Add an interface endpoint for S3 and have the servers use its endpoint-specific DNS names',
        wrong: [
          'Advertise the S3 prefix list to the data center so that the servers use the gateway endpoint',
          'Associate the gateway endpoint with the route table of the virtual private gateway',
          'Add a NAT gateway and route the S3 traffic of the servers through it to the gateway endpoint',
        ],
        why: 'A gateway endpoint can be used only by traffic that originates in the VPC: it does not allow access from on-premises networks, from peered VPCs or through a transit gateway. An interface endpoint is a network interface with a private IP address in a subnet, which is reachable over Direct Connect like any other address in the VPC. Instances in the VPC keep the free gateway endpoint, so both endpoints coexist.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-interface-endpoints',
    3,
    'An interface endpoint is a network interface with its own security group, DNS names and policy. Check each of the three.',
    [
      {
        key: 'security-group',
        question:
          'An interface endpoint for AWS Secrets Manager was added to a VPC without internet access. An instance at `10.25.2.14` resolves the service name to the private address of the endpoint, but the HTTPS call times out. What is the cause?',
        code: plain(`vpce-0secrets000000001   com.amazonaws.ap-southeast-2.secretsmanager
  private DNS names: enabled
  security group sg-0endpoint0000001
    inbound   TCP 443   source 10.25.1.0/24
    outbound  all       0.0.0.0/0`),
        correct: 'The endpoint security group does not allow port 443 from the instance address',
        wrong: [
          'The endpoint needs an outbound rule that names the Secrets Manager service',
          'The instance needs a route for the Secrets Manager prefix list to the endpoint',
          'The endpoint policy must list the instance address as a principal',
        ],
        why: 'The name already resolves to the endpoint, so DNS is fine and the packet reaches the endpoint network interface, where its security group applies. The inbound rule admits `10.25.1.0/24` only and the instance is in `10.25.2.0/24`, so the connection is dropped silently and times out. Prefix-list routes belong to gateway endpoints, and an endpoint policy rejects a request with an error instead of a timeout.',
      },
      {
        key: 'private-dns',
        difficulty: 4,
        hint: 'The application was not changed, so it still asks for the regional service name. What decides which address that name returns?',
        question:
          'An interface endpoint for Amazon SQS exists in a private VPC, with private DNS names requested. Applications using the default name `sqs.us-west-2.amazonaws.com` still get public addresses and time out, while a test with the endpoint-specific `vpce-...` name succeeds. The VPC attributes are below. What should the operator change?',
        code: plain(`aws ec2 describe-vpc-attribute --vpc-id vpc-0q1w2e3r4t5y6u7i8 --attribute enableDnsSupport
  EnableDnsSupport:   true
aws ec2 describe-vpc-attribute --vpc-id vpc-0q1w2e3r4t5y6u7i8 --attribute enableDnsHostnames
  EnableDnsHostnames: false`),
        correct: 'Set `enableDnsHostnames` to true so that private DNS for the endpoint works',
        wrong: [
          'Set `enableDnsSupport` to false so that the public name is no longer resolved',
          'Create a gateway endpoint for SQS and add it to the private route tables',
          'Add an outbound rule for port 53 to the security group of the endpoint',
        ],
        why: 'Private DNS makes the default regional service name resolve to the private addresses of the interface endpoint, and it requires both DNS attributes of the VPC to be true. With DNS hostnames off, the default name keeps resolving publicly, while the endpoint-specific name works because it never depended on private DNS. Gateway endpoints exist only for Amazon S3 and DynamoDB, and turning DNS support off would break all resolution.',
      },
    ],
  ),
  ...selectFamily(
    'awso-vpc-connectivity-endpoint-types',
    3,
    'One type changes routing, the other adds an addressable interface. The differences in cost and reach follow from that.',
    [
      {
        key: 'gateway-vs-interface',
        question:
          'An operator documents the two kinds of VPC endpoint for the team. Which statements are correct?',
        right: [
          'A gateway endpoint adds a prefix-list route to chosen route tables and has no extra charge',
          'An interface endpoint places a network interface in chosen subnets and is billed hourly and per gigabyte',
        ],
        wrong: [
          'A gateway endpoint is protected by a security group that must allow port 443',
          'An interface endpoint is available for Amazon S3 and DynamoDB only',
          'A gateway endpoint can be reached from a data center over a VPN connection',
          'An interface endpoint requires an internet gateway in the VPC to reach the service',
        ],
        why: 'Gateway endpoints (Amazon S3 and DynamoDB) work through routes for a prefix list, cost nothing extra and serve only traffic that starts in the VPC. Interface endpoints, powered by AWS PrivateLink, are network interfaces with private addresses and security groups, exist for most services, are billed per hour and per gigabyte, and are reachable from connected networks. Neither needs an internet gateway.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-privatelink-service',
    4,
    'Compare what each option exposes: one application port, or the routing between two whole networks.',
    [
      {
        key: 'endpoint-service',
        question:
          'A team runs an internal pricing API behind a Network Load Balancer. Twelve other accounts must call it from their VPCs. The callers may only open connections to this one API, must gain no route to anything else in the provider VPC, and the provider wants to approve each caller. Which configuration fits?',
        correct:
          'Create a VPC endpoint service for the load balancer with acceptance required; callers create interface endpoints',
        wrong: [
          'Create a VPC peering connection to each caller and add routes for both CIDR blocks',
          'Attach all thirteen VPCs to a transit gateway with one shared route table',
          'Make the load balancer internet-facing and allow the callers by their NAT addresses',
        ],
        why: 'An endpoint service (AWS PrivateLink) publishes one service behind a Network Load Balancer. Each consumer creates an interface endpoint in its own VPC, connections can start only from the consumer side, no routes between the networks exist, and the provider can require acceptance of every connection request. Peering and a transit gateway connect whole networks and rely on filters to narrow access, and an internet-facing load balancer leaves the private network.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-peering',
    3,
    'A peering connection is only a possible path. Each side still has to route to the other, and only to the other.',
    [
      {
        key: 'overlap',
        difficulty: 2,
        hint: 'Routing decides by destination address. What happens when both sides own the same addresses?',
        question:
          'An operator tries to peer the two VPCs below and the request fails. What is the reason?',
        code: plain(`vpc-0orders00000000001   10.0.0.0/16   (account 123456789012, eu-west-1)
vpc-0billing0000000002   10.0.0.0/16   (account 123456789012, eu-west-1)`),
        correct: 'The CIDR blocks of the two VPCs overlap, which peering does not allow',
        wrong: [
          'Both VPCs belong to the same account, and peering needs two accounts',
          'Both VPCs are in the same Region, and peering needs two Regions',
          'Neither VPC has an internet gateway to carry the peering traffic',
        ],
        why: 'A VPC peering connection cannot be created between VPCs whose IPv4 or IPv6 CIDR blocks overlap, because a route could not tell the local range from the remote one. Peering works within one account or across accounts, within one Region or across Regions, and the traffic stays on the AWS network without any internet gateway.',
      },
      {
        key: 'routes-both-sides',
        question:
          'A peering connection between two VPCs is active and the security groups allow the traffic, yet an instance in the shop VPC cannot get an answer from an instance in the reports VPC. The route tables are below. What is missing?',
        code: plain(`shop VPC 10.11.0.0/16      rtb-shop
  10.11.0.0/16   local
  10.12.0.0/16   pcx-0abc1230abc1230ab

reports VPC 10.12.0.0/16   rtb-reports
  10.12.0.0/16   local`),
        correct: 'A route for `10.11.0.0/16` to the peering connection in `rtb-reports`',
        wrong: [
          'A route for `10.12.0.0/16` to the peering connection in `rtb-reports`',
          'A route for `0.0.0.0/0` to the peering connection in `rtb-shop`',
          'A second peering connection in the opposite direction for replies',
        ],
        why: 'Routes for a peering connection are not created automatically: each VPC needs a route to the CIDR block of the other. The request arrives in the reports VPC, but the reply has no route back to `10.11.0.0/16`, so it is dropped. One peering connection carries both directions, and a default route through peering would not help the missing return path.',
      },
      {
        key: 'transitive',
        difficulty: 4,
        hint: 'Does a packet that arrives over one peering connection get to leave over another?',
        question:
          'VPC A is peered with VPC B, and VPC B is peered with VPC C. All route tables contain routes for the directly peered CIDR blocks. An operator adds a route in A for the CIDR block of C that points at the A-B peering connection, plus the reverse in C, and traffic between A and C still fails. What is the fix?',
        correct: 'Create a peering connection between A and C and route through it on both sides',
        wrong: [
          'Add a route in B that forwards the CIDR block of C to the B-C peering connection',
          'Turn on route propagation on both peering connections of VPC B',
          'Reference the security groups of C in the security groups of A',
        ],
        why: 'VPC peering is not transitive: traffic that enters a VPC through a peering connection cannot leave through another one, so B never forwards between A and C whatever its routes say. A and C need their own peering connection (or all three attach to a transit gateway). Route propagation is a feature of virtual private gateways and transit gateways, not of peering.',
      },
    ],
  ),
  ...selectFamily(
    'awso-vpc-connectivity-peering-edge',
    4,
    'Peering reaches resources inside the other VPC. Is a gateway of that VPC a resource inside it, or an exit from it?',
    [
      {
        key: 'shared-gateways',
        question:
          'A new VPC (`dev`) has no NAT gateway and no endpoints. It is peered with an older VPC (`core`) that has a NAT gateway and a gateway endpoint for Amazon S3. To save money, an operator wants `dev` instances to use both through the peering connection. Which statements about this plan are correct?',
        right: [
          'Instances in `dev` cannot reach the internet through the NAT gateway in `core`',
          'Instances in `dev` cannot use the S3 gateway endpoint in `core`; `dev` needs its own',
        ],
        wrong: [
          'A default route to the peering connection in `dev` sends internet traffic to the `core` NAT gateway',
          'Associating the `core` endpoint with the `dev` route tables makes it usable through peering',
          'The plan works once the `core` route tables have a route back to the `dev` CIDR block',
          'The plan works for S3 but not for the internet, because S3 traffic stays on the AWS network',
        ],
        why: 'Peering does not support edge-to-edge routing: traffic from the peer VPC cannot continue through an internet gateway, a NAT gateway, a VPN or Direct Connect connection, or a gateway endpoint of the other VPC. A gateway endpoint can be associated only with route tables of its own VPC. The `dev` VPC therefore needs its own gateway endpoint (which is free) and its own outbound path.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-protection-choice',
    3,
    'Name the layer of the unwanted traffic first: a web request, a DNS lookup, or any packet crossing the VPC boundary.',
    [
      {
        key: 'waf',
        difficulty: 2,
        question:
          'A public web application behind an Application Load Balancer receives requests carrying SQL injection strings and bursts of login attempts from single addresses. Which service inspects and blocks these requests?',
        correct: 'AWS WAF, with a web ACL associated with the load balancer',
        wrong: [
          'AWS Shield Standard, with a protection added for the load balancer',
          'Route 53 Resolver DNS Firewall, with a rule group on the VPC',
          'A network ACL, with deny rules for the request patterns',
        ],
        why: 'AWS WAF inspects HTTP and HTTPS requests that reach a supported resource such as an Application Load Balancer, with rules that match request content (managed rule groups cover SQL injection) and rate-based rules that limit requests per source. Shield Standard absorbs common network and transport layer floods without configuration, DNS Firewall filters DNS lookups leaving a VPC, and a network ACL sees addresses and ports, not request content.',
      },
      {
        key: 'dns-firewall',
        question:
          'A security finding shows that compromised instances looked up command-and-control domain names through the DNS resolver that AWS provides in the VPC. The team wants such lookups refused and recorded, using a maintained list of malicious domains, without placing anything in the traffic path. Which service fits?',
        correct: 'Route 53 Resolver DNS Firewall, with a rule group associated with the VPC',
        wrong: [
          'AWS WAF, with a web ACL that lists the domain names in a rule',
          'AWS Shield Advanced, with the instances added as protected resources',
          'A security group, with outbound rules that name the domains',
        ],
        why: 'DNS Firewall filters the DNS queries that leave a VPC through the resolver provided by Route 53. A rule group associated with the VPC pairs domain lists, including lists that AWS manages, with the actions allow, alert and block. AWS WAF protects web resources from incoming requests, Shield addresses denial of service, and security group rules take addresses, prefix lists and groups, never domain names.',
      },
      {
        key: 'network-firewall',
        difficulty: 5,
        hint: 'One half of the traffic never asks DNS anything. Which service sees connections themselves?',
        question:
          'Instances in private subnets were found contacting attacker servers in two ways: by domain name, and by hard-coded IP addresses on TCP 8443. DNS Firewall already blocks the domain lookups. The audit now requires that outbound connections of any protocol are checked against a threat feed of several thousand addresses and signatures that changes daily, with an alert log entry for each dropped connection. Which addition meets the requirement?',
        correct:
          'AWS Network Firewall with stateful rule groups, with subnet routes sending outbound traffic through its endpoints',
        wrong: [
          'More domain lists in DNS Firewall, with the block response changed to `NXDOMAIN`',
          'AWS WAF with an IP set rule, associated with the NAT gateway of each zone',
          'Network ACL deny rules for the feed, renewed daily by a scheduled script',
        ],
        why: 'Connections to hard-coded addresses involve no DNS query, so DNS Firewall never sees them. AWS Network Firewall is a managed stateful firewall and intrusion prevention service: route tables send traffic through its endpoints, stateful rule groups (including Suricata-compatible rules) inspect any protocol, and alert logs record what was dropped. AWS WAF cannot be associated with a NAT gateway, and network ACLs hold a limited number of rules and produce no alert log.',
      },
    ],
  ),
  ...selectFamily(
    'awso-vpc-connectivity-shield',
    3,
    'Separate what every account gets automatically from what a subscription adds for named resources.',
    [
      {
        key: 'advanced-additions',
        question:
          'After a denial-of-service attack inflated a bill, management asks what AWS Shield Advanced would add to the Shield Standard protection the account already has. Which answers are correct?',
        right: [
          'Service credits for scaling charges that a DDoS attack causes on protected resources',
          'Access to the Shield Response Team during an attack, given a Business or Enterprise support plan',
        ],
        wrong: [
          'Protection for every resource in the account without naming any of them',
          'Inspection of outbound connections from instances in private subnets',
          'Filtering of DNS queries that instances send to the VPC resolver',
          'Network and transport layer protection, which Shield Standard does not include',
        ],
        why: 'Shield Standard is automatic and free for all customers and covers common network and transport layer attacks. Shield Advanced is a subscription that protects the resources you explicitly add (such as CloudFront distributions, load balancers, Elastic IP addresses and Route 53 hosted zones) and adds cost protection, the Shield Response Team, detailed attack metrics and application layer mitigation through AWS WAF. Outbound inspection and DNS filtering belong to other services.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-waf-audit',
    4,
    'Read the rules in priority order and ask of each: does a match end the evaluation or let it continue?',
    [
      {
        key: 'regional-scope',
        difficulty: 3,
        hint: 'A CloudFront distribution is a global resource. Where do its companions have to be created?',
        question:
          'An audit requires AWS WAF on a CloudFront distribution. The operator created the web ACL below, but it does not appear in the list of web ACLs that can be associated with the distribution. What is wrong?',
        code: plain(`aws wafv2 list-web-acls --scope REGIONAL --region eu-west-2
  Name: storefront-acl
  ARN:  arn:aws:wafv2:eu-west-2:123456789012:regional/webacl/storefront-acl/4f6c...`),
        correct:
          'A web ACL for CloudFront must have the CloudFront scope, created in US East (N. Virginia)',
        wrong: [
          'A web ACL must first be associated with the origin load balancer of the distribution',
          'A web ACL cannot protect CloudFront; only AWS Shield applies to distributions',
          'A web ACL needs logging turned on before it can be associated with a resource',
        ],
        why: 'AWS WAF has two scopes. Regional web ACLs protect regional resources such as Application Load Balancers and API Gateway REST APIs in the same Region. A web ACL for a CloudFront distribution has the global CloudFront scope, which is created through `us-east-1`. A regional web ACL in London can therefore never be attached to a distribution. Logging is optional and unrelated to association.',
      },
      {
        key: 'count-action',
        question:
          'A penetration test shows that SQL injection requests reach the application although the web ACL contains the AWS managed SQL injection rule group. CloudWatch shows matches for the rule. The relevant part of the web ACL is below. What explains the result?',
        code: json(`{
  "Name": "portal-acl",
  "DefaultAction": { "Allow": {} },
  "Rules": [
    {
      "Name": "sqli-managed",
      "Priority": 10,
      "Statement": {
        "ManagedRuleGroupStatement": { "VendorName": "AWS", "Name": "AWSManagedRulesSQLiRuleSet" }
      },
      "OverrideAction": { "Count": {} },
      "VisibilityConfig": { "CloudWatchMetricsEnabled": true, "MetricName": "sqli-managed", "SampledRequestsEnabled": true }
    }
  ]
}`),
        correct:
          'The rule group is overridden to count, so matches are recorded and the default action allows the request',
        wrong: [
          'The rule group has priority 10, so the default action is evaluated before it',
          'The default action allows requests before any rule of the web ACL is evaluated',
          'The managed rule group only inspects requests that arrive through CloudFront',
        ],
        why: 'Count is a non-terminating action: the match is counted in metrics and logs and evaluation continues. With no other rule, the request falls through to the default action, which allows it. This is the usual way to test a rule group before enforcing it; the fix is to remove the override so the block actions of the group apply. The default action is applied last, only to requests that no rule terminated.',
      },
      {
        key: 'allow-terminates',
        difficulty: 5,
        hint: 'An allow is a decision too. What happens to the rules behind the one that made it?',
        question:
          'A web ACL on an Application Load Balancer has the three rules below and a default action of allow. A test from an office workstation sends a request that contains an obvious SQL injection string. What happens to the request, and what should the audit report say?',
        code: plain(`Priority  Rule                    Statement                              Action
0         office-allow            source IP in IP set office-egress      Allow
1         login-rate              rate-based, 300 requests per 5 min     Block
2         sqli-managed            AWS managed SQL injection rule group   (group actions: Block)`),
        correct:
          'It is allowed: the allow at priority 0 ends evaluation, so office traffic bypasses the later rules',
        wrong: [
          'It is blocked: block rules are evaluated before allow rules whatever their priority',
          'It is blocked: managed rule groups are always evaluated before custom rules',
          'It is allowed: rules with priority 0 are ignored, so the default action applies',
        ],
        why: 'Rules run in ascending priority and stop at the first terminating action. Allow is terminating, so a request from the office range never reaches the rate rule or the SQL injection group. The finding is that a compromised office machine is exempt from inspection. Moving the inspection rules ahead of the allow, or replacing the allow with a narrower rule, closes the gap. Priority 0 is a valid, first-evaluated priority.',
      },
    ],
  ),
  ...selectFamily(
    'awso-vpc-connectivity-dns-firewall-audit',
    4,
    'Check two things in the configuration: what the action does to a matching query, and what happens when the firewall cannot answer.',
    [
      {
        key: 'alert-fail-closed',
        question:
          'An auditor reviews the DNS Firewall setup of a VPC, summarized below. Which findings are correct?',
        code: plain(`VPC vpc-0f0e0d0c0b0a09080
  firewall fail open: DISABLED
  rule group association: egress-dns (priority 101)

rule group egress-dns
  priority 1   domain list: AWSManagedDomainsMalwareDomainList   action: ALERT
  priority 2   domain list: blocked-custom (2 domains)           action: BLOCK, response NXDOMAIN`),
        right: [
          'Lookups of domains on the managed malware list are logged but still answered',
          'If DNS Firewall cannot evaluate a query, the query fails instead of being let through',
        ],
        wrong: [
          'HTTPS connections to addresses of the two custom domains are dropped by the firewall',
          'Lookups of domains on the managed malware list receive an `NXDOMAIN` response',
          'Queries that an instance sends straight to a public resolver address are filtered too',
          'The rule group is inactive because its association priority is higher than 100',
        ],
        why: 'The alert action lets the query through and records it; only block changes the answer, so the malware list is in monitoring mode and should be switched to block once reviewed. With fail open disabled (the default), a query that DNS Firewall cannot evaluate fails, which favors security over availability. DNS Firewall sees only queries that pass through the VPC resolver and never inspects other protocols such as HTTPS.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-vpc-connectivity-cost',
    3,
    'Find the line that grows with every gigabyte, then ask whether that traffic has a path that is not metered the same way.',
    [
      {
        key: 'public-ipv4',
        difficulty: 2,
        hint: 'Is an address free while it is in use? Check what is charged, then what the instances need.',
        question:
          'A bill shows a growing line for public IPv4 addresses. Sixty application instances sit behind an Application Load Balancer, receive traffic only from it, reach the internet through NAT gateways, and each has an auto-assigned public IPv4 address from its subnet setting. Which action removes the charge for those sixty addresses?',
        correct:
          'Launch the instances without public IPv4 addresses, since they are reached only through the load balancer',
        wrong: [
          'Replace the auto-assigned addresses with Elastic IP addresses, which are free while in use',
          'Keep the addresses and stop the instances at night, since stopped addresses are free',
          'Move the instances to a subnet without an internet gateway route and keep the addresses',
        ],
        why: 'AWS charges for every public IPv4 address, including addresses of running instances and Elastic IP addresses that are in use. These instances are reached through the load balancer and go out through NAT, so their public addresses do nothing. Turning off public address assignment in the subnet or launch template removes sixty charged addresses. An address is charged whether or not a route makes it usable.',
      },
      {
        key: 'nat-data-processing',
        question:
          'A cost review of one VPC produces the summary below (illustrative units). Which change reduces the largest line with no change to the applications?',
        code: plain(`NAT gateway hours (3 gateways)                 90 units
NAT gateway data processed                    640 units
  of which to Amazon S3, same Region          78 %
  of which to DynamoDB, same Region           14 %
  of which to internet destinations            8 %`),
        correct:
          'Add gateway endpoints for S3 and DynamoDB to the private route tables so that traffic bypasses NAT',
        wrong: [
          'Merge the three NAT gateways into one so that the data is processed only once',
          'Add interface endpoints for S3 and DynamoDB, which are free of data charges',
          'Assign secondary private addresses to the NAT gateways to raise their throughput',
        ],
        why: 'A NAT gateway is charged per hour and per gigabyte it processes; here 92 percent of the processed data goes to two services that have gateway endpoints. A gateway endpoint adds a more specific prefix-list route, so that traffic stops flowing through NAT, and the endpoint has no additional charge. One gateway would process the same gigabytes (and add cross-zone traffic), and interface endpoints are billed per hour and per gigabyte.',
      },
      {
        key: 'cross-zone',
        difficulty: 4,
        hint: 'Trace the path of a packet from zone b. How many zone boundaries does it cross before it leaves?',
        question:
          'To save NAT gateway hours, a team removed two of three NAT gateways and pointed the private route tables of zones b and c at the remaining gateway in zone a. The traffic volume is unchanged, mostly internet API calls from zones b and c. The next bill shows lower NAT hours but a new, larger amount for data transfer between Availability Zones. What explains it, and what restores the lower total cost?',
        correct:
          'Traffic from b and c now crosses zones to reach the gateway; use a NAT gateway in the same zone as the instances',
        wrong: [
          'A single gateway charges more per gigabyte than three; add secondary addresses to it',
          'Replies from the internet are now charged twice; move the gateway to a private subnet',
          'The gateway now processes the data three times; replace it with an internet gateway route',
        ],
        why: 'Traffic between Availability Zones is charged as data transfer, in addition to the NAT data processing charge. Sending the traffic of two zones through a gateway in a third zone adds that transfer for every gigabyte, which can exceed the hourly charge that was saved, and it also makes two zones depend on a third. A NAT gateway in the same zone as the resources that use it avoids both.',
      },
    ],
  ),
  ...selectFamily(
    'awso-vpc-connectivity-cost-actions',
    4,
    'For each proposal ask two questions: is the thing it removes actually charged, and does the replacement carry the same traffic?',
    [
      {
        key: 'review',
        question:
          'A monthly network review of a VPC with IPv4-only workloads lists the facts below. Which actions lower the bill without changing application behavior?',
        code: plain(`- 4 Elastic IP addresses allocated, associated with nothing
- Private instances pull 3 TB per month from Amazon S3 (same Region) through a NAT gateway
- Private instances call a payment API on the internet through the same NAT gateway
- An S3 interface endpoint exists; only instances in this VPC use it`),
        right: [
          'Release the four Elastic IP addresses that are not associated with a resource',
          'Use a gateway endpoint for S3 in the private route tables and delete the interface endpoint',
        ],
        wrong: [
          'Replace the NAT gateway with an egress-only internet gateway for the payment API calls',
          'Give the private instances public IPv4 addresses so that they no longer need the NAT gateway',
          'Add secondary Elastic IP addresses to the NAT gateway to lower its data processing charge',
          'Turn on S3 Transfer Acceleration so that the S3 downloads bypass the NAT gateway',
        ],
        why: 'Every allocated public IPv4 address is charged, in use or not, so idle Elastic IP addresses are pure cost. A gateway endpoint carries S3 traffic that starts in the VPC without NAT data processing and without endpoint charges; an interface endpoint is only needed for callers outside the VPC. An egress-only internet gateway handles IPv6 only, public addresses are themselves charged and expose the instances, and extra addresses add capacity, not savings.',
      },
    ],
  ),
];

// SOA-C03 5.2.1, 5.2.2, 5.2.3
const dnsContentDelivery: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-dns-content-delivery-records',
    1,
    'Ask what the record answers with (an address or another name) and how long a resolver may keep the answer.',
    [
      {
        key: 'cname',
        question:
          'A partner hosts a status page at `status.vendor-pages.example.net`. A team wants `status.shop.example.com` in its public hosted zone to lead to that host name, whatever addresses the partner uses. Which record type does that?',
        correct: 'A CNAME record whose value is the partner host name',
        wrong: [
          'An A record whose value is the partner host name',
          'An MX record whose value is the partner host name',
          'An NS record whose value is the partner host name',
        ],
        why: 'A CNAME record maps one name to another name, and the resolver then looks up the target name, so the partner can change addresses freely. An A record holds IPv4 addresses, not names. MX records name mail servers and NS records delegate a zone to name servers; neither redirects ordinary lookups of a host name.',
      },
      {
        key: 'ttl-meaning',
        hint: 'The number is an instruction to whoever receives the answer, not to Route 53.',
        question:
          'What does the value 300 in the record below tell a DNS resolver that receives this answer?',
        code: plain(`app.example.com.   300   IN   A   203.0.113.40`),
        correct: 'It may reuse the answer for 300 seconds before asking again',
        wrong: [
          'It must wait 300 seconds before it may use the answer at all',
          'It may send at most 300 queries for this name in one minute',
          'It should give up if no answer arrives within 300 milliseconds',
        ],
        why: 'The time to live (TTL) is the number of seconds a resolver may cache an answer. Until it expires, the resolver answers clients from its cache and Route 53 is not asked again, which is why a change to a record reaches clients only as cached answers run out. It is neither a delay, a rate limit nor a timeout.',
      },
      {
        key: 'ttl-migration',
        difficulty: 3,
        hint: 'A change to the record cannot recall answers that resolvers already hold. What decides how long they hold them?',
        question:
          'On Saturday at 22:00 an operator will repoint the record below to a new address and wants nearly all clients on the new address within a few minutes of the change. What should be done, and when?',
        code: plain(`www.example.org.   86400   IN   A   198.51.100.17`),
        correct:
          'Lower the TTL to a short value more than a day before the change, then repoint the record',
        wrong: [
          'Lower the TTL to a short value in the same change that repoints the record',
          'Raise the TTL before the change so that resolvers refresh the record more often',
          'Delete the record an hour before the change so that resolvers drop their cached copy',
        ],
        why: 'Resolvers that fetched the record keep it for the TTL they were given: here up to 86,400 seconds, a full day. A lower TTL only helps once every cached copy with the old TTL has expired, so it must be published more than a day ahead. Changing it together with the address leaves old answers cached for up to a day, and deleting a record does not clear caches either.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-alias-apex',
    2,
    'The top name of a zone already holds other records. Which kind of record may sit beside them and still follow an AWS resource?',
    [
      {
        key: 'apex-to-alb',
        question:
          'The public hosted zone `example.com` must send the bare name `example.com` to an Application Load Balancer whose addresses change over time. Which record does this?',
        correct: 'An alias A record at `example.com` that targets the load balancer',
        wrong: [
          'A CNAME record at `example.com` that holds the load balancer DNS name',
          'An A record at `example.com` that holds the current load balancer addresses',
          'An NS record at `example.com` that holds the load balancer DNS name',
        ],
        why: 'DNS does not allow a CNAME at the zone apex, because the apex already has NS and SOA records. An alias record is a Route 53 extension: it is an A (or AAAA) record whose answer Route 53 fills in from the AWS resource, so it is valid at the apex and follows the load balancer as its addresses change. Fixed addresses in a plain A record would go stale.',
      },
    ],
  ),
  ...selectFamily(
    'awso-dns-content-delivery-alias-facts',
    3,
    'An alias is answered by Route 53 itself from what it knows about the target. What follows for where it may be used and what it costs?',
    [
      {
        key: 'alias-vs-cname',
        question:
          'A team decides between alias records and CNAME records for names that point at CloudFront distributions and load balancers. Which statements are correct?',
        right: [
          'An alias record can be created at the zone apex; a CNAME record cannot',
          'Route 53 does not charge for alias queries that resolve to AWS resources',
        ],
        wrong: [
          'An alias record can target any host name on the internet, like a CNAME',
          'The TTL of an alias record to a load balancer is chosen by the operator',
          'An alias record makes the client perform a second lookup for the target',
          'An alias record can only be used with the simple routing policy',
        ],
        why: 'Alias records exist for a fixed set of targets: AWS resources such as CloudFront distributions, load balancers and S3 website endpoints, or another record in the same hosted zone. Route 53 answers them directly with the addresses of the target (no second lookup by the client), uses the TTL of the target instead of one you set, allows them at the apex, and does not charge for alias queries to AWS resources.',
      },
    ],
  ),
  ...selectFamily(
    'awso-dns-content-delivery-private-zones',
    2,
    'A private hosted zone answers only inside VPCs. What links a VPC to the zone, and what must the VPC allow?',
    [
      {
        key: 'requirements',
        question:
          'An operator creates the private hosted zone `corp.example.internal` with a record for `db.corp.example.internal`. Instances in a VPC must resolve that name through the DNS resolver that AWS provides. Which conditions are required?',
        right: [
          'The VPC is associated with the private hosted zone',
          'The VPC attributes `enableDnsSupport` and `enableDnsHostnames` are both true',
        ],
        wrong: [
          'The VPC has an internet gateway so that the resolver can reach Route 53',
          'The domain name of the zone is registered with a public registrar',
          'An inbound Resolver endpoint exists in every subnet of the VPC',
          'Each instance has a public IPv4 address for the DNS replies',
        ],
        why: 'A private hosted zone is visible only from the VPCs associated with it, and those VPCs must have both DNS attributes turned on. Queries go to the VPC resolver over a link-local path, so no internet gateway or public address is involved, and a private zone name needs no registration. Inbound endpoints are for resolvers outside the VPC, such as servers in a data center.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-split-view',
    4,
    'When a private zone matches the name, the resolver stays in that zone. What does it do if the record is not there?',
    [
      {
        key: 'missing-private-record',
        question:
          'A company uses the same domain in a public and a private hosted zone, shown below. The VPC is associated with the private zone. Customers on the internet open `www.example.com` normally, but instances in the VPC get a "name does not exist" answer for it. What fixes the instances?',
        code: plain(`Public hosted zone  example.com
  www.example.com     A   alias -> d1a2b3c4d5e6f7.cloudfront.net
  api.example.com     A   alias -> public load balancer

Private hosted zone example.com   (associated: vpc-0intranet00000001)
  api.example.com     A   alias -> internal load balancer
  db.example.com      CNAME -> orders.cluster-cxyz.eu-west-1.rds.amazonaws.com`),
        correct: 'Create a `www.example.com` record in the private hosted zone as well',
        wrong: [
          'Associate the VPC with the public hosted zone in addition to the private one',
          'Lower the TTL of the public `www` record so that the VPC resolver refreshes it',
          'Turn off `enableDnsHostnames` so that the resolver prefers public answers',
        ],
        why: 'With two zones of the same name (split-view DNS), queries from an associated VPC are answered from the private zone. If the private zone has no matching record, the resolver returns a non-existent-domain answer; it does not go on to the public zone. Every name that instances need must therefore exist in the private zone. Public zones are not associated with VPCs, and turning off a DNS attribute would break the private zone.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-routing-choice',
    2,
    'State what should decide the answer for a given user: speed, health, or a fixed share.',
    [
      {
        key: 'latency',
        question:
          'An API runs behind load balancers in `us-west-2`, `eu-central-1` and `ap-northeast-1`. Each user should be answered with the Region that gives the fastest network round trip for them, wherever they are. Which routing policy fits?',
        correct: 'Latency routing, with one record per Region',
        wrong: [
          'Geolocation routing, with one record per continent',
          'Weighted routing, with equal weights for the Regions',
          'Multivalue answer routing, with one record per Region',
        ],
        why: 'Latency routing answers with the record whose AWS Region has the lowest measured latency from the network of the user. Geolocation routes by where the user is, which is a rule about location and not about speed, and the nearest Region on a map is not always the fastest. Weighted and multivalue answers spread users without regard to their network path.',
      },
      {
        key: 'failover',
        question:
          'A booking site runs in one Region. If it becomes unhealthy, visitors should receive a static "back soon" page hosted elsewhere, and return to the site automatically when it recovers. Which routing policy fits?',
        correct: 'Failover routing, with a health-checked primary record and a secondary record',
        wrong: [
          'Weighted routing, with weight 255 for the site and weight 1 for the static page',
          'Simple routing, with the site and the static page as two values in one record',
          'Latency routing, with the site and the static page as two latency records',
        ],
        why: 'Failover routing is active-passive: Route 53 answers with the primary record while it is healthy and with the secondary record when it is not, switching back on recovery. A weight of 1 would send a small share of visitors to the maintenance page all the time, and a simple record with two values returns both without any health checking.',
      },
      {
        key: 'weighted-canary',
        difficulty: 3,
        hint: 'A share is a weight divided by the sum of all weights for the same name.',
        question:
          'A new version of a service runs on a second load balancer. The operator wants roughly one DNS answer in twenty to lead to the new version. Which pair of weighted records for the same name achieves this?',
        code: plain(`svc.example.com   A (alias)   set identifier: current   weight: ?
svc.example.com   A (alias)   set identifier: next      weight: ?`),
        correct: 'Weight 95 for `current` and weight 5 for `next`',
        wrong: [
          'Weight 20 for `current` and weight 1 for `next`',
          'Weight 100 for `current` and weight 20 for `next`',
          'Weight 5 for `current` and weight 95 for `next`',
        ],
        why: 'Route 53 answers with a weighted record in proportion to its weight divided by the total. With 95 and 5 the total is 100, so `next` receives 5 in 100, which is one in twenty. Weights of 20 and 1 give one in twenty-one, 100 and 20 give one in six, and 5 and 95 send almost everything to the untested version.',
      },
    ],
  ),
  ...selectFamily(
    'awso-dns-content-delivery-multivalue',
    3,
    'Compare what each policy returns for one query, and whether health is considered.',
    [
      {
        key: 'multivalue-vs-simple',
        question:
          'Twelve web servers have public addresses and no load balancer. An operator compares one simple record holding all twelve addresses with twelve multivalue answer records. Which statements are correct?',
        right: [
          'Multivalue answer routing returns up to eight records, chosen from those that are healthy',
          'The simple record returns all its values in random order, without health checking them',
        ],
        wrong: [
          'Multivalue answer routing returns the single record with the lowest current server load',
          'The simple record lets each of its values carry a separate health check',
          'Multivalue answer records must be alias records that target AWS resources',
          'Multivalue answer routing returns one record: the address closest to the user',
        ],
        why: 'A multivalue answer record can each have its own health check, and Route 53 responds with up to eight healthy records picked at random, which keeps failed servers out of answers. A simple record with several values returns them all, unchecked. Neither policy knows about server load or distance, so this is basic distribution, not a substitute for a load balancer.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-geolocation-default',
    4,
    'List the places the records cover, then ask what a query from anywhere else receives.',
    [
      {
        key: 'no-default',
        question:
          'A media site uses the geolocation records below. Users in Germany and France work, but users in Brazil and Japan report that the name does not resolve at all. What is the fix?',
        code: plain(`play.example.com   A   geolocation: Germany (DE)   -> 203.0.113.10
play.example.com   A   geolocation: France (FR)    -> 203.0.113.20`),
        correct: 'Add a geolocation record with the location Default for all other users',
        wrong: [
          'Add health checks to both records so that Route 53 falls back to a healthy one',
          'Lower the TTL of both records so that resolvers abroad refresh more often',
          'Change both records to latency records for the nearest AWS Regions',
        ],
        why: 'Geolocation routing answers a query only with a record that matches the location of the user. For a location that no record covers, Route 53 returns a no-answer response unless a default record exists. Health checks choose among matching records only, and the TTL is unrelated. Latency records would change the policy and remove the per-country control the site set up.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-health',
    4,
    'Route 53 can only fail over on a health signal it has. Find where the record gets that signal from.',
    [
      {
        key: 'evaluate-target-health',
        question:
          'During an outage every target of the primary load balancer was unhealthy, yet Route 53 kept answering with the primary record and the standby was never used. The records are below. Which change makes failover work?',
        code: json(`[
  {
    "Name": "portal.example.com.", "Type": "A", "SetIdentifier": "primary", "Failover": "PRIMARY",
    "AliasTarget": {
      "DNSName": "dualstack.portal-main-1203948576.eu-west-1.elb.amazonaws.com.",
      "EvaluateTargetHealth": false
    }
  },
  {
    "Name": "portal.example.com.", "Type": "A", "SetIdentifier": "standby", "Failover": "SECONDARY",
    "AliasTarget": {
      "DNSName": "dualstack.portal-standby-887766554.eu-west-2.elb.amazonaws.com.",
      "EvaluateTargetHealth": false
    }
  }
]`),
        correct: 'Set `EvaluateTargetHealth` to true on the primary alias record',
        wrong: [
          'Set a TTL of 60 seconds on the primary alias record',
          'Attach a health check to the secondary record only',
          'Change the set identifier of the standby record to `failover`',
        ],
        why: 'A failover primary needs a health signal. The primary record has no health check and does not evaluate its target, so Route 53 always treats it as healthy. With target health evaluation on, the alias is healthy only while the load balancer has healthy targets, and Route 53 answers with the secondary otherwise. The TTL of an alias to a load balancer cannot be set, and a health check on the secondary says nothing about the primary.',
      },
      {
        key: 'private-resource',
        difficulty: 5,
        hint: 'Where do the health checkers of Route 53 stand, and which signal about the primary can they read from there?',
        question:
          'A private hosted zone has failover records for an internal service. The primary is an instance with only a private address, and the security team forbids giving it a public address or opening it to the internet. A CloudWatch alarm named `ledger-primary-down` already goes into the ALARM state whenever the service fails its internal checks. An HTTP endpoint health check on the private address reports unhealthy all the time. Which health check should the primary record use?',
        correct: 'A health check that monitors the state of the CloudWatch alarm',
        wrong: [
          'The same endpoint health check with a longer failure threshold',
          'The same endpoint health check with string matching turned on',
          'A calculated health check built from the endpoint health check',
        ],
        why: 'Endpoint health checkers of Route 53 run outside the VPC and cannot reach an address in a private range, so that check fails whatever the service does. A health check based on a CloudWatch alarm follows the alarm state instead of connecting to the instance, which respects the rule against exposure. A longer threshold, string matching or a calculated check built on the same unreachable endpoint all inherit the same failure.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-weighted-zero',
    5,
    'Route 53 first looks at the records that are supposed to receive traffic. What does it do when none of them is healthy?',
    [
      {
        key: 'zero-weight-fallback',
        question:
          'The weighted records below both have health checks. The health check of `blue` has just started failing; the health check of `green` passes. Where does Route 53 send queries for the name now?',
        code: plain(`pay.example.com   A   set identifier: blue    weight: 100   health check: failing
pay.example.com   A   set identifier: green   weight: 0     health check: passing`),
        correct:
          'To `green`: zero-weighted records are used when every nonzero record is unhealthy',
        wrong: [
          'To `blue`: a record with weight 0 never receives traffic in any situation',
          'To neither: Route 53 returns no answer until the `blue` health check recovers',
          'To both equally: a failed health check resets all weights to the same value',
        ],
        why: 'Route 53 first chooses among healthy records with a weight above zero. Weight 0 normally keeps a record out of answers, but when all records with a nonzero weight are unhealthy, Route 53 considers the zero-weighted records, so `green` acts as a standby. Only if no record at all were healthy would Route 53 treat every record as healthy and answer by weight.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-query-log-region',
    3,
    'Route 53 is a global service that writes these logs from one place. Check where the destination lives.',
    [
      {
        key: 'log-group-region',
        question:
          'An operator in Frankfurt turns on query logging for a public hosted zone with the command below and it is rejected, although the log group exists and the operator has full permissions. What must change?',
        code: plain(`aws route53 create-query-logging-config \\
  --hosted-zone-id Z0123456789ABCDEFGHIJ \\
  --cloud-watch-logs-log-group-arn \\
    arn:aws:logs:eu-central-1:123456789012:log-group:/dns/shop-example-com`),
        correct:
          'The log group must be in US East (N. Virginia), with a resource policy that lets Route 53 write to it',
        wrong: [
          'The destination must be an S3 bucket, because public zones cannot log to CloudWatch Logs',
          'The hosted zone must first be associated with a VPC in the Region of the log group',
          'The log group must be in every Region where Route 53 has an edge location',
        ],
        why: 'Query logging for a public hosted zone delivers to CloudWatch Logs only, and the log group must be in `us-east-1`; a CloudWatch Logs resource policy must allow Route 53 to create log streams and put events. Logs can be exported to S3 from CloudWatch afterwards. Public hosted zones are not associated with VPCs.',
      },
    ],
  ),
  ...selectFamily(
    'awso-dns-content-delivery-query-logging',
    4,
    'Two kinds of query exist: those that arrive at a public zone from the internet, and those that instances send from inside a VPC.',
    [
      {
        key: 'two-logs',
        question:
          'A security team wants two records: which names internet resolvers ask the public hosted zone `example.com` for, and every DNS lookup that EC2 instances in a production VPC make, including lookups of private hosted zones and of external domains. Which configurations deliver these?',
        right: [
          'Query logging on the public hosted zone, to a CloudWatch Logs group in `us-east-1`',
          'A Resolver query logging configuration associated with the production VPC',
        ],
        wrong: [
          'VPC Flow Logs on the production VPC, filtered for traffic on port 53',
          'Query logging on the private hosted zone, to a CloudWatch Logs group in `us-east-1`',
          'A DNS Firewall rule group with an alert rule for the domain `example.com`',
          'An inbound Resolver endpoint in the production VPC with logging turned on',
        ],
        why: 'Public query logging records the queries that resolvers on the internet send to Route 53 for a public zone. Resolver query logging records the queries that originate in the associated VPCs, whatever name they ask for, and can deliver to CloudWatch Logs, S3 or Firehose. Flow logs do not capture traffic to the Amazon DNS server, hosted-zone query logging is for public zones, and an alert rule would cover one domain only.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-resolver-endpoints',
    3,
    'Decide who asks and who knows the answer. The endpoint sits on the side that must be reached.',
    [
      {
        key: 'inbound',
        question:
          'Servers in a data center, connected to a VPC by AWS Direct Connect, must resolve names in the private hosted zone `apps.example.internal`. The data center DNS servers will forward that domain. Where should they forward it?',
        correct: 'To the IP addresses of an inbound Resolver endpoint in the VPC',
        wrong: [
          'To the reserved DNS address of the VPC, the base of its range plus two',
          'To the IP addresses of an outbound Resolver endpoint in the VPC',
          'To the name servers listed in the NS record of the private hosted zone',
        ],
        why: 'An inbound endpoint places network interfaces with private addresses in the VPC; resolvers outside the VPC forward queries to them, and the VPC resolver answers, including from private hosted zones. The reserved plus-two address accepts queries only from inside the VPC, an outbound endpoint is for queries leaving the VPC, and the name servers of a private zone do not answer queries from outside.',
      },
      {
        key: 'share-rule',
        difficulty: 4,
        hint: 'A rule does nothing for a VPC it is not associated with. Who owns the rule, and who owns the VPC?',
        question:
          'Account 123456789012 owns the forwarding rule below, which works for its network VPC. Instances in an application VPC owned by another account in the same Region and organization cannot resolve `hq.example.net` names. The application VPC already has a route to the data center. What makes the rule apply there with the least new infrastructure?',
        code: plain(`Resolver rule      fwd-hq
  type             FORWARD
  domain name      hq.example.net
  targets          10.200.0.10:53, 10.200.0.11:53
  outbound endpoint rslvr-out-4f2a9c1b7d3e5a60
  associated VPCs  vpc-0network0000000001`),
        correct:
          'Share the rule with the other account through AWS RAM and associate it with the application VPC',
        wrong: [
          'Create an inbound endpoint in the application VPC and point the rule at its addresses',
          'Create a private hosted zone for `hq.example.net` and associate both VPCs with it',
          'Peer the two VPCs so that the rule association of the network VPC extends to its peer',
        ],
        why: 'A Resolver rule affects only the VPCs it is associated with. Rules can be shared with other accounts through AWS Resource Access Manager; the receiving account associates the shared rule with its VPC, and queries are forwarded through the outbound endpoint of the owner. A private hosted zone would need a copy of every on-premises record, and a peering connection does not carry rule associations.',
      },
    ],
  ),
  ...selectFamily(
    'awso-dns-content-delivery-resolver-outbound',
    4,
    'Forwarding out of a VPC needs a place the queries leave from and an instruction that says which names go where.',
    [
      {
        key: 'forward-to-on-premises',
        question:
          'Instances in a VPC must resolve `factory.example.corp`, which only the DNS servers in a data center (10.50.0.5 and 10.50.0.6, reachable over a VPN) know. Lookups of private hosted zones and of public names must keep working through the VPC resolver as before. Which components are needed?',
        right: [
          'An outbound Resolver endpoint in the VPC whose security group allows DNS to the data center servers',
          'A forwarding rule for `factory.example.corp` that targets the two servers, associated with the VPC',
        ],
        wrong: [
          'An inbound Resolver endpoint in the VPC that the data center servers send answers to',
          'A DHCP option set that makes the instances use 10.50.0.5 and 10.50.0.6 for all lookups',
          'A private hosted zone named `factory.example.corp` with an NS record for the two servers',
          'A public hosted zone named `factory.example.corp` with query logging turned on',
        ],
        why: 'Conditional forwarding from a VPC uses an outbound endpoint (network interfaces the queries leave from, allowed to send TCP and UDP port 53) and a forwarding rule that names the domain and the target servers and is associated with the VPC. All other names still go to the VPC resolver. Pointing every instance at the data center servers would bypass private hosted zones, and an inbound endpoint serves the opposite direction.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-origin-access',
    3,
    'Read who the policy trusts and under which condition. Then ask whether the origin type can carry a signed request at all.',
    [
      {
        key: 'oac-policy',
        question:
          'The statement below is the only statement in the policy of a bucket that has all Block Public Access settings on. What does it enforce?',
        code: json(`{
  "Effect": "Allow",
  "Principal": { "Service": "cloudfront.amazonaws.com" },
  "Action": "s3:GetObject",
  "Resource": "arn:aws:s3:::brochure-assets-prod/*",
  "Condition": {
    "StringEquals": {
      "AWS:SourceArn": "arn:aws:cloudfront::123456789012:distribution/E2EXAMPLE1ABCD"
    }
  }
}`),
        correct:
          'Objects can be read through that one distribution only; direct requests to the bucket are denied',
        wrong: [
          'Objects can be read through any distribution in any account that names the bucket as origin',
          'Objects can be read by anyone who sends the distribution ID in a request header',
          'Objects can be read and replaced by viewers of that one distribution',
        ],
        why: 'This is the bucket policy for origin access control (OAC): the CloudFront service may read objects, but only when the request is made on behalf of the distribution named in the `AWS:SourceArn` condition. Without the condition any distribution could read the bucket. Direct, unsigned requests match no allow statement, and the action is `s3:GetObject` only, so nothing can be written.',
      },
      {
        key: 'website-endpoint',
        difficulty: 4,
        hint: 'Look at the host name of the origin. Which kind of S3 endpoint is it, and what kinds of request does that endpoint accept?',
        question:
          'A distribution uses the origin below. The bucket had to be made public for the site to work, and a compliance rule now demands a private bucket that only CloudFront can read. The site consists of plain files and does not rely on S3 redirect rules. What should the operator do?',
        code: plain(`Origin domain:  docs-portal-prod.s3-website.eu-west-3.amazonaws.com
Origin type:    custom origin (HTTP only)
Origin access:  none available`),
        correct:
          'Use the regional REST endpoint of the bucket as an S3 origin with OAC, and make the bucket private',
        wrong: [
          'Keep the website endpoint, attach an OAC to it, and make the bucket private',
          'Keep the website endpoint and restrict the bucket policy to the CloudFront service principal',
          'Keep the website endpoint and switch the origin protocol policy to HTTPS only',
        ],
        why: 'An S3 website endpoint is a custom origin for CloudFront: it speaks plain HTTP and cannot receive the signed requests that origin access control sends, so it only works with a publicly readable bucket. Pointing the origin at the REST endpoint (`bucket.s3.region.amazonaws.com`) makes it an S3 origin, where OAC applies and the bucket can be private. Website endpoints do not support HTTPS either.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-behaviors',
    3,
    'CloudFront walks the list of path patterns from the top and stops at the first one that matches the request path.',
    [
      {
        key: 'path-pattern',
        question:
          'A distribution has the cache behaviors below. A viewer requests `/api/v2/orders?id=7`. Which origin receives the request, and is the response cached?',
        code: plain(`#  Path pattern   Origin            Cache policy
0  /api/*         alb-orders-api    CachingDisabled
1  /static/*      s3-site-assets    CachingOptimized
   Default (*)    s3-site-assets    CachingOptimized`),
        correct: 'The load balancer origin receives it, and the response is not cached',
        wrong: [
          'The S3 origin receives it, because the default behavior matches every path',
          'The load balancer origin receives it, and the response is cached for a day',
          'Neither: a query string prevents the path from matching any pattern',
        ],
        why: 'The path `/api/v2/orders` matches the pattern `/api/*`, which is checked before the default behavior, so the request goes to the load balancer origin. That behavior uses the managed policy `CachingDisabled`, whose TTLs are zero, so every request is forwarded. Query strings are not part of path pattern matching, and the default behavior is always processed last.',
      },
      {
        key: 'behavior-order',
        difficulty: 4,
        hint: 'Find every pattern that matches a premium file, then see which one is listed first.',
        question:
          'Files under `/downloads/premium/` are meant to require a signed URL, but a test fetches `/downloads/premium/atlas.pdf` without one and succeeds. The behaviors are below. What is the fix?',
        code: plain(`#  Path pattern          Origin          Restrict viewer access
0  /downloads/*          s3-downloads    No
1  /downloads/premium/*  s3-downloads    Yes (trusted key group: kg-subscribers)
   Default (*)           s3-site         No`),
        correct: 'Move the `/downloads/premium/*` behavior above the `/downloads/*` behavior',
        wrong: [
          'Add the trusted key group to the default behavior as well',
          'Change the first pattern to `/downloads*` so that it is less specific',
          'Invalidate `/downloads/premium/*` so that the restriction takes effect',
        ],
        why: 'CloudFront applies the first behavior, in listed order, whose path pattern matches. `/downloads/*` also matches the premium path and comes first, so the unrestricted behavior serves the file and the second behavior is never reached. A more specific pattern must be listed before a broader one. Unlike route tables, behaviors are not chosen by longest match.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-cache-origin-policies',
    2,
    'Separate two questions: what makes two requests different for the cache, and what the origin needs to see.',
    [
      {
        key: 'viewer-protocol',
        question:
          'Old bookmarks still open a site with `http://`. The operator wants those viewers sent to the encrypted site automatically instead of receiving an error. Which setting of the cache behavior does this?',
        correct: 'Viewer protocol policy: Redirect HTTP to HTTPS',
        wrong: [
          'Viewer protocol policy: HTTPS only',
          'Origin protocol policy: HTTPS only',
          'Viewer protocol policy: HTTP and HTTPS',
        ],
        why: 'The viewer protocol policy governs the connection between viewers and CloudFront. With the redirect option, an HTTP request receives a redirect to the HTTPS URL. With HTTPS only, an HTTP request is refused with a 403 response, and with HTTP and HTTPS it is served unencrypted. The origin protocol policy concerns the separate connection from CloudFront to the origin.',
      },
      {
        key: 'origin-request-policy',
        difficulty: 4,
        hint: 'A value in the cache key creates a separate cached copy for each distinct value. Does the response really differ?',
        question:
          'An origin writes the `User-Agent` and `Referer` request headers to its analytics log, but returns the same response whatever their values. An operator must make CloudFront pass both headers to the origin and keep one cached copy per URL. Which configuration does that?',
        correct:
          'Add the headers to an origin request policy and leave them out of the cache policy',
        wrong: [
          'Add the headers to the cache policy so that they are part of the cache key',
          'Add the headers to both the cache policy and an origin request policy',
          'Add the headers to a response headers policy attached to the behavior',
        ],
        why: 'A cache policy defines the cache key (and everything in the key is also sent to the origin), so headers placed there split the cache into one copy per distinct value. An origin request policy adds values to the request sent to the origin without making them part of the key. A response headers policy changes what CloudFront returns to viewers, not what the origin receives.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-certificates',
    3,
    'CloudFront is configured through one Region, whatever Region the operator works in. Where must the things it uses live?',
    [
      {
        key: 'acm-region',
        question:
          'An operator adds the alternate domain name `shop.example.org` to a distribution and cannot select the certificate shown below, although it is issued and covers the name. What must be done?',
        code: plain(`aws acm list-certificates --region eu-north-1
  DomainName: shop.example.org
  Status:     ISSUED
  Arn:        arn:aws:acm:eu-north-1:123456789012:certificate/7d2a...`),
        correct: 'Request or import a certificate for the name in US East (N. Virginia)',
        wrong: [
          'Wait until the certificate has been copied to all edge locations',
          'Attach the certificate to the origin load balancer before selecting it',
          'Create the alias record for the name first, then select the certificate',
        ],
        why: 'A certificate that CloudFront uses for viewer connections must be in AWS Certificate Manager in `us-east-1`, whatever Region the origin is in, and it must cover every alternate domain name of the distribution. ACM certificates are regional and are not copied between Regions. A load balancer in Stockholm can use the existing certificate, but that does not make it available to CloudFront.',
      },
    ],
  ),
  ...selectFamily(
    'awso-dns-content-delivery-viewer-restrictions',
    3,
    'One requirement is about where the viewer is, the other about who the viewer is. Match one feature to each.',
    [
      {
        key: 'paid-video',
        question:
          'A distribution serves paid training videos. Only subscribers who are logged in to the application may fetch them, and for licensing reasons viewers in two countries must not receive any content. Which CloudFront features meet these requirements?',
        right: [
          'A geographic restriction with a deny list that names the two countries',
          'Restricted viewer access with signed URLs or signed cookies issued by the application',
        ],
        wrong: [
          'Origin access control, so that only subscribers can read the bucket',
          'A viewer protocol policy of HTTPS only, so that requests carry an identity',
          'An origin request policy that forwards the country header to the bucket',
          'An alternate domain name with a certificate issued for subscribers',
        ],
        why: 'Geographic restriction blocks or allows whole countries for a distribution (blocked viewers receive a 403 response). Signed URLs and signed cookies let the application decide who may fetch content and until when, verified with the public keys of a trusted key group. Origin access control keeps the bucket closed to everyone except CloudFront but says nothing about viewers, and HTTPS encrypts without identifying anyone.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-origin-failover',
    5,
    'Origin groups retry a request against the second origin. Which kinds of request is CloudFront willing to send twice?',
    [
      {
        key: 'post-requests',
        question:
          'A behavior for a web shop uses the origin group below and allows all HTTP methods. During an outage of the primary origin, product pages kept loading from the standby, but every checkout submission (a POST) failed with a gateway error. Checkout had worked before the outage. What explains this, and what does the operator need?',
        code: plain(`Origin group  shop-origins
  primary:    alb-shop-main.eu-west-1
  secondary:  alb-shop-standby.eu-west-2
  failover on status codes: 500, 502, 503, 504`),
        correct:
          'Origin failover applies to GET, HEAD and OPTIONS only; writes need failover behind the origin name, such as Route 53 failover records',
        wrong: [
          'Origin failover needs status code 403 in its list before it retries requests that carry a body',
          'Origin failover is disabled for behaviors that allow POST until the standby is made primary',
          'Origin failover retries POST only after an invalidation removes the cached checkout errors',
        ],
        why: 'CloudFront fails over to the secondary origin of an origin group only for GET, HEAD and OPTIONS requests. Other methods such as POST are sent to the primary and its error is returned. To keep writes available, the origin domain name itself must move to a healthy stack, for example a Route 53 failover record that the distribution uses as its origin. The status code list decides when reads fail over; it cannot extend failover to writes.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-dns-content-delivery-global-accelerator',
    2,
    'Check the protocol and whether anything can be cached. Then look at which setting works per Region and which per endpoint.',
    [
      {
        key: 'udp-static-ips',
        question:
          'A multiplayer game exchanges UDP packets with servers in two AWS Regions. Player firewalls must be able to allow a small, fixed set of IP addresses, and players should be moved to the other Region quickly if one fails. Which service fits?',
        correct: 'AWS Global Accelerator, with an endpoint group in each Region',
        wrong: [
          'Amazon CloudFront, with an origin group across the two Regions',
          'Route 53 latency records, with a TTL of 60 seconds',
          'A Network Load Balancer, with cross-zone load balancing on',
        ],
        why: 'Global Accelerator provides static anycast IP addresses that accept TCP and UDP at the AWS edge and route each connection over the AWS network to a healthy endpoint in the best Region, shifting away from a failed one without waiting for DNS caches. CloudFront serves HTTP and HTTPS content, DNS records give no fixed addresses and depend on TTLs, and a load balancer is confined to one Region.',
      },
      {
        key: 'traffic-dial',
        difficulty: 3,
        hint: 'One control works on a whole Region, the other on the endpoints inside it.',
        question:
          'An accelerator has the endpoint groups below. Before a risky database upgrade in Mumbai, the operator wants only a fifth of the traffic that would normally arrive in `ap-south-1` to keep going there. Which change does that?',
        code: plain(`Listener TCP 443
  endpoint group us-east-1    traffic dial 100   endpoints: alb-use1 (weight 128)
  endpoint group ap-south-1   traffic dial 100   endpoints: alb-aps1 (weight 128)`),
        correct: 'Set the traffic dial of the `ap-south-1` endpoint group to 20',
        wrong: [
          'Set the weight of the endpoint `alb-aps1` to 20',
          'Set the traffic dial of the `us-east-1` endpoint group to 80',
          'Remove the endpoint `alb-aps1` from its endpoint group',
        ],
        why: 'The traffic dial is a percentage per endpoint group, applied to the traffic that would otherwise be directed to that Region; at 20, a fifth stays and the rest is sent to other endpoint groups. Endpoint weights only divide traffic among endpoints inside one group, so with a single endpoint a weight of 20 changes nothing. Lowering the dial of the other Region would do the opposite of what is wanted.',
      },
    ],
  ),
  ...selectFamily(
    'awso-dns-content-delivery-accelerator-or-cdn',
    3,
    'A content delivery network keeps copies of responses near users; an accelerator carries connections to your endpoints. Which workloads have something to copy?',
    [
      {
        key: 'workload-fit',
        question:
          'An operator sorts five workloads into those that suit AWS Global Accelerator and those that suit Amazon CloudFront. Which workloads suit Global Accelerator?',
        right: [
          'A voice service that exchanges UDP packets with servers in three Regions',
          'A device fleet that connects over a custom TCP protocol to fixed, allow-listed IP addresses',
        ],
        wrong: [
          'A product catalog whose images should be stored close to shoppers',
          'A video library that requires signed cookies for each viewer',
          'A static documentation site kept in a private S3 bucket',
        ],
        why: 'Global Accelerator works at the transport layer: it gives fixed anycast addresses for TCP and UDP and forwards connections to regional endpoints, which suits non-HTTP protocols and clients that need stable addresses. CloudFront is for HTTP and HTTPS content: it caches responses at edge locations, restricts viewers with signed URLs and cookies, and reads private S3 origins through origin access control.',
      },
    ],
  ),
];

// SOA-C03 5.3.1, 5.3.2, 5.3.3, 5.3.4, 5.3.5
const networkTroubleshooting: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awso-network-troubleshooting-tools',
    1,
    'One tool records what packets did; the other reasons about what the configuration would do.',
    [
      {
        key: 'flow-logs-purpose',
        question:
          'An operator needs a record of which IP connections to a network interface were accepted and which were rejected during the last hour. Which feature provides it?',
        correct: 'VPC Flow Logs for the network interface, subnet or VPC',
        wrong: [
          'AWS CloudTrail data events for the network interface',
          'Elastic Load Balancing access logs for the VPC',
          'AWS Config configuration history of the security group',
        ],
        why: 'VPC Flow Logs capture metadata about IP traffic going to and from network interfaces: addresses, ports, protocol, packet and byte counts, and whether the traffic was accepted or rejected. CloudTrail records API calls, load balancer access logs record HTTP requests through a load balancer, and AWS Config records how a resource was configured over time, not what traffic it saw.',
      },
      {
        key: 'reachability-analyzer',
        hint: 'Ask whether the tool needs traffic to exist, or only the configuration.',
        question:
          'What does VPC Reachability Analyzer do when an operator asks it whether an instance can reach a database network interface on TCP 5432?',
        correct:
          'It analyzes the network configuration between the two and reports the path or the blocking component',
        wrong: [
          'It sends test packets from the instance and measures how many of them arrive',
          'It searches the flow logs of both interfaces for rejected records on that port',
          'It opens the port temporarily in the security groups along the path and retries',
        ],
        why: 'Reachability Analyzer is a configuration analysis tool. It builds a model from route tables, security groups, network ACLs, gateways and similar components, and reports either a hop-by-hop path or the component that blocks it. It sends no packets, so it works before any traffic exists, and it cannot see problems on the host such as a stopped service or a local firewall.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-flow-log-reading',
    3,
    'Read source and destination to find the direction of each record, then remember which filter keeps state.',
    [
      {
        key: 'inbound-reject',
        difficulty: 2,
        hint: 'Which address belongs to the interface, and which port is the well-known one?',
        question:
          'The record below comes from a flow log in the default format for the interface of an instance with the private address `10.0.1.25`. What does it show?',
        code: plain(
          `2 123456789012 eni-0a1b2c3d4e5f67890 198.51.100.23 10.0.1.25 51544 22 6 3 180 1766822400 1766822460 REJECT OK`,
        ),
        correct:
          'An SSH connection attempt from `198.51.100.23` to the instance was not allowed in',
        wrong: [
          'An SSH connection from the instance to `198.51.100.23` was not allowed out',
          'An SSH connection was allowed in, but the instance did not answer it',
          'A record could not be captured, so its action is reported as rejected',
        ],
        why: 'In the default format the fields after the interface ID are source address, destination address, source port, destination port and protocol. The destination is the instance on port 22 with protocol 6 (TCP), so this is inbound SSH, and the action `REJECT` means a security group or network ACL did not allow it. `OK` is the logging status: the record itself was captured normally.',
      },
      {
        key: 'return-reject',
        question:
          'Clients time out when they call a service on an instance at `10.0.2.40`. The flow log of its interface shows the pair of records below for each attempt. Which component drops the traffic?',
        code: plain(`2 123456789012 eni-0b7c6d5e4f3a21098 203.0.113.50 10.0.2.40 49152 443 6 4 240 1766825100 1766825160 ACCEPT OK
2 123456789012 eni-0b7c6d5e4f3a21098 10.0.2.40 203.0.113.50 443 49152 6 4 216 1766825100 1766825160 REJECT OK`),
        correct: 'The outbound rules of the network ACL on the subnet of the instance',
        wrong: [
          'The outbound rules of the security group on the instance',
          'The inbound rules of the security group on the instance',
          'The inbound rules of the network ACL on the subnet of the instance',
        ],
        why: 'The request to port 443 was accepted, so the inbound rules of both the network ACL and the security group passed it. The reply from port 443 to the client port was rejected. A security group is stateful and always lets the reply to an accepted connection out, so only the stateless network ACL can reject it: its outbound rules lack the ephemeral port range.',
      },
      {
        key: 'accept-both',
        difficulty: 4,
        hint: 'If the network delivered the packets in both directions, who answered the client?',
        question:
          'A client receives "connection refused" immediately when it connects to `10.0.5.12` on TCP 8443. Reachability Analyzer reports the path as reachable, and the flow log of the instance interface shows the records below. What should the operator check next?',
        code: plain(`2 123456789012 eni-0c1d2e3f4a5b69788 10.0.9.30 10.0.5.12 40212 8443 6 1 60 1766830000 1766830060 ACCEPT OK
2 123456789012 eni-0c1d2e3f4a5b69788 10.0.5.12 10.0.9.30 8443 40212 6 1 40 1766830000 1766830060 ACCEPT OK`),
        correct: 'Whether the service on the instance is running and listening on port 8443',
        wrong: [
          'Whether the security group of the instance allows inbound TCP 8443',
          'Whether the network ACL allows the ephemeral ports of the reply',
          'Whether the route table of the client subnet has a route to the instance',
        ],
        why: 'Both directions were accepted, and the configuration analysis agrees, so routes, security groups and network ACLs deliver the traffic. An immediate refusal is an answer from the host itself: the operating system resets a connection to a port where nothing listens, or a host firewall rejects it. A filtering problem in the VPC would show a `REJECT` record and the client would time out instead.',
      },
    ],
  ),
  ...selectFamily(
    'awso-network-troubleshooting-flow-log-limits',
    3,
    'Flow logs skip a few kinds of traffic between an instance and services that AWS runs for it at reserved addresses.',
    [
      {
        key: 'not-captured',
        question:
          'An operator searches a VPC flow log for evidence and finds some traffic missing although it certainly happened. Which kinds of traffic are never recorded in flow logs?',
        right: [
          'Queries that instances send to the Amazon DNS server of the VPC',
          'Requests to the instance metadata address `169.254.169.254`',
        ],
        wrong: [
          'Connections that a security group did not allow',
          'Traffic that crosses a VPC peering connection',
          'ICMP echo requests between two instances',
          'Traffic that passes through a NAT gateway interface',
        ],
        why: 'Flow logs leave out a short list of traffic: queries to the Amazon DNS server, instance metadata and Amazon Time Sync requests, DHCP, Windows license activation and a few others. DNS lookups are therefore investigated with Resolver query logging. Rejected connections are recorded with the action `REJECT`, and peering, ICMP and NAT gateway traffic all appear normally.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-nat-routing',
    3,
    'Walk the path hop by hop: the private subnet needs a route to the NAT gateway, and the NAT gateway needs a way out.',
    [
      {
        key: 'route-missing',
        question:
          'New instances in `subnet-jobs-c` cannot reach the internet, while instances in `subnet-jobs-a` can. Both use the same security group and the default network ACL. The configuration is below. What is the fix?',
        code: plain(`nat-0a9b8c7d6e5f4a3b2   state: available   subnet-public-a

rtb-jobs-a   (subnet-jobs-a)
  10.44.0.0/16   local
  0.0.0.0/0      nat-0a9b8c7d6e5f4a3b2

rtb-jobs-c   (subnet-jobs-c)
  10.44.0.0/16   local`),
        correct: 'Add a `0.0.0.0/0` route to the NAT gateway in `rtb-jobs-c`',
        wrong: [
          'Add an inbound rule for the NAT gateway to the instance security group',
          'Add `subnet-jobs-c` to the list of subnets that the NAT gateway serves',
          'Add an Elastic IP address to each new instance in `subnet-jobs-c`',
        ],
        why: 'A NAT gateway is used only by subnets whose route table sends internet-bound traffic to it. `rtb-jobs-c` has just the local route, so packets for internet addresses have no route and are dropped. There is no list of served subnets on a NAT gateway, replies need no inbound rule because the instances start the connections, and a public address is useless without a route to an internet gateway.',
      },
      {
        key: 'wrong-subnet',
        difficulty: 4,
        hint: 'Check the route table of the subnet the NAT gateway itself sits in.',
        question:
          'A NAT gateway is in the `available` state with an Elastic IP address, and the private route table points at it, yet every outbound connection from the private instances times out. The configuration is below. What is wrong?',
        code: plain(`igw-0e1f2a3b4c5d6e7f8   attached to vpc-0lab000000000001

nat-0f0f1e1e2d2d3c3c4   state: available   subnet-svc-b   (rtb-svc)

rtb-svc      (subnet-svc-a, subnet-svc-b)
  10.52.0.0/16   local
  0.0.0.0/0      nat-0f0f1e1e2d2d3c3c4

rtb-edge     (subnet-edge-a)
  10.52.0.0/16   local
  0.0.0.0/0      igw-0e1f2a3b4c5d6e7f8`),
        correct:
          'The NAT gateway is in a subnet without a route to the internet gateway; create it in `subnet-edge-a` instead',
        wrong: [
          'The NAT gateway needs a second Elastic IP address before it forwards traffic from two subnets',
          'The internet gateway must be attached to the NAT gateway instead of to the VPC',
          'The private route table needs a second default route to the internet gateway as the next hop',
        ],
        why: 'A public NAT gateway must sit in a public subnet: its own subnet needs a default route to the internet gateway. Here the gateway was created in `subnet-svc-b`, whose route table sends internet traffic back to the NAT gateway itself, so nothing ever leaves. A NAT gateway cannot be moved; a new one is created in the public subnet and the private route is pointed at it.',
      },
    ],
  ),
  ...selectFamily(
    'awso-network-troubleshooting-nat-ports',
    4,
    'A NAT gateway address has a fixed number of source ports for each destination. What raises that number, and what lowers the demand?',
    [
      {
        key: 'port-allocation',
        question:
          'Six hundred worker instances call one payment endpoint (a single IP address on port 443) through a NAT gateway. At peak, new connections fail while existing ones keep working. The metrics for the last hour are below. Which actions address the cause?',
        code: plain(`NAT gateway nat-0b1b2c2c3d3d4e4e5 (1 Elastic IP address)
  ErrorPortAllocation     Sum   1,840
  ActiveConnectionCount   Max   54,900
  PacketsDropCount        Sum   0
  IdleTimeoutCount        Sum   12,300`),
        right: [
          'Associate secondary Elastic IP addresses with the NAT gateway',
          'Make the workers reuse connections and close idle ones so that fewer are open at once',
        ],
        wrong: [
          'Add an outbound rule for ports 1024-65535 to the worker security group',
          'Move the NAT gateway into the same private subnet as the workers',
          'Replace the default route of the workers with a route to the internet gateway',
          'Raise the idle timeout of the NAT gateway so that connections live longer',
        ],
        why: '`ErrorPortAllocation` above zero means the NAT gateway could not allocate a source port: each of its addresses supports about 55,000 simultaneous connections to one destination, and the workers are at that ceiling. More addresses raise the ceiling, and fewer concurrent connections (reuse, closing idle ones) lower the demand. The idle timeout of a NAT gateway is fixed at 350 seconds, and the other options change filtering or routing, which are not failing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-transit-gateway',
    4,
    'An attachment is associated with one route table to look routes up in, and propagates its own routes into route tables. Check both for each side.',
    [
      {
        key: 'propagation',
        question:
          'Two VPCs are attached to a transit gateway. Instances in the app VPC (`10.1.0.0/16`) cannot reach the data VPC (`10.2.0.0/16`). Both VPC route tables send `10.0.0.0/8` to the transit gateway, and security groups allow the traffic. The transit gateway route table is below. What is the fix?',
        code: plain(`tgw-rtb-0shared00000000001
  associations:  tgw-attach-app, tgw-attach-data
  propagations:  tgw-attach-app

  routes
    10.1.0.0/16   tgw-attach-app   propagated   active`),
        correct: 'Enable propagation from `tgw-attach-data` into this route table',
        wrong: [
          'Associate `tgw-attach-data` with a second transit gateway route table',
          'Replace the `10.0.0.0/8` route in the app VPC with a `10.2.0.0/16` route',
          'Create a peering attachment between the two VPC attachments',
        ],
        why: 'Traffic from the app attachment is looked up in the route table that attachment is associated with. That table has a route only for `10.1.0.0/16`, because only the app attachment propagates into it, so packets for `10.2.0.0/16` find no route. Propagating the data attachment (or adding a static route to it) fixes the lookup. The VPC routes already deliver traffic to the transit gateway.',
      },
      {
        key: 'blackhole',
        difficulty: 5,
        hint: 'Two routes match the unreachable hosts. Which one does the lookup prefer, and what does it do with the packet?',
        question:
          'From every other VPC on a transit gateway, hosts in `10.30.8.0/21` of the legacy VPC are unreachable, while the rest of `10.30.0.0/16` works. Flow logs in the legacy VPC show no records at all for the failing connections, not even rejected ones. The transit gateway route table is below. What is the cause?',
        code: plain(`tgw-rtb-0main0000000000001
  10.10.0.0/16   tgw-attach-web      propagated   active
  10.30.0.0/16   tgw-attach-legacy   propagated   active
  10.30.8.0/21   -                   static       blackhole`),
        correct:
          'The static blackhole route is the most specific match for those hosts, so the transit gateway drops the packets',
        wrong: [
          'The propagated route overrides the static route, so the packets are delivered and then lost in the legacy VPC',
          'A network ACL in the legacy VPC denies the range, which is why no flow log records are written',
          'The legacy VPC route table has no return route, so the packets arrive but the replies are dropped',
        ],
        why: 'A transit gateway route table uses the most specific matching route, and a blackhole route drops whatever matches it. Addresses in `10.30.8.0/21` match the /21 before the /16, so they are discarded at the transit gateway and never reach the legacy VPC, which is why its flow logs are empty. A network ACL denial or a missing return route would still show the arriving packets in the flow log.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-elb-errors',
    3,
    'The status code tells which leg failed: no target to send to, a broken answer from the target, or no answer in time.',
    [
      {
        key: 'no-targets',
        difficulty: 2,
        question:
          'After a deployment, an Application Load Balancer answers every request with HTTP 503. The check below was run on its only target group. What is the cause?',
        code: plain(`aws elbv2 describe-target-health --target-group-arn arn:aws:elasticloadbalancing:eu-west-1:123456789012:targetgroup/web-blue/6d0ecf831eec9f09
{
    "TargetHealthDescriptions": []
}`),
        correct: 'The target group has no registered targets to receive requests',
        wrong: [
          'The targets take longer to answer than the idle timeout allows',
          'The targets close connections that the load balancer still uses',
          'The listener certificate has expired, so requests are refused',
        ],
        why: 'An Application Load Balancer returns 503 when the target group for the request has no registered targets (or only unused ones). The empty list confirms that the deployment removed the old targets and registered none. Slow targets produce 504, targets that reset or close connections produce 502, and an expired certificate fails the TLS handshake before any HTTP status exists.',
      },
      {
        key: 'gateway-timeout',
        question:
          'Some requests through an Application Load Balancer with a 60-second idle timeout fail. An access log entry for a failed request has the fields below. Which side failed, and how?',
        code: plain(`elb_status_code          504
target_status_code       -
target:port              10.0.3.57:8080
request_processing_time  0.001
target_processing_time   -1
response_processing_time -1`),
        correct:
          'The target received the request but sent no response before the idle timeout expired',
        wrong: [
          'The target answered with status 504, and the load balancer passed it on',
          'The load balancer had no healthy target, so it never chose one',
          'The client closed the connection before the load balancer could reply',
        ],
        why: 'The load balancer generated the 504 itself: the target status is `-`, so no response came from the target, and the processing times of -1 show that none was received. A target address is present, so a target was chosen. The next step is to find why the application at `10.0.3.57` is slow. A status produced by the target would appear in `target_status_code`, and a client that gives up is logged as 460.',
      },
      {
        key: 'keep-alive',
        difficulty: 4,
        hint: 'Both sides keep idle connections open for a while. What happens when the target gives up first?',
        question:
          'An Application Load Balancer returns occasional HTTP 502 responses on a lightly used internal API. Targets are healthy, and the failed requests show `target_status_code` as `-`. The settings are below. Which change removes the errors?',
        code: plain(`Load balancer   idle timeout                60 seconds
Target (nginx)  keepalive_timeout           15s
Target group    health check interval       30 seconds, healthy threshold 3`),
        correct: 'Set the keep-alive timeout of the targets to more than 60 seconds',
        wrong: [
          'Set the idle timeout of the load balancer to 120 seconds',
          'Set the health check interval of the target group to 10 seconds',
          'Set the deregistration delay of the target group to 0 seconds',
        ],
        why: 'The load balancer keeps connections to targets open for reuse up to its idle timeout. When the target closes an idle connection sooner (after 15 seconds here), the load balancer may send the next request on a connection that the target is just closing, and reports 502. The keep-alive of the target must be longer than the idle timeout of the load balancer; raising the idle timeout widens the gap instead.',
      },
    ],
  ),
  ...selectFamily(
    'awso-network-troubleshooting-elb-timeouts',
    4,
    'The load balancer cannot even open a connection to the targets. Which filters sit between the load balancer nodes and the targets, in each direction?',
    [
      {
        key: 'connection-timeout',
        question:
          'Since a network change this morning, an Application Load Balancer answers HTTP 504 for every request, `TargetConnectionErrorCount` is rising, and all targets fail their health checks with timeouts. The application answers correctly when called from another instance in its own subnet. Which causes are consistent with this evidence?',
        right: [
          'The target security group no longer allows the load balancer security group on the application port',
          'The network ACL of the target subnets blocks the replies to the ephemeral ports of the load balancer nodes',
        ],
        wrong: [
          'The target group has no registered targets after the change',
          'The targets close idle connections sooner than the load balancer does',
          'The AWS WAF web ACL on the load balancer blocks the requests',
          'The listener certificate does not cover the host name that clients use',
        ],
        why: 'A 504 with connection errors means the load balancer could not establish a connection to a target within its connection timeout. The application works locally, so something filters the path between the load balancer nodes and the targets: the target security group, or a network ACL that drops the replies to ephemeral ports. No registered targets gives 503, early closes give 502, a WAF block gives 403, and a certificate problem fails before HTTP.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-waf-logs',
    3,
    'The log names the rule that ended the evaluation and its type. What does that type of rule count, and by which key?',
    [
      {
        key: 'rate-based-block',
        question:
          'Around 09:00 each day, staff at one branch office receive HTTP 403 from the company portal, while everyone else works. The whole office leaves through one NAT address. A web ACL log record for a blocked request is below (shortened). What is the cause?',
        code: json(`{
  "action": "BLOCK",
  "terminatingRuleId": "login-rate-limit",
  "terminatingRuleType": "RATE_BASED",
  "httpRequest": { "clientIp": "203.0.113.77", "country": "NL", "uri": "/login", "httpMethod": "POST" },
  "rateBasedRuleList": [
    { "rateBasedRuleName": "login-rate-limit", "limitKey": "IP", "maxRateAllowed": 100 }
  ],
  "nonTerminatingMatchingRules": []
}`),
        correct:
          'The rate-based rule counts requests per source IP, and the shared office address exceeds the limit',
        wrong: [
          'The default action of the web ACL blocks requests that match no rule',
          'A managed rule group classifies the login requests as SQL injection',
          'A geographic match rule blocks requests that come from the Netherlands',
        ],
        why: '`terminatingRuleId` names the rule that decided the request, and its type is `RATE_BASED` with the aggregation key `IP`. All staff share one address, so their combined morning logins pass 100 requests in the evaluation window and the address is blocked until the rate falls. A default-action decision would show `Default_Action` as the terminating rule, and other rule types would be named instead.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-cloudfront-updates',
    2,
    'Edge caches keep a file until it expires. What removes it earlier?',
    [
      {
        key: 'invalidation-command',
        question:
          'A wrong stylesheet was published and is cached at edge locations for another day. The operator fixes the file at the origin and runs the command below. What does the command do?',
        code: plain(`aws cloudfront create-invalidation \\
  --distribution-id E1EXAMPLE2WXYZ \\
  --paths "/css/*"`),
        correct:
          'It removes cached files whose path begins with `/css/`, so the next requests fetch them from the origin',
        wrong: [
          'It deletes the files under `/css/` from the origin bucket and from all edge locations',
          'It sets the time to live of files under `/css/` to zero for all future requests',
          'It blocks viewer requests for paths under `/css/` until the distribution is redeployed',
        ],
        why: 'An invalidation removes the matching objects from CloudFront edge caches before they expire; the next request for each is forwarded to the origin and the fresh response is cached again with the normal TTL. The origin is never modified, the caching settings are unchanged, and viewers are not blocked. The wildcard is allowed only at the end of a path and must be quoted in a shell.',
      },
    ],
  ),
  ...selectFamily(
    'awso-network-troubleshooting-stale-content',
    3,
    'Either the old copy is removed from the caches, or the new content gets a name that no cache has seen.',
    [
      {
        key: 'same-name-deploy',
        question:
          'A release overwrote `app.js` at the origin under the same name. The file is cached for 24 hours, the page `index.html` that references it for one minute, and viewers still run the old script. Which actions get the new script to viewers?',
        right: [
          'Create an invalidation for `/app.js` in the distribution',
          'Publish the script under a new versioned name and reference that name in `index.html`',
        ],
        wrong: [
          'Raise the minimum TTL of the cache policy for the behavior',
          'Add `app.js` to the origin request policy of the behavior',
          'Turn on origin failover with a second copy of the bucket',
          'Change the viewer protocol policy to HTTPS only',
        ],
        why: 'CloudFront serves the cached `app.js` until it expires, whatever the origin now holds. An invalidation removes it from the edge caches. A versioned file name such as `app.4c1f.js` is a new cache key that is fetched fresh, and it also defeats browser caches, allows rollback and avoids invalidation charges, which is why AWS recommends it for regular releases. The other settings do not remove or rename anything.',
      },
    ],
  ),
  ...selectFamily(
    'awso-network-troubleshooting-cache-hit-ratio',
    3,
    'Every distinct combination of values in the cache key is stored as a separate object. Which values really change the response?',
    [
      {
        key: 'wide-cache-key',
        question:
          'Product images are identical for all viewers; only the `width` query parameter changes the image that the origin returns. The cache hit rate of the behavior is 11 percent. Its cache policy is below. Which changes raise the cache hit rate?',
        code: plain(`Cache policy  images-policy
  TTL            min 1 s, default 86400 s, max 31536000 s
  Headers        User-Agent, Accept-Language
  Cookies        All
  Query strings  All`),
        right: [
          'Remove the cookies and both headers from the cache key',
          'Include only the `width` query string in the cache key',
        ],
        wrong: [
          'Turn on real-time logs for the distribution',
          'Lower the default TTL from one day to one hour',
          'Invalidate `/*` every night after the origin is updated',
          'Replace the policy with the managed `CachingDisabled` policy',
        ],
        why: 'The cache key decides which requests share a cached object. With every cookie, the browser identification, the language and all query strings in the key, almost every viewer creates a private copy, including a new one per tracking parameter. Keeping only the value that changes the response lets viewers share objects. Logs observe, shorter TTLs and nightly invalidations empty the cache more often, and `CachingDisabled` caches nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-cloudfront-errors',
    4,
    'CloudFront caches error responses too, and S3 chooses its error code by what the caller is allowed to know.',
    [
      {
        key: 'error-caching',
        question:
          'An origin returned HTTP 503 for one minute and recovered at 10:02. Viewers kept receiving the error until about 10:12, and the logs for that period show the error served by edge locations with no request to the origin. The relevant configuration is below. What should be changed?',
        code: plain(`Custom error responses
  HTTP error code:               503
  Error caching minimum TTL:     600 seconds
  Customize error response:      No`),
        correct: 'Lower the error caching minimum TTL for 503 to a few seconds',
        wrong: [
          'Lower the default TTL of the cache policy to a few seconds',
          'Add 503 to the failover criteria of a new origin group',
          'Add the `Retry-After` header to the cache key of the behavior',
        ],
        why: 'CloudFront caches error responses from the origin for the error caching minimum TTL, which is 10 seconds by default and was set to 600 here. For ten minutes the edge answered from its cached error without asking the recovered origin. The setting is per status code and separate from the TTLs of the cache policy, which govern successful responses.',
      },
      {
        key: 's3-missing-object',
        hint: 'Existing objects load, so access is granted. What can a caller that may only read objects learn about a key that is absent?',
        question:
          'A distribution reads a private bucket through origin access control; the bucket policy grants the distribution `s3:GetObject` and nothing else. Existing files load normally, but a request for a file that does not exist returns HTTP 403 instead of 404, so the custom "not found" page configured for 404 never appears. What explains this?',
        correct:
          'Without `s3:ListBucket`, S3 answers a request for a missing object with 403; grant it or map 403 as well',
        wrong: [
          'Without a cached copy, CloudFront cannot sign the request; raise the minimum TTL of the behavior',
          'Without a default root object, every unknown path is forbidden; set one for the distribution',
          'Without public access, S3 hides all error codes; turn off Block Public Access for the bucket',
        ],
        why: 'Amazon S3 returns 404 for a missing key only to a caller that has `s3:ListBucket` on the bucket; otherwise it returns 403, so that a caller cannot probe which keys exist. The distribution may only read objects, so missing files surface as 403. Granting list permission to the distribution, or adding a custom error response for 403, restores the "not found" page. The bucket can stay private.',
      },
      {
        key: 'minimum-ttl',
        difficulty: 5,
        hint: 'The origin asks for no caching, yet the edge caches. Which setting is allowed to overrule the origin, and in which direction?',
        question:
          'The origin sends `Cache-Control: no-cache` with `index.html` so that every release is visible at once. Still, viewers get the previous page for up to an hour after a release, and the logs show cache hits for it. The cache policy is below. Which change makes CloudFront honor the header?',
        code: plain(`Cache policy  site-policy
  Minimum TTL   3600 seconds
  Default TTL   86400 seconds
  Maximum TTL   31536000 seconds`),
        correct: 'Set the minimum TTL of the cache policy to 0 seconds',
        wrong: [
          'Set the default TTL of the cache policy to 0 seconds',
          'Send `Cache-Control: max-age=0` from the origin instead',
          'Add the `Cache-Control` header to the cache key',
        ],
        why: 'The minimum TTL is a floor: when it is above zero, CloudFront caches an object for at least that long even if the origin sends `no-cache`, `no-store` or `private`, and a `max-age` below the floor is raised to it. The default TTL applies only when the origin sends no caching header at all. With a minimum of 0 the directive of the origin takes effect and each request is revalidated.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-site-to-site-vpn',
    3,
    'A tunnel that is up only proves the two gateways talk. Check that each side also has a route into it, and who starts it.',
    [
      {
        key: 'two-tunnels',
        difficulty: 1,
        hint: 'Think about what AWS must be able to do to its side of a tunnel from time to time.',
        question:
          'Every AWS Site-to-Site VPN connection is created with two tunnels. Why should the customer gateway device be configured to use both?',
        correct:
          'The tunnels end in different Availability Zones, so one carries traffic when the other is down',
        wrong: [
          'One tunnel carries traffic to AWS and the other carries the replies back',
          'One tunnel carries the data and the other carries the encryption keys',
          'The tunnels are bonded, so both are needed to reach the full bandwidth',
        ],
        why: 'The two tunnels of a connection have separate public addresses and terminate in different Availability Zones for redundancy. AWS performs maintenance on tunnel endpoints, and a device failure can take one down; with both configured, traffic moves to the other tunnel. Each tunnel carries traffic in both directions with its own keys, so a single configured tunnel works but is a single point of failure.',
      },
      {
        key: 'route-propagation',
        question:
          'A Site-to-Site VPN connection with static routing shows both tunnels up. Hosts in the data center (`192.168.0.0/16`) can send packets to an instance, and its flow log shows them accepted, but no replies arrive. The VPC side is below. What is the fix?',
        code: plain(`VPN connection vpn-0a1a2b2b3c3c4d4d5   static routes: 192.168.0.0/16   tunnels: UP, UP
Virtual private gateway vgw-0e5e6f6f7a7a8b8b9   attached

rtb-app   (route propagation: No)
  10.61.0.0/16   local
  0.0.0.0/0      nat-0c9c8d8d7e7e6f6f5`),
        correct: 'Enable route propagation for the virtual private gateway on `rtb-app`',
        wrong: [
          'Add an inbound security group rule for `192.168.0.0/16` to the instance',
          'Change the connection from static routing to dynamic routing',
          'Add a second customer gateway for the return direction',
        ],
        why: 'The instance replies to `192.168.x.x`, and its route table only knows the local range and a default route to the NAT gateway, so the replies leave toward the internet instead of the tunnel. With route propagation enabled, the routes of the VPN connection appear in the route table with the virtual private gateway as target (a manual route works too). The inbound packets were already accepted, so no security group rule is missing.',
      },
      {
        key: 'idle-tunnel',
        difficulty: 4,
        hint: 'By default, one particular side has to start the negotiation. Which side is silent at night?',
        question:
          'A VPN tunnel is down every morning and comes up when the first person in the data center opens an application in AWS. Nightly jobs that start in AWS at 02:00 and call a data center server always fail. Both sides use the default tunnel options, and nothing in the data center talks to AWS at night. Which change lets the nightly jobs work?',
        correct:
          'Keep traffic flowing from the data center side, or configure the tunnel so that AWS starts the IKE negotiation',
        wrong: [
          'Enable route propagation so that the tunnel has a route to keep it open',
          'Replace the static routes with a default route to the virtual private gateway',
          'Add an Elastic IP address to the instances that run the nightly jobs',
        ],
        why: 'By default the customer gateway device must bring a tunnel up by generating traffic and starting the IKE negotiation; AWS does not initiate. Unless AWS is configured to initiate, a tunnel that sits idle might go down, and traffic from the AWS side cannot raise it. Keepalive pings from a monitoring tool in the data center prevent that, and the tunnel startup option can instead let AWS initiate (with IKEv2). Routes decide where packets go, not whether a tunnel exists.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-client-vpn',
    3,
    'A Client VPN endpoint asks two separate questions about a destination: is there a route to it, and may this user go there?',
    [
      {
        key: 'authorization-rule',
        question:
          'Users authenticate and connect to the Client VPN endpoint below, but cannot open any address in the VPC. What is missing?',
        code: plain(`Client VPN endpoint cvpn-endpoint-0a1b2c3d4e5f67890
  client CIDR            172.20.0.0/22
  target network         subnet-0priv00000000001a  (VPC 10.8.0.0/16)
  route table            10.8.0.0/16 -> subnet-0priv00000000001a   (active)
  authorization rules    (none)`),
        correct: 'An authorization rule that allows the users to reach `10.8.0.0/16`',
        wrong: [
          'A route in the endpoint route table for `172.20.0.0/22`',
          'A larger client CIDR range than `/22` for the endpoint',
          'A second target network in another Availability Zone',
        ],
        why: 'A Client VPN endpoint denies access by default. A route says where traffic for a destination goes; an authorization rule says which users may send traffic to that destination. The route to the VPC exists, but with no rule every packet is refused. Adding a rule for `10.8.0.0/16` (for all users or for a group) fixes it. The client range is valid and only limits the number of connections.',
      },
    ],
  ),
  ...selectFamily(
    'awso-network-troubleshooting-client-vpn-routes',
    4,
    'For a network beyond the VPC, the endpoint has to learn both the way there and the permission to use it.',
    [
      {
        key: 'peered-vpc',
        question:
          'Client VPN users reach everything in the VPC that the endpoint is associated with (`10.8.0.0/16`) but nothing in a peered VPC (`10.9.0.0/16`). The peering connection is active, the VPC route tables on both sides have routes to each other, and the security groups in the peered VPC allow `10.8.0.0/16`. Which changes to the endpoint are needed?',
        right: [
          'Add a route for `10.9.0.0/16` to the endpoint route table, through the associated subnet',
          'Add an authorization rule that allows the users to reach `10.9.0.0/16`',
        ],
        wrong: [
          'Change the client CIDR range so that it lies inside `10.9.0.0/16`',
          'Turn off split-tunnel so that the peering routes are pushed to clients',
          'Associate a subnet of the peered VPC with the same endpoint',
          'Change the authentication type from certificates to SAML federation',
        ],
        why: 'The endpoint route table initially has only the route for the VPC of its associated subnet. Any destination beyond it, such as a peered VPC, an on-premises network or the internet, needs a route in the endpoint route table and an authorization rule for that range. The client range must not overlap the networks it reaches, and all target networks of one endpoint must be subnets of the same VPC.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-direct-connect',
    2,
    'Work up the layers: light on the port, then the VLAN, then the routing session. Where does the evidence stop?',
    [
      {
        key: 'bgp-down',
        question:
          'A Direct Connect connection shows the physical port up, and the router in the colocation site can ping the Amazon peer address of a private virtual interface. The virtual interface nevertheless reports that its BGP session is down. What should the operator check first?',
        correct:
          'The BGP settings on both sides: ASNs, peer addresses and the MD5 authentication key',
        wrong: [
          'The optical signal levels and the cross-connect at the colocation site',
          'The IKE pre-shared key and the encryption proposals of the tunnel',
          'The security group rules of the instances behind the virtual interface',
        ],
        why: 'Direct Connect is diagnosed layer by layer. The port is up (physical layer) and the peer address answers (VLAN and addressing), so the fault is in the BGP session: an ASN or peer address that does not match the virtual interface, a wrong MD5 key, or TCP port 179 blocked on the router. IKE belongs to VPN tunnels, and security groups act long after routes have been exchanged.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-network-monitoring',
    2,
    'Decide whose path is in question: internet users reaching AWS, AWS reaching a data center, or traffic inside AWS.',
    [
      {
        key: 'internet-monitor',
        question:
          'Customers of one internet provider in one city report that a web application on AWS is slow, while the load balancer and instance metrics look normal. Which CloudWatch feature shows whether an internet issue between those users and AWS is the cause?',
        correct: 'CloudWatch Internet Monitor, with a monitor for the application resources',
        wrong: [
          'CloudWatch Network Synthetic Monitor, with probes to the customers',
          'CloudWatch Network Flow Monitor, with agents on the customers',
          'VPC Flow Logs, with a custom format that includes latency',
        ],
        why: 'Internet Monitor uses the connectivity data that AWS gathers across its global network to show availability and performance between an application on AWS and its users, by location and network provider, and raises health events when an internet issue affects them. Network Synthetic Monitor probes hybrid paths to destinations you own, Network Flow Monitor needs agents on your own instances, and flow logs contain no latency.',
      },
    ],
  ),
  ...selectFamily(
    'awso-network-troubleshooting-monitoring-features',
    3,
    'Match each feature to where its measurements come from: probes that AWS sends, or agents on your instances.',
    [
      {
        key: 'pairings',
        question:
          'An operator matches CloudWatch network monitoring features to two needs: (1) packet loss and latency from VPC subnets to servers in a data center over Direct Connect, without installing anything, and (2) telling whether the AWS network or the workload causes slow traffic between EC2 instances and Amazon S3. Which pairings are correct?',
        right: [
          'Need 1: Network Synthetic Monitor, which sends probes from a subnet to on-premises addresses',
          'Need 2: Network Flow Monitor, which uses agents on instances and a network health indicator',
        ],
        wrong: [
          'Need 1: Internet Monitor, which sends probes from edge locations into the data center',
          'Need 2: Network Synthetic Monitor, which sends probes from instances to Amazon S3',
          'Need 1: VPC Flow Logs, which record packet loss and latency for each flow',
          'Need 2: Reachability Analyzer, which measures latency along the path it finds',
        ],
        why: 'Network Synthetic Monitor is agentless: you choose a source subnet and an on-premises destination, and it reports packet loss and round-trip time for that hybrid path. Network Flow Monitor collects TCP performance statistics from agents on your instances and provides a network health indicator that says whether AWS network issues affected the monitored flows. Flow logs and Reachability Analyzer contain no latency measurements.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-peering-security-groups',
    5,
    'A rule can name a group in another VPC only under one condition about where the two VPCs are.',
    [
      {
        key: 'inter-region-reference',
        question:
          'An application VPC was moved from `us-east-1` to `eu-west-1`; the database VPC stayed in `us-east-1`. A new inter-Region peering connection is active, both route tables have routes to the other CIDR block, and network ACLs allow all traffic. Connections to the database time out. The database security group used to allow the application by referencing its security group, and that rule can no longer be created. What restores access?',
        correct:
          'Allow the CIDR blocks of the application subnets as the source in the database security group',
        wrong: [
          'Prefix the application group ID with its account ID, as cross-account references require',
          'Enable DNS resolution on the peering connection so that the group ID can be resolved',
          'Add a route for the application security group to the database route table',
        ],
        why: 'A security group rule can reference a security group of a peer VPC only when both VPCs are in the same Region. Across an inter-Region peering connection the reference is not available, so the rule has to name address ranges instead. An account ID prefix is how a group in another account of the same Region is referenced, DNS options of a peering connection concern host names, and routes take CIDR destinations.',
      },
    ],
  ),
  ...scenarioFamily(
    'awso-network-troubleshooting-container-networking',
    3,
    'A timeout means no answer came back. Which services does a starting task have to reach, and by which path?',
    [
      {
        key: 'image-pull',
        question:
          'Amazon ECS tasks on AWS Fargate in private subnets fail to start. The stopped reason of each task says that pulling the image from Amazon ECR timed out. The subnets have no NAT gateway route; the VPC has a gateway endpoint for Amazon S3 and nothing else. The task execution role has the managed ECS execution policy. What is the fix?',
        correct:
          'Give the subnets a path to Amazon ECR: interface endpoints for the ECR API and registry, or a NAT gateway route',
        wrong: [
          'Give the task execution role permission to pull from Amazon ECR, since the pull is being denied',
          'Give the task security group an inbound rule for port 443 from the Amazon ECR address range',
          'Give the tasks more memory, since the image is too large to pull within the time limit',
        ],
        why: 'A timeout means the task could not reach the registry at all. Without a NAT gateway or internet gateway route, a task in a private subnet reaches Amazon ECR only through interface endpoints (the ECR API and the Docker registry endpoint), with image layers coming from S3 through the existing gateway endpoint; a task that uses the `awslogs` log driver also needs the CloudWatch Logs interface endpoint. A missing permission would produce an access-denied error, not a timeout, and the task starts the connection, so no inbound rule applies.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const networkingQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awso-vpc-connectivity': vpcConnectivity,
  'awso-dns-content-delivery': dnsContentDelivery,
  'awso-network-troubleshooting': networkTroubleshooting,
};
