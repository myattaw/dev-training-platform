import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS =
  'Azure services and the AZ-900 study guide (skills measured as of July 20, 2026), checked December 2026';

export const identityGovernanceLessons: readonly LessonSource[] = [
  {
    skillId: 'azf-identity-access',
    version: 1,
    versions: VERSIONS,
    summary:
      'Every request to Azure starts with two questions, who are you and what may you do; Microsoft Entra ID answers the first, Azure role-based access control answers the second, and this lesson explains both along with sign-in methods, guests and Conditional Access.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'In a company office, a badge reader at the door checks who you are, and the badge then opens only certain rooms. Cloud platforms split the work the same way. Authentication is proving an identity: showing that you really are the person, application or device you claim to be. Authorization comes afterwards and decides what that proven identity is allowed to do. The two are easy to mix up, so keep one sentence in mind: authentication is about who, authorization is about what.',
      },
      {
        kind: 'paragraph',
        text: 'To authenticate anyone, a system needs a list of the identities it knows. That list is called a directory, and a directory service is the software that stores it and checks sign-ins against it. Azure uses Microsoft Entra ID, a cloud-based identity and access management service run by Microsoft. It was formerly called Azure Active Directory, and you will still meet the old name. Each organization gets its own dedicated instance of Microsoft Entra ID, called a tenant, which holds its users, groups and registered applications. Microsoft 365 and Azure both sign people in through it.',
      },
      {
        kind: 'paragraph',
        text: 'Many companies already run a directory in their own buildings: Active Directory Domain Services (AD DS) on Windows Server, with servers called domain controllers. Microsoft Entra ID is not that product moved to the cloud. It speaks web sign-in protocols, not the older network protocols that AD DS uses. Two things connect the worlds:',
      },
      {
        kind: 'list',
        items: [
          'Microsoft Entra Connect synchronizes accounts between an on-premises AD DS and Microsoft Entra ID, so a person has one identity for both and does not need a second user name and password for the cloud.',
          'Microsoft Entra Domain Services gives virtual machines and older applications in Azure the classic directory features they expect (joining a domain, group policy, and the LDAP, Kerberos and NTLM protocols) as a managed service. Microsoft deploys, patches and backs up the domain controllers. The managed domain is filled by a one-way synchronization from Microsoft Entra ID.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'A password alone is weak proof of identity, because passwords are reused, guessed and stolen. Microsoft Entra ID offers three improvements. Single sign-on (SSO) lets a person sign in once and then reach many applications without signing in to each. Multifactor authentication (MFA) asks for proof from at least two different categories: something you know (a password or PIN), something you have (a phone or a hardware key), and something you are (a fingerprint or face). Passwordless sign-in removes the password altogether and replaces it with a trusted device plus a fingerprint, face or PIN.',
      },
      {
        kind: 'paragraph',
        text: 'Not everyone who needs access works for the organization. Microsoft Entra External ID is the set of features for identities from outside: partners who are invited as guests, and customers who sign up for an application the organization publishes. Finally, Microsoft Entra Conditional Access decides, at each sign-in, whether the circumstances are acceptable, for example whether a sign-in from an unknown device must pass MFA first.',
      },
      {
        kind: 'paragraph',
        text: 'Once someone is signed in, Azure role-based access control (Azure RBAC) decides what they may do with Azure resources. Access is granted by a role assignment, which joins three things: who (a security principal: a user, a group, or an identity used by an application), what (a role definition: a named collection of permissions, usually just called a role), and where (a scope). There are four levels of scope, and each contains the next:',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TD
  MG["Management group: several subscriptions"] --> S1["Subscription: Retail"]
  MG --> S2["Subscription: Research"]
  S1 --> RG1["Resource group: rg-webshop"]
  S1 --> RG2["Resource group: rg-reports"]
  RG1 --> R1["Resource: web app"]
  RG1 --> R2["Resource: database"]
  A["Reader assigned at the Retail subscription"] -. "inherited by everything below" .-> S1`,
        caption:
          'The four scope levels of Azure RBAC: a management group contains subscriptions, a subscription contains resource groups, and a resource group contains resources. A role assigned at one level is inherited by everything beneath it, so Reader on the Retail subscription also applies to both of its resource groups and to the web app and database.',
      },
      {
        kind: 'paragraph',
        text: 'Two rules explain almost every RBAC outcome. First, inheritance: a role assigned at a parent scope applies to every child scope, including children created later. Second, addition: when several assignments apply to the same person, the permissions add up. A narrow assignment never takes away what a broader one grants. With no assignment at all there is no access, which is why the model is described as allow-only.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'The principle of least privilege means granting only the access a task needs. In RBAC terms: the role with the fewest permissions that still does the job, at the narrowest scope that still covers the resources.',
      },
    ],
    concepts: [
      {
        term: 'Microsoft Entra ID',
        text: 'The cloud directory and identity service behind Azure and Microsoft 365. It stores users, groups and application registrations, authenticates sign-ins, and provides SSO, MFA and Conditional Access. The organization manages its accounts; Microsoft keeps the service running worldwide.',
      },
      {
        term: 'Microsoft Entra Domain Services',
        text: 'A managed domain for workloads in Azure that still need domain join, group policy, LDAP or Kerberos and NTLM authentication. It lets an older application move to Azure unchanged, without the customer building and patching domain controllers on virtual machines. It is a companion to Microsoft Entra ID, not a replacement: accounts flow from Microsoft Entra ID into the managed domain, never back.',
      },
      {
        term: 'Single sign-on (SSO)',
        text: 'One sign-in, many applications. People remember fewer passwords, and when someone leaves, disabling one account closes every door. The trade-off: the first sign-in protects everything behind it, so SSO should be combined with a strong method such as MFA or passwordless.',
      },
      {
        term: 'Multifactor authentication (MFA)',
        text: 'Two or more proofs from different categories: know, have, are. A password plus a code from a phone counts. A password plus a security question does not, because both are things you know. A stolen password alone is then no longer enough.',
      },
      {
        term: 'Passwordless authentication',
        text: 'Sign-in with no password to steal. Microsoft Entra ID supports Windows Hello for Business (a face, fingerprint or PIN tied to one Windows PC), the Microsoft Authenticator app on a phone, and FIDO2 security keys, small hardware devices also described as passkeys. A security key travels with the person, so it suits shared computers.',
      },
      {
        term: 'Microsoft Entra External ID',
        text: 'Features for people outside the organization. With B2B collaboration (business to business), a partner is invited into the organization’s own tenant as a guest user and signs in with the account they already have; their home organization checks the password, and the inviting organization decides what the guest may open. For customer-facing applications (the business-to-customer case, often written B2C), External ID uses a separate external tenant where customers sign up themselves, often with a social account, on sign-in pages that carry the company’s branding. That second case was previously served by Azure AD B2C, which Microsoft now treats as a legacy product.',
      },
      {
        term: 'Microsoft Entra Conditional Access',
        text: 'If-then rules evaluated at sign-in, after the first proof of identity. The "if" part reads signals such as the user or group, the location, the device, the application and the detected risk. The "then" part is a decision: block, or grant access, possibly only after a requirement such as MFA or a compliant device is met.',
      },
      {
        term: 'Azure RBAC role assignment',
        text: 'Security principal plus role definition plus scope. Assigning roles to groups instead of to individuals keeps access manageable: a new team member gets everything the team has by joining the group.',
      },
      {
        term: 'Built-in roles: Owner, Contributor, Reader',
        text: 'Azure ships many ready-made roles; three apply to every resource type. Owner can manage everything and also grant access to others. Contributor can create, change and delete resources but cannot grant access. Reader can only view. A fourth general role, User Access Administrator, manages access without managing the resources themselves. More specific roles, such as Virtual Machine Contributor, cover one kind of resource.',
      },
      {
        term: 'Azure roles and Microsoft Entra roles',
        text: 'Two separate sets. Azure roles (Owner, Contributor, Reader and so on) control Azure resources such as virtual machines and storage. Microsoft Entra roles (Global Administrator, User Administrator and so on) control the directory: creating users, resetting passwords, managing groups. By default neither set grants anything in the other.',
      },
    ],
    examples: [
      {
        title: 'Reading a role assignment',
        goal: 'Work out what the members of a group can and cannot do from one assignment.',
        code: text(`Role assignment
  Security principal : group "Warehouse Developers"
  Role definition    : Contributor
  Scope              : resource group rg-warehouse (subscription Logistics)

Other facts
  Lena is a member of "Warehouse Developers".
  rg-warehouse contains a web app and a storage account.
  The subscription Logistics also contains rg-fleet.`),
        steps: [
          'Who: the assignment names a group, so every member, including Lena, receives it.',
          'What: Contributor allows creating, changing and deleting resources, but not granting access to other people.',
          'Where: the scope is rg-warehouse, so the permissions are inherited by the web app, the storage account and anything added to that resource group later.',
          'Lena can therefore add a database to rg-warehouse or delete the web app. She cannot make a colleague Reader on rg-warehouse, because that requires Owner or User Access Administrator.',
          'Nothing reaches rg-fleet: it is a sibling, not a child, and there is no assignment at the subscription that would cover it.',
        ],
      },
      {
        title: 'A Conditional Access policy in words',
        goal: 'Read a policy as an if-then rule and predict two sign-ins.',
        code: text(`Policy "Payroll needs a second factor off site"
  IF    user is in group "Payroll Clerks"
  AND   application is "Payroll Portal"
  AND   location is NOT the head office network
  THEN  grant access, require multifactor authentication

Sign-in 1: Tomas (Payroll Clerks) opens Payroll Portal from the head office.
Sign-in 2: Tomas opens Payroll Portal from a hotel network.`),
        steps: [
          'The signals are the group, the application and the location. All three conditions must match for the policy to apply.',
          'Sign-in 1 comes from the head office network, so the location condition does not match. The policy does not apply and Tomas continues after his normal sign-in.',
          'Sign-in 2 matches all three conditions. The decision is to grant access only after MFA, so Tomas is asked for a second factor.',
          'Notice what the policy does not do: it says nothing about what Tomas may change inside Azure. That is authorization, and it belongs to roles, not to Conditional Access.',
        ],
      },
      {
        title: 'Choosing how outsiders sign in',
        goal: 'Decide which External ID feature fits two different groups of outside users.',
        code: text(`Need A: 12 engineers at a supplier must open one internal project site.
        They already have work accounts at the supplier.

Need B: Members of the public will create accounts in a new
        booking app, many of them with a social account.

Decision
  A -> B2B collaboration: invite the engineers as guests
       in the company's own (workforce) tenant.
  B -> External ID in a separate external tenant, with
       self-service sign-up and branded sign-in pages.`),
        steps: [
          'Need A is about a few known people from another business who need to reach something internal. Guests keep using the credentials their employer gave them, so the company has no extra passwords to issue or reset.',
          'The guests appear in the company’s directory as guest users, so they can be added to a group and given exactly the access the project requires.',
          'Need B is about an unknown, possibly very large number of customers. Mixing them into the employee directory would be wrong; a separate external tenant keeps customer accounts apart from staff accounts.',
          'Creating a normal employee account for each outsider was rejected in both cases: it adds passwords to manage and gives outsiders an identity that looks like staff.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Treating Microsoft Entra ID as Active Directory in the cloud',
        text: 'The names used to be similar, but an application that needs domain join, group policy or LDAP cannot simply point at Microsoft Entra ID. Such workloads need Microsoft Entra Domain Services, or domain controllers the company runs itself.',
      },
      {
        title: 'Counting two secrets as two factors',
        text: 'A password followed by a PIN or a security question is still one category, something you know, and falls to the same attack. MFA requires different categories, such as a password and a prompt on a phone.',
      },
      {
        title: 'Expecting a narrow role to restrict a broad one',
        text: 'Assigning Reader on one resource group to someone who is Contributor on the whole subscription changes nothing: permissions add up, and the broader assignment still applies. To reduce access, remove or narrow the broad assignment.',
      },
      {
        title: 'Assuming a directory administrator can manage Azure resources',
        text: 'A Global Administrator runs the directory, but by default has no access to virtual machines, databases or other resources in a subscription. Those need an Azure role assignment. The reverse is also true: Owner of a subscription cannot reset user passwords.',
      },
      {
        title: 'Using Conditional Access to grant permissions',
        text: 'Conditional Access decides whether a sign-in may proceed and under which conditions. It never makes anyone a Contributor or Reader. Sign-in conditions and resource permissions are configured separately and work together.',
      },
    ],
    patterns: [
      {
        title: 'Groups, narrow scopes and a strong first sign-in',
        text: 'A common setup: roles are assigned to groups at resource group scope, a few people hold Owner, administrators sign in without passwords or with MFA, and Conditional Access asks for more proof whenever the device or location is unusual.',
      },
    ],
    docs: [
      doc(
        'What is Microsoft Entra ID?',
        'https://learn.microsoft.com/en-us/entra/fundamentals/whatis',
      ),
      doc(
        'Overview of Microsoft Entra Domain Services',
        'https://learn.microsoft.com/en-us/entra/identity/domain-services/overview',
      ),
      doc(
        'Microsoft Entra External ID overview',
        'https://learn.microsoft.com/en-us/entra/external-id/external-identities-overview',
      ),
      doc(
        'What is Conditional Access?',
        'https://learn.microsoft.com/en-us/entra/identity/conditional-access/overview',
      ),
      doc(
        'What is Azure role-based access control (Azure RBAC)?',
        'https://learn.microsoft.com/en-us/azure/role-based-access-control/overview',
      ),
      doc(
        'Azure roles, Microsoft Entra roles, and classic subscription administrator roles',
        'https://learn.microsoft.com/en-us/azure/role-based-access-control/rbac-and-directory-admin-roles',
      ),
    ],
  },
  {
    skillId: 'azf-security-model',
    version: 1,
    versions: VERSIONS,
    summary:
      'Zero Trust and defense in depth are two ways of thinking that shape how cloud systems are secured, and Microsoft Defender for Cloud is the Azure service that measures how well a set of resources lives up to them and warns when something is under attack.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'For a long time, company networks were protected like a castle: a strong wall around the outside (a firewall), and trust for everyone inside. If your computer was plugged in at the office, you were assumed to be an employee with good intentions. That model breaks down when people work from home, data lives in cloud services outside the wall, and a single stolen password lets an attacker walk in through the gate and move around freely.',
      },
      {
        kind: 'paragraph',
        text: 'Zero Trust is the security model that replaces the castle. Its starting point is that no request is trusted because of where it comes from. Being on the office network proves nothing. Every request to open an application or read data is checked as though it came from an open, uncontrolled network. The model is often summed up as "never trust, always verify", and Microsoft describes it with three guiding principles:',
      },
      {
        kind: 'list',
        items: [
          'Verify explicitly: authenticate and authorize every request, using all the information available, such as the identity, the location, the health of the device, the application being opened and any sign of unusual behavior.',
          'Use least privilege access: give each person and each program only the access the task needs, and only for as long as it is needed. Two terms belong here: just-in-time access (granted for a limited period) and just-enough access (limited to the task).',
          'Assume breach: plan as though an attacker is already inside. Divide systems into segments so that one compromised part cannot reach everything, encrypt data end to end, and watch activity closely so that an intrusion is noticed and contained. Recent Microsoft guidance also calls this principle "assume compromise".',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Defense in depth is a second, older idea that fits well with the first. It says: never rely on one protective measure. Instead, place several layers of protection around what you are protecting, so that an attacker who gets past one layer meets another. Each layer slows the attack and gives the defenders a chance to notice it. Microsoft describes seven layers, with the data at the center because data is almost always what an attacker is after:',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TD
  P["1 Physical security: buildings and hardware"] --> I["2 Identity and access: sign-in and permissions"]
  I --> PE["3 Perimeter: the edge of the network"]
  PE --> N["4 Network: traffic between resources"]
  N --> C["5 Compute: virtual machines and other hosts"]
  C --> AP["6 Application: the software itself"]
  AP --> D["7 Data: what the attacker is after"]`,
        caption:
          'The seven layers of defense in depth from the outside in: physical security, identity and access, perimeter, network, compute, application, and data at the center. An attacker has to get through each layer in turn to reach the data.',
      },
      {
        kind: 'list',
        items: [
          'Physical security: locks, guards and access controls for the datacenter buildings and the hardware inside. In Azure this layer is handled by Microsoft, since customers never enter the datacenters.',
          'Identity and access: making sure identities are genuine and have only the access they need. Single sign-on, multifactor authentication, role assignments and logging of sign-ins live here.',
          'Perimeter: the boundary between the internet and your network. Protection against distributed denial-of-service (DDoS) attacks, which flood a service with traffic to make it unavailable, and firewalls at the edge belong here.',
          'Network: limiting which resources may talk to each other. The rule is to deny by default and allow only the connections that are required, so that an attacker cannot move sideways from one system to the next.',
          'Compute: securing virtual machines and other hosts by controlling who can reach them, keeping them patched, and running protection against malicious software.',
          'Application: writing and testing software so that it is free of security flaws, and keeping its secrets, such as passwords for databases, in a secure store instead of in the code.',
          'Data: controlling who can read the data and encrypting it, both where it is stored and while it travels.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Knowing the models is one thing; knowing whether your own resources follow them is another. Microsoft Defender for Cloud is the Azure service for that. It does two jobs. The first is security posture management: it continuously compares how your resources are configured with a set of security best practices (the Microsoft cloud security benchmark), lists recommendations for whatever falls short, and condenses the result into a secure score. Posture is simply the overall state of your defenses. The second job is workload protection: optional plans for specific kinds of resources, such as servers, storage, databases and containers, watch for attacks in progress and raise security alerts.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Defender for Cloud is not limited to Azure. It can also assess resources in Amazon Web Services and Google Cloud, and it can protect servers in a company’s own datacenter once they are connected to Azure through Azure Arc. One dashboard then covers a multicloud and hybrid environment.',
      },
    ],
    concepts: [
      {
        term: 'Zero Trust',
        text: 'A security model, not a product. It removes automatic trust based on network location and checks every request on its own merits. It is built from three principles: verify explicitly, use least privilege access, assume breach.',
      },
      {
        term: 'Verify explicitly',
        text: 'Decide each request from evidence: who is asking, from which device, from where, for which application, and whether anything looks risky. In Azure, Conditional Access is the main tool that puts this principle into practice at sign-in.',
      },
      {
        term: 'Use least privilege access',
        text: 'The smallest set of permissions, at the narrowest scope, for the shortest time. An administrator role that is switched on for two hours when a task requires it follows the principle; the same role held permanently "just in case" does not.',
      },
      {
        term: 'Assume breach',
        text: 'Design for the day a control fails. Segmentation limits how far an intruder can get, encryption protects what they reach, and monitoring makes sure someone finds out. The question changes from "how do we keep them out" to "how little can they do, and how soon do we know".',
      },
      {
        term: 'Defense in depth',
        text: 'A strategy of several independent layers of protection around the data: physical security, identity and access, perimeter, network, compute, application, data. Its purpose is to remove reliance on any single layer, to slow an attacker down, and to produce warnings along the way.',
      },
      {
        term: 'Microsoft Defender for Cloud',
        text: 'A service for security posture management and threat protection across Azure, other clouds and on-premises machines. It assesses, recommends, scores and alerts. It does not replace the controls themselves: it tells you that a control is missing or that an attack is happening.',
      },
      {
        term: 'Secure score',
        text: 'One figure that summarizes the security posture of the assessed resources. A higher score means a lower level of identified risk. It rises when recommendations are carried out, for example when MFA is enabled or open management ports are closed.',
      },
      {
        term: 'Posture management and workload protection',
        text: 'Posture management looks at configuration and asks "is this set up safely?"; its outputs are recommendations and the secure score, and its basic form is free. Workload protection looks at activity and asks "is this being attacked right now?"; its outputs are security alerts, and it is enabled per resource type through paid Defender plans.',
      },
    ],
    examples: [
      {
        title: 'One request, judged the Zero Trust way',
        goal: 'See how the three principles change the answer to an ordinary access request.',
        code: text(`Request
  Who     : Ines, accountant
  What    : open the invoicing system
  From    : a personal tablet, on the office Wi-Fi
  Device  : not managed by the company, missing updates

Castle model : office network -> trusted -> full access
Zero Trust   : identity checked with MFA
               device fails the health check
               -> allow the web view of invoices only,
                  no downloads; sign-in is logged`),
        steps: [
          'In the castle model the office Wi-Fi settles the matter. In Zero Trust the network location is just one signal among several and grants nothing by itself.',
          'Verify explicitly: Ines proves her identity with a second factor, and the state of the tablet is evaluated as well. The identity passes; the device does not.',
          'Use least privilege access: instead of all or nothing, she receives the limited access her task needs from a device in that state.',
          'Assume breach: the sign-in is recorded and the invoicing system sits in its own network segment, so if the tablet turns out to be infected, the damage stays small and visible.',
        ],
      },
      {
        title: 'Sorting controls into layers',
        goal: 'Place the protections of a small online shop in the defense-in-depth layers and find the missing one.',
        code: text(`Control                                          Layer
-----------------------------------------------  -------------------
Microsoft guards the datacenter                  Physical security
Staff sign in with MFA                           Identity and access
DDoS protection in front of the shop             Perimeter
Database subnet accepts traffic only from        Network
  the web subnet
Virtual machines are patched every week          Compute
(nothing listed)                                 Application
Customer table is encrypted at rest              Data`),
        steps: [
          'Go through the controls one at a time and ask what each protects: a building, an identity, the network edge, traffic between resources, a host, the software, or the data.',
          'Blocking floods of traffic at the edge is a perimeter control. Restricting which subnet may talk to which is a network control: it concerns traffic between resources inside.',
          'Patching concerns the hosts, so it is a compute control. Encrypting the table protects the data itself.',
          'The application layer is empty. A flaw in the shop’s own code could hand an attacker the data even though every other layer is in place, so code review, security testing and safe storage of the application’s secrets are the next investment.',
          'The remaining layers still matter if the application falls: encryption and access control on the data limit what a flaw exposes. That is the point of having layers.',
        ],
      },
      {
        title: 'Reading the Defender for Cloud overview',
        goal: 'Tell posture findings from threat alerts on a summary page and decide what to do with each.',
        code: text(`Defender for Cloud - overview (illustrative values)

Secure score: 58%

Recommendations
  - Accounts with owner permissions should use MFA      3 accounts
  - Management ports of virtual machines should be closed  5 machines
  - Storage accounts should prevent public access       2 accounts

Security alerts
  - High: repeated failed remote sign-ins followed by a
          successful one on virtual machine vm-batch-02

Environments: 2 Azure subscriptions, 1 AWS account`),
        steps: [
          'The secure score and the recommendations are posture management. Nothing has necessarily gone wrong yet; these are weak spots in configuration.',
          'Carrying out the recommendations hardens the resources and raises the score, because the score is calculated from how many resources follow the recommendations.',
          'The security alert is workload protection. It reports activity that looks like an attack on one machine and needs a response now, not at the next planning meeting.',
          'The last line shows the multicloud view: the AWS account is assessed alongside the Azure subscriptions in the same place.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Reading Zero Trust as "trust nobody, allow nothing"',
        text: 'Zero Trust does not mean refusing access. It means that access is granted on evidence each time, instead of on a standing assumption. People still get their work done; they are simply verified, and given what the task needs.',
      },
      {
        title: 'Thinking a strong firewall makes the inner layers optional',
        text: 'A perimeter control does nothing against an attacker who signs in with a stolen password or exploits a bug in an application. Defense in depth exists because every single layer can fail.',
      },
      {
        title: 'Confusing the perimeter layer with the network layer',
        text: 'The perimeter is the edge facing the internet: DDoS protection and edge firewalls. The network layer is about traffic between your own resources: segmentation and deny-by-default rules. A flood from the internet is a perimeter problem; an intruder hopping from a web server to a database is a network problem.',
      },
      {
        title: 'Expecting Defender for Cloud to fix everything by itself',
        text: 'Defender for Cloud assesses, recommends and alerts. Most recommendations still have to be carried out by someone, and an alert needs a response. A high secure score reflects work done, not a product switched on.',
      },
      {
        title: 'Believing Defender for Cloud only sees Azure',
        text: 'It can assess resources in other public clouds and protect servers outside Azure that are connected through Azure Arc. Leaving those out gives a flattering but incomplete picture.',
      },
    ],
    docs: [
      doc(
        'Zero Trust as a security foundation',
        'https://learn.microsoft.com/en-us/security/zero-trust/zero-trust-overview',
      ),
      doc(
        'Describe defense in depth (Microsoft Learn training)',
        'https://learn.microsoft.com/en-us/training/modules/describe-azure-identity-access-security/8-describe-defense-depth',
      ),
      doc(
        'What is Microsoft Defender for Cloud?',
        'https://learn.microsoft.com/en-us/azure/defender-for-cloud/defender-for-cloud-introduction',
      ),
      doc(
        'Secure score in Microsoft Defender for Cloud',
        'https://learn.microsoft.com/en-us/azure/defender-for-cloud/secure-score-security-controls',
      ),
    ],
  },
  {
    skillId: 'azf-governance-compliance',
    version: 1,
    versions: VERSIONS,
    summary:
      'Governance keeps a growing Azure environment within the rules an organization sets for itself: Azure Policy controls how resources may be configured, resource locks stop accidental deletion and change, and Microsoft Purview looks after the data.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'In the cloud, anyone with the right permissions can create a server in a minute. That speed is the attraction, and also the problem: after a year, a company may have thousands of resources created by dozens of people, in regions nobody approved, without labels saying who pays for them, and with one important database a single click away from deletion. Governance is the set of rules an organization gives itself about how its systems may be used, together with the means of enforcing them. Compliance is being able to show that rules, your own or those of a law or regulator, are being followed.',
      },
      {
        kind: 'paragraph',
        text: 'Azure has a tool for each of three different questions. What may resources look like? Azure Policy. Which resources must not be deleted or changed by accident? Resource locks. Where is our data, how sensitive is it, and is it handled properly? Microsoft Purview. A fourth question, who may do what, belongs to Azure role-based access control (Azure RBAC), which grants permissions to people through roles such as Owner, Contributor and Reader.',
      },
      {
        kind: 'paragraph',
        text: 'Azure Policy works with rules about the properties of resources. A policy definition is one such rule together with an effect, which is what happens when a resource does not follow the rule. An initiative is a group of related policy definitions managed as one item, for example everything needed for a security baseline. A definition or initiative does nothing until it is assigned to a scope: a management group, a subscription, a resource group or a single resource. From there it is inherited by everything beneath that scope, and parts of the scope can be excluded.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  D1["Policy definition: allowed regions"] --> I["Initiative: company baseline"]
  D2["Policy definition: require an owner tag"] --> I
  I --> A["Assignment at a scope"]
  A --> E{"Each resource in the scope is evaluated"}
  E -- "follows the rules" --> C["Compliant"]
  E -- "breaks a rule" --> N["Effect applies: deny, audit or modify"]`,
        caption:
          'How Azure Policy works: policy definitions are grouped into an initiative, the initiative is assigned to a scope, and every resource in that scope is evaluated. Resources that follow the rules are compliant; for the others the effect of the policy applies, such as deny, audit or modify.',
      },
      {
        kind: 'paragraph',
        text: 'Effects are worth recognizing by name. Deny refuses a request to create or change a resource that would break the rule. Audit lets the request through but records the resource as non-compliant. Modify adds or changes a property, such as a missing tag, so that the resource follows the rule. There are also effects that check for, or deploy, a related resource (their names end in IfNotExists), and Disabled, which switches a rule off. Azure Policy evaluates resources when they are created or changed, when an assignment is made, and on a regular cycle, and it shows the results in a compliance view. That includes resources that existed before the policy was assigned: they are reported as non-compliant, not deleted.',
      },
      {
        kind: 'paragraph',
        text: 'A resource lock is much simpler. It is a setting placed on a subscription, a resource group or a single resource that blocks certain operations for everyone, whatever their role. There are two kinds. A Delete lock, called CanNotDelete in command-line tools, allows reading and changing but not deleting. A ReadOnly lock allows reading only: no deleting and no changing. Locks are inherited, so a lock on a resource group covers every resource in it, including resources added later, and when several locks apply, the most restrictive one wins. To carry out a blocked operation, someone with permission to manage locks must first remove the lock. That deliberate extra step is the whole purpose.',
      },
      {
        kind: 'paragraph',
        text: 'Microsoft Purview is about data, not about Azure resources. It is a family of solutions in three areas: data security (finding sensitive information, labeling it and preventing it from leaking), data governance (knowing what data the organization has and where it came from), and data compliance (meeting regulatory requirements and managing how long data is kept). It reaches beyond Azure to data on premises, in other clouds and in software-as-a-service applications such as Microsoft 365, and it classifies what it finds automatically, for example recognizing credit card numbers.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Microsoft has announced that the data governance part of Purview (its Data Map and Unified Catalog) is being retired and moved toward Microsoft Fabric, with existing accounts kept in maintenance mode until November 2027. The data security and compliance parts are not affected. Expect Purview to be described by all three areas for now.',
      },
    ],
    concepts: [
      {
        term: 'Azure Policy',
        text: 'A service that enforces organizational standards on resources and assesses compliance at scale. Typical rules: resources only in approved regions, a required tag on every resource, only certain sizes of virtual machine. It judges the resource, not the person: a request that would produce a non-compliant resource is refused even if the person making it is an Owner.',
      },
      {
        term: 'Policy definition, initiative, assignment',
        text: 'A definition is one rule with one effect. An initiative bundles definitions that serve a common goal, so that they are assigned and tracked together. An assignment attaches a definition or an initiative to a scope and is what makes it take effect. Azure includes many built-in definitions and initiatives, so most needs do not require writing a rule.',
      },
      {
        term: 'Policy effects',
        text: 'Deny blocks, Audit reports, Modify corrects. A cautious rollout starts with Audit to see how many resources would be affected, and switches to Deny once the impact is understood.',
      },
      {
        term: 'Azure Policy compared with Azure RBAC',
        text: 'RBAC is about people and actions: which identity may perform which operations at which scope. Policy is about resources and their state: which configurations are acceptable, whoever asks. A request must pass both. RBAC can let a developer create virtual machines; Policy can still refuse one in a region that is not approved.',
      },
      {
        term: 'Resource locks: Delete and ReadOnly',
        text: 'Delete (CanNotDelete) protects against removal while leaving the resource fully manageable. ReadOnly also blocks every change made through Azure management, which can stop routine operations such as starting a virtual machine or changing its size. Choose Delete unless the configuration truly must stay frozen.',
      },
      {
        term: 'Who a lock applies to, and who can remove it',
        text: 'A lock applies to all users and all roles, Owners included. Creating and removing locks requires a permission that Owner and User Access Administrator have and Contributor does not. So a Contributor can neither delete a locked resource nor take the lock off.',
      },
      {
        term: 'Microsoft Purview',
        text: 'Solutions for data security, data governance and data compliance across an organization’s whole data estate. It discovers and classifies data, shows where sensitive information is kept, and helps protect it. It does not configure or restrict Azure resources; that is the work of Policy, locks and RBAC.',
      },
    ],
    examples: [
      {
        title: 'A policy, described and assigned',
        goal: 'Read a policy assignment and predict what happens to a new resource and to an existing one.',
        code: text(`Policy definition : "Allowed locations"
  Rule            : the region of a resource must be in the allowed list
  Effect          : Deny
  Parameter       : allowed list = Germany West Central, France Central

Assignment
  Scope           : subscription "Clinic Systems"
  Excluded        : resource group rg-lab

Situation
  1. Yusuf (Owner of the subscription) creates a storage
     account in rg-records in the region East US.
  2. A virtual machine in East US has existed in rg-records
     since before the assignment.
  3. Mei creates a test machine in East US in rg-lab.`),
        steps: [
          'Situation 1: the storage account would be in a region outside the allowed list, and rg-records is inside the assigned scope. The effect is Deny, so the request is refused. Being Owner makes no difference, because the policy evaluates the resource and not the person.',
          'Situation 2: the existing virtual machine is not removed or stopped. It is evaluated and shown as non-compliant in the compliance view, so someone can decide whether to move it.',
          'Situation 3: rg-lab is excluded from the assignment, so the rule does not apply there and the machine is created.',
          'An alternative that does not work: assigning a second, more generous policy to rg-lab while leaving it inside the first assignment. A denial from any assignment stands; another policy cannot overrule it. Excluding the scope is the way to make an exception.',
        ],
      },
      {
        title: 'Choosing a lock',
        goal: 'Pick the lock type and the level for two resource groups with different needs.',
        code: text(`rg-ledger   : production database and its backup vault.
              Must never be deleted by mistake.
              Administrators resize the database every quarter.

rg-archive  : closed financial year. Nothing may be
              changed or removed until the audit ends.

Decision
  rg-ledger  -> Delete lock on the resource group
  rg-archive -> ReadOnly lock on the resource group`),
        steps: [
          'For rg-ledger the risk is deletion, while changes must stay possible. A Delete lock blocks removal and nothing else, so quarterly resizing continues to work.',
          'A ReadOnly lock on rg-ledger was rejected: it would block resizing and other management operations until someone removed the lock each time.',
          'For rg-archive nothing should change at all, so ReadOnly is the right level.',
          'Both locks are placed on the resource group instead of on each resource, so that resources added later are covered through inheritance.',
          'When the audit ends, an Owner or a User Access Administrator removes the lock on rg-archive, and only then can the group be deleted.',
        ],
      },
      {
        title: 'Four requirements, four tools',
        goal: 'Match each governance requirement to the Azure feature built for it.',
        code: text(`Requirement                                         Feature
--------------------------------------------------  ----------------
Interns may look at resources but change nothing    Azure RBAC (Reader)
Every resource must carry a "department" tag        Azure Policy
The shared network must not be deleted by accident  Resource lock (Delete)
Find which file shares and databases hold           Microsoft Purview
  national identity numbers`),
        steps: [
          'The first requirement names people and what they may do. That is a permission, so it is a role assignment.',
          'The second names a property every resource must have, no matter who creates it. That is a rule about resources, so it is a policy.',
          'The third protects particular resources from one specific operation, for everyone. That is a lock.',
          'The fourth is about the content of data stores, not about Azure resources as such. Discovering and classifying sensitive data is what Purview is for.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Using Azure Policy to decide who gets access',
        text: 'The usual tool for granting or withholding permissions is a role assignment. Policy answers a different question, namely what a resource may look like. Trying to give a team access with a policy, or to enforce a tagging rule with a role, leads nowhere.',
      },
      {
        title: 'Expecting a new policy to clean up existing resources',
        text: 'Assigning a policy with the Deny effect stops new violations. Resources that already break the rule stay as they are and appear as non-compliant. Bringing them into line is a separate step.',
      },
      {
        title: 'Believing an Owner can ignore a lock',
        text: 'Locks apply to every user and role. An Owner who tries to delete a locked resource is refused like anyone else. What the Owner can do, and a Contributor cannot, is remove the lock first.',
      },
      {
        title: 'Reaching for ReadOnly when Delete is enough',
        text: 'ReadOnly sounds safer, but it blocks ordinary management operations too. On a resource group with virtual machines it can prevent them from being started or restarted. If the goal is only to prevent deletion, use a Delete lock.',
      },
      {
        title: 'Thinking a lock protects the data inside a resource',
        text: 'A lock guards the resource as Azure manages it: the storage account or the database server. It does not stop someone with access to the data from deleting files or rows inside. Protecting the content needs data-level permissions and backups.',
      },
    ],
    patterns: [
      {
        title: 'Guardrails at the top, exceptions below',
        text: 'Organizations commonly assign one initiative with their baseline rules at a management group, so every subscription inherits it, start new rules with the Audit effect, and place Delete locks on the resource groups that hold shared or production resources.',
      },
    ],
    docs: [
      doc(
        'What is Azure Policy?',
        'https://learn.microsoft.com/en-us/azure/governance/policy/overview',
      ),
      doc(
        'Azure Policy effects',
        'https://learn.microsoft.com/en-us/azure/governance/policy/concepts/effect-basics',
      ),
      doc(
        'Lock your Azure resources to protect your infrastructure',
        'https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/lock-resources',
      ),
      doc('Learn about Microsoft Purview', 'https://learn.microsoft.com/en-us/purview/purview'),
    ],
  },
];
