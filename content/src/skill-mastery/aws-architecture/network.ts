import type { QuestionSource } from '@pracstack/content-model';
import { json, plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * SAA-C03 network skills: secure VPC design and application protection
 * (task 1.2), high-performing network architectures (3.4) and cost-optimized
 * networks (4.4). Every amount in a cost comparison is invented for the
 * exercise and labeled as illustrative; none is a real price.
 */

const vpcSecurity: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-vpc-security-stateful-stateless',
    1,
    'One of the two firewalls remembers the connection a packet belongs to. The other judges every packet on its own, in both directions.',
    [
      {
        key: 'definition',
        question:
          'An architect explains the two packet filters of a VPC to a new team. Which statement describes them correctly?',
        correct:
          'A security group is stateful and attached to a resource; a network ACL is stateless and attached to a subnet',
        wrong: [
          'A security group is stateless and attached to a subnet; a network ACL is stateful and attached to a resource',
          'Both are stateful; a security group filters inbound traffic and a network ACL filters outbound traffic',
          'Both are stateless; a security group can deny traffic and a network ACL can only allow traffic',
        ],
        why: 'A security group belongs to a network interface and tracks connections, so the reply to allowed traffic passes without a rule of its own. A network ACL belongs to a subnet and keeps no connection state, so each direction needs its own rule. Both filter inbound and outbound traffic, and it is the network ACL, not the security group, that supports deny rules.',
      },
      {
        key: 'missing-ephemeral',
        difficulty: 3,
        question:
          'Web servers in a subnet with the custom network ACL below never answer clients on the internet, although their security group allows TCP 443 from anywhere. Which change fixes the design while keeping the network ACL as restrictive as possible?',
        code: plain(`Network ACL of the web subnet
Direction  Rule  Protocol  Port  Source/Destination  Action
Inbound    100   TCP       443   0.0.0.0/0           ALLOW
Inbound    *     All       All   0.0.0.0/0           DENY
Outbound   100   TCP       443   0.0.0.0/0           ALLOW
Outbound   *     All       All   0.0.0.0/0           DENY`),
        correct:
          'Add an outbound rule that allows TCP to the ephemeral port range, because replies go to the port the client chose',
        wrong: [
          'Add an inbound rule that allows TCP from the ephemeral port range, because clients send from those ports',
          'Add an outbound rule to the security group for TCP 443, because security groups ignore established connections',
          'Replace the outbound rule with one that allows all protocols to anywhere, because network ACLs cannot filter replies',
        ],
        why: 'A network ACL is stateless: the reply to a request on port 443 leaves the subnet toward the client’s ephemeral source port, and outbound rule 100 only allows destination port 443, so the reply is dropped. Allowing outbound TCP to the ephemeral range fixes it. Inbound rules match the destination port (443), which is already allowed; the security group is stateful and needs nothing; allowing everything outbound works but is not the most restrictive fix.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-vpc-security-subnet-types',
    1,
    'A subnet is not public because of its name or its addresses. Look at where its route table sends traffic that is not local.',
    [
      {
        key: 'what-makes-public',
        question: 'What makes a subnet in a VPC a public subnet?',
        correct: 'Its route table has a route to an internet gateway',
        wrong: [
          'Its instances were launched with public IP addresses',
          'Its network ACL allows inbound traffic from `0.0.0.0/0`',
          'Its route table has a default route to a NAT gateway',
        ],
        why: 'A subnet is public when its route table sends traffic to an internet gateway. A public IP address is also needed for an instance to be reachable, but without the route the address is useless. A network ACL only filters traffic that the routing already delivers, and a default route to a NAT gateway is the mark of a private subnet with outbound-only access.',
      },
      {
        key: 'read-route-table',
        difficulty: 2,
        question:
          'A subnet is associated with the route table below. How should an architect classify the subnet when reviewing the design?',
        code: plain(`Destination      Target
10.20.0.0/16     local
0.0.0.0/0        nat-0a1b2c3d4e5f60718`),
        correct:
          'Private: its instances can start connections to the internet, but the internet cannot start connections to them',
        wrong: [
          'Public: its instances can be reached from the internet when they have public IP addresses',
          'Isolated: its instances can reach nothing outside the VPC in either direction',
          'Public: a NAT gateway translates inbound connections from the internet to the instances',
        ],
        why: 'The only non-local route points at a NAT gateway, which performs address translation for connections that start inside the VPC and refuses unsolicited inbound connections. That is a private subnet with outbound access. A public subnet would route to an internet gateway (`igw-...`), and an isolated subnet would have the local route only.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-vpc-security-tier-segmentation',
    3,
    'Ask of each tier: who must be able to start a connection to it? Only what the internet must reach belongs in a public subnet.',
    [
      {
        key: 'three-tier',
        question:
          'A company moves a three-tier application to a VPC across two Availability Zones: an internet-facing Application Load Balancer, application servers on EC2, and an Amazon RDS database. The security requirement is that only the load balancer is reachable from the internet. Which placements meet the requirement?',
        right: [
          'Load balancer nodes in public subnets, one in each Availability Zone',
          'Application servers and the database in private subnets, with no public IP addresses',
        ],
        wrong: [
          'Application servers in public subnets, protected by a security group that allows only the load balancer',
          'Load balancer nodes in private subnets, with a NAT gateway that forwards inbound requests',
          'The database in a public subnet, with a network ACL that denies inbound traffic from the internet',
        ],
        why: 'An internet-facing load balancer needs public subnets; it forwards to targets over private addresses, so the application servers and the database can sit in private subnets with no route from the internet at all. Application servers or a database in a public subnet rely on a single filter instead of the absence of a route, which is weaker segmentation. A NAT gateway never forwards connections that start on the internet.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-vpc-security-sg-references',
    3,
    'Addresses change when instances are replaced or tiers scale. What can a security group rule name as its source that does not change?',
    [
      {
        key: 'db-from-app',
        question:
          'Application servers in an Auto Scaling group connect to a PostgreSQL database on Amazon RDS. The database must accept connections from the application servers only, and the rule must keep working as instances are replaced. Which inbound rule on the database security group is the most secure with the least maintenance?',
        correct: 'TCP 5432 with the application servers’ security group as the source',
        wrong: [
          'TCP 5432 with the CIDR block of the whole VPC as the source',
          'TCP 5432 with the current private IP address of each server as the source',
          'All TCP ports with the CIDR blocks of the application subnets as the source',
        ],
        why: 'A rule that references the application tier’s security group allows exactly the network interfaces that carry that group, whatever their addresses, so scaling and replacement need no change. The VPC CIDR admits every resource in the VPC, a list of addresses breaks at the next scale-out, and opening all ports to the application subnets allows more ports and more sources than the requirement.',
      },
      {
        key: 'shared-subnet',
        difficulty: 4,
        question:
          'A security review finds the rules below. The application subnets also host a reporting tool and build agents, and the requirement is that only the order service may reach the database. Which change meets the requirement without moving any resource?',
        code: plain(`Security group sg-db (inbound)
Protocol  Port   Source          Description
TCP       3306   10.40.8.0/22    application subnets

Resources in 10.40.8.0/22
order service        sg-orders
reporting tool       sg-reports
build agents         sg-build`),
        correct: 'Replace the source `10.40.8.0/22` with the security group `sg-orders`',
        wrong: [
          'Add a rule to `sg-db` that denies TCP 3306 from `sg-reports` and `sg-build`',
          'Add an outbound rule to `sg-db` that allows TCP 3306 to `sg-orders` only',
          'Add a network ACL to the database subnets that allows TCP 3306 from `10.40.8.0/22`',
        ],
        why: 'The CIDR source admits everything in the application subnets. Referencing `sg-orders` narrows the rule to the order service’s network interfaces although all three workloads share the subnets. Security groups have no deny rules, an outbound rule on the database does not limit who may connect to it, and a network ACL works on address ranges, so it cannot tell the order service from its subnet neighbors.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-vpc-security-nacl-evaluation',
    4,
    'A network ACL reads its rules from the lowest number up and stops at the first one that matches the packet.',
    [
      {
        key: 'deny-after-allow',
        question:
          'After an attack from `203.0.113.0/24`, an engineer adds rule 110 to the network ACL of the public subnets. The attacking range still reaches the load balancer. What must change so the range is blocked while everyone else keeps access?',
        code: plain(`Inbound rules
Rule  Protocol  Port  Source            Action
100   TCP       443   0.0.0.0/0         ALLOW
110   TCP       443   203.0.113.0/24    DENY
*     All       All   0.0.0.0/0         DENY`),
        correct: 'Give the deny rule a number lower than 100, so it is evaluated before the allow',
        wrong: [
          'Add a matching deny rule to the outbound rules, because a deny must exist in both directions',
          'Remove rule 100, because an allow rule always takes precedence over a deny rule',
          'Move the deny to the load balancer’s security group, where deny rules are evaluated first',
        ],
        why: 'Rules are evaluated in ascending order and the first match decides. A packet from the attacking range matches rule 100 first and is allowed, so rule 110 is never reached; renumbering the deny below 100 blocks the range and leaves rule 100 for everyone else. One inbound deny is enough to stop the request, removing rule 100 blocks all clients, and security groups cannot contain deny rules.',
      },
      {
        key: 'block-one-range',
        difficulty: 2,
        question:
          'A company wants to block one abusive IP address range from every instance in a subnet, with the least effort, while all other clients keep their current access. Which control does this?',
        correct: 'A deny rule for the range in the network ACL of the subnet',
        wrong: [
          'A deny rule for the range in the security group of each instance',
          'A route for the range in the subnet route table with a NAT gateway as target',
          'An endpoint policy for the range on a gateway endpoint of the VPC',
        ],
        why: 'Only a network ACL can deny, and it covers the whole subnet with one rule. Security groups contain allow rules only, so they cannot carve one range out of a broader allow. A route decides where outbound packets go and does not filter who may connect, and an endpoint policy governs calls to an AWS service through a VPC endpoint, not traffic from the internet.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-vpc-security-outbound-internet',
    2,
    'Separate two questions: which direction may a connection start in, and which IP version does it use?',
    [
      {
        key: 'ipv4-patches',
        question:
          'EC2 instances in private subnets must download operating system updates from the internet over IPv4. They must not be reachable from the internet, and the team wants the least operational overhead. Which design meets the requirements?',
        correct: 'A NAT gateway, with a default route from the private subnets to the NAT gateway',
        wrong: [
          'An internet gateway, with a default route from the private subnets to the internet gateway',
          'A NAT instance on EC2, with a default route from the private subnets to the instance',
          'An egress-only internet gateway, with a default route from the private subnets to it',
        ],
        why: 'A NAT gateway is a managed service that lets instances without public addresses start IPv4 connections and blocks connections that start on the internet. A route to an internet gateway makes the subnets public and does nothing for instances without public addresses. A NAT instance works but must be patched, sized and made highly available by the team, and an egress-only internet gateway handles IPv6 only.',
      },
      {
        key: 'ipv6-egress',
        difficulty: 3,
        question:
          'A dual-stack VPC hosts instances that have IPv6 addresses. They must call an external API over IPv6, and nothing on the internet may start a connection to them. Which component provides this at the lowest complexity?',
        correct: 'An egress-only internet gateway as the target of the IPv6 default route',
        wrong: [
          'An internet gateway as the target of the IPv6 default route',
          'A private NAT gateway as the target of the IPv6 default route',
          'A gateway endpoint as the target of the IPv6 default route',
        ],
        why: 'IPv6 addresses in a VPC are publicly routable, so a route to an internet gateway would let the internet start connections too. The egress-only internet gateway is the IPv6 counterpart of outbound-only access: stateful, outbound connections and their replies only. A private NAT gateway serves connections to other VPCs or on-premises networks, not the internet, and gateway endpoints reach only Amazon S3 and DynamoDB.',
      },
      {
        key: 'nat-in-private-subnet',
        difficulty: 4,
        question:
          'Instances in subnet B cannot reach the internet. A zonal public NAT gateway with an Elastic IP address was created in subnet A. The route tables are shown. What is wrong with the design?',
        code: plain(`Route table of subnet A (holds the NAT gateway)
10.60.0.0/16     local
0.0.0.0/0        nat-0f9e8d7c6b5a41230

Route table of subnet B (holds the instances)
10.60.0.0/16     local
0.0.0.0/0        nat-0f9e8d7c6b5a41230`),
        correct:
          'Subnet A needs a default route to an internet gateway: the NAT gateway itself must sit in a public subnet',
        wrong: [
          'Subnet B needs a default route to an internet gateway: a NAT gateway only translates addresses',
          'The NAT gateway needs a security group that allows outbound traffic from subnet B',
          'The instances in subnet B need public IP addresses so that the NAT gateway can translate them',
        ],
        why: 'A zonal public NAT gateway forwards translated traffic to the internet gateway, so the subnet it lives in must route `0.0.0.0/0` to an internet gateway. Here subnet A routes to the NAT gateway itself, so traffic never leaves the VPC. Routing subnet B to the internet gateway would make it public, NAT gateways cannot have security groups, and the point of NAT is that the instances keep private addresses only.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-vpc-security-nat-requirements',
    3,
    'Follow one outbound packet: from the instance, through the device that translates its address, to the device that connects the VPC to the internet.',
    [
      {
        key: 'two-requirements',
        question:
          'An architect adds outbound IPv4 internet access for private subnets with a zonal public NAT gateway. Which statements describe the design correctly?',
        right: [
          'The NAT gateway is created in a public subnet and has an Elastic IP address',
          'The route tables of the private subnets send `0.0.0.0/0` to the NAT gateway',
        ],
        wrong: [
          'The NAT gateway is created in each private subnet that needs outbound access',
          'The route tables of the private subnets send `0.0.0.0/0` to the internet gateway',
          'The NAT gateway security group allows the private subnets as inbound sources',
        ],
        why: 'A zonal public NAT gateway lives in a public subnet, owns an Elastic IP address, and reaches the internet through the internet gateway; the private subnets point their default route at the NAT gateway. Placing it in a private subnet leaves it without a path out, routing private subnets to the internet gateway makes them public, and a NAT gateway has no security group: filtering is done on the instances and with network ACLs.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-vpc-security-gateway-endpoints',
    2,
    'Which AWS services have an endpoint that is a route table target, and which networks can use a route table of the VPC?',
    [
      {
        key: 's3-private',
        question:
          'Instances in private subnets with no internet access must read and write objects in Amazon S3 in the same Region. Traffic must not use a NAT device, and cost should be as low as possible. Which design meets the requirements?',
        correct:
          'A gateway endpoint for Amazon S3, associated with the private subnets’ route tables',
        wrong: [
          'An interface endpoint for Amazon S3, with a network interface in each private subnet',
          'A NAT gateway in a public subnet, with a default route from the private subnets',
          'A VPC peering connection between the VPC and the Amazon S3 service network',
        ],
        why: 'A gateway endpoint adds a route for the S3 prefix list to the chosen route tables, keeps the traffic off any NAT device and has no additional charge. An interface endpoint also works but is billed per hour and per gigabyte, so it is not the cheapest. A NAT gateway is exactly what the requirement rules out, and VPC peering connects two VPCs, not a VPC and a service.',
      },
      {
        key: 'on-premises-s3',
        difficulty: 4,
        question:
          'A data center connects to a VPC over AWS Direct Connect with a private virtual interface. On-premises servers must upload to Amazon S3 using private IP addresses only. The VPC already has an S3 gateway endpoint, but the uploads from the data center do not use it. Which design meets the requirement?',
        correct:
          'Create an interface endpoint for Amazon S3 and send the on-premises uploads to its private addresses',
        wrong: [
          'Add the on-premises address range to the route tables that hold the gateway endpoint route',
          'Attach an endpoint policy to the gateway endpoint that allows the on-premises address range',
          'Create a second gateway endpoint and associate it with the virtual private gateway',
        ],
        why: 'A gateway endpoint is a route target that serves only traffic that originates in subnets of the VPC; it cannot be reached from on-premises networks, peered VPCs or other Regions. An interface endpoint is a network interface with private addresses in the VPC, which is reachable over Direct Connect or VPN. Routes and endpoint policies do not extend a gateway endpoint to outside networks, and a gateway endpoint cannot be associated with a virtual private gateway.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-vpc-security-interface-endpoints',
    3,
    'An interface endpoint is a network interface in your subnet. What decides who may talk to a network interface, and how do SDK calls find it?',
    [
      {
        key: 'isolated-subnets',
        question:
          'Workers in isolated subnets (no internet gateway, no NAT) must call Amazon SQS and AWS Secrets Manager with the default SDK configuration. Which steps make the calls work while traffic stays on private addresses?',
        right: [
          'Create an interface endpoint for each service with private DNS enabled',
          'Allow inbound HTTPS from the workers in the security group of the endpoints',
        ],
        wrong: [
          'Create a gateway endpoint for each service and add it to the subnet route tables',
          'Allow inbound HTTPS from the endpoints in the security group of the workers',
          'Create an egress-only internet gateway and add an IPv4 default route to it',
          'Assign an Elastic IP address to each endpoint network interface',
        ],
        why: 'SQS and Secrets Manager are reached through interface endpoints (AWS PrivateLink). With private DNS, the normal service hostname resolves to the endpoint’s private addresses, so the SDK needs no change, and the endpoint’s security group must allow HTTPS from the callers. Gateway endpoints exist only for S3 and DynamoDB, the workers start the connections so they need no inbound rule, an egress-only internet gateway is for IPv6, and endpoints use private addresses only.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-vpc-security-endpoint-policies',
    5,
    'Two things must be limited: where the VPC can send data, and from where the bucket can be reached. Each has its own policy.',
    [
      {
        key: 'exfiltration',
        question:
          'A regulated workload reads and writes one company bucket through an S3 gateway endpoint. The requirements are listed. Which controls satisfy both requirements?',
        code: plain(`Requirements
1. Instances in the VPC must not be able to copy data to any bucket
   other than the company bucket, even with credentials from another account.
2. The company bucket must reject requests that do not arrive
   through this VPC endpoint.`),
        right: [
          'An endpoint policy on the gateway endpoint that allows actions on the company bucket only',
          'A bucket policy that denies requests unless `aws:sourceVpce` is the ID of the endpoint',
        ],
        wrong: [
          'A security group on the gateway endpoint that allows HTTPS from the instances only',
          'A network ACL rule that allows only the IP addresses of the company bucket',
          'An IAM policy on the instance role that allows actions on the company bucket only',
          'A route in the private route tables that sends the bucket’s traffic to a NAT gateway',
        ],
        why: 'The endpoint policy limits what can be done through the endpoint whatever credentials are used, which closes the path to foreign buckets (requirement 1). The bucket policy condition on `aws:sourceVpce` rejects requests from any other network (requirement 2). Gateway endpoints have no security groups, S3 buckets do not have addresses of their own to filter on, a role policy does not bind credentials from another account, and a NAT route would bypass the endpoint.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-vpc-security-admin-access',
    3,
    'Count what each option leaves open or leaves to manage: inbound ports, a host to patch, keys to distribute.',
    [
      {
        key: 'replace-bastion',
        question:
          'Administrators reach Linux instances in private subnets through a bastion host in a public subnet, using shared SSH keys. The security team wants no inbound ports open from the internet, no key distribution, and a log of every session, with the least operational overhead. Which design should replace the bastion?',
        correct:
          'AWS Systems Manager Session Manager, with access granted through IAM and session logging enabled',
        wrong: [
          'A second bastion host in another Availability Zone, with port 22 limited to the office IP range',
          'A Site-to-Site VPN from the office, with port 22 open to the on-premises address range',
          'Elastic IP addresses on the instances, with port 22 limited to each administrator’s IP address',
        ],
        why: 'Session Manager opens a shell through the Systems Manager agent, which connects outbound, so no inbound port, bastion or SSH key is needed; IAM decides who may start a session and sessions can be logged. A second bastion doubles the hosts to patch and still exposes port 22, a VPN keeps key management and adds a connection to operate, and public addresses on the instances expose them directly.',
      },
      {
        key: 'no-nat',
        difficulty: 4,
        question:
          'A team adopts Session Manager for instances in subnets that have no NAT gateway and no internet gateway. The instances have the agent and an instance profile with the required permissions, yet they never appear as managed. The security policy forbids any internet path. What completes the design?',
        correct:
          'Interface endpoints for the Systems Manager services in the VPC, reachable on HTTPS from the instances',
        wrong: [
          'An inbound rule for TCP 22 from the Systems Manager service in the instances’ security group',
          'A gateway endpoint for Systems Manager, associated with the route tables of the subnets',
          'A NAT gateway in a public subnet, with a default route from the instances’ subnets',
        ],
        why: 'The agent must reach the Systems Manager service endpoints over HTTPS. Without any internet path, interface endpoints bring those endpoints into the VPC on private addresses. Session Manager needs no inbound port at all, gateway endpoints exist only for S3 and DynamoDB, and a NAT gateway would work but creates the internet path that the policy forbids.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-vpc-security-hybrid-encryption',
    3,
    'Private is not the same as encrypted. Decide which link carries the traffic, then what encrypts it.',
    [
      {
        key: 'vpn-over-dx',
        question:
          'A hospital uses a dedicated AWS Direct Connect connection for steady, low-latency access to its VPC. A new compliance rule requires all traffic between the data center and AWS to be encrypted in transit with IPsec, without giving up the consistent performance of the dedicated link. Which design meets the rule?',
        correct: 'Establish a Site-to-Site VPN that runs over the Direct Connect connection',
        wrong: [
          'Keep the design: a Direct Connect connection is private, so its traffic is already encrypted',
          'Replace the Direct Connect connection with a Site-to-Site VPN over the internet',
          'Restrict the security groups in the VPC to the address range of the data center',
        ],
        why: 'Direct Connect is a private circuit, but AWS does not encrypt its traffic by default. Running an IPsec VPN over the Direct Connect connection adds encryption and keeps the traffic on the dedicated path. A VPN over the internet is encrypted but loses the consistent latency the hospital depends on, and security groups control who may connect, not whether the bytes are encrypted.',
      },
      {
        key: 'quick-vpn',
        difficulty: 2,
        question:
          'A startup must connect its office network to a VPC by the end of the week. Traffic is light, it must be encrypted, and the budget is small. Which connection is the most appropriate?',
        correct: 'An AWS Site-to-Site VPN connection over the internet',
        wrong: [
          'An AWS Direct Connect dedicated connection',
          'A VPC peering connection to the office network',
          'An internet gateway with public IP addresses on every instance',
        ],
        why: 'A Site-to-Site VPN is an IPsec connection over the existing internet link: it can be set up quickly, is encrypted, and is billed without a circuit to order. Direct Connect requires a physical connection at a Direct Connect location, which takes far longer and costs more than light traffic justifies. VPC peering joins two VPCs only, and public addresses expose the instances instead of extending the private network.',
      },
      {
        key: 'macsec',
        difficulty: 5,
        question:
          'A media company sends very large volumes over a high-capacity dedicated Direct Connect connection. The requirements are listed. Which design meets all of them?',
        code: plain(`Requirements
- Encrypt every frame between the company router and the AWS router at the
  Direct Connect location, including legacy protocols that cannot use TLS.
- Keep throughput close to the full capacity of the port.
- Add no tunnels to operate.`),
        correct: 'Enable MAC Security (MACsec) on a dedicated connection and port that support it',
        wrong: [
          'Run several Site-to-Site VPN tunnels over a public virtual interface of the connection',
          'Require TLS in every application and leave the connection itself as it is',
          'Order a second dedicated connection in another location and split the traffic',
        ],
        why: 'MACsec encrypts at layer 2 between the customer router and the AWS device, for every protocol and at the speed of the link, with no tunnels. IPsec tunnels over the connection also encrypt, but each tunnel has a throughput ceiling far below a high-capacity port and adds tunnels to run. TLS covers only the applications that support it, and a second connection adds resilience, not encryption.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-vpc-security-network-firewall',
    4,
    'Security groups and network ACLs match addresses, protocols and ports. What does the requirement need to match?',
    [
      {
        key: 'domain-allow-list',
        question:
          'A company must restrict outbound traffic from its private subnets to an approved list of domain names and inspect it with intrusion prevention rules. The solution must be a managed service inside the VPC. Which design meets the requirements?',
        correct:
          'AWS Network Firewall in dedicated subnets, with route tables that send outbound traffic through its endpoints',
        wrong: [
          'Outbound security group rules that list the approved domain names as destinations',
          'Network ACL outbound rules that allow the current IP addresses of the approved domains',
          'A NAT gateway with an endpoint policy that lists the approved domain names',
        ],
        why: 'AWS Network Firewall is a managed, stateful firewall and intrusion prevention service for VPCs; it can filter by domain name, and traffic reaches it through routes to its firewall endpoints. Security group rules cannot name domains, network ACL rules on addresses break whenever a domain’s addresses change and do no inspection, and a NAT gateway has no policy and filters nothing.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-vpc-security-defense-layers',
    4,
    'Apply each filter separately. For the security group ask who starts the connection; for the network ACL ask which port each direction is going to.',
    [
      {
        key: 'read-both',
        question:
          'Web servers sit behind an internal Application Load Balancer in the same VPC (`10.0.0.0/16`). Their security group and the network ACL of their subnets are shown. Which statements about this design are correct?',
        code: plain(`Security group sg-web
Inbound    TCP 443 from sg-alb
Outbound   (no rules)

Network ACL of the web subnets
Inbound    100  ALLOW  TCP 443         from 10.0.0.0/16
Inbound    *    DENY   all
Outbound   100  ALLOW  TCP 1024-65535  to 10.0.0.0/16
Outbound   *    DENY   all`),
        right: [
          'Replies to the load balancer leave the servers although `sg-web` has no outbound rules',
          'The servers cannot open a new connection to a database on port 5432 in another subnet',
        ],
        wrong: [
          'Replies to the load balancer are dropped by the network ACL, which lacks an outbound rule for port 443',
          'The outbound network ACL rule is unnecessary, because a network ACL tracks allowed connections',
          'The servers can download updates from the internet, because security groups allow all outbound traffic',
        ],
        why: 'The security group is stateful, so replies to allowed inbound requests leave without an outbound rule; but with no outbound rules the servers cannot start any connection, including one to the database. The network ACL is stateless: replies go to the load balancer’s ephemeral ports, which outbound rule 100 allows, so that rule is required and port 443 outbound is not. The default allow-all outbound rule of a security group was removed here.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-vpc-security-route-design',
    5,
    'Write down, per tier, the destinations it must reach and the ones it must not. A tier with nothing to reach outside the VPC needs no route beyond the local one.',
    [
      {
        key: 'three-route-tables',
        question:
          'An architect designs routing for a workload in one VPC. The requirements are listed. Which design meets all of them?',
        code: plain(`Requirements
- Application servers (private subnets) call a payment API on the internet over IPv4.
- Application servers exchange large files with Amazon S3 in the same Region;
  this traffic must not pass through a NAT device.
- Database subnets must have no path to or from the internet.
- Only the load balancer may be reachable from the internet.`),
        correct:
          'Application subnets: default route to a NAT gateway and an S3 gateway endpoint route; database subnets: local route only',
        wrong: [
          'Application subnets: default route to a NAT gateway; database subnets: default route to the same NAT gateway',
          'Application subnets: default route to an internet gateway and an S3 gateway endpoint route; database subnets: local route only',
          'Application subnets: an S3 gateway endpoint route and the local route; database subnets: local route only',
        ],
        why: 'The NAT gateway gives the application tier outbound-only access to the payment API, and the more specific gateway endpoint route takes S3 traffic away from the NAT device. The database tier keeps only the local route, so it has no path out. Sending both tiers to the NAT gateway gives the databases an outbound path and pushes S3 traffic through NAT; an internet gateway route makes the application subnets public; without a default route the payment API is unreachable.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-vpc-security-default-rules',
    1,
    'A new security group starts closed in one direction and open in the other. Network ACLs differ depending on who created them.',
    [
      {
        key: 'new-security-group',
        question:
          'An architect creates a new security group and attaches it to an instance without adding rules. Which traffic does the group allow?',
        correct: 'No inbound connections, and all outbound connections with their replies',
        wrong: [
          'All inbound connections, and no outbound connections',
          'No inbound connections, and no outbound connections',
          'Inbound and outbound connections within the VPC only',
        ],
        why: 'A newly created security group has no inbound rules, so nothing can start a connection to the resource, and one outbound rule that allows everything. Because the group is stateful, replies to the outbound connections come back in. It does not open the VPC range by default: every inbound source must be added explicitly.',
      },
      {
        key: 'custom-nacl',
        difficulty: 2,
        question:
          'To add a second layer of filtering, an engineer creates a custom network ACL and associates it with the application subnets before adding any rules. All traffic to and from the subnets stops. Why?',
        correct:
          'A custom network ACL denies all inbound and outbound traffic until rules are added',
        wrong: [
          'A custom network ACL replaces the security groups of the instances in its subnets',
          'A custom network ACL removes the local route from the subnets’ route table',
          'A custom network ACL allows inbound traffic only, so that replies cannot leave',
        ],
        why: 'The default network ACL of a VPC allows everything, but a network ACL that you create starts with nothing but the final deny in each direction, so associating it before adding rules cuts the subnets off. It does not touch security groups or route tables; all three are evaluated independently. Rules for both directions, including the ephemeral ports for replies, must be added first.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-vpc-security-vpn-components',
    3,
    'A VPN has two ends. Name the resource that stands for each end, then ask how the subnets learn the way to the other side.',
    [
      {
        key: 'single-vpc',
        question:
          'A company connects its data center to one VPC with AWS Site-to-Site VPN. Servers in private subnets must reach on-premises systems over the VPN. Besides the VPN connection itself, which elements does the design need?',
        right: [
          'A virtual private gateway attached to the VPC, and a customer gateway that represents the on-premises device',
          'Routes to the on-premises range in the private route tables, added statically or by route propagation',
        ],
        wrong: [
          'An internet gateway attached to the VPC, and public IP addresses on the servers',
          'A NAT gateway in a public subnet that translates the on-premises address range',
          'A cross-connect to an AWS router ordered at a Direct Connect location',
          'A gateway endpoint for the VPN service in the private route tables',
        ],
        why: 'The AWS end of the VPN is a virtual private gateway (or a transit gateway) and the customer end is described by a customer gateway resource. Subnets use the tunnel only when their route table has a route to the on-premises range that targets the gateway, entered by hand or propagated. The servers keep private addresses and need no internet gateway or NAT, a cross-connect belongs to Direct Connect, and gateway endpoints serve S3 and DynamoDB only.',
      },
    ],
  ),
];

const applicationProtection: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-application-protection-threat-to-service',
    1,
    'Is the attack a flood that tries to exhaust capacity, or a crafted request that tries to abuse the application?',
    [
      {
        key: 'ddos-standard',
        question:
          'Which AWS service protects every AWS customer against common network and transport layer DDoS attacks automatically, at no additional charge?',
        correct: 'AWS Shield Standard',
        wrong: ['AWS Shield Advanced', 'AWS WAF', 'Amazon GuardDuty'],
        why: 'Shield Standard is applied automatically and without extra cost, and defends against the common layer 3 and layer 4 floods. Shield Advanced is a paid subscription with stronger protection and support. AWS WAF filters web requests by rules that you configure, and GuardDuty detects threats in an account but does not absorb an attack.',
      },
      {
        key: 'sql-injection',
        question:
          'A web application receives requests whose form fields contain fragments of SQL meant to reach the database. Which AWS service is designed to inspect web requests and block this kind of attack?',
        correct: 'AWS WAF',
        wrong: ['AWS Shield Standard', 'Amazon Inspector', 'A network ACL'],
        why: 'SQL injection hides in the content of an HTTP request, and AWS WAF is the web application firewall that inspects request content against rules. Shield deals with floods of traffic, not the content of single requests. Amazon Inspector scans workloads for software vulnerabilities, and a network ACL sees only addresses, protocols and ports.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-application-protection-waf-attachment',
    2,
    'AWS WAF reads HTTP requests, so it attaches to resources that terminate HTTP. Check the scope a web ACL was created with, too.',
    [
      {
        key: 'direct-association',
        question:
          'An architect wants to filter web requests with AWS WAF. With which of these resources can a web ACL be associated directly?',
        correct: 'An Application Load Balancer',
        wrong: ['A Network Load Balancer', 'An EC2 instance', 'A NAT gateway'],
        why: 'A web ACL attaches to resources that process HTTP requests, such as a CloudFront distribution, an Application Load Balancer or an API Gateway REST API. A Network Load Balancer forwards connections at layer 4, an EC2 instance is not a supported resource type, and a NAT gateway carries outbound traffic only, so none of them can carry a web ACL.',
      },
      {
        key: 'behind-nlb',
        difficulty: 3,
        question:
          'A public HTTPS application runs on EC2 instances behind a Network Load Balancer. After a wave of cross-site scripting attempts, the company wants AWS WAF in front of the application, with the least change to the instances. Which design achieves this?',
        correct:
          'Put an Amazon CloudFront distribution in front of the application and associate the web ACL with it',
        wrong: [
          'Associate the web ACL with the Network Load Balancer and add a managed rule group',
          'Associate the web ACL with the security group of the instances and add a managed rule group',
          'Put a NAT gateway in front of the application and associate the web ACL with it',
        ],
        why: 'A web ACL cannot be attached to a Network Load Balancer, a security group or a NAT gateway. Adding a CloudFront distribution (or an Application Load Balancer) gives AWS WAF an HTTP-aware resource to attach to, and the instances stay as they are. With CloudFront the filtering also happens at the edge, before requests reach the Region.',
      },
      {
        key: 'cloudfront-scope',
        difficulty: 4,
        question:
          'A team built and tested a web ACL in `eu-west-1` on an Application Load Balancer. They now want the same protection on their CloudFront distribution, but the web ACL is not offered for the distribution. The situation is shown. What should they do?',
        code: plain(`Web ACL            shop-rules
Scope              Regional (eu-west-1)
Associated with    Application Load Balancer shop-alb
Wanted             CloudFront distribution shop-cdn`),
        correct:
          'Create a web ACL with the CloudFront (global) scope, which is managed in US East (N. Virginia)',
        wrong: [
          'Move the distribution to `eu-west-1`, so that it is in the same Region as the web ACL',
          'Associate the existing web ACL with the distribution’s origin instead of the distribution',
          'Enable AWS Shield Advanced, which copies Regional web ACLs to edge locations',
        ],
        why: 'A web ACL for CloudFront must be created with the global scope, which lives in US East (N. Virginia); a Regional web ACL protects only Regional resources in its own Region and cannot be attached to a distribution. A distribution has no Region to move to, the origin here is already the load balancer that carries the Regional web ACL, and Shield Advanced does not copy web ACLs.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-application-protection-waf-rules',
    3,
    'Decide what marks a request as bad: its content, or how many requests arrive from the same source in a short time.',
    [
      {
        key: 'rate-based',
        question:
          'A login page behind an Application Load Balancer is hit by a handful of IP addresses that each send thousands of requests per minute. Normal users send a few. The company wants the abusive sources blocked automatically while they misbehave, and released when they stop. Which AWS WAF feature fits?',
        correct: 'A rate-based rule that blocks a source while it exceeds a request limit',
        wrong: [
          'An IP set rule that lists the abusive addresses seen so far',
          'A managed rule group for SQL injection on the login path',
          'A size constraint rule on the body of the login request',
        ],
        why: 'A rate-based rule counts requests per source over a time window and applies its action only while the count is above the limit, so it adapts as attackers come and go. An IP set must be updated by hand as the addresses change. SQL injection and size rules inspect the content of a request, and these requests are ordinary logins that differ only in volume.',
      },
      {
        key: 'managed-rules',
        question:
          'A small team must protect a public web application against SQL injection and other common web exploits. Nobody on the team can write or maintain attack signatures. Which approach gives protection with the least operational effort?',
        correct: 'Add AWS Managed Rules rule groups to an AWS WAF web ACL',
        wrong: [
          'Write custom regex rules in AWS WAF for each known attack string',
          'Add network ACL deny rules for the sources of each attack',
          'Subscribe to AWS Shield Advanced for the load balancer',
        ],
        why: 'AWS Managed Rules are rule groups that AWS writes and keeps current, including a core rule set and a SQL database group, so the team only adds them to a web ACL. Custom regex rules are exactly the maintenance the team cannot do. Network ACLs cannot see request content, and Shield Advanced is about DDoS attacks, not injection.',
      },
      {
        key: 'forwarded-ip',
        difficulty: 4,
        question:
          'An Application Load Balancer sits behind a third-party content delivery network. A rate-based rule with default settings on the load balancer’s web ACL starts blocking nearly all users at busy times. What explains this, and what fixes it?',
        code: plain(`Request as seen by the load balancer
Source IP          198.51.100.20          (a CDN proxy)
X-Forwarded-For    203.0.113.77           (the real client)
Rule               rate-based, aggregate on source IP, action BLOCK`),
        correct:
          'All users share the proxies’ source addresses; aggregate on the forwarded IP address from the header instead',
        wrong: [
          'The limit is counted per load balancer node; turn on cross-zone load balancing to even it out',
          'Rate-based rules cannot be used on a load balancer; move the rule to a network ACL instead',
          'The CDN strips cookies from requests; aggregate on the session cookie value instead',
        ],
        why: 'By default a rate-based rule aggregates on the source address of the connection, which here is a CDN proxy shared by many clients, so the proxies exceed the limit together. Configuring the rule to use the forwarded IP address from the `X-Forwarded-For` header counts each real client separately. Rate-based rules do work on load balancers, and network ACLs have no rate limits.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-application-protection-shield-tier',
    3,
    'One tier is automatic and free. The other is a subscription: what does the business get for paying?',
    [
      {
        key: 'needs-advanced',
        question:
          'An online ticket seller is a frequent target of large DDoS attacks during sales. Management wants access to AWS DDoS experts during an attack, detailed attack visibility, and protection against the bill for scaling that an attack causes. The application uses CloudFront, an Application Load Balancer and Elastic IP addresses. Which choice meets these needs?',
        correct: 'Subscribe to AWS Shield Advanced and protect those resources',
        wrong: [
          'Rely on AWS Shield Standard, which already includes all of these',
          'Add AWS WAF rate-based rules to the Elastic IP addresses',
          'Enable Amazon GuardDuty in the account and all Regions',
        ],
        why: 'Shield Advanced adds, for the resources you protect, enhanced detection and mitigation, access to the Shield Response Team, attack diagnostics, and credits for scaling charges caused by an attack. Shield Standard gives automatic baseline protection only. A web ACL cannot be attached to an Elastic IP address, and GuardDuty detects threats inside the account, not floods at the edge.',
      },
      {
        key: 'standard-enough',
        difficulty: 2,
        question:
          'A hobby site on a single small budget wants protection against the common network-layer floods seen on the internet, at the lowest cost. What should the owner do about DDoS protection?',
        correct: 'Nothing more: AWS Shield Standard already applies at no charge',
        wrong: [
          'Subscribe to AWS Shield Advanced for the site',
          'Create an AWS Firewall Manager policy for the site',
          'Enable Amazon Macie for the account',
        ],
        why: 'Shield Standard protects all AWS customers against common layer 3 and layer 4 attacks automatically and without additional charge, which matches the need and the budget. Shield Advanced is a paid subscription aimed at businesses with higher exposure. Firewall Manager administers rules across many accounts, and Macie looks for sensitive data in Amazon S3.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-application-protection-shield-advanced-features',
    4,
    'Separate what the paid DDoS tier adds from what belongs to other security services.',
    [
      {
        key: 'what-it-adds',
        question:
          'A company compares AWS Shield Standard with AWS Shield Advanced before a product launch. Which capabilities does it gain only with Shield Advanced?',
        right: [
          'Access to the Shield Response Team for help during an attack',
          'Credits for scaling charges that result from a DDoS attack on protected resources',
        ],
        wrong: [
          'Automatic protection against common network layer floods',
          'Discovery of sensitive data in the buckets behind the application',
          'Scanning of the application servers for software vulnerabilities',
        ],
        why: 'Shield Advanced adds expert support from the Shield Response Team and cost protection in the form of credits for attack-driven scaling, along with enhanced detection for the resources you enroll. Baseline protection against common floods already comes with Shield Standard. Finding sensitive data is Amazon Macie’s job and vulnerability scanning is Amazon Inspector’s.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-application-protection-ddos-architecture',
    4,
    'A flood is survived by meeting it where capacity is largest and by exposing as little as possible behind that point.',
    [
      {
        key: 'resilient-design',
        question:
          'A public web application runs on EC2 instances that have public IP addresses and are listed directly in DNS. The company wants a design that withstands DDoS attacks better. Which changes improve resilience the most?',
        right: [
          'Serve the application through Amazon CloudFront and Amazon Route 53, so attacks are met at the edge',
          'Put the instances in private subnets behind a load balancer, in an Auto Scaling group',
        ],
        wrong: [
          'Replace the instances with one larger instance that has more network capacity',
          'Add a network ACL rule that limits each source to a number of requests per second',
          'Give each instance a second public IP address and split the DNS records between them',
        ],
        why: 'Edge services have very large capacity and built-in DDoS mitigation, so fronting the application with CloudFront and Route 53 keeps most attack traffic away from the Region; hiding the instances behind a load balancer and scaling them removes the direct target and absorbs what gets through. One larger instance is still a single target, network ACLs cannot limit rates, and more public addresses add attack surface.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-application-protection-origin-s3',
    3,
    'The bucket should trust one caller: the distribution. What identifies CloudFront to Amazon S3 without making the bucket public?',
    [
      {
        key: 'oac',
        question:
          'A company serves a static site from an S3 bucket through Amazon CloudFront. Users must not be able to bypass CloudFront, with its web ACL, by requesting objects from the bucket URL. Which design is the recommended way to enforce this?',
        correct:
          'An origin access control on the distribution, and a bucket policy that allows only that distribution',
        wrong: [
          'A public bucket policy, and a web ACL rule that hides the bucket URL from users',
          'S3 static website hosting on the bucket, and a redirect rule to the distribution',
          'A security group on the bucket that allows only CloudFront edge addresses',
        ],
        why: 'With origin access control, CloudFront signs its requests to S3 and the bucket policy allows the CloudFront service principal only for that distribution, so the bucket can stay private and direct requests are denied. A public bucket can always be fetched directly whatever a web ACL does, a redirect does not stop direct reads, and buckets have no security groups.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-application-protection-s3-origin-policy',
    4,
    'Read the principal and the condition. Who is allowed, and what narrows it to one distribution?',
    [
      {
        key: 'read-policy',
        question:
          'An architect reviews the bucket policy below for a bucket that is the origin of a CloudFront distribution. Block Public Access is on. Which statements about this design are correct?',
        code: json(`{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Service": "cloudfront.amazonaws.com" },
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::brochure-site-assets/*",
      "Condition": {
        "StringEquals": {
          "AWS:SourceArn": "arn:aws:cloudfront::123456789012:distribution/E2EXAMPLE1ABCD"
        }
      }
    }
  ]
}`),
        right: [
          'Only requests that CloudFront makes on behalf of this one distribution can read the objects',
          'A user who requests an object from the bucket URL directly is denied',
        ],
        wrong: [
          'Any CloudFront distribution in any account can read the objects',
          'The bucket is public, because the principal is an AWS service',
          'Viewers must sign their requests with AWS credentials to read through CloudFront',
        ],
        why: 'The statement allows the CloudFront service principal, and the `AWS:SourceArn` condition narrows that to a single distribution, which is how origin access control is authorized. Nothing else is allowed, so direct requests to the bucket fail and the bucket is not public. Without the condition any distribution could be used to read the bucket. Viewers talk to CloudFront, which signs the origin request itself.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-application-protection-origin-alb',
    5,
    'One control works at the network layer and one at the HTTP layer. Ask of each: which requests does it still let through on its own?',
    [
      {
        key: 'internet-facing-alb',
        question:
          'An internet-facing Application Load Balancer is the origin of a CloudFront distribution that carries the company’s web ACL. The load balancer must stay internet-facing for now, but must serve only requests that come through this distribution. Which controls together achieve this?',
        right: [
          'A security group rule that allows HTTPS only from the AWS-managed prefix list for CloudFront',
          'A secret custom header added by the distribution, and a listener rule that forwards only requests carrying it',
        ],
        wrong: [
          'An origin access control on the distribution that signs requests to the load balancer',
          'A network ACL rule that allows HTTPS only from the CloudFront service principal',
          'A listener rule that forwards only requests whose `Host` header is the public site name',
          'A Route 53 alias record for the load balancer that points to the distribution',
        ],
        why: 'The prefix list keeps out traffic that does not come from CloudFront at the network layer, but it admits every CloudFront distribution, including an attacker’s; the secret header, checked by the listener, ties requests to this distribution. Each alone leaves a gap. Origin access control is not available for load balancer origins, network ACLs know no service principals, a `Host` header is trivially forged, and DNS records do not block direct access.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-application-protection-vpc-origin',
    4,
    'The strongest way to stop direct access to an origin is for the origin to have no public address at all.',
    [
      {
        key: 'private-alb',
        question:
          'A new application will be delivered through Amazon CloudFront. The security requirement is that the load balancer has no public IP address and cannot be reached from the internet at all, with the least mechanism to maintain. Which design meets the requirement?',
        correct:
          'An internal Application Load Balancer in private subnets, configured as a CloudFront VPC origin',
        wrong: [
          'An internet-facing Application Load Balancer that checks a secret header added by CloudFront',
          'An internet-facing Application Load Balancer with a web ACL that allows CloudFront addresses',
          'An internal Application Load Balancer reached by CloudFront through a NAT gateway',
        ],
        why: 'CloudFront VPC origins let a distribution reach an internal load balancer in private subnets over a private connection, so the origin has no public exposure and no header or allow list to maintain. An internet-facing load balancer keeps a public address whatever filters are added, which fails the requirement. A NAT gateway serves outbound connections from a VPC and cannot accept requests from CloudFront.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-application-protection-secrets',
    2,
    'Is the value a secret that must change on a schedule, or configuration that only needs a safe, central place?',
    [
      {
        key: 'rotation',
        question:
          'An application connects to an Amazon RDS database. A compliance rule requires the database password to be changed automatically every 30 days, without anyone editing application configuration. Which service is designed for this?',
        correct: 'AWS Secrets Manager with automatic rotation',
        wrong: [
          'AWS Systems Manager Parameter Store with a `String` parameter',
          'AWS Key Management Service with automatic key rotation',
          'AWS Certificate Manager with managed renewal',
        ],
        why: 'Secrets Manager stores credentials and can rotate them on a schedule, updating both the database and the stored secret, while the application fetches the current value at run time. Parameter Store has no built-in rotation. KMS rotates encryption keys, not database passwords, and Certificate Manager renews TLS certificates.',
      },
      {
        key: 'plain-config',
        difficulty: 3,
        question:
          'A team keeps a few dozen settings such as feature flags, service URLs and a log level in files inside its container images. They want one central, access-controlled place for these values, organized by environment, at the lowest cost. None of the values needs rotation. Which service fits best?',
        correct: 'AWS Systems Manager Parameter Store, using standard parameters',
        wrong: [
          'AWS Secrets Manager, with one secret per setting',
          'AWS Key Management Service, with one key per setting',
          'Amazon Cognito, with one user pool attribute per setting',
        ],
        why: 'Parameter Store holds configuration values in a hierarchy, controls access with IAM, and standard parameters have no additional charge. Secrets Manager would work but is billed per secret and offers rotation that these values do not need. KMS keys encrypt data and store no settings, and Cognito manages application users.',
      },
      {
        key: 'template-password',
        difficulty: 4,
        question:
          'A review finds the function definition below. The requirements are that the password is rotated monthly without a redeployment, and that nobody who can read the template or the function configuration can read the password. Which redesign meets both?',
        code: plain(`Resources:
  OrdersFunction:
    Type: AWS::Serverless::Function
    Properties:
      Handler: orders.handler
      Environment:
        Variables:
          DB_HOST: orders.cluster-cx1example.eu-central-1.rds.amazonaws.com
          DB_PASSWORD: "Tr0ub4dor&3"`),
        correct:
          'Keep the password in Secrets Manager with rotation, and have the function read it at run time through its role',
        wrong: [
          'Encrypt the environment variable with a customer managed KMS key and rotate the key yearly',
          'Move the password to a `String` parameter in Parameter Store and redeploy after each change',
          'Move the password to the user data of a build instance and copy it at deployment time',
        ],
        why: 'A secret in Secrets Manager is rotated by the service, read at run time by a role that is allowed `secretsmanager:GetSecretValue`, and appears in neither the template nor the configuration, so both requirements hold. Encrypting the variable protects it at rest but rotates nothing, and rotating a key does not change the password. A plain parameter is readable and needs manual changes, and user data is not a secret store.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-application-protection-credential-delivery',
    3,
    'A credential copied into an artifact lives as long as the artifact and is visible to everyone who can read it.',
    [
      {
        key: 'ec2-app',
        question:
          'An application on EC2 instances in an Auto Scaling group needs an API key for a payment provider. Which design choices deliver the key securely?',
        right: [
          'Store the key in AWS Secrets Manager and allow the instance role to read that one secret',
          'Have the application fetch the key at run time instead of reading it from the image',
        ],
        wrong: [
          'Bake the key into the Amazon Machine Image, so that every instance starts with it',
          'Pass the key in the user data of the launch template, so that it stays out of the image',
          'Commit the key to the private code repository together with the application settings',
          'Create an IAM user for the application and store its access key next to the API key',
        ],
        why: 'The instance role provides temporary AWS credentials, which the application uses to fetch the key from Secrets Manager when it needs it, so the key is stored once, access is limited to one role and it can be rotated centrally. Images, user data and repositories all keep a readable copy that outlives its need, and an IAM user adds a second long-lived credential to protect.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-application-protection-cognito',
    2,
    'One Cognito component answers "who is this user?" and issues tokens. The other answers "which AWS credentials may this user have?".',
    [
      {
        key: 'user-pool',
        question:
          'A startup builds a mobile app and needs sign-up, sign-in, password reset and sign-in with social identity providers, without running its own user database. Which service component provides this?',
        correct: 'An Amazon Cognito user pool',
        wrong: [
          'An Amazon Cognito identity pool',
          'AWS IAM Identity Center',
          'An IAM user for each app user',
        ],
        why: 'A user pool is a managed user directory for an application: it handles registration, sign-in, federation with social and enterprise providers, and issues tokens. An identity pool hands out AWS credentials and has no user directory of its own. IAM Identity Center is for a company’s workforce, and IAM users are not meant for application customers.',
      },
      {
        key: 'identity-pool',
        difficulty: 3,
        question:
          'Users of a photo app sign in through a Cognito user pool. The app must then upload photos from the device straight to Amazon S3, each user into their own prefix, without sending files through the backend. What should the design add?',
        correct:
          'A Cognito identity pool that exchanges the user’s token for temporary AWS credentials',
        wrong: [
          'A second Cognito user pool that stores an IAM access key for each user',
          'An IAM user with S3 permissions whose access key is embedded in the app',
          'A Secrets Manager secret that holds one S3 access key for all users',
        ],
        why: 'An identity pool takes the token from the user pool and returns temporary credentials for an IAM role, whose policy can limit each user to their own prefix. User pools authenticate but do not issue AWS credentials. An embedded IAM access key or a shared secret puts one long-lived credential on every device, where it can be extracted and cannot be scoped per user.',
      },
      {
        key: 'alb-authentication',
        difficulty: 4,
        question:
          'A company exposes a purchased web application through an Application Load Balancer with an HTTPS listener. The application has no sign-in of its own and its code cannot be changed, yet only signed-in customers from a Cognito user pool may reach it. Which design meets the requirement with the least effort?',
        correct:
          'An authenticate action on the load balancer’s listener rule that uses the user pool',
        wrong: [
          'A Cognito identity pool whose role allows calling the load balancer',
          'A web ACL rule that blocks requests without a session cookie',
          'A security group rule that allows only the user pool as a source',
        ],
        why: 'An Application Load Balancer can authenticate users itself: an authenticate action on an HTTPS listener rule sends unauthenticated users to the Cognito user pool and forwards requests only after sign-in, so the application needs no change. An identity pool issues AWS credentials, which the load balancer does not check. A cookie check in a web ACL proves nothing about identity, and a user pool cannot be a security group source.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-application-protection-workforce-access',
    3,
    'Employees who need the AWS accounts are a different audience from customers who use the application.',
    [
      {
        key: 'identity-center',
        question:
          'A company with 30 AWS accounts in an organization wants its 400 employees to sign in once with their corporate identities and reach the accounts and business applications they are entitled to. Which statements describe a suitable design?',
        right: [
          'Use AWS IAM Identity Center and connect it to the corporate identity provider',
          'Assign groups to accounts with permission sets instead of creating IAM users',
        ],
        wrong: [
          'Use an Amazon Cognito user pool and register every employee as an app user',
          'Create an IAM user for each employee in each of the 30 accounts',
          'Share one administrator IAM user per account through a password manager',
        ],
        why: 'IAM Identity Center gives the workforce single sign-on to many accounts and applications, can take identities from an external provider, and grants access through permission sets assigned to users or groups. Cognito user pools serve an application’s own users, not employees who administer AWS accounts. Thousands of IAM users, or shared ones, multiply long-lived credentials and remove accountability.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-application-protection-detection-services',
    2,
    'Each service looks at a different thing: activity in the account, software on workloads, data in buckets, or the story behind a finding.',
    [
      {
        key: 'macie',
        question:
          'A company must find out which of its S3 buckets contain personal data such as names with passport numbers. Which service is built for this?',
        correct: 'Amazon Macie',
        wrong: ['Amazon GuardDuty', 'Amazon Inspector', 'AWS Shield Advanced'],
        why: 'Macie discovers and reports sensitive data in Amazon S3 using machine learning and pattern matching. GuardDuty detects threats from account and network activity, Inspector finds software vulnerabilities and unintended network exposure in workloads, and Shield Advanced protects against DDoS attacks.',
      },
      {
        key: 'guardduty',
        question:
          'A security team wants continuous detection of suspicious behavior, such as an instance contacting a known malicious domain or credentials used from an unusual place, without deploying agents or setting up log pipelines. Which service fits?',
        correct: 'Amazon GuardDuty',
        wrong: ['Amazon Macie', 'Amazon Detective', 'AWS Firewall Manager'],
        why: 'GuardDuty is a threat detection service that analyzes CloudTrail events, VPC flow logs and DNS logs on its own once it is enabled. Macie inspects data in S3, Detective helps investigate findings after they exist, and Firewall Manager administers firewall rules across accounts.',
      },
      {
        key: 'inspector',
        difficulty: 3,
        question:
          'A platform team must know continuously which EC2 instances and which container images in Amazon ECR contain software packages with known vulnerabilities, so they can prioritize patching. Which service provides this with the least custom work?',
        correct: 'Amazon Inspector',
        wrong: ['Amazon GuardDuty', 'Amazon Macie', 'AWS WAF'],
        why: 'Inspector is the vulnerability management service: it scans EC2 instances, container images in ECR and Lambda functions for known software vulnerabilities and unintended network exposure. GuardDuty watches for malicious activity, not unpatched packages. Macie classifies data in S3, and AWS WAF filters web requests.',
      },
      {
        key: 'detective',
        difficulty: 3,
        question:
          'GuardDuty reports that an IAM role made unusual API calls. Analysts need to see which resources the role touched over the past weeks and how the activity is connected, without building their own log queries. Which service supports this investigation?',
        correct: 'Amazon Detective',
        wrong: ['Amazon Inspector', 'Amazon Macie', 'AWS Shield Standard'],
        why: 'Detective collects log data and builds a linked view of resources and activity over time, which analysts use to find the root cause and scope of a finding. Inspector reports software vulnerabilities, Macie reports sensitive data in S3, and Shield Standard mitigates common DDoS attacks; none of them reconstructs what a role did.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-application-protection-detection-match',
    4,
    'For each pairing ask what the service actually examines. A service cannot report on something it never looks at.',
    [
      {
        key: 'pairings',
        question:
          'A security architect assigns AWS services to the goals of a new security program. Which assignments are appropriate?',
        right: [
          'Amazon GuardDuty to detect an instance that communicates with a known cryptocurrency-mining domain',
          'Amazon Macie to find S3 buckets that hold unprotected customer payment card numbers',
        ],
        wrong: [
          'Amazon Inspector to detect API calls made with stolen credentials from an unusual location',
          'Amazon Macie to find personal data in the tables of an Amazon RDS database',
          'Amazon Detective to block requests from malicious IP addresses at the load balancer',
        ],
        why: 'GuardDuty analyzes network and account activity, so a connection to a known malicious domain is its kind of finding, and Macie looks for sensitive data in Amazon S3. Stolen credentials show up in account activity, which GuardDuty, not Inspector, examines. Macie covers S3 and not database tables, and Detective investigates and visualizes; it blocks nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-application-protection-firewall-manager',
    4,
    'The need is not one more rule but the same rules everywhere, including in accounts that do not exist yet.',
    [
      {
        key: 'org-wide-waf',
        question:
          'A company has 60 accounts in AWS Organizations. Security requires a baseline set of AWS WAF rules on every Application Load Balancer, applied automatically to new load balancers and new accounts, with a central view of compliance. Which solution has the least operational overhead?',
        correct: 'An AWS Firewall Manager policy managed from a delegated administrator account',
        wrong: [
          'A service control policy that requires a web ACL on every load balancer',
          'A script that each account team runs to copy the web ACL from a shared bucket',
          'An Amazon GuardDuty administrator account that enforces the web ACL',
        ],
        why: 'Firewall Manager applies protection policies, such as AWS WAF rules, across the accounts of an organization, covers new resources and accounts as they appear, and reports non-compliant resources. A service control policy can only allow or deny API actions; it deploys nothing. Scripts depend on every team running them, and GuardDuty detects threats without managing web ACLs.',
      },
      {
        key: 'config-prerequisite',
        difficulty: 5,
        question:
          'A Firewall Manager policy for AWS WAF covers all accounts, but load balancers in some accounts receive no web ACL. The facts are shown. Which action makes the policy apply everywhere?',
        code: plain(`Organization            48 accounts, all features enabled
Firewall Manager admin  security-tooling account
Policy                  Regional, eu-central-1, resource type Application Load Balancer
AWS Config              recording in 31 accounts
Load balancers          all in eu-central-1
Result                  web ACL missing in the other 17 accounts`),
        correct: 'Enable AWS Config in the 17 accounts, so that their resources can be evaluated',
        wrong: [
          'Recreate the policy in US East (N. Virginia), where organization-wide policies must live',
          'Designate each of the 17 accounts as an additional Firewall Manager administrator',
          'Attach a service control policy that allows AWS WAF actions in the 17 accounts',
        ],
        why: 'Firewall Manager relies on AWS Config to find and evaluate resources, so Config must be enabled in every account and Region the policy should cover; the 17 accounts without it are exactly the ones left out. The global scope in N. Virginia is needed for CloudFront policies, not for a Regional policy on load balancers. Member accounts need no administrator role, and nothing indicates that AWS WAF actions are denied.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-application-protection-edge-layering',
    5,
    'Place each control where it works: request filtering where HTTP is first terminated, and no path that leads around it.',
    [
      {
        key: 'full-stack',
        question:
          'A retailer serves static pages from Amazon S3 and a dynamic API from an Application Load Balancer. The requirements are listed. Which design meets all of them?',
        code: plain(`Requirements
- Injection and scripting attacks are filtered before requests reach the Region.
- Volumetric attacks are absorbed away from the application servers.
- Neither the bucket nor the load balancer can be used to bypass the filtering.
- Static content loads quickly for users worldwide.`),
        correct:
          'CloudFront with a web ACL in front of both origins; origin access control for the bucket; the load balancer reachable only from CloudFront',
        wrong: [
          'A web ACL on the load balancer; a public bucket for static pages; Route 53 records for both',
          'Shield Advanced on the load balancer; network ACL rules for injection patterns; a public bucket',
          'CloudFront with a web ACL in front of both origins; a public bucket; an internet-facing load balancer open to all',
        ],
        why: 'A web ACL on the distribution filters at the edge, CloudFront and Shield absorb floods there and cache static content near users, and restricting both origins to CloudFront closes the ways around it. A web ACL on the load balancer filters only inside the Region and leaves the bucket unprotected, network ACLs cannot inspect request content, and public origins behind CloudFront can still be called directly, which bypasses the filtering.',
      },
    ],
  ),
];

const networkPerformance: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-network-performance-lb-layer',
    1,
    'Each load balancer type works at one layer of the network stack. Which layer can read a URL?',
    [
      {
        key: 'layer-seven',
        question:
          'Which Elastic Load Balancing type works at the application layer (layer 7) and can route a request by its host name or URL path?',
        correct: 'Application Load Balancer',
        wrong: [
          'Network Load Balancer',
          'Gateway Load Balancer',
          'Classic Load Balancer in TCP mode',
        ],
        why: 'An Application Load Balancer understands HTTP and HTTPS, so its listener rules can look at the host header, the path and other parts of a request. A Network Load Balancer works at layer 4 on connections and sees no URL, a Gateway Load Balancer works at layer 3 and passes all IP packets to appliances, and a TCP listener on the previous-generation Classic Load Balancer also sees connections only.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-performance-lb-type',
    2,
    'Start from the protocol and from what the clients or the targets need from the load balancer: content routing, fixed addresses, or transparent inspection.',
    [
      {
        key: 'path-routing',
        question:
          'A company splits a web application into services. Requests for `/cart/*`, `/search/*` and `/account/*` must reach three different groups of containers behind one HTTPS endpoint. Which load balancing design meets the requirement with the fewest components?',
        correct: 'One Application Load Balancer with a listener rule and target group per path',
        wrong: [
          'One Network Load Balancer with a TLS listener and one target group per path',
          'Three Network Load Balancers, one per service, behind a weighted Route 53 record',
          'One Gateway Load Balancer with a target group per service',
        ],
        why: 'Routing by URL path is a layer 7 decision, which a single Application Load Balancer makes with listener rules that forward to separate target groups. A Network Load Balancer forwards connections without reading the path. Weighted DNS records split traffic by proportion, not by path, and add two load balancers, and a Gateway Load Balancer exists to put network appliances in the traffic path.',
      },
      {
        key: 'udp-static',
        difficulty: 3,
        question:
          'A telemetry service receives UDP datagrams from devices in the field at a very high and spiky rate. The device firmware is configured with fixed IP addresses that can never change. Which load balancer fits these requirements?',
        correct: 'A Network Load Balancer with an Elastic IP address in each Availability Zone',
        wrong: [
          'An Application Load Balancer with a fixed-response rule for each device',
          'An Application Load Balancer with an Elastic IP address in each Availability Zone',
          'A Gateway Load Balancer with a Gateway Load Balancer endpoint in each Availability Zone',
        ],
        why: 'A Network Load Balancer handles UDP at layer 4, absorbs sudden bursts, and exposes one static address per Availability Zone, which can be an Elastic IP address. An Application Load Balancer accepts only HTTP-family traffic and its addresses change as it scales; Elastic IP addresses cannot be attached to it. A Gateway Load Balancer distributes traffic to inspection appliances, not to application targets.',
      },
      {
        key: 'appliances',
        difficulty: 4,
        question:
          'A security team must pass all traffic that enters and leaves a VPC through a fleet of third-party firewall appliances on EC2. The fleet must scale out and in, a failed appliance must be bypassed automatically, and the applications must not be reconfigured. Which design meets the requirements?',
        correct:
          'A Gateway Load Balancer in front of the appliances, with route tables that send traffic to its endpoints',
        wrong: [
          'A Network Load Balancer in front of the appliances, with the applications pointed at its DNS name',
          'An Application Load Balancer in front of the appliances, with a rule that forwards every path',
          'A NAT gateway in each Availability Zone, with the appliances registered as its targets',
        ],
        why: 'A Gateway Load Balancer is a transparent layer 3 gateway and a load balancer in one: routes steer traffic to its endpoints, it spreads flows over healthy appliances, and the applications see no change. Pointing applications at a Network Load Balancer means reconfiguring them and handles only the listeners defined, an Application Load Balancer accepts HTTP traffic only, and a NAT gateway has no targets.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-performance-nlb-features',
    3,
    'Which requirements are about connections and addresses, and which are about the content of an HTTP request?',
    [
      {
        key: 'when-nlb',
        question:
          'An architect reviews a list of requirements from several teams. Which requirements call for a Network Load Balancer instead of an Application Load Balancer?',
        right: [
          'Clients must connect to one unchanging IP address per Availability Zone',
          'The service speaks a custom protocol directly over TCP, not HTTP',
        ],
        wrong: [
          'Requests must be routed to different target groups by host name',
          'An AWS WAF web ACL must be associated with the load balancer',
          'Users must be authenticated by the load balancer before requests are forwarded',
        ],
        why: 'A Network Load Balancer gives a static address per Availability Zone and forwards any TCP or UDP protocol, because it works on connections. Routing by host name, direct AWS WAF association and authenticating users through an identity provider all need the load balancer to understand HTTP, which is what an Application Load Balancer does.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-performance-static-entry',
    4,
    'The application needs layer 7 features, the partners need addresses that never change. Which service supplies fixed addresses in front of a load balancer?',
    [
      {
        key: 'alb-fixed-addresses',
        question:
          'A B2B API runs behind Application Load Balancers in two Regions and depends on path-based routing. Partners must allow-list a small set of IP addresses that never change, and traffic should move to the other Region within seconds if one fails. Which design meets the requirements?',
        correct:
          'AWS Global Accelerator in front of the Application Load Balancers, with partners using its static addresses',
        wrong: [
          'Elastic IP addresses attached to each Application Load Balancer, with a failover record in Route 53',
          'Network Load Balancers that replace the Application Load Balancers, with an Elastic IP address each',
          'Amazon CloudFront in front of the Application Load Balancers, with partners using the edge addresses',
        ],
        why: 'Global Accelerator provides static anycast addresses and routes to healthy endpoints, such as Application Load Balancers, in either Region, moving traffic quickly without waiting for DNS caches. Elastic IP addresses cannot be attached to an Application Load Balancer, replacing it with Network Load Balancers loses the path-based routing, and CloudFront serves from a large, changing set of edge addresses that is unsuitable for a short allow list.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-performance-cross-zone',
    4,
    'With the setting off, each load balancer node shares its traffic among the targets of its own Availability Zone only. Work out one target’s share in each zone.',
    [
      {
        key: 'uneven-targets',
        question:
          'A Network Load Balancer has two enabled Availability Zones and default settings. Clients are spread evenly over the two load balancer nodes. The targets in zone A are overloaded while those in zone B are idle. Which statements are correct?',
        code: plain(`Availability Zone   Healthy targets   Share of client traffic reaching the node
A                   3                 50 %
B                   9                 50 %`),
        right: [
          'Each target in zone A receives about three times the traffic of a target in zone B',
          'Turning on cross-zone load balancing lets every node spread its traffic over all 12 targets',
        ],
        wrong: [
          'Cross-zone load balancing is on by default for a Network Load Balancer, so the cause lies elsewhere',
          'Each target receives one twelfth of the traffic, so the zone A targets must be undersized',
          'Turning off the zone A node sends its traffic to the zone B targets without any other change',
        ],
        why: 'Cross-zone load balancing is off by default on a Network Load Balancer, so the node in zone A divides 50 % among 3 targets (about 16.7 % each) and the node in zone B divides 50 % among 9 (about 5.6 % each): a factor of three. With cross-zone load balancing on, each node uses all 12 targets and each gets about 8.3 %. Disabling zone A would also stop traffic to the targets registered there.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-performance-edge-service',
    2,
    'One edge service keeps copies of HTTP content near viewers. The other gives fixed entry addresses and carries any TCP or UDP traffic over the AWS network to an endpoint.',
    [
      {
        key: 'cache-static',
        question:
          'A news site hosted in one Region serves images, style sheets and video to readers on every continent. Distant readers complain about slow page loads. Which service improves their performance most directly?',
        correct: 'Amazon CloudFront, which caches the content at edge locations near the readers',
        wrong: [
          'AWS Global Accelerator, which caches the content at edge locations near the readers',
          'AWS Direct Connect, which gives each reader a dedicated link to the Region',
          'A cluster placement group, which places the web servers close to each other',
        ],
        why: 'CloudFront is a content delivery network: it stores copies of cacheable HTTP content at edge locations, so most requests never travel to the origin Region. Global Accelerator speeds the path to the Region but caches nothing. Direct Connect links a company network to AWS, not individual readers, and a cluster placement group reduces latency between instances, not to users.',
      },
      {
        key: 'udp-game',
        difficulty: 3,
        question:
          'A multiplayer game uses a custom UDP protocol. Game servers run behind Network Load Balancers in three Regions. Players should enter the AWS network close to where they are and be sent to the nearest healthy Region. Which service meets the requirements?',
        correct: 'AWS Global Accelerator with the Network Load Balancers as endpoints',
        wrong: [
          'Amazon CloudFront with the Network Load Balancers as origins',
          'An Application Load Balancer with a target group in each Region',
          'A Gateway Load Balancer with an endpoint in each Region',
        ],
        why: 'Global Accelerator accepts TCP and UDP at edge locations through static anycast addresses and carries the traffic over the AWS network to the closest healthy endpoint. CloudFront is built for HTTP and HTTPS content, not a custom UDP protocol. An Application Load Balancer is regional and HTTP only, and a Gateway Load Balancer is for inspection appliances.',
      },
      {
        key: 'dynamic-api-failover',
        difficulty: 5,
        question:
          'A trading API runs active-active behind Application Load Balancers in two Regions. The requirements are listed. Which design meets all of them?',
        code: plain(`Requirements
- Responses are unique per request and must never be cached.
- Client firewalls allow traffic only to two IP addresses agreed in the contract.
- When a Region fails, clients must be rerouted without waiting for
  DNS records to expire in resolvers or client caches.
- Clients should reach the nearest healthy Region.`),
        correct:
          'AWS Global Accelerator with an endpoint group per Region that contains the load balancer',
        wrong: [
          'Amazon Route 53 latency records with health checks and a short TTL for both load balancers',
          'Amazon CloudFront with an origin group that fails over between the two load balancers',
          'Amazon Route 53 failover records that point at Elastic IP addresses of the load balancers',
        ],
        why: 'Global Accelerator gives two static addresses that never change, directs each client to the closest healthy endpoint group, and reroutes at the network level, so DNS caches play no part. Latency records also pick the nearest Region, but the answer changes addresses and failover depends on cached records expiring. CloudFront has no fixed pair of addresses and its strength, caching, is forbidden here. Application Load Balancers cannot have Elastic IP addresses.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-performance-route53-policy',
    3,
    'Name what should decide the answer to a DNS query: measured speed, the user’s location, a proportion, or health.',
    [
      {
        key: 'latency-definition',
        difficulty: 1,
        question:
          'An application runs in several Regions. Which Amazon Route 53 routing policy answers each query with the Region that gives the user the fastest network response?',
        correct: 'Latency routing',
        wrong: ['Geolocation routing', 'Weighted routing', 'Failover routing'],
        why: 'Latency routing answers with the record of the Region that has the lowest network latency for the user. Geolocation routing decides by where the user is, which is not always the fastest Region. Weighted routing splits traffic in proportions that you set, and failover routing returns a standby only when the primary is unhealthy.',
      },
      {
        key: 'legal-location',
        question:
          'A streaming company runs in Frankfurt and in Virginia. Licensing terms require that users located in Germany are always served by the Frankfurt deployment, even when Virginia would respond faster. Which Route 53 routing policy implements the requirement?',
        correct: 'Geolocation routing, with a record for Germany that points to Frankfurt',
        wrong: [
          'Latency routing, with a record for each of the two Regions',
          'Weighted routing, with a higher weight on the Frankfurt record',
          'Multivalue answer routing, with health checks on both records',
        ],
        why: 'Geolocation routing chooses the record by the location of the user, so a rule for Germany pins those users to Frankfurt whatever the network conditions. Latency routing would usually pick Frankfurt for them but gives no guarantee. Weights only set proportions, and multivalue answers return several healthy records at random.',
      },
      {
        key: 'canary',
        question:
          'A team deploys a new version of a service behind a second load balancer. They want about one tenth of users to reach the new version at first and to raise the share step by step, using DNS only. Which Route 53 routing policy fits?',
        correct: 'Weighted routing, with weights in the ratio nine to one',
        wrong: [
          'Failover routing, with the new version as the secondary record',
          'Latency routing, with one record for each load balancer',
          'Geolocation routing, with the new version as the default record',
        ],
        why: 'Weighted routing returns each record in proportion to its weight, so weights of 90 and 10 send roughly a tenth of queries to the new version, and the ratio can be changed gradually. Failover routing uses the secondary only when the primary is unhealthy, latency routing splits by network speed, and geolocation routing splits by where users are, none of which gives a chosen percentage.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-performance-cidr-planning',
    3,
    'Two networks that must route to each other cannot contain the same addresses. In a subnet, AWS keeps five addresses for itself.',
    [
      {
        key: 'non-overlapping',
        question:
          'A company plans a new VPC that will connect to the networks listed, through a transit gateway and a VPN. Which CIDR block should the new VPC use so that routing works now and after the planned growth?',
        code: plain(`Existing networks
Production VPC      10.0.0.0/16
Shared services VPC 10.1.0.0/16
Data center         10.8.0.0/13   (10.8.0.0 - 10.15.255.255)
Planned: about 3,000 addresses in the new VPC within two years`),
        correct: '`10.2.0.0/16`',
        wrong: ['`10.1.128.0/17`', '`10.12.0.0/16`', '`10.2.0.0/24`'],
        why: '`10.2.0.0/16` overlaps none of the existing ranges and holds far more than the 3,000 addresses planned. `10.1.128.0/17` lies inside the shared services VPC and `10.12.0.0/16` inside the data center range, so routes between those networks would be ambiguous. `10.2.0.0/24` does not overlap but has only 256 addresses, far too few for the planned growth.',
      },
      {
        key: 'subnet-size',
        difficulty: 4,
        question:
          'An application tier needs room for 60 instances in each subnet during a scale-out. The architect wants the smallest subnet that fits. Which prefix length should each subnet use?',
        correct: '`/25`, which leaves 123 usable addresses',
        wrong: [
          '`/26`, which leaves 64 usable addresses',
          '`/26`, which leaves 62 usable addresses',
          '`/27`, which leaves 59 usable addresses',
        ],
        why: 'AWS reserves five addresses in every subnet: the first four and the last. A `/26` has 64 addresses, of which 64 - 5 = 59 are usable, one short of 60. The next size, `/25`, has 128 - 5 = 123 usable addresses. A `/27` has only 32 - 5 = 27. Subtracting two, as on a traditional network, gives the wrong result in a VPC.',
      },
      {
        key: 'out-of-addresses',
        difficulty: 2,
        question:
          'A VPC with the CIDR block `10.30.0.0/20` has no free address space left for new subnets. The workloads must stay in the VPC. What is the least disruptive way to add capacity?',
        correct: 'Associate a secondary IPv4 CIDR block with the VPC and create subnets in it',
        wrong: [
          'Change the prefix length of the existing CIDR block from `/20` to `/18`',
          'Change the prefix length of the fullest subnets to a larger size',
          'Create an egress-only internet gateway so that instances can share addresses',
        ],
        why: 'The size of an existing VPC CIDR block cannot be changed, and neither can the size of a subnet, but additional non-overlapping CIDR blocks can be associated with the VPC and used for new subnets. An egress-only internet gateway is about outbound IPv6 connections and does not create address space.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-performance-address-growth',
    4,
    'Some address decisions can be extended later and some cannot be changed at all. Plan for the ones that cannot.',
    [
      {
        key: 'plan-ahead',
        question:
          'A company expects to grow from two VPCs to dozens, connected to each other and to its data centers. Which addressing decisions let the network scale without readdressing later?',
        right: [
          'Assign each VPC a CIDR block from a company-wide plan, so that no two networks overlap',
          'Size subnets with spare capacity and leave part of each VPC range unallocated for new subnets',
        ],
        wrong: [
          'Use the same CIDR block in every VPC, so that security group rules can be copied unchanged',
          'Create the smallest possible subnets now and enlarge them when they fill up',
          'Give every VPC a `/28` block now and enlarge the block when the workload grows',
        ],
        why: 'Networks that must route to each other need distinct ranges, so a central plan prevents overlaps, and because subnets and CIDR blocks cannot be resized, spare room has to be planned from the start. Identical ranges in every VPC make peering and transit gateway routing between them impossible, and "enlarge later" is not available for a subnet or for an existing CIDR block.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-performance-vpc-connectivity',
    3,
    'How many networks are involved, must they all reach each other, and should a consumer see a whole network or only one service?',
    [
      {
        key: 'two-vpcs',
        question:
          'Two VPCs in the same Region with non-overlapping CIDR blocks must exchange traffic privately at high throughput. No other networks are involved and none are planned. Which option is the simplest and has the lowest cost?',
        correct: 'A VPC peering connection, with routes in both VPCs',
        wrong: [
          'A transit gateway, with an attachment for each VPC',
          'A Site-to-Site VPN between the two VPCs',
          'An interface endpoint in each VPC for the other VPC',
        ],
        why: 'A peering connection is a direct, private link between two VPCs with no gateway in the path and no hourly charge for the connection. A transit gateway also works but adds a hub that is billed per attachment and per gigabyte, which only pays off with many networks. A VPN adds encryption overhead and throughput limits, and interface endpoints expose single services, not a whole VPC.',
      },
      {
        key: 'many-vpcs',
        difficulty: 4,
        question:
          'A company has 40 VPCs in one Region, a Site-to-Site VPN and a Direct Connect connection. Every VPC must reach every other VPC and the data center, and new VPCs are added monthly. The network team wants the least routing configuration to maintain. Which design fits?',
        correct:
          'A transit gateway as the hub, with every VPC, the VPN and a Direct Connect gateway attached',
        wrong: [
          'VPC peering connections between every pair of VPCs, and a VPN from each VPC to the data center',
          'One shared services VPC peered with all others, routing traffic between them',
          'An interface endpoint in every VPC for each of the other 39 VPCs',
        ],
        why: 'A transit gateway is a hub: each network attaches once and route tables on the hub provide any-to-any, transitive routing, including to on-premises networks. A full mesh of 40 VPCs needs 780 peering connections plus separate hybrid links. Peering is not transitive, so a shared VPC cannot relay traffic between its peers, and interface endpoints publish individual services only.',
      },
      {
        key: 'one-service',
        difficulty: 4,
        question:
          'A software vendor runs a service behind a Network Load Balancer in its VPC. Hundreds of customer VPCs, many with overlapping CIDR blocks, must call the service privately. Customers must not gain a network path to anything else in the vendor VPC. Which design fits?',
        correct:
          'An AWS PrivateLink endpoint service on the load balancer, with an interface endpoint in each customer VPC',
        wrong: [
          'A VPC peering connection to each customer VPC, with security groups that allow only the service',
          'A transit gateway shared with every customer, with a route to the vendor VPC',
          'An internet-facing load balancer, with an allow list of the customers’ NAT gateway addresses',
        ],
        why: 'PrivateLink publishes one service: each customer creates an interface endpoint with addresses from its own VPC, connections can start only from the customer side, and overlapping ranges do not matter because the networks are never routed to each other. Peering and transit gateway attachments join whole networks and cannot route between overlapping CIDR blocks, and an internet-facing load balancer is not private.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-performance-peering-transitive',
    3,
    'A peering connection joins exactly two VPCs. Does a packet from a third network ever get to use it?',
    [
      {
        key: 'hub-vpc',
        question:
          'Three VPCs are connected as shown. Instances in VPC A cannot reach instances in VPC C, although routes for the peering connections exist. Which statements are correct?',
        code: plain(`VPC A (10.10.0.0/16)  <-- peering pcx-1 -->  VPC B (10.20.0.0/16)
VPC B (10.20.0.0/16)  <-- peering pcx-2 -->  VPC C (10.30.0.0/16)`),
        right: [
          'Peering is not transitive: traffic from VPC A cannot pass through VPC B to VPC C',
          'A peering connection between VPC A and VPC C, with routes on both sides, gives them connectivity',
        ],
        wrong: [
          'A route in VPC A for `10.30.0.0/16` that targets `pcx-1` gives them connectivity',
          'The CIDR blocks of VPC A and VPC C overlap, which blocks the traffic',
          'Enabling route propagation on `pcx-2` advertises VPC A to VPC C',
        ],
        why: 'A peering connection carries traffic only between its own two VPCs, so VPC B does not forward packets from A to C whatever the route tables say. A direct A to C peering connection, or a transit gateway for all three, solves it. The three ranges shown are distinct, and peering connections have no route propagation: their routes are added by hand.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-performance-placement-groups',
    2,
    'Decide whether the instances should be as close together as possible or deliberately kept apart, and how many there are.',
    [
      {
        key: 'hpc-cluster',
        question:
          'A simulation runs on 32 tightly coupled EC2 instances that exchange messages constantly. The requirement is the lowest possible network latency and the highest throughput between the nodes. Which placement strategy fits?',
        correct: 'A cluster placement group in one Availability Zone',
        wrong: [
          'A spread placement group across three Availability Zones',
          'A partition placement group with one node per partition',
          'An Auto Scaling group balanced across three Availability Zones',
        ],
        why: 'A cluster placement group packs instances close together inside one Availability Zone, which gives the lowest latency and highest per-flow throughput between them. Spread and partition groups deliberately separate instances onto different hardware to reduce correlated failures, and spreading across Availability Zones adds distance. The trade-off of the cluster group is that one zone holds everything.',
      },
      {
        key: 'few-critical',
        difficulty: 3,
        question:
          'A company runs five license servers on EC2. A single hardware failure must never take down more than one of them. Network speed between the servers is irrelevant. Which placement strategy fits?',
        correct: 'A spread placement group, which puts each instance on distinct hardware',
        wrong: [
          'A cluster placement group, which puts the instances in one low-latency segment',
          'A partition placement group with a single partition for the five instances',
          'A Dedicated Host, which puts the five instances on one physical server',
        ],
        why: 'A spread placement group places every instance on separate racks with their own power and network, so one hardware failure affects one instance at most, which suits a small number of critical instances. A cluster group does the opposite, a single partition shares racks among all five, and one Dedicated Host is the single piece of hardware the requirement wants to avoid.',
      },
      {
        key: 'large-replicated',
        difficulty: 4,
        question:
          'A team deploys a 300-node distributed database that replicates each record to three nodes. The database is rack-aware: it must know which nodes share hardware so that replicas land on separate racks. All nodes run in two Availability Zones. Which placement strategy fits?',
        correct:
          'A partition placement group, with the partition of each node passed to the database',
        wrong: [
          'A spread placement group, with every node placed on its own rack',
          'A cluster placement group, with all nodes in one Availability Zone',
          'Two spread placement groups, one for each Availability Zone',
        ],
        why: 'A partition placement group divides instances into partitions that never share racks, has no limit on instances per partition beyond account limits, and shows which partition each instance is in, which a rack-aware system uses for replica placement. A spread group allows only seven running instances per Availability Zone, far below 300 nodes in two zones, even with two groups. A cluster group concentrates the failure risk.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-performance-hybrid-topology',
    5,
    'List the failures the design must survive (a device, a location) and the Regions that must be reached. Each needs its own answer.',
    [
      {
        key: 'multi-region-dx',
        question:
          'A manufacturer needs private connectivity from its headquarters to VPCs in three Regions. The requirements are listed. Which elements belong in the design?',
        code: plain(`Requirements
- Consistent latency and multi-gigabit throughput for replication traffic.
- The loss of a whole Direct Connect location must not interrupt connectivity.
- One set of physical connections must serve the VPCs in all three Regions.`),
        right: [
          'Dedicated Direct Connect connections that terminate in two different Direct Connect locations',
          'A Direct Connect gateway that associates the virtual interfaces with gateways in all three Regions',
        ],
        wrong: [
          'Two dedicated connections in one Direct Connect location, combined in a link aggregation group',
          'A Site-to-Site VPN to each Region over the internet as the primary path for replication',
          'A VPC peering connection between the headquarters network and each of the VPCs',
          'A separate pair of Direct Connect connections ordered for each of the three Regions',
        ],
        why: 'Connections in two locations survive the loss of one location, and a Direct Connect gateway lets the same connections reach VPCs or transit gateways in several Regions. Two ports in one location share that location’s fate. Internet VPNs give neither consistent latency nor the throughput, peering exists only between VPCs, and connections per Region break the third requirement and multiply cost.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-performance-hybrid-link',
    3,
    'The internet offers no promise about the path. Which connection takes the internet out of the path?',
    [
      {
        key: 'steady-replication',
        question:
          'A bank replicates databases from its data center to AWS around the clock. Over its Site-to-Site VPN, latency varies widely during the day and replication lag breaches the service level. Which change best provides consistent network performance?',
        correct: 'An AWS Direct Connect connection between the data center and AWS',
        wrong: [
          'A second Site-to-Site VPN connection to the same virtual private gateway',
          'A NAT gateway in each Availability Zone for the replication traffic',
          'An Amazon CloudFront distribution in front of the target database',
        ],
        why: 'A VPN crosses the public internet, where the path and its latency change from moment to moment. Direct Connect is a dedicated private connection that bypasses the internet, which gives consistent latency and throughput. A second VPN adds a path with the same variability, a NAT gateway serves outbound internet access from private subnets, and CloudFront delivers HTTP content to viewers.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-performance-lb-scheme',
    2,
    'Who are the clients of this load balancer, and where are they? The scheme follows from that.',
    [
      {
        key: 'internal-scheme',
        question:
          'An order service is called only by application servers in the same VPC. It runs on several instances and needs load balancing. Where should the load balancer be placed for the best security with no loss of function?',
        correct: 'An internal load balancer with nodes in private subnets',
        wrong: [
          'An internet-facing load balancer with nodes in public subnets',
          'An internet-facing load balancer with nodes in private subnets',
          'An internal load balancer with nodes in public subnets and Elastic IP addresses',
        ],
        why: 'An internal load balancer has private addresses only, so it serves clients inside the VPC (and connected networks) and cannot be reached from the internet, which is all this service needs. An internet-facing load balancer has public addresses and needs public subnets, exposing a service that has no external clients. Giving an internal service public subnets and addresses adds exposure without any benefit.',
      },
      {
        key: 'two-tier-balancers',
        difficulty: 3,
        question:
          'A public web tier and a private application tier each run in an Auto Scaling group across two Availability Zones. Browsers call the web tier, and only the web tier calls the application tier. Each tier must scale independently. Which load balancing topology fits?',
        correct:
          'An internet-facing load balancer for the web tier and an internal load balancer for the application tier',
        wrong: [
          'One internet-facing load balancer with a listener for each of the two tiers',
          'An internal load balancer for the web tier and an internet-facing one for the application tier',
          'An internet-facing load balancer for the web tier, with web servers calling application servers by IP address',
        ],
        why: 'Each tier gets a stable entry point of its own: an internet-facing load balancer for browsers and an internal one, with private addresses, between the tiers, so instances in either tier can be added or replaced freely. One internet-facing load balancer for both exposes the application tier, reversing the schemes hides the web tier from browsers, and calling instances by address breaks whenever the application tier scales.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-performance-vpn-scaling',
    5,
    'One tunnel has a ceiling. Which gateway can use several tunnels at the same time, and what must the routing be for that to work?',
    [
      {
        key: 'ecmp',
        question:
          'A company needs encrypted connectivity over the internet from a data center to its VPCs. The required throughput is several times what one standard VPN tunnel can carry, and Direct Connect cannot be delivered for months. Which design elements achieve the throughput?',
        right: [
          'Terminate several Site-to-Site VPN connections on a transit gateway and use equal-cost multipath (ECMP)',
          'Configure the VPN connections with dynamic routing (BGP) instead of static routes',
        ],
        wrong: [
          'Terminate several VPN connections on one virtual private gateway and use ECMP across them',
          'Configure the VPN connections with static routes that list every VPC range twice',
          'Add an internet gateway route for the on-premises range to raise the tunnel limit',
        ],
        why: 'Each tunnel has a bandwidth ceiling, so higher throughput comes from spreading flows over several tunnels with ECMP. ECMP for Site-to-Site VPN is a transit gateway feature and requires dynamic routing; it does not work with static routes or on a virtual private gateway. An internet gateway route would send traffic unencrypted outside the tunnels and has no effect on tunnel limits.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-performance-global-topology',
    4,
    'Distance costs time. Which layers of the design can be moved closer to users, and what directs each user to the nearest copy?',
    [
      {
        key: 'two-continents',
        question:
          'A web application in one US Region gains a large user base in Asia, where pages load slowly. Static assets are a large share of each page, and API calls read mostly from a database. The goal is lower latency for users on both continents. Which changes address it?',
        right: [
          'Serve the static assets through Amazon CloudFront, so they are cached at edge locations',
          'Deploy the application tier in an Asian Region as well, and route users with latency-based routing',
        ],
        wrong: [
          'Move the instances into a cluster placement group, so requests are processed faster',
          'Add a NAT gateway in every Availability Zone, so responses leave the VPC faster',
          'Replace the Application Load Balancer with a Gateway Load Balancer for global reach',
        ],
        why: 'Latency for distant users is dominated by distance. CloudFront brings static content to edge locations, and a second deployment with latency-based routing brings the dynamic part closer too. A cluster placement group speeds traffic between instances, not to users; NAT gateways carry outbound connections from private subnets, not responses to users; a Gateway Load Balancer is for appliances and is regional.',
      },
    ],
  ),
];

const networkCost: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsa-network-cost-nat-charges',
    1,
    'A NAT gateway has two meters: one runs with the clock and one with the traffic.',
    [
      {
        key: 'two-meters',
        question: 'What is a company charged for when it runs a NAT gateway?',
        correct: 'Each hour the gateway is available and each gigabyte it processes',
        wrong: [
          'Each hour the gateway is available, with data processing included',
          'Each gigabyte it processes, with no charge while it is idle',
          'Each instance that routes to it, whatever the traffic volume',
        ],
        why: 'A NAT gateway is billed per hour that it exists and per gigabyte of data it processes, in addition to any normal data transfer charges. So an idle gateway still costs its hourly charge, and a busy one adds a processing charge for every gigabyte, wherever the traffic is going. The number of instances behind it is not billed.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-nat-count',
    2,
    'Weigh the fixed hourly charge of each gateway against what a shared gateway costs in cross-zone transfer and in availability.',
    [
      {
        key: 'dev-single',
        question:
          'A development VPC spans three Availability Zones. Its private subnets send a small amount of traffic to the internet, and a few hours of lost outbound access during a zone failure would be acceptable. Which NAT design has the lowest cost?',
        correct: 'One NAT gateway shared by the private subnets of all three zones',
        wrong: [
          'One NAT gateway in each of the three zones',
          'Two NAT gateways in each zone for redundancy',
          'One NAT gateway in each private subnet',
        ],
        why: 'Each NAT gateway adds an hourly charge. With little traffic and no availability requirement, one shared gateway is cheapest: the cross-zone transfer it causes is small, and losing outbound access if its zone fails is acceptable here. A gateway per zone is the production pattern, and more gateways than zones only multiply the hourly charge.',
      },
      {
        key: 'cross-zone-math',
        difficulty: 4,
        question:
          'A production VPC uses one NAT gateway in zone A for private subnets in zones A, B and C. The monthly figures are shown, in illustrative units. Data processing charges are the same in both designs. Which statement about moving to one NAT gateway per zone is correct?',
        code: plain(`Illustrative rates
NAT gateway hours         30 per gateway per month
Cross-zone data transfer  0.01 per GB in each direction (0.02 per GB in total)

Traffic through the NAT gateway
From zone A   6,000 GB
From zone B   8,000 GB
From zone C   8,000 GB`),
        correct: 'It costs less (90 instead of 350 per month) and removes the dependency on zone A',
        wrong: [
          'It costs more (90 instead of 30 per month), which is the price of higher availability',
          'It costs the same, because cross-zone transfer to a NAT gateway is not charged',
          'It costs less (60 instead of 350 per month), because the gateway in zone A can be removed',
        ],
        why: 'Today: 1 gateway x 30 = 30, plus cross-zone transfer for the 16,000 GB from zones B and C at 0.02 per GB = 320, in total 350. With a gateway per zone: 3 x 30 = 90 and no cross-zone transfer, so 90. The design is cheaper at this volume and each zone keeps outbound access if another fails. Counting only the gateway hours misses the transfer, and zone A still needs its own gateway.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-cost-nat-availability',
    3,
    'If one Availability Zone fails, which zones still have a NAT device they can route to?',
    [
      {
        key: 'zone-independent',
        question:
          'A production workload runs in private subnets in three Availability Zones and must keep outbound internet access when any one zone fails. Which NAT designs meet the requirement? Each correct option works on its own.',
        right: [
          'A zonal NAT gateway in each zone, with each private route table pointing to the gateway of its own zone',
          'A regional NAT gateway for the VPC, which expands to the zones where the workload runs',
        ],
        wrong: [
          'One zonal NAT gateway in the first zone, with all private route tables pointing to it',
          'Three zonal NAT gateways in the first zone, with one private route table pointing to each',
          'One NAT instance in the first zone with an Elastic IP address and a larger instance type',
        ],
        why: 'A zonal NAT gateway lives in one zone, so zone independence needs one per zone with zone-local routes, or a regional NAT gateway, which spans zones automatically. Any design that keeps all NAT capacity in the first zone, whether one gateway, three, or an instance, loses outbound access for every zone when that zone fails; the extra gateways there only add hourly charges.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-nat-instance',
    3,
    'A managed gateway costs money to save effort. When is the effort small and the saving worth having?',
    [
      {
        key: 'tiny-sandbox',
        question:
          'A student lab VPC sends a few gigabytes a month to the internet from private subnets. The only goal is the lowest cost; the instructor accepts patching a server and occasional downtime. The illustrative monthly figures are shown. Which option fits the goal?',
        code: plain(`Illustrative monthly cost for this traffic
NAT gateway           32 (hours) + 0.20 (processing)
NAT instance, small    4 (instance hours), managed by the instructor`),
        correct: 'A NAT instance on a small EC2 instance type',
        wrong: [
          'A NAT gateway in one Availability Zone',
          'A NAT gateway in every Availability Zone',
          'An interface endpoint for internet access',
        ],
        why: 'With almost no traffic, the cost is dominated by the hourly charge, and a small instance acting as a NAT device (4) is cheaper than a NAT gateway (32.20) in these figures. The price is paid in effort and availability: the instructor patches it and it is a single point of failure, which was accepted. Interface endpoints reach specific services, not the internet.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-endpoints-vs-nat',
    3,
    'Look at where the bytes that pass the NAT gateway are going. Does that destination have a private door into the VPC, and what does the door cost?',
    [
      {
        key: 's3-gateway-endpoint',
        question:
          'A cost review of a data processing VPC shows a large NAT gateway data processing charge. Flow analysis finds that almost all of that traffic goes from private subnets to Amazon S3 in the same Region. Which change reduces the cost the most with the least effort?',
        correct: 'Add a gateway endpoint for Amazon S3 to the private subnets’ route tables',
        wrong: [
          'Add a second NAT gateway and split the S3 traffic between the two',
          'Move the instances to public subnets and give them Elastic IP addresses',
          'Replace the NAT gateway with a larger NAT instance type',
        ],
        why: 'A gateway endpoint has no hourly or data processing charge and takes S3 traffic off the NAT gateway through a more specific route, so the per-gigabyte processing charge for that traffic disappears. A second gateway processes the same bytes at the same rate and adds hours. Public subnets weaken the security design, and a NAT instance trades the charge for operations and a bandwidth limit.',
      },
      {
        key: 'interface-endpoint-math',
        difficulty: 5,
        question:
          'Workers in private subnets in two Availability Zones send 20,000 GB a month to Amazon SQS through NAT gateways. They also call a payment API on the internet. The illustrative rates are shown. Which recommendation is correct?',
        code: plain(`Illustrative rates
NAT gateway data processing     0.05 per GB
Interface endpoint hours        8 per endpoint per zone per month
Interface endpoint processing   0.01 per GB`),
        correct:
          'Add an SQS interface endpoint in both zones and keep the NAT gateways: about 784 less per month',
        wrong: [
          'Add an SQS gateway endpoint and keep the NAT gateways: about 1,000 less per month',
          'Add an SQS interface endpoint in both zones and delete the NAT gateways: about 1,000 less per month',
          'Keep the design: an interface endpoint in two zones costs more than the NAT processing it replaces',
        ],
        why: 'Through NAT, the SQS traffic costs 20,000 GB x 0.05 = 1,000. Through an interface endpoint in two zones it costs 2 x 8 = 16 for hours plus 20,000 x 0.01 = 200 for processing, 216 in total, a saving of 784. Gateway endpoints exist only for S3 and DynamoDB. The NAT gateways must stay because the payment API is on the internet, so their hourly charge is not saved.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-connectivity-choice',
    2,
    'A dedicated line has a fixed monthly cost that only a large or demanding flow of traffic repays.',
    [
      {
        key: 'small-office',
        question:
          'A ten-person branch office needs private access to a few internal applications in a VPC. Traffic is light and brief interruptions are tolerable. Which connection has the lowest cost?',
        correct: 'An AWS Site-to-Site VPN connection over the office internet line',
        wrong: [
          'An AWS Direct Connect dedicated connection',
          'An AWS Direct Connect hosted connection with a backup VPN',
          'Two AWS Direct Connect connections in different locations',
        ],
        why: 'A Site-to-Site VPN uses the internet line the office already has and is billed per connection hour plus data transfer, with no port or circuit to pay for. Any Direct Connect option adds port hours and a physical circuit from a provider, a fixed cost that light traffic with no performance requirement does not justify.',
      },
      {
        key: 'volume-math',
        difficulty: 4,
        question:
          'A company sends 50,000 GB a month from AWS to its data center over a Site-to-Site VPN. A cost model with illustrative rates is shown; the circuit to the Direct Connect location is included in the port figure. Which conclusion does the model support?',
        code: plain(`Illustrative rates
VPN connection              40 per month
Data transfer out, internet 0.09 per GB
Direct Connect port         1,200 per month (including the circuit)
Data transfer out, DX       0.02 per GB`),
        correct:
          'Direct Connect is cheaper at this volume: about 2,200 a month against about 4,540 for the VPN',
        wrong: [
          'The VPN is cheaper at this volume: 40 a month against 1,200 for the Direct Connect port',
          'Direct Connect is cheaper at any volume, because its data transfer rate is lower',
          'The two cost the same, because data transfer out is charged at one rate on every path',
        ],
        why: 'VPN: 40 + 50,000 GB x 0.09 = 4,540. Direct Connect: 1,200 + 50,000 GB x 0.02 = 2,200. In this model the lower per-gigabyte rate repays the fixed port cost once volume is large. Comparing only the fixed charges ignores the transfer, and at low volume the fixed port cost makes Direct Connect the more expensive choice: at 1,000 GB it would be 1,220 against 130.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-bandwidth',
    3,
    'Buy the capacity the requirement states, with its growth, and no more. Check which sizes each connection type is actually sold in.',
    [
      {
        key: 'hosted-size',
        question:
          'A company needs a private, consistent link to AWS. Measured demand is 300 Mbps and is forecast to reach 450 Mbps in three years. The goal is to pay for no more port capacity than needed. Which Direct Connect option fits?',
        correct: 'A hosted connection of 500 Mbps from a Direct Connect partner',
        wrong: [
          'A dedicated connection of 10 Gbps',
          'A dedicated connection of 500 Mbps',
          'A link aggregation group of four 1 Gbps dedicated connections',
        ],
        why: 'Hosted connections, provided through partners, come in sizes from 50 Mbps upward, so 500 Mbps covers the forecast without overbuying. Dedicated connections start at 1 Gbps and are sold in a few large sizes; there is no 500 Mbps dedicated port. A 10 Gbps port or four aggregated 1 Gbps ports buy many times the needed capacity, and port charges rise with capacity.',
      },
      {
        key: 'vpn-or-dx',
        difficulty: 4,
        question:
          'For a three-month data migration, a company needs about twice the throughput of one standard VPN tunnel, encrypted, starting in two weeks. A transit gateway is already in place. Afterwards, light traffic remains. Which design meets the need at the lowest cost?',
        correct:
          'Two Site-to-Site VPN connections on the transit gateway with ECMP, removed after the migration',
        wrong: [
          'A dedicated 10 Gbps Direct Connect connection, kept after the migration',
          'A single Site-to-Site VPN connection on a virtual private gateway',
          'Two Site-to-Site VPN connections on a virtual private gateway with static routes',
        ],
        why: 'Several VPN connections on a transit gateway can share load with ECMP, which multiplies throughput beyond one tunnel, can be created quickly, and is billed by the hour only while it exists. A dedicated port takes much longer to deliver and leaves a large fixed cost for light traffic afterwards. One VPN connection is capped by its tunnel, and a virtual private gateway does not do ECMP.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-transfer-routes',
    3,
    'Find the boundary the bytes cross (a zone, a Region, the edge of AWS) and ask whether the workload needs them to cross it.',
    [
      {
        key: 'batch-one-zone',
        question:
          'A nightly analytics cluster of 40 nodes is spread over three Availability Zones. The nodes exchange many terabytes with each other during a job. The job can simply be rerun if it fails, so zone redundancy has no value. Which change lowers the network cost?',
        correct: 'Run all nodes of the cluster in one Availability Zone',
        wrong: [
          'Spread the nodes of the cluster over a second Region',
          'Give the nodes public IP addresses for node-to-node traffic',
          'Route the node-to-node traffic through a NAT gateway',
        ],
        why: 'Data transfer between Availability Zones is charged in each direction, while traffic between private addresses in the same zone is not. A restartable batch job gains nothing from zone redundancy, so one zone removes the charge. A second Region adds inter-Region transfer, public addresses do not make traffic cheaper, and a NAT gateway adds a processing charge.',
      },
      {
        key: 'compute-near-data',
        difficulty: 4,
        question:
          'A reporting fleet in one Region reads 40 TB a month from an S3 bucket in a Region on another continent, then writes small summaries back. The bill shows a large inter-Region data transfer charge. The bucket must stay where it is for data residency. Which redesign reduces the charge the most?',
        correct: 'Run the reporting fleet in the same Region as the bucket',
        wrong: [
          'Add an S3 gateway endpoint in the VPC of the reporting fleet',
          'Add a NAT gateway in each Availability Zone of the reporting fleet',
          'Add a VPC peering connection between VPCs in the two Regions',
        ],
        why: 'Data that leaves a Region for another Region is charged at the source, so moving the compute to the data removes the 40 TB of inter-Region transfer; only the small summaries are affected. A gateway endpoint serves the service in its own Region only, so it does not change this path. NAT gateways add processing charges, and inter-Region peering still pays inter-Region transfer.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-cost-transfer-relationships',
    2,
    'Think of each boundary in turn: into AWS, between zones, between Regions, through a NAT device.',
    [
      {
        key: 'true-statements',
        question:
          'An architect explains data transfer charges to a finance team before a design review. Which statements are correct?',
        right: [
          'Data transferred into AWS from the internet is not charged',
          'Data transferred between Availability Zones in a Region is charged in both directions',
        ],
        wrong: [
          'Data transferred between two Regions is free within one AWS account',
          'Data sent to Amazon S3 through a NAT gateway is exempt from NAT processing charges',
          'A VPC peering connection is charged per hour, like a transit gateway attachment',
        ],
        why: 'Inbound transfer from the internet is free, and traffic between zones is metered on both the sending and the receiving resource. Transfer out of a Region to another Region is charged whoever owns the resources. A NAT gateway charges for every gigabyte it processes whatever the destination, and a peering connection has no hourly charge, unlike a transit gateway attachment.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-peering-vs-tgw',
    4,
    'One option bills for a hub in the path. Decide whether the requirement is the lowest bill or the least routing to manage.',
    [
      {
        key: 'three-vpcs-volume',
        question:
          'Three VPCs in one Region exchange 100,000 GB a month between instances in the same Availability Zone. No other networks will be added. The illustrative rates are shown. Which design has the lowest network cost?',
        code: plain(`Illustrative rates
Transit gateway attachment        36 per attachment per month
Transit gateway data processing   0.02 per GB
VPC peering connection            no hourly charge, no processing charge`),
        correct:
          'VPC peering between each pair of VPCs: no hub charges, against about 2,108 a month for a transit gateway',
        wrong: [
          'A transit gateway: 108 a month for three attachments, with data processing included',
          'A transit gateway: its data processing charge replaces the cross-zone transfer charge',
          'VPC peering between two pairs only: the third pair is reached through the VPC in the middle',
        ],
        why: 'A transit gateway would cost 3 x 36 = 108 for attachments plus 100,000 GB x 0.02 = 2,000 for processing, 2,108 in total. Peering has no hourly or processing charge, and traffic that stays in one Availability Zone is not charged for transfer, so three peering connections carry the traffic without these charges. Peering is not transitive, so all three pairs need their own connection.',
      },
      {
        key: 'many-vpcs-operations',
        difficulty: 3,
        question:
          'A company connects 60 VPCs and two data centers. Traffic between VPCs is modest. The stated priority is the least operational effort for routing as VPCs are added every week; a moderate network charge is acceptable. Which design fits the priority?',
        correct: 'A transit gateway that every VPC and the data centers attach to',
        wrong: [
          'A full mesh of VPC peering connections, extended for each new VPC',
          'A chain of VPC peering connections from each VPC to the next',
          'A Site-to-Site VPN from every VPC to each data center',
        ],
        why: 'Here "best" is measured by operational effort, not the lowest bill. A transit gateway needs one attachment per network and central route tables, while a mesh of 60 VPCs means 1,770 peering connections with routes on both sides of each. A chain does not work because peering is not transitive, and a VPN per VPC multiplies connections and their hourly charges.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-cdn-need',
    2,
    'A content delivery network pays off when many scattered users request the same content. Check both halves of that sentence.',
    [
      {
        key: 'global-downloads',
        question:
          'A software company serves installers and documentation from one Region to customers worldwide. The origin servers are busy serving identical files again and again. Which service reduces origin load and improves download speed?',
        correct: 'Amazon CloudFront, with the files cached at edge locations',
        wrong: [
          'AWS Global Accelerator, with the origin as its endpoint',
          'A NAT gateway in each Availability Zone of the origin',
          'A second Elastic IP address on each origin server',
        ],
        why: 'Identical files requested by users everywhere are the ideal case for a content delivery network: CloudFront serves repeats from edge caches, so the origin sends each file far less often and users download from nearby. Global Accelerator does not cache, so every request still reaches the origin. NAT gateways and extra addresses do nothing for inbound downloads.',
      },
      {
        key: 'no-cdn',
        difficulty: 4,
        question:
          'An internal dashboard is used by 200 employees in one office, which is linked to the VPC by Direct Connect. Every page is generated per user and changes minute by minute. A proposal adds Amazon CloudFront "to cut network cost". How should an architect judge the proposal on cost?',
        correct:
          'Reject it: per-user pages for one location are not cacheable, so a distribution adds cost without a saving',
        wrong: [
          'Accept it: a distribution removes the data transfer charge for traffic to the office',
          'Accept it: a distribution always lowers cost by caching responses at the edge',
          'Reject it: a distribution cannot use an Application Load Balancer as its origin',
        ],
        why: 'Edge caching saves money and time when many dispersed users request the same content. Here the users sit in one place on a private link and each response is unique, so there is nothing to cache and no distance to shorten; the distribution would only add request and transfer charges. CloudFront does support load balancer origins, so that is not the reason.',
      },
      {
        key: 'price-class',
        difficulty: 3,
        question:
          'A regional retailer delivers its site through CloudFront with pay-as-you-go pricing. All of its customers live in the areas served by the least expensive group of edge locations. The goal is to lower delivery cost without hurting those customers. Which setting should change?',
        correct: 'Choose the price class that uses only the least expensive edge locations',
        wrong: [
          'Choose the price class that uses all edge locations worldwide',
          'Turn off caching, so that fewer edge locations hold the content',
          'Turn on AWS Global Accelerator for the distribution',
        ],
        why: 'A price class limits which edge locations a distribution uses. Excluding the more expensive ones lowers cost, and the only viewers who may see slower delivery are those outside the included areas, of which this retailer has none. Using all edge locations keeps the expensive ones, turning off caching raises origin traffic, and Global Accelerator is a separate, additional charge.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-cost-cache-efficiency',
    4,
    'Every request that the edge cannot answer from its cache is paid for again at the origin. What makes two requests for the same file look different?',
    [
      {
        key: 'hit-ratio',
        question:
          'A CloudFront distribution serves versioned static assets (file names contain a content hash), yet most requests are forwarded to the origin. The current settings are shown. Which changes raise the cache hit ratio and so lower origin traffic?',
        code: plain(`Behavior for /assets/*
Default TTL             0 seconds
Cache key includes      all cookies, all query strings
Origin                  Application Load Balancer`),
        right: [
          'Set a long TTL for the assets, which is safe because a changed file gets a new name',
          'Remove cookies and query strings from the cache key for this path',
        ],
        wrong: [
          'Add the `User-Agent` header to the cache key, so that each browser has its own copy',
          'Switch the price class to all edge locations, so that more caches hold the assets',
          'Add a second origin in another Region, so that the origin load is shared',
        ],
        why: 'With a TTL of zero the edge checks with the origin on every request, and a cache key that includes every cookie and query string stores a separate copy per user, so almost nothing is reused. A long TTL and a minimal cache key fix both. Adding `User-Agent` fragments the cache further, more edge locations do not change what is cacheable, and a second origin shares the load without reducing it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-throttling',
    3,
    'Decide what the limit should be counted against: an identified customer, an anonymous source address, or the API as a whole.',
    [
      {
        key: 'per-customer',
        question:
          'A company sells access to a REST API on Amazon API Gateway. One customer’s runaway script drives up backend cost for everyone. Each customer should get a request rate and a monthly quota according to its contract. Which feature provides this?',
        correct: 'Usage plans with an API key for each customer',
        wrong: [
          'A larger account-level throttling limit for the Region',
          'A network ACL deny rule for the customer’s IP range',
          'A CloudFront distribution with a long default TTL',
        ],
        why: 'A usage plan sets a throttle rate and a quota for the API keys attached to it, so each customer is limited to its contract and one cannot exhaust the backend for others. Raising the account limit allows more load, not less. A network ACL blocks a range entirely and only by address, and caching does not cap a customer’s requests.',
      },
      {
        key: 'anonymous-web',
        difficulty: 4,
        question:
          'A public website behind an Application Load Balancer has no user accounts or API keys. Scrapers send bursts of requests that force the Auto Scaling group to grow, which raises cost. The company wants to cap what any single source can send. Which strategy fits?',
        correct: 'An AWS WAF rate-based rule on the load balancer',
        wrong: [
          'An API Gateway usage plan attached to the load balancer',
          'A security group rule with a connection limit per source',
          'A lower maximum size for the Auto Scaling group',
        ],
        why: 'Without keys to identify clients, the limit has to be counted per source, which is what an AWS WAF rate-based rule does on a load balancer. Usage plans belong to API Gateway and need API keys. Security groups have no rate or connection limits, and capping the Auto Scaling group limits cost by degrading the site for real users too.',
      },
      {
        key: 'tiers',
        difficulty: 5,
        question:
          'A company offers an API with a free tier and a paid tier. The requirements are listed. Which design meets all of them?',
        code: plain(`Requirements
- Free customers: a low request rate and a monthly request quota.
- Paid customers: a higher rate and a higher monthly quota.
- Whatever the customers do, the total load on the backend stays below a ceiling.
- Customers behind the same corporate proxy must not affect each other.`),
        correct:
          'A REST API with one usage plan per tier, a key per customer, and stage-level throttling as the ceiling',
        wrong: [
          'A REST API with stage-level throttling set to the paid rate, and free customers asked to stay below their rate',
          'An HTTP API with one usage plan per tier, a key per customer, and stage-level throttling as the ceiling',
          'A REST API with an AWS WAF rate-based rule per tier that counts requests by source IP address',
        ],
        why: 'Usage plans give each tier its rate and monthly quota per API key, which identifies the customer whatever its address, and stage-level throttling caps the total. Stage throttling alone cannot tell tiers apart or count a monthly quota. HTTP APIs do not support usage plans or API keys. A rate-based rule on source addresses lumps together customers behind one proxy and has no monthly quota.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-cost-tools',
    2,
    'One tool charts what was spent, one warns about a threshold, and one delivers every line item as data.',
    [
      {
        key: 'cost-explorer',
        difficulty: 1,
        question:
          'Which AWS tool lets a team chart its data transfer cost over recent months and break it down by service or usage type, without setting anything up beforehand?',
        correct: 'AWS Cost Explorer',
        wrong: ['AWS Budgets', 'Amazon GuardDuty', 'AWS Firewall Manager'],
        why: 'Cost Explorer visualizes past cost and usage with filters and groupings, so it is the place to see how network spend developed. AWS Budgets watches spend against a threshold and sends alerts but is not an analysis tool. GuardDuty and Firewall Manager are security services and show no costs.',
      },
      {
        key: 'budget-alert',
        question:
          'After a surprise bill for NAT gateway processing, a company wants to be warned as soon as the month’s network spend is forecast to pass a set amount. Which tool provides this?',
        correct: 'AWS Budgets, with an alert on forecasted cost',
        wrong: [
          'AWS Cost Explorer, with a saved report',
          'AWS Cost and Usage Report, delivered to Amazon S3',
          'Cost allocation tags, activated in the billing console',
        ],
        why: 'AWS Budgets compares actual or forecasted cost with a threshold you set and notifies you when it is passed. Cost Explorer shows the trend but does not alert on a budget, the Cost and Usage Report is raw data that something else would have to watch, and tags only label costs.',
      },
      {
        key: 'line-items',
        difficulty: 3,
        question:
          'An analyst must determine exactly which resources generate charges with usage types such as `EUC1-DataTransfer-Regional-Bytes`, hour by hour, and load the data into the company’s own query tools. Which source provides this level of detail?',
        correct:
          'The AWS Cost and Usage Report, delivered to an S3 bucket through AWS Data Exports',
        wrong: [
          'An AWS Budgets report, delivered by email each month',
          'The Amazon CloudWatch metrics of each NAT gateway',
          'The AWS Trusted Advisor cost optimization checks',
        ],
        why: 'The Cost and Usage Report is the most detailed billing data AWS provides: line items with usage types and resource identifiers, delivered as files to S3 for analysis with your own tools. Budgets reports summarize against thresholds, CloudWatch metrics show bytes but not charges or usage types, and Trusted Advisor lists recommendations, not line items.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-cost-attribution',
    3,
    'A cost can only be grouped by a label that was put on the resource and that the billing system was told to use.',
    [
      {
        key: 'by-team',
        question:
          'Several teams share one AWS account. Finance wants the cost of NAT gateways, load balancers and VPC endpoints split by team each month. Which steps make this possible?',
        right: [
          'Tag the network resources with a `team` key and activate it as a cost allocation tag',
          'Group cost by that tag in Cost Explorer or in the Cost and Usage Report',
        ],
        wrong: [
          'Create a budget for each team, which assigns resources to the team automatically',
          'Enable VPC Flow Logs, which add the team name to each billing line item',
          'Give each team its own security group, which billing reports use for grouping',
        ],
        why: 'Tags become a billing dimension only after they are activated as cost allocation tags; from then on Cost Explorer and the Cost and Usage Report can group cost by them. A budget tracks spend against a threshold and can filter by an existing tag but assigns nothing. Flow logs record traffic, not billing, and security groups are not a cost dimension.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-cost-usage-type',
    4,
    'The usage type names the boundary the data crossed. Read it before proposing a fix.',
    [
      {
        key: 'regional-bytes',
        question:
          'The largest network line on a bill has the usage type shown. The workload is a web tier that calls a cache cluster, each spread over three Availability Zones in one Region. Which statements are correct?',
        code: plain(`Usage type                         Product      Monthly quantity
USE2-DataTransfer-Regional-Bytes   Amazon EC2   310,000 GB`),
        right: [
          'The charge is for data moving between Availability Zones inside the Region',
          'Having each web instance prefer a cache node in its own zone would reduce the charge',
        ],
        wrong: [
          'The charge is for data sent from the Region to users on the internet',
          'Putting Amazon CloudFront in front of the web tier would remove the charge',
          'The charge is for data replicated from this Region to another Region',
        ],
        why: '`DataTransfer-Regional-Bytes` is the usage type for transfer between Availability Zones within one Region, here the web tier talking to cache nodes in other zones. Keeping calls inside a zone where possible cuts it while the tiers stay spread for availability. Transfer to the internet and to other Regions has other usage types, and CloudFront affects traffic to viewers, not tier-to-tier traffic.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-dns',
    3,
    'Route 53 has a record type of its own for AWS resources. What can it do at the top of a zone, and what does a query for it cost?',
    [
      {
        key: 'alias-apex',
        question:
          'A company wants `example.com` (the zone apex) to resolve to an Application Load Balancer, and wants to pay as little as possible for DNS queries. Which record should the architect create in the Route 53 hosted zone?',
        correct: 'An alias record that targets the load balancer',
        wrong: [
          'A CNAME record that points to the load balancer’s DNS name',
          'An A record with the load balancer’s current IP addresses',
          'An NS record that delegates the apex to the load balancer',
        ],
        why: 'An alias record can sit at the zone apex, follows the load balancer as its addresses change, and queries for alias records that target AWS resources are not charged. A CNAME is not allowed at the apex. A plain A record breaks when the load balancer’s addresses change, and an NS record delegates a zone to name servers, which a load balancer is not.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-accelerator-fit',
    4,
    'One edge service bills extra for every gigabyte it carries and stores nothing. The other can answer repeat requests without the origin.',
    [
      {
        key: 'static-site',
        question:
          'A marketing site of static pages and images runs in one Region behind AWS Global Accelerator, added "to make it fast worldwide". A cost review finds its fixed hourly fee and a premium on every gigabyte, on top of normal data transfer. Which change lowers cost while keeping the site fast for distant users?',
        correct:
          'Replace the accelerator with Amazon CloudFront, which serves the cacheable content from edge locations',
        wrong: [
          'Keep the accelerator and add a second one, so that the premium is split between them',
          'Keep the accelerator and add NAT gateways, so that responses avoid the premium',
          'Replace the accelerator with a Gateway Load Balancer in each Availability Zone',
        ],
        why: 'Global Accelerator charges an hourly fee and a data transfer premium for everything it carries and caches nothing, so the origin sends every byte each time. Static content is what a CDN is for: CloudFront answers repeats from the edge, which cuts origin transfer and keeps distant users fast. A second accelerator doubles the fixed fee, NAT gateways are unrelated to responses, and a Gateway Load Balancer is for appliances.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsa-network-cost-consolidated-billing',
    2,
    'Pricing tiers reward volume. Whose volume counts when many accounts belong to one organization?',
    [
      {
        key: 'volume-tiers',
        question:
          'A company runs 25 AWS accounts, each of which sends a moderate amount of data out to the internet and is billed separately. How can it lower the total data transfer cost without changing any architecture?',
        correct:
          'Join the accounts in AWS Organizations, so that consolidated billing combines their usage for volume pricing tiers',
        wrong: [
          'Activate cost allocation tags in every account, so that each account is billed at a lower tier',
          'Create an AWS Budgets budget in every account, so that spend above the budget is not charged',
          'Open a Cost Explorer report in every account, so that unused transfer is refunded',
        ],
        why: 'With consolidated billing, the usage of all accounts in an organization is combined, so the organization reaches volume pricing tiers that single accounts would not. Tags and Cost Explorer describe and display costs without changing rates, and a budget only alerts; it neither caps charges nor refunds anything.',
      },
    ],
  ),
  ...selectFamily(
    'awsa-network-cost-workload-review',
    5,
    'Start with the largest lines. For each, ask which boundary the bytes cross and whether a cheaper path to the same destination exists.',
    [
      {
        key: 'three-lines',
        question:
          'An architect reviews the monthly network cost of a production workload in three Availability Zones, shown in illustrative units. The workload must keep independent outbound access per zone. Which changes give the largest savings without breaking that requirement?',
        code: plain(`Line item                                                Monthly
NAT gateway data processing (85 % is to S3, same Region)   4,200
Data transfer between zones (application <-> cache)        1,900
Data transfer out to internet (unique JSON responses)        600
NAT gateway hours (3 gateways)                                 95`),
        right: [
          'Add an S3 gateway endpoint to the private subnets’ route tables',
          'Make each application instance use the cache node in its own zone first',
        ],
        wrong: [
          'Replace the three NAT gateways with one shared gateway in the first zone',
          'Put Amazon CloudFront in front of the API to cache the JSON responses',
          'Move the cache nodes to a fourth Availability Zone of their own',
          'Send the S3 traffic through a transit gateway instead of the NAT gateways',
        ],
        why: 'A gateway endpoint is free and takes 85 % of 4,200, about 3,570, off the NAT processing line; zone-local cache access attacks the 1,900 of cross-zone transfer. One shared gateway saves about 63 in hours, adds cross-zone transfer and breaks zone independence. Unique responses cannot be cached, a separate cache zone makes every call cross-zone, and a transit gateway adds its own processing charge and is no path to S3.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const networkQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsa-vpc-security': vpcSecurity,
  'awsa-application-protection': applicationProtection,
  'awsa-network-performance': networkPerformance,
  'awsa-network-cost': networkCost,
};
