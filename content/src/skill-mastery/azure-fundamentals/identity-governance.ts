import type { QuestionSource } from '@pracstack/content-model';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Azure Fundamentals, identity and governance: directory services, sign-in
 * methods, external identities, Conditional Access and Azure RBAC; Zero Trust,
 * defense in depth and Microsoft Defender for Cloud; Microsoft Purview, Azure
 * Policy and resource locks. Recognition and "choose the feature" items at the
 * level of AZ-900; nothing is configured or troubleshot.
 */

const identityAccess: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-identity-access-entra-id',
    1,
    'Think about which question the service answers: who someone is, what they may do, or how a resource may be set up.',
    [
      {
        key: 'what-is',
        question: 'Which statement describes what Microsoft Entra ID is and does?',
        correct: 'A cloud-based identity and access management service that signs users in',
        wrong: [
          'A managed domain with domain controllers for older applications in Azure',
          'A service that checks whether resource settings follow company rules',
          'A set of roles that decides what a signed-in user may do with resources',
        ],
        why: 'Microsoft Entra ID is the cloud directory and identity service behind Azure and Microsoft 365: it stores users and groups and authenticates sign-ins. The managed domain is Microsoft Entra Domain Services, checking resource settings is Azure Policy, and roles that govern actions on resources are Azure RBAC.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-identity-access-domain-services',
    2,
    'Ask which protocols the application speaks, and who would have to run the servers that understand them.',
    [
      {
        key: 'legacy-ldap',
        question:
          'A company moves an older application to Azure virtual machines. The application authenticates users with LDAP and Kerberos and cannot be rewritten. The team does not want to run or patch domain controllers. Which service fits?',
        correct: 'Microsoft Entra Domain Services',
        wrong: [
          'Microsoft Entra ID without any addition',
          'Microsoft Entra External ID',
          'Microsoft Entra Conditional Access',
        ],
        why: 'Microsoft Entra Domain Services provides a managed domain with LDAP, Kerberos and NTLM, domain join and group policy, and Microsoft operates the domain controllers. Microsoft Entra ID by itself uses web sign-in protocols, not LDAP or Kerberos. External ID is for people outside the organization, and Conditional Access sets sign-in conditions.',
      },
      {
        key: 'sync-path',
        difficulty: 4,
        question:
          'A company synchronizes its on-premises Active Directory with Microsoft Entra ID and then creates a Microsoft Entra Domain Services managed domain for an older application. An administrator creates a new account directly inside the managed domain. Which statement is accurate?',
        correct:
          'Accounts flow from Microsoft Entra ID into the managed domain; the new account is not copied back',
        wrong: [
          'Accounts flow in both directions, so the new account also appears in Microsoft Entra ID',
          'The managed domain reads its accounts straight from the on-premises domain controllers',
          'The managed domain has unrelated accounts, so staff need a second password there',
        ],
        why: 'A managed domain is filled by a one-way synchronization from Microsoft Entra ID. On-premises accounts reach it in two hops: first to Microsoft Entra ID, then onward to the managed domain. Objects created inside the managed domain stay there. Staff sign in with their existing credentials, so no second password is involved.',
        hint: 'Follow the direction of synchronization hop by hop: where do accounts start, and where can they not go?',
      },
    ],
  ),
  ...selectFamily(
    'azf-identity-access-domain-services-features',
    2,
    'Separate the classic directory features that servers and older applications expect from the features of a cloud identity service.',
    [
      {
        key: 'managed-domain',
        question:
          'Which capabilities does Microsoft Entra Domain Services provide to virtual machines in Azure?',
        right: [
          'Joining the machines to a domain',
          'Applying group policy to the machines',
          'Authenticating with Kerberos or NTLM',
        ],
        wrong: [
          'Inviting partners as guest users',
          'Assigning the Contributor role at a scope',
          'Requiring a compliant device at sign-in',
        ],
        why: 'A managed domain offers domain join, group policy, LDAP and Kerberos or NTLM authentication without domain controllers to maintain. Guest invitations belong to Microsoft Entra External ID, role assignments to Azure RBAC, and device requirements at sign-in to Conditional Access; none of them is a domain service.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-identity-access-authn-authz',
    1,
    'One step proves who someone is; a later step decides what that person may do.',
    [
      {
        key: 'sign-in-step',
        question:
          'A user types a user name and approves a prompt on a phone, and the system confirms who the user is. What is this step called?',
        correct: 'Authentication',
        wrong: ['Authorization', 'Synchronization', 'Auditing'],
        why: 'Authentication is proving an identity, here with a user name and an approval on a phone. Authorization happens afterwards and decides what the proven identity may do. Synchronization copies accounts between directories, and auditing records what happened; neither confirms who the user is.',
      },
    ],
  ),
  ...selectFamily(
    'azf-identity-access-authz-decisions',
    2,
    'For each item ask: is something being proven about who the user is, or is a known user being given or refused an action?',
    [
      {
        key: 'classify',
        question: 'Which of these are examples of authorization rather than authentication?',
        right: [
          'Allowing a signed-in user to delete a virtual machine',
          'Limiting a signed-in user to viewing one resource group',
        ],
        wrong: [
          'Matching a fingerprint when a user unlocks a laptop',
          'Confirming a one-time code from an authenticator app',
          'Comparing a typed password with the directory',
        ],
        why: 'Authorization decides what an already identified user may do, such as deleting a machine or only viewing a resource group. Matching a fingerprint, confirming a one-time code and comparing a password all establish who the user is, which is authentication.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-identity-access-sso',
    3,
    'With one sign-in in front of many applications, consider what that one sign-in is now worth to an attacker.',
    [
      {
        key: 'initial-sign-in',
        question:
          'A company enables single sign-on for 40 applications. A security reviewer raises one concern about the change. Which concern is valid, and what addresses it?',
        correct: 'One stolen sign-in now opens every application, so protect it with MFA',
        wrong: [
          'Each application now keeps its own password, so require longer passwords',
          'Users are no longer authenticated at all, so assign narrower roles',
          'Guests can now sign in without an invitation, so turn off guest access',
        ],
        why: 'Single sign-on is only as strong as the first sign-in, because every application relies on it. Strengthening that sign-in with multifactor or passwordless authentication answers the concern. SSO reduces the number of passwords instead of adding one per application, users are still authenticated, and SSO has nothing to do with inviting guests.',
      },
    ],
  ),
  ...selectFamily(
    'azf-identity-access-mfa-factors',
    3,
    'Sort each proof into a category: something you know, something you have, something you are. Count the categories, not the proofs.',
    [
      {
        key: 'valid-pairs',
        question: 'Which sign-in combinations count as multifactor authentication?',
        right: [
          'A password and a number-matching prompt in a phone app',
          'A password and a fingerprint scan',
        ],
        wrong: [
          'A password and the answer to a security question',
          'A password and a second, longer password',
          'A PIN and a memorized recovery phrase',
        ],
        why: 'Multifactor authentication needs proofs from different categories. A password with a phone prompt combines knowing and having; a password with a fingerprint combines knowing and being. A security question, a second password and a memorized phrase are all things the user knows, so each of those pairs is still a single factor.',
      },
    ],
  ),
  ...selectFamily(
    'azf-identity-access-passwordless-options',
    2,
    'A passwordless method replaces the password with a device the user holds plus a biometric or PIN.',
    [
      {
        key: 'options',
        question: 'Which sign-in methods does Microsoft Entra ID offer as passwordless options?',
        right: [
          'Windows Hello for Business',
          'The Microsoft Authenticator app',
          'FIDO2 security keys',
        ],
        wrong: [
          'A text message code after the password',
          'Security questions at sign-in',
          'A shared account for the whole team',
        ],
        why: 'Windows Hello for Business, the Microsoft Authenticator app and FIDO2 security keys all let a user sign in with a trusted device plus a biometric or PIN and no password. A text message code is a second factor added to a password, security questions are knowledge like a password, and a shared account is not a sign-in method at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-identity-access-passwordless',
    3,
    'Check each method against what the users actually have with them: their own PC, a phone, or something they can carry.',
    [
      {
        key: 'vs-mfa',
        question:
          'How does passwordless authentication differ from adding multifactor authentication to a password?',
        correct: 'It removes the password, relying on a device plus a biometric or PIN',
        wrong: [
          'It keeps the password and adds a code sent by text message',
          'It removes every check for users on the office network',
          'It replaces the password with a set of security questions',
        ],
        why: 'Multifactor authentication keeps the password and adds another proof. Passwordless sign-in drops the password entirely, so there is nothing to phish or reuse, and uses a registered device together with a fingerprint, face or PIN. It does not remove checks, and security questions are just another secret to know.',
        hint: 'One approach adds something to the password. What does the other do with the password itself?',
      },
      {
        key: 'shared-floor',
        difficulty: 4,
        question:
          'Nurses at a clinic share workstations on each ward and move between them all day. Personal phones are not allowed on the wards. The clinic wants sign-in without passwords. Which method fits these constraints?',
        correct: 'A FIDO2 security key that each nurse carries',
        wrong: [
          'Windows Hello for Business on a PC assigned to each nurse',
          'The Microsoft Authenticator app on the phone of each nurse',
          'A password combined with a code sent by text message',
        ],
        why: 'A FIDO2 security key is a small hardware device that travels with the person and works on any shared workstation. Windows Hello for Business ties the credential to one PC, which the nurses do not have. Authenticator needs a phone, which is not allowed. A password with a text code is neither passwordless nor possible without a phone.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-identity-access-external-id',
    3,
    'Ask who the outside users are (a few known partners, or the general public) and where their accounts should live.',
    [
      {
        key: 'partner-guests',
        difficulty: 2,
        question:
          'An architecture firm wants eight engineers from a partner company to open a shared project site. The engineers should sign in with the work accounts they already have. Which feature fits?',
        correct: 'B2B collaboration in Microsoft Entra External ID',
        wrong: [
          'A managed domain in Microsoft Entra Domain Services',
          'Synchronization with Microsoft Entra Connect',
          'A Conditional Access policy for the project site',
        ],
        why: 'B2B collaboration invites people from another organization as guest users, who sign in with their existing accounts. Domain Services serves older applications that need a domain, Microsoft Entra Connect synchronizes a company’s own on-premises directory, and Conditional Access sets conditions for sign-ins but does not bring outside users in.',
      },
      {
        key: 'consumer-app',
        question:
          'A retailer builds a loyalty app for the public. Shoppers must be able to sign up themselves, including with a social account, on sign-in pages that show the retailer’s branding, and their accounts must be kept apart from the employee directory. What fits?',
        correct: 'Microsoft Entra External ID in a separate external tenant',
        wrong: [
          'B2B collaboration guests in the workforce tenant',
          'Microsoft Entra Domain Services with a managed domain',
          'Employee accounts synchronized by Microsoft Entra Connect',
        ],
        why: 'For customer-facing apps, External ID uses an external tenant that holds customer accounts separately from staff, with self-service sign-up, social sign-in and custom branding. B2B guests would land in the employee directory, which the retailer wants to avoid. Domain Services and Microsoft Entra Connect deal with domains and on-premises directories, not with customers.',
      },
      {
        key: 'who-verifies',
        difficulty: 4,
        question:
          'A consultant from another company is invited as a B2B collaboration guest and is given access to one application. At sign-in, which organization does what?',
        correct:
          'The consultant’s home organization verifies the credentials; the inviting one decides access',
        wrong: [
          'The inviting organization verifies the credentials; the home one decides access',
          'The inviting organization issues a new password and also decides access',
          'The consultant’s home organization verifies the credentials and also decides access',
        ],
        why: 'A guest keeps authenticating with the home organization or identity provider, so the inviting organization has no password to store or reset. The guest is represented by a user object in the inviting directory, and that organization authorizes what the guest may open. Authentication and authorization are split between the two.',
        hint: 'Split the sign-in into its two halves, proving identity and granting access, and assign each half to an organization.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-identity-access-conditional-access',
    3,
    'Read the requirement as an if-then rule about a sign-in: under which circumstances, and with what outcome?',
    [
      {
        key: 'offsite-mfa',
        difficulty: 2,
        question:
          'A company wants staff to sign in as usual from the office, but to pass multifactor authentication when they open the finance application from anywhere else. Which feature is designed for this?',
        correct: 'Microsoft Entra Conditional Access',
        wrong: [
          'Azure role-based access control',
          'Microsoft Entra Domain Services',
          'Single sign-on',
        ],
        why: 'Conditional Access evaluates signals such as location and application at sign-in and then decides, for example granting access only after MFA. Azure RBAC decides what a user may do with Azure resources, Domain Services provides a managed domain, and single sign-on reduces the number of sign-ins without setting conditions on them.',
      },
      {
        key: 'noncompliant-device',
        question:
          'A Conditional Access policy blocks members of the administrators group when their device is not compliant. An administrator enters the correct password, passes multifactor authentication, and is using a personal laptop that is not compliant. What is the outcome?',
        correct: 'Blocked: the device condition matches, whatever credentials are given',
        wrong: [
          'Allowed: multifactor authentication satisfies every Conditional Access policy',
          'Allowed: administrators are exempt from Conditional Access policies',
          'Allowed, but with the Reader role in place of the usual role',
        ],
        why: 'The policy’s conditions are the group and the device state, and both match, so the decision to block applies even though the credentials are valid. MFA is one possible requirement, not a pass for all policies. Administrators are common targets of such policies, and Conditional Access never changes role assignments.',
      },
    ],
  ),
  ...selectFamily(
    'azf-identity-access-conditional-access-signals',
    3,
    'Signals describe the circumstances of a sign-in: who, from where, on what. Properties of Azure resources are not part of a sign-in.',
    [
      {
        key: 'signals',
        question:
          'Which of these can a Conditional Access policy use as signals when a user signs in?',
        right: [
          'The group the user belongs to',
          'The location the sign-in comes from',
          'The device the user signs in with',
        ],
        wrong: [
          'The Azure region of the subscription',
          'The tags on a resource group',
          'The monthly cost of the subscription',
        ],
        why: 'Conditional Access reads signals about the sign-in itself, including the user or group, the IP location, the device, the application and detected risk. The region of a subscription, tags and cost are properties of Azure resources and billing; they play no part in deciding whether a sign-in may proceed.',
      },
    ],
  ),
  ...selectFamily(
    'azf-identity-access-two-controls',
    5,
    'Split the requirements into those about permissions on resources and those about the circumstances of a sign-in, then find one measure for each kind.',
    [
      {
        key: 'database-admins',
        question:
          'A company has three requirements for its database administrators. They must be able to manage the resources in `rg-sql` and nothing else. They must not be able to grant access to other people. Their sign-ins to Azure management must be refused from devices the company does not manage. Which two measures together meet all three?',
        right: [
          'Assign the Contributor role at the `rg-sql` resource group scope',
          'Create a Conditional Access policy that requires a compliant device',
        ],
        wrong: [
          'Assign the Owner role at the `rg-sql` resource group scope',
          'Assign the Contributor role at the subscription scope',
          'Require multifactor authentication for the administrators',
          'Create a Conditional Access policy that grants the Contributor role',
        ],
        why: 'Contributor at `rg-sql` allows managing that resource group only and does not include granting access; Owner would add that, and the subscription scope is too broad. The device requirement concerns the sign-in, so it needs Conditional Access with a compliant-device condition. MFA proves the person, not the device, and Conditional Access cannot assign roles.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-identity-access-rbac-parts',
    1,
    'A role assignment answers three questions at once: who, what, and where.',
    [
      {
        key: 'three-elements',
        question: 'An Azure role assignment combines three things. Which list names them?',
        correct: 'A security principal, a role definition and a scope',
        wrong: [
          'A user name, a password and a second factor',
          'A policy definition, an initiative and an effect',
          'A tenant, a subscription and a region',
        ],
        why: 'A role assignment attaches a role definition (the permissions) to a security principal (a user, group or application identity) at a scope (the resources it covers). A user name, password and second factor are authentication. Definitions, initiatives and effects belong to Azure Policy, and a region is not part of access control.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-identity-access-rbac-builtin',
    3,
    'Compare the roles on two points: may the person change resources, and may the person give access to others?',
    [
      {
        key: 'auditor',
        difficulty: 2,
        question:
          'An external auditor must be able to look at every resource in a subscription and must not be able to change anything. Which built-in role fits?',
        correct: 'Reader',
        wrong: ['Contributor', 'Owner', 'User Access Administrator'],
        why: 'Reader allows viewing resources and nothing more. Contributor and Owner can both create, change and delete resources, which the auditor must not do. User Access Administrator manages who has access, which is also more than an auditor who only looks should be able to do.',
      },
      {
        key: 'no-access-granting',
        question:
          'A lead developer must create, change and delete any resource in a resource group, but must not be able to give other people access to it. Which built-in role fits?',
        correct: 'Contributor',
        wrong: ['Owner', 'Reader', 'User Access Administrator'],
        why: 'Contributor grants full management of resources without the ability to assign roles. Owner includes everything Contributor has plus granting access, which is exactly what must be withheld. Reader cannot change anything, and User Access Administrator manages access without managing the resources themselves.',
      },
    ],
  ),
  ...selectFamily(
    'azf-identity-access-rbac-contributor',
    3,
    'Check each action twice: is it inside the scope of the assignment, and is it resource management or access management?',
    [
      {
        key: 'actions',
        question:
          'Farid has the Contributor role on the resource group `rg-events` and no other assignment. Which actions can he perform?',
        right: [
          'Create a storage account in `rg-events`',
          'Delete a virtual machine in `rg-events`',
        ],
        wrong: [
          'Give a colleague the Reader role on `rg-events`',
          'Create a web app in another resource group',
          'Make himself Owner of `rg-events`',
        ],
        why: 'Contributor lets Farid create and delete resources within the scope of the assignment, which is `rg-events`. Assigning roles, whether Reader to a colleague or Owner to himself, is access management and requires Owner or User Access Administrator. Another resource group is outside the scope, so he has no permissions there.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-identity-access-rbac-scope',
    3,
    'Pick the level that covers everything the people need, present and future, and nothing beyond it.',
    [
      {
        key: 'team-resource-group',
        question:
          'A team of five looks after every resource of one product, all in the resource group `rg-catalog`, including resources that will be added later. The subscription also holds other products. Following least privilege with a single assignment, where should the team’s Contributor role be assigned?',
        correct: 'At the resource group `rg-catalog`',
        wrong: [
          'At the subscription that contains `rg-catalog`',
          'At the management group above the subscription',
          'At one existing resource in `rg-catalog`',
        ],
        why: 'An assignment at the resource group is inherited by all its resources, including future ones, and reaches nothing else. The subscription and the management group would also cover the other products, which is more than the team needs. A single resource would leave out the rest of the product and anything added later.',
      },
      {
        key: 'narrow-reader',
        difficulty: 4,
        question:
          'A contractor has Contributor on a subscription. To protect the resource group `rg-core`, a manager additionally assigns the contractor Reader on `rg-core`. What is the effect?',
        correct: 'None: the contractor can still change resources in `rg-core`',
        wrong: [
          'The contractor can now only view the resources in `rg-core`',
          'The contractor loses all access to `rg-core`, as the roles conflict',
          'The contractor can view `rg-core` and change nothing anywhere else',
        ],
        why: 'Role assignments add up, and the Contributor assignment on the subscription is inherited by `rg-core`. Adding Reader grants nothing new and removes nothing, so the contractor keeps full management there. To restrict the contractor, the manager would have to replace the subscription-wide assignment with narrower ones.',
        hint: 'Work out which assignments reach the resource group, then combine them. Does any role take permissions away?',
      },
      {
        key: 'all-subscriptions',
        difficulty: 5,
        question:
          'A holding company has 14 subscriptions under one management group, `mg-holding`, and adds new ones every quarter. Its internal audit group must be able to view the resources in every subscription, including future ones, must not change anything, and the access should be set up once. Which assignment meets all of this?',
        correct: 'Reader for the audit group at `mg-holding`',
        wrong: [
          'Reader for the audit group at each of the 14 subscriptions',
          'Contributor for the audit group at `mg-holding`',
          'A read-only Microsoft Entra directory role for the audit group',
        ],
        why: 'Reader at the management group is inherited by every subscription beneath it, including ones added later, and allows viewing only. Fourteen separate assignments would miss new subscriptions and are not a single setup. Contributor would allow changes. A Microsoft Entra role covers the directory and by default grants no access to Azure resources.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-identity-access-role-systems',
    4,
    'There are two sets of roles: one for the directory (users, groups, passwords) and one for Azure resources. Decide which set the task belongs to.',
    [
      {
        key: 'founder',
        question:
          'Marta signed up for her startup’s Microsoft Entra tenant and is its Global Administrator. A colleague later created an Azure subscription and is its only Owner. Marta has no Azure role assignment. She opens the Azure portal to resize a virtual machine in that subscription. What happens, and why?',
        correct: 'She cannot: Microsoft Entra roles give no access to Azure resources by default',
        wrong: [
          'She can: Global Administrator includes Owner on every subscription',
          'She can: Global Administrator includes Contributor on every subscription',
          'She cannot: only the creator of a subscription may ever manage it',
        ],
        why: 'Microsoft Entra roles manage the directory, and Azure roles manage Azure resources; by default neither set reaches into the other. Without an Azure role assignment at a scope that covers the virtual machine, Marta cannot resize it. Other people can manage a subscription as soon as an Owner assigns them a role.',
      },
      {
        key: 'help-desk',
        difficulty: 5,
        question:
          'A help desk team must reset passwords and create user accounts for employees. The team must not be able to change any Azure resource, and it should receive no more than the task needs. Which role should it receive?',
        correct: 'The Microsoft Entra role User Administrator',
        wrong: [
          'The Microsoft Entra role Global Administrator',
          'The Azure role User Access Administrator',
          'The Azure role Owner',
        ],
        why: 'Managing users and passwords is directory work, so it calls for a Microsoft Entra role, and User Administrator covers it. Global Administrator would also work but gives control of the whole directory, far beyond the task. User Access Administrator sounds similar but is an Azure role for granting access to Azure resources, and Owner manages resources too.',
      },
    ],
  ),
  ...selectFamily(
    'azf-identity-access-rbac-rules',
    4,
    'Test each statement against the two basic rules: assignments flow down to child scopes, and permissions from several assignments combine.',
    [
      {
        key: 'true-statements',
        question: 'Which statements about Azure RBAC are accurate?',
        right: [
          'Permissions from several role assignments add together',
          'A role assigned to a group applies to the members of the group',
        ],
        wrong: [
          'A role on a resource group also applies to its parent subscription',
          'A narrower Reader assignment cancels a broader Contributor one',
          'Access exists by default until a role assignment removes it',
        ],
        why: 'Azure RBAC is additive, and a role given to a group reaches every member. Inheritance runs downward from parent to child, never up to the subscription. A narrow assignment cannot cancel a broader one, since nothing is subtracted. And the model only allows: without an assignment there is no access to begin with.',
      },
    ],
  ),
];

const securityModel: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-security-model-zero-trust-idea',
    1,
    'Consider what the model says about a request that arrives from inside the company network.',
    [
      {
        key: 'core-idea',
        question: 'Which idea is at the heart of the Zero Trust security model?',
        correct: 'No request is trusted because of its network location; each one is verified',
        wrong: [
          'Requests from inside the company network are trusted; outside ones are verified',
          'A single strong firewall at the network edge keeps every attacker out',
          'Users are verified once a year and trusted until the next review',
        ],
        why: 'Zero Trust removes automatic trust: every request is authenticated and authorized as though it came from an uncontrolled network. Trusting the inside of the network is the older perimeter model that Zero Trust replaces, a single firewall is one layer and not a model, and a yearly check leaves a year of unverified access.',
      },
    ],
  ),
  ...selectFamily(
    'azf-security-model-zero-trust-principles',
    1,
    'Each principle removes one kind of automatic trust: in a request, in a permission, or in the safety of the environment.',
    [
      {
        key: 'three',
        question: 'Which are guiding principles of the Zero Trust model?',
        right: ['Verify explicitly', 'Use least privilege access', 'Assume breach'],
        wrong: ['Trust the internal network', 'Rely on the perimeter', 'Grant standing access'],
        why: 'The three principles are verify explicitly, use least privilege access and assume breach. Trusting the internal network and relying on the perimeter describe the older model that Zero Trust rejects, and standing access, meaning permanent broad permissions, is the opposite of least privilege.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-verify-explicitly',
    3,
    'Look at what the decision is based on: evidence gathered for this request, or an assumption made in advance.',
    [
      {
        key: 'which-principle',
        difficulty: 2,
        question:
          'A company checks the identity of the user, the health of the device and the sign-in location on every request before it allows access. Which Zero Trust principle is this?',
        correct: 'Verify explicitly',
        wrong: ['Assume breach', 'Use least privilege access', 'Shared responsibility'],
        why: 'Verify explicitly means authenticating and authorizing each request from all available evidence, such as identity, device and location. Assume breach is about limiting and detecting damage, least privilege is about how much access is granted, and shared responsibility describes the split of duties with a cloud provider, not a Zero Trust principle.',
      },
      {
        key: 'office-network',
        question:
          'An employee at a desk in the head office, connected to the internal network, opens the payroll application. How does a Zero Trust approach treat this request?',
        correct: 'It authenticates and authorizes the request like one from any other network',
        wrong: [
          'It allows the request, since the internal network is already trusted',
          'It refuses the request, since payroll data may never be opened',
          'It allows the request once, then trusts that desk for the rest of the year',
        ],
        why: 'Under Zero Trust the network a request comes from earns no trust, so the request is checked on identity, device and other signals like any other. Allowing it because of the internal network is the perimeter model. Zero Trust does not refuse legitimate work, and it does not turn one check into lasting trust.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-least-privilege',
    3,
    'Measure the access on three axes: how much, how widely, and for how long.',
    [
      {
        key: 'just-in-time',
        question:
          'An engineer receives administrator rights on a production database only after requesting them, and the rights expire after two hours. Which Zero Trust principle does this arrangement apply?',
        correct: 'Use least privilege access',
        wrong: ['Verify explicitly', 'Assume breach', 'Defense in depth'],
        why: 'Granting rights only when needed and for a limited time is just-in-time access, a form of least privilege. Verify explicitly concerns the evidence used for each access decision, assume breach concerns containing and detecting intruders, and defense in depth is a separate strategy of layered protection, not one of the three principles.',
      },
      {
        key: 'standing-owner',
        difficulty: 4,
        question:
          'Every developer at a software company holds the Owner role on the production subscription permanently, in case something breaks at night. Which change best applies the Zero Trust principle that this setup ignores?',
        correct:
          'Grant narrower roles at the needed scope, with elevated access only for a limited time',
        wrong: [
          'Keep the Owner roles but require a longer password for each developer',
          'Keep the Owner roles but allow sign-in only from the office network',
          'Keep the Owner roles but move production to a region nearer the developers',
        ],
        why: 'Permanent Owner for everyone ignores least privilege, which calls for just-enough access (a narrower role and scope) and just-in-time access (elevation for a limited period). Longer passwords strengthen sign-in but leave the excess permissions. Tying access to the office network is location-based trust, and a region has nothing to do with privilege.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-assume-breach',
    3,
    'These measures do not keep an attacker out. Ask what they achieve once an attacker is already in.',
    [
      {
        key: 'segmentation',
        question:
          'A company splits its network into isolated segments, encrypts traffic between its services and analyzes activity logs for signs of intruders. Which Zero Trust principle drives these measures?',
        correct: 'Assume breach',
        wrong: ['Verify explicitly', 'Use least privilege access', 'Trust the internal network'],
        why: 'Assume breach means planning as if an attacker is already inside: segments limit how far the attacker can move, encryption protects what is reached, and analytics reveal the intrusion. Verify explicitly and least privilege concern how access is decided and sized. Trusting the internal network is the assumption Zero Trust abandons.',
      },
    ],
  ),
  ...selectFamily(
    'azf-security-model-assume-breach-practices',
    4,
    'Sort each measure by its purpose: proving a request is legitimate, limiting what an identity may do, or containing and noticing an intruder.',
    [
      {
        key: 'sort-measures',
        question:
          'A security team sorts its planned measures by Zero Trust principle. Which measures put "assume breach" into practice?',
        right: [
          'Isolating the database in its own network segment',
          'Analyzing logs to detect unusual activity',
        ],
        wrong: [
          'Asking for a second factor at every sign-in',
          'Limiting administrator roles to two hours',
          'Skipping checks for devices in the office',
        ],
        why: 'Segmentation limits the damage an intruder can do, and log analysis makes an intrusion visible; both assume that a breach will happen. A second factor at sign-in is verifying explicitly, and time-limited administrator roles are least privilege. Skipping checks for office devices is location-based trust, which contradicts all three principles.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-zero-trust-vs-perimeter',
    4,
    'Find the assumption that let the attacker move freely, and choose the change that removes the assumption instead of reinforcing the wall.',
    [
      {
        key: 'vpn-trust',
        question:
          'A company treats every device connected through its VPN as trusted. An attacker steals the VPN password of one employee and browses internal file shares for a week. Which change moves the company toward Zero Trust?',
        correct:
          'Evaluate identity, device and risk on each request, whatever network it comes from',
        wrong: [
          'Add a second firewall in front of the VPN and keep trusting connected devices',
          'Require VPN passwords of 20 characters and keep trusting connected devices',
          'Move the file shares to another subnet that connected devices can still reach',
        ],
        why: 'The weakness is trust based on being connected. Zero Trust replaces it with a check of each request on identity, device state and risk, which a stolen password alone would not pass. A second firewall and longer passwords strengthen the gate but keep the trust behind it, and a subnet that everyone can reach changes nothing.',
      },
      {
        key: 'consultant-plan',
        difficulty: 5,
        question:
          'A consultant needs three days to tune one database in Azure. The company wants the arrangement to follow all three Zero Trust principles. Which plan does?',
        correct:
          'A personal account with MFA; a role on that database only, expiring after three days; activity logged',
        wrong: [
          'A personal account with MFA; Contributor on the whole subscription, expiring after three days; activity logged',
          'A personal account with MFA; a role on that database only, kept for future visits; activity logged',
          'A shared administrator account; a role on that database only, expiring after three days; nothing logged',
        ],
        why: 'The correct plan verifies the individual with MFA, limits access to one database for three days, and logs activity so misuse would be noticed. Contributor on the subscription is more than just-enough access. Keeping the role afterwards is not just-in-time. A shared account cannot be tied to a person, and without logging a breach would go unseen.',
        hint: 'Check every plan against each principle in turn: is the person verified, is the access minimal in reach and in time, and would misuse be noticed?',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-defense-in-depth-purpose',
    1,
    'Think about what happens when one protective measure fails.',
    [
      {
        key: 'purpose',
        question: 'What is the purpose of a defense-in-depth strategy?',
        correct: 'To place several layers of protection so that no single layer is relied on',
        wrong: [
          'To concentrate all protection in one very strong layer at the network edge',
          'To hand every security task to the cloud provider under a contract',
          'To give each user the same broad access so that the rules stay simple',
        ],
        why: 'Defense in depth surrounds data with several layers, so that an attacker who breaks one meets the next and is slowed down while defenders are warned. One strong outer layer is exactly the single point of reliance it avoids. Security duties are shared with a provider, not handed over, and broad access for everyone weakens every layer.',
      },
      {
        key: 'center',
        difficulty: 2,
        question:
          'In the defense-in-depth model, the layers are drawn as rings. What is at the center, protected by all the others?',
        correct: 'Data',
        wrong: ['Compute', 'Perimeter', 'Physical security'],
        why: 'Data sits at the center because it is almost always what an attacker wants, and every other layer exists to protect it. Physical security is the outermost layer, the perimeter is the edge of the network, and compute, meaning the virtual machines and hosts, lies between the network and the application.',
        hint: 'Ask what an attacker is ultimately trying to reach.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-layer-order',
    2,
    'Walk inward the way an attacker would: the building, the sign-in, the network edge, the inside of the network, the machine, the software, and finally the target.',
    [
      {
        key: 'outside-in',
        question:
          'Which list gives the defense-in-depth layers in order from the outermost to the innermost?',
        correct:
          'Physical security, identity and access, perimeter, network, compute, application, data',
        wrong: [
          'Perimeter, network, physical security, identity and access, compute, application, data',
          'Physical security, perimeter, network, identity and access, application, compute, data',
          'Data, application, compute, network, perimeter, identity and access, physical security',
        ],
        why: 'From the outside in, the layers are physical security, identity and access, perimeter, network, compute, application and data. The second list starts at the network edge instead of the building, the third swaps compute and application and misplaces identity, and the last list is the correct order reversed, starting from the center.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-place-control',
    3,
    'Ask what the control protects: a building, an identity, the network edge, traffic between resources, a host, the software, or the data.',
    [
      {
        key: 'mfa-logging',
        difficulty: 2,
        question:
          'A company requires multifactor authentication and logs every sign-in to its Azure environment. Which defense-in-depth layer do these controls belong to?',
        correct: 'Identity and access',
        wrong: ['Perimeter', 'Application', 'Compute'],
        why: 'Making sure identities are genuine and recording sign-ins are identity and access controls. The perimeter layer deals with attacks arriving at the network edge, the application layer with flaws in software, and the compute layer with the security of virtual machines and other hosts.',
      },
      {
        key: 'patching',
        question:
          'A team installs security updates on its virtual machines every week and runs protection against malicious software on them. Which defense-in-depth layer does this work strengthen?',
        correct: 'Compute',
        wrong: ['Application', 'Network', 'Data'],
        why: 'Keeping hosts patched and protected against malicious software is the compute layer. The application layer concerns the security of the software a team writes, the network layer concerns which resources may communicate, and the data layer concerns access to and encryption of the data itself.',
      },
      {
        key: 'provider-layer',
        question:
          'A company runs all of its systems on Azure virtual machines and managed databases. For which defense-in-depth layer does Microsoft carry out the controls, with nothing for the company to configure?',
        correct: 'Physical security',
        wrong: ['Identity and access', 'Network', 'Data'],
        why: 'Customers never enter Azure datacenters, so guarding the buildings and hardware is done entirely by Microsoft. Identities, network rules and the protection of data are all things the company sets up and manages in its own subscriptions, even when the underlying service is managed.',
        hint: 'Which layer can a customer not reach at all?',
      },
    ],
  ),
  ...selectFamily(
    'azf-security-model-layer-controls',
    3,
    'Distinguish the edge that faces the internet from the traffic between resources inside, and both from controls on identities, hosts and data.',
    [
      {
        key: 'perimeter',
        difficulty: 2,
        question: 'Which controls belong to the perimeter layer of defense in depth?',
        right: ['Protection against DDoS attacks', 'Firewalls at the edge of the network'],
        wrong: [
          'Encryption of stored database files',
          'Multifactor authentication at sign-in',
          'Security updates for virtual machines',
        ],
        why: 'The perimeter is the boundary with the internet, where DDoS protection filters floods of traffic and edge firewalls detect attacks on the network. Encrypting stored files is a data control, MFA is an identity and access control, and security updates for virtual machines are a compute control.',
      },
      {
        key: 'network',
        question: 'Which practices belong to the network layer of defense in depth?',
        right: [
          'Denying traffic between resources by default',
          'Limiting which subnets may reach the database',
        ],
        wrong: [
          'Filtering a flood of internet traffic at the edge',
          'Reviewing application code for security flaws',
          'Guarding the entrances of the datacenter',
        ],
        why: 'The network layer limits communication between resources to what is required, through deny-by-default rules and segmentation. Filtering a flood from the internet happens at the perimeter, code review is an application control, and guarding entrances is physical security.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-layer-gap',
    4,
    'List the layers the scenario says are covered, then follow the attacker step by step to the first layer that offered no resistance.',
    [
      {
        key: 'leaked-admin',
        question:
          'A web shop runs on Azure. DDoS protection is on, subnets deny traffic by default, virtual machines are patched and the database is encrypted. A tester signs in to the Azure portal with a leaked administrator password, without any further check, and exports the database. Which layer lacked the control that would have stopped the tester at the first step?',
        correct: 'Identity and access',
        wrong: ['Perimeter', 'Compute', 'Network'],
        why: 'The tester got in with a password alone; a second factor at sign-in, an identity and access control, would have stopped the first step. The perimeter, network and compute layers had their controls, but none of them inspects whether the person behind a valid password is genuine.',
      },
    ],
  ),
  ...selectFamily(
    'azf-security-model-layer-investment',
    5,
    'Rule out the layers the scenario says held, then match the two things that went wrong to the layers responsible for them.',
    [
      {
        key: 'injection',
        question:
          'An attacker sends crafted input to the web application of a company, exploits a flaw in code the company wrote, and reads customer records that were stored unencrypted. The operating systems were fully patched, network rules were strict and no flood of traffic was involved. The company can fund improvements in two layers. Which two address what went wrong?',
        right: ['Application', 'Data'],
        wrong: ['Compute', 'Perimeter', 'Network', 'Physical security'],
        why: 'The flaw was in the company’s own code, which is the application layer, and the records were readable once reached, which is the data layer. The compute layer held, since the systems were patched; the network rules and the perimeter were not the weak point; and physical security in Azure is Microsoft’s part and played no role.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-defender-purpose',
    2,
    'Look for the service that both measures how safely resources are set up and warns about attacks.',
    [
      {
        key: 'what-is',
        question:
          'A security team wants one Azure service that assesses the configuration of its resources against security best practices and raises alerts when a workload is attacked. Which service is that?',
        correct: 'Microsoft Defender for Cloud',
        wrong: ['Azure Policy', 'Microsoft Purview', 'Microsoft Entra ID'],
        why: 'Defender for Cloud combines security posture management, which assesses configuration and recommends improvements, with threat protection that raises security alerts. Azure Policy enforces configuration rules but does not detect attacks, Purview governs and protects data, and Microsoft Entra ID is the identity service.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-secure-score',
    2,
    'The score is calculated from the state of the resources. Ask what would change that state.',
    [
      {
        key: 'meaning',
        question: 'What does the secure score in Microsoft Defender for Cloud tell a team?',
        correct: 'How well its resources follow security recommendations; higher means less risk',
        wrong: [
          'How many attacks were blocked this month; higher means more were stopped',
          'How much the security services cost; higher means a larger monthly bill',
          'How many users passed MFA this month; higher means more sign-ins',
        ],
        why: 'The secure score condenses the security posture of the assessed resources into one figure, and a higher score means a lower level of identified risk. It does not count blocked attacks or sign-ins, and it has nothing to do with what the services cost.',
        hint: 'Posture means the overall state of the defenses. What would a single number about that state express?',
      },
      {
        key: 'raise-it',
        difficulty: 3,
        question:
          'The secure score of a company in Defender for Cloud has stayed low for months. What raises it?',
        correct: 'Carrying out the security recommendations for the affected resources',
        wrong: [
          'Dismissing the security alerts that have been open the longest',
          'Deleting the activity logs of the resources with the lowest rating',
          'Waiting, since the score rises with the age of the resources',
        ],
        why: 'The score reflects how many resources follow the security recommendations, so it rises as recommendations are remediated, for example by enabling MFA or closing management ports. Dismissing alerts and deleting logs change nothing about how the resources are configured, and age earns no points.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-defender-posture',
    3,
    'Decide whether the finding is about how something is set up or about something that is happening.',
    [
      {
        key: 'finding',
        question:
          'Defender for Cloud reports that four storage accounts allow public access and suggests how to change the setting. No attack has been detected. Which of its capabilities produced this report?',
        correct: 'Security posture management',
        wrong: [
          'Security alerts from a workload protection plan',
          'Risk detection during user sign-in',
          'Data classification by Microsoft Purview',
        ],
        why: 'A weakness in configuration, reported with a recommendation and without any attack, is the work of security posture management. Workload protection raises alerts about suspicious activity, sign-in risk detection belongs to the identity service, and Purview classifies data instead of assessing how resources are configured.',
      },
    ],
  ),
  ...selectFamily(
    'azf-security-model-defender-posture-outputs',
    4,
    'Posture is about configuration and has no attacker in it; threat protection reports activity that looks hostile.',
    [
      {
        key: 'outputs',
        question:
          'A manager asks which Defender for Cloud outputs describe how safely resources are configured, as opposed to attacks in progress. Which outputs belong to security posture management?',
        right: ['The secure score', 'Recommendations to harden resources'],
        wrong: [
          'A warning that malware was uploaded to storage',
          'Notice of a brute-force attack on a server',
          'Detection of unusual queries on a database',
        ],
        why: 'Posture management assesses configuration and produces recommendations and the secure score. Malware uploaded to storage, a brute-force attack on a server and unusual database queries are all suspicious activity, which the workload protection plans report as security alerts.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-defender-coverage',
    3,
    'Consider where the resources are, and what links a machine outside Azure to Azure management.',
    [
      {
        key: 'multicloud',
        question:
          'A company runs workloads in Azure and in Amazon Web Services, plus servers in its own datacenter. It wants one place to see the security posture of all three. What is accurate about Microsoft Defender for Cloud?',
        correct: 'It can cover all three: Azure, other clouds and on-premises servers',
        wrong: [
          'It covers Azure and on-premises servers, but no other public cloud',
          'It covers Azure and other public clouds, but nothing on premises',
          'It covers Azure only; other environments need a separate product',
        ],
        why: 'Defender for Cloud is native to Azure and can also assess resources in other public clouds such as AWS and Google Cloud, and protect on-premises servers. That gives a single view of a multicloud and hybrid environment, so none of the narrower descriptions is accurate.',
      },
      {
        key: 'arc',
        difficulty: 4,
        question:
          'A company wants Defender for Cloud to protect 30 Windows servers that will stay in its own datacenter. Which step brings those servers within reach of Defender for Cloud?',
        correct: 'Connect the servers to Azure through Azure Arc',
        wrong: [
          'Migrate the servers to Azure virtual machines first',
          'Synchronize the servers with Microsoft Entra Connect',
          'Assign an Azure Policy initiative to the datacenter',
        ],
        why: 'Azure Arc connects machines outside Azure to Azure management, after which Defender for Cloud plans can be extended to them. Migration is unnecessary because the servers can stay where they are. Microsoft Entra Connect synchronizes user accounts, not servers, and a policy cannot be assigned to a datacenter that Azure does not know about.',
      },
    ],
  ),
  ...selectFamily(
    'azf-security-model-defender-fit',
    4,
    'Match each need to its question: how safe is the setup and is it under attack, who may sign in, who may do what, or what must not be deleted.',
    [
      {
        key: 'right-tool',
        question:
          'A company lists what it needs. Which of these needs does Microsoft Defender for Cloud meet?',
        right: [
          'Recommendations for hardening resource configuration',
          'Alerts when a server shows signs of an attack',
        ],
        wrong: [
          'Refusing sign-ins from unmanaged devices',
          'Deciding who may restart virtual machines',
          'Stopping accidental deletion of a database',
        ],
        why: 'Defender for Cloud recommends configuration improvements and raises alerts about attacks on workloads. Refusing sign-ins from unmanaged devices is Conditional Access, deciding who may restart machines is Azure RBAC, and preventing accidental deletion is a resource lock. Defender for Cloud may recommend such controls but does not perform them.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-security-model-defender-vs-policy',
    5,
    'Go through the requirements one by one for each proposal. Which proposal still stands after the second and third requirement?',
    [
      {
        key: 'three-requirements',
        question:
          'A security lead has three requirements: a continuous assessment of resources against a security benchmark, summarized in one score; alerts about attacks in progress on servers and databases; and coverage of an AWS account as well as Azure. One colleague proposes assigning a built-in security initiative with Azure Policy, another proposes Microsoft Defender for Cloud. Which proposal meets all three, and why?',
        correct: 'Defender for Cloud: it adds a score, threat alerts and multicloud coverage',
        wrong: [
          'Azure Policy: an initiative assesses resources, scores them and alerts on attacks',
          'Azure Policy: its deny effect stops attacks in progress on servers and databases',
          'Defender for Cloud: it replaces Azure Policy and Azure RBAC altogether',
        ],
        why: 'An Azure Policy initiative can assess configuration, which is why it looks close, but it produces no secure score and no alerts about attacks. Defender for Cloud builds on policy-based assessment and adds the score, workload threat alerts and coverage of other clouds. A deny effect blocks non-compliant deployments, not attackers, and Defender for Cloud replaces neither Policy nor RBAC.',
      },
    ],
  ),
];

const governanceCompliance: readonly QuestionSource[] = [
  ...scenarioFamily(
    'azf-governance-compliance-purview-purpose',
    1,
    'Ask whether the subject is data and its sensitivity, or Azure resources and their settings.',
    [
      {
        key: 'what-is',
        question: 'Which description fits Microsoft Purview and what it is for?',
        correct: 'A family of solutions for data security, data governance and data compliance',
        wrong: [
          'A service that blocks resources that break configuration rules',
          'A setting that stops resources from being deleted by accident',
          'A service that scores how securely cloud resources are configured',
        ],
        why: 'Microsoft Purview is a family of data security, data governance and data compliance solutions that gives an organization a view of its data. Blocking resources that break rules is Azure Policy, stopping accidental deletion is a resource lock, and scoring the security of configuration is Microsoft Defender for Cloud.',
      },
      {
        key: 'beyond-azure',
        difficulty: 2,
        question:
          'A company keeps data in Azure, in another public cloud, on file servers in its offices and in Microsoft 365. Which statement about Microsoft Purview is accurate?',
        correct: 'It can give a unified view of data across all of those locations',
        wrong: [
          'It only covers data held in Azure storage accounts and databases',
          'It only covers data held in Microsoft 365 applications',
          'It covers Azure and Microsoft 365, but nothing in other clouds or offices',
        ],
        why: 'Purview is meant to bring together insight about data wherever it lives: on premises, in several clouds and in software-as-a-service applications. Descriptions that limit it to Azure, to Microsoft 365 or to the two together leave out part of what it is designed to cover.',
        hint: 'Consider why an organization would want one view of its data instead of one per location.',
      },
    ],
  ),
  ...selectFamily(
    'azf-governance-compliance-purview-areas',
    2,
    'Every Purview solution area is about data. Rule out the areas that concern money, identities or networks.',
    [
      {
        key: 'solution-areas',
        question: 'Which are solution areas of Microsoft Purview?',
        right: ['Data security', 'Data governance', 'Data compliance'],
        wrong: ['Cost management', 'Identity management', 'Network monitoring'],
        why: 'Purview groups its solutions into data security, data governance and data compliance. Cost management is a separate Azure capability, identity management is the role of Microsoft Entra ID, and network monitoring belongs to the monitoring and networking services; none of them is part of Purview.',
      },
    ],
  ),
  ...selectFamily(
    'azf-governance-compliance-purview-tasks',
    3,
    'Purview works on the content and handling of data. Tasks about how Azure resources are configured or removed belong elsewhere.',
    [
      {
        key: 'designed-for',
        question: 'Which tasks is Microsoft Purview designed for?',
        right: [
          'Finding and classifying sensitive data across clouds and on premises',
          'Helping prevent sensitive information from leaving the organization',
        ],
        wrong: [
          'Refusing virtual machines in regions that are not approved',
          'Scoring how safely virtual machines are configured',
          'Blocking the deletion of a production resource group',
        ],
        why: 'Purview discovers and classifies data wherever it is stored, and its data security solutions include data loss prevention. Refusing resources in unapproved regions is Azure Policy, scoring configuration is Microsoft Defender for Cloud, and blocking deletion of a resource group is a resource lock.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-purview-data',
    3,
    'The problem is about what a file contains and where it goes, not about an Azure resource or a role.',
    [
      {
        key: 'data-loss',
        question:
          'A bank finds that employees sometimes email spreadsheets containing customer account numbers to private addresses. It wants to detect such content and stop it from being shared. Which service is built for this?',
        correct: 'Microsoft Purview',
        wrong: ['Azure Policy', 'Microsoft Defender for Cloud', 'Azure role-based access control'],
        why: 'Detecting sensitive content and preventing it from leaving the organization is data loss prevention, part of Purview’s data security solutions. Azure Policy governs how resources are configured, Defender for Cloud assesses and protects cloud workloads, and Azure RBAC grants permissions on Azure resources; none of them inspects the content of a spreadsheet.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-purview-vs-policy',
    4,
    'For each requirement decide whether it is a rule about how a resource is set up or a task about the data inside.',
    [
      {
        key: 'pairing',
        question:
          'A compliance officer has two requirements. First, no storage account may be created with public access enabled. Second, documents that contain passport numbers must be found and labeled wherever they are stored. Which pairing of tools fits?',
        correct: 'Azure Policy for the first, Microsoft Purview for the second',
        wrong: [
          'Microsoft Purview for the first, Azure Policy for the second',
          'Azure Policy for both requirements',
          'Microsoft Purview for both requirements',
        ],
        why: 'The first requirement is a rule about a property of a resource, which Azure Policy can enforce at creation. The second is about the content of documents: finding and labeling sensitive data is what Purview does. Policy does not look inside documents, and Purview does not control how storage accounts are configured.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-policy-purpose',
    1,
    'Azure Policy looks at resources and their properties, not at people.',
    [
      {
        key: 'what-is',
        question: 'What is the Azure Policy service used for in an organization?',
        correct: 'Enforcing rules about resource configuration and assessing compliance',
        wrong: [
          'Granting users and groups permissions on resources at a scope',
          'Verifying user identities with a second factor at sign-in',
          'Discovering and classifying sensitive data across data stores',
        ],
        why: 'Azure Policy enforces organizational standards on how resources are configured and reports which resources comply. Granting permissions is Azure RBAC, verifying identities with a second factor is multifactor authentication in Microsoft Entra ID, and discovering and classifying data is Microsoft Purview.',
      },
    ],
  ),
  ...selectFamily(
    'azf-governance-compliance-policy-rules',
    2,
    'A policy rule describes a property that resources must have. Look for the items that are about people or about document content instead.',
    [
      {
        key: 'enforceable',
        question: 'Which rules can an organization enforce with Azure Policy?',
        right: [
          'Resources may be created only in approved regions',
          'Every resource must carry a cost center tag',
        ],
        wrong: [
          'An auditor may view the resources of a subscription',
          'Partner employees may sign in as guests',
          'Documents with passport numbers must be labeled',
        ],
        why: 'Allowed regions and required tags are properties of resources, the classic use of Azure Policy. Letting an auditor view resources is a permission, granted with an Azure RBAC role. Guest sign-in is a feature of Microsoft Entra External ID, and labeling documents by their content is a task for Microsoft Purview.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-policy-objects',
    2,
    'Keep the three objects apart: one rule, a bundle of rules, and the act of applying either to a scope.',
    [
      {
        key: 'initiative',
        question:
          'An organization has 15 policy definitions that together make up its security baseline and wants to assign and track them as one item. What is that grouping called?',
        correct: 'An initiative',
        wrong: ['A management group', 'A role definition', 'A resource group'],
        why: 'An initiative is a set of policy definitions grouped toward one goal, so that they are assigned and their compliance is tracked together. A management group organizes subscriptions, a role definition is a collection of permissions in Azure RBAC, and a resource group is a container for resources.',
      },
      {
        key: 'assignment',
        question:
          'An administrator has written a policy definition that allows only two regions. What must happen before Azure starts applying it to resources?',
        correct: 'It must be assigned to a scope, such as a subscription',
        wrong: [
          'It must be added to a role definition, such as Contributor',
          'It must be attached to a resource lock on each resource',
          'It must be copied into every resource group by hand',
        ],
        why: 'A policy definition only describes a rule. It takes effect when it is assigned to a scope, such as a management group, subscription or resource group, and is then inherited by what lies beneath. Role definitions and resource locks are separate features, and nothing has to be copied by hand.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-policy-scope',
    3,
    'An assignment covers its scope and everything beneath it. Think about how an exception can be made without weakening the rule elsewhere.',
    [
      {
        key: 'management-group',
        question:
          'An initiative is assigned at a management group that contains five subscriptions. A sixth subscription is later placed under the same management group. Which resources does the initiative apply to?',
        correct: 'Resources in all six subscriptions, through inheritance',
        wrong: [
          'Resources in the five original subscriptions only',
          'Resources of the management group, but of no subscription',
          'Resources created after the sixth subscription was added only',
        ],
        why: 'A policy assignment is inherited by every child of its scope, so an assignment at a management group reaches all subscriptions under it, including one that is added afterwards. It is not frozen to the subscriptions that existed at the time, and it is not limited to resources created later.',
      },
      {
        key: 'exclusion',
        difficulty: 5,
        question:
          'A policy that denies every region except two is assigned at a subscription. The research team needs to test a service in a third region, in its own resource group `rg-research`, while the rule keeps applying to every other resource group. The team members are already Owners of `rg-research`. What makes the test possible?',
        correct: 'Exclude `rg-research` from the existing policy assignment',
        wrong: [
          'Assign a second policy to `rg-research` that allows the third region',
          'Rely on the Owner role, which takes precedence over a deny effect',
          'Place a Delete lock on `rg-research` to shield it from the policy',
        ],
        why: 'An assignment can exclude part of its scope, which lifts the rule for `rg-research` and keeps it everywhere else. A second, more permissive policy looks plausible but cannot overrule a denial: every assignment is evaluated, and one deny is enough. The Owner role does not bypass Policy, and a lock has no influence on policy evaluation.',
        hint: 'When two policies apply to the same resource, both are evaluated. Can one of them cancel a denial from the other?',
      },
    ],
  ),
  ...selectFamily(
    'azf-governance-compliance-policy-effect-names',
    2,
    'An effect says what Azure Policy does about a resource that breaks a rule. Role names and lock types are different things.',
    [
      {
        key: 'recognize',
        question: 'Which of these are effects that an Azure Policy definition can have?',
        right: ['Deny', 'Audit', 'Modify'],
        wrong: ['Reader', 'CanNotDelete', 'Contributor'],
        why: 'Deny, Audit and Modify are policy effects: refuse the request, record the resource as non-compliant, or change a property so that it complies. Reader and Contributor are built-in roles in Azure RBAC, and CanNotDelete is the command-line name of the Delete resource lock.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-policy-effects',
    3,
    'Decide what should happen to a request that breaks the rule: be refused, be let through and reported, or be corrected.',
    [
      {
        key: 'audit-first',
        question:
          'A company plans a rule that every resource must have an owner tag. Before blocking anyone, it wants to see how many resources would break the rule, without stopping any deployment. Which effect fits this first phase?',
        correct: 'Audit',
        wrong: ['Deny', 'Modify', 'Disabled'],
        why: 'Audit lets requests through and records resources that break the rule as non-compliant, which shows the impact without blocking anyone. Deny would stop deployments, Modify would change the resources, and Disabled switches the rule off, so nothing would be evaluated or reported.',
      },
      {
        key: 'modify-tag',
        difficulty: 4,
        question:
          'A company wants every new resource to carry the tag `environment`. When a deployment leaves the tag out, the deployment should still succeed and the tag should be added automatically. Which effect fits?',
        correct: 'Modify',
        wrong: ['Deny', 'Audit', 'Disabled'],
        why: 'Modify adds or changes a property such as a tag during the request, so the deployment succeeds and the resource ends up compliant. Deny would refuse the deployment, Audit would let it through without the tag and only report it, and Disabled would do nothing at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-policy-existing',
    4,
    'Separate two moments: requests made after the assignment, and resources that were already there.',
    [
      {
        key: 'large-machines',
        question:
          'A subscription contains 40 virtual machines of a large size. A policy with the deny effect that allows only small sizes is then assigned to the subscription. What happens?',
        correct:
          'The 40 machines keep running and show as non-compliant; new large ones are refused',
        wrong: [
          'The 40 machines are deleted, and new large ones are refused',
          'The 40 machines are resized automatically to an allowed size',
          'The 40 machines are ignored, since policies only evaluate new resources',
        ],
        why: 'The deny effect acts on requests to create or change resources, so new large machines are refused. Existing resources are evaluated as well and reported as non-compliant, but Azure Policy does not delete or resize them. Deciding what to do with them is left to the organization.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-policy-vs-rbac',
    3,
    'One feature asks who is making the request and what they are permitted to do; the other asks what the resulting resource would look like.',
    [
      {
        key: 'who-vs-what',
        question: 'Which statement captures the difference between Azure Policy and Azure RBAC?',
        correct: 'RBAC governs what identities may do; Policy governs what resources may look like',
        wrong: [
          'RBAC governs what resources may look like; Policy governs what identities may do',
          'RBAC applies to whole subscriptions; Policy applies only to single resources',
          'RBAC reports violations after the fact; Policy grants and removes permissions',
        ],
        why: 'Azure RBAC manages the actions that users, groups and applications may perform at a scope. Azure Policy checks that the state of resources follows the rules, without regard to who made the change. Both can be applied at several scope levels, and it is RBAC, not Policy, that grants permissions.',
      },
      {
        key: 'owner-blocked',
        difficulty: 4,
        question:
          'Nadia is Owner of a subscription. A policy assigned to the subscription denies resources outside the region Sweden Central. Nadia tries to create a database in another region. What happens?',
        correct: 'The request is refused: the policy evaluates the resource, not her role',
        wrong: [
          'The request succeeds: Owner permissions take precedence over a policy',
          'The request succeeds, and the database is reported as non-compliant',
          'The request is refused: Owner does not include creating databases',
        ],
        why: 'A request has to pass both checks. RBAC allows Nadia to create databases, but the result would break the policy, and the deny effect refuses it whoever asks. Succeeding with a non-compliant report is what the audit effect would do, not deny. Owner does include creating resources.',
      },
    ],
  ),
  ...selectFamily(
    'azf-governance-compliance-three-measures',
    5,
    'Sort the rules into those about what particular people may do and those that hold for everyone, then give each the smallest role and scope that satisfies it.',
    [
      {
        key: 'studio',
        question:
          'A company sets three rules for its subscription `Studio`. Interns may look at every resource but change nothing. Developers may manage the resources in `rg-build` only, and may not grant access to others. Nobody, whatever their role, may create a resource without a `project` tag. Which three measures together implement the rules?',
        right: [
          'Assign Reader to the interns at the subscription',
          'Assign Contributor to the developers at `rg-build`',
          'Assign a policy at the subscription that requires the tag',
        ],
        wrong: [
          'Assign Owner to the developers at `rg-build`',
          'Assign Contributor to the developers at the subscription',
          'Place a ReadOnly lock on the subscription for the interns',
        ],
        why: 'The first two rules are permissions for particular people, so they are role assignments: Reader for viewing everything, Contributor at `rg-build` for managing only that group without granting access. The tag rule applies to everyone, so it is a policy. Owner adds access management, the subscription scope is too wide, and a lock would block everyone, not just interns.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-locks-purpose',
    1,
    'A lock is a safeguard against a mistake by someone who is otherwise permitted to act.',
    [
      {
        key: 'what-for',
        question: 'What is a resource lock in Azure used for?',
        correct: 'Preventing accidental deletion or change of a resource, whatever the user’s role',
        wrong: [
          'Preventing sign-ins to a resource from devices that are not managed',
          'Preventing resources from being created in regions that are not approved',
          'Preventing sensitive data in a resource from being shared outside',
        ],
        why: 'A resource lock blocks deletion, or deletion and modification, of a resource for all users and roles, as protection against accidents. Conditions on sign-ins are Conditional Access, rules about regions are Azure Policy, and keeping sensitive data from being shared is a data protection task for Microsoft Purview.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-lock-types',
    2,
    'Decide which operations must stay possible: reading only, or reading and changing.',
    [
      {
        key: 'delete',
        question:
          'A team wants to make sure its production database cannot be deleted by mistake, while administrators keep changing its settings as usual. Which measure fits?',
        correct: 'A Delete lock on the database',
        wrong: [
          'A ReadOnly lock on the database',
          'The Reader role for all administrators',
          'A policy with the audit effect',
        ],
        why: 'A Delete lock, CanNotDelete on the command line, blocks deletion and still allows reading and changing. A ReadOnly lock would also block the changes administrators need to make, the Reader role would take away their ability to manage the database, and an audit policy only reports and prevents nothing.',
      },
      {
        key: 'read-only',
        question:
          'A resource group holds the records of a closed project. Until a legal review ends, nobody should be able to change or delete anything in it, but people must still be able to view it. Which measure fits?',
        correct: 'A ReadOnly lock on the resource group',
        wrong: [
          'A Delete lock on the resource group',
          'The Contributor role for all viewers',
          'A policy with the modify effect',
        ],
        why: 'A ReadOnly lock allows viewing and blocks both changes and deletion for everyone. A Delete lock would still allow changes. The Contributor role would give viewers the right to change things, and a modify policy alters resource properties, which is the opposite of freezing them.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-lock-inheritance',
    3,
    'A lock behaves like other settings in the hierarchy: consider what it means for the things inside the locked scope.',
    [
      {
        key: 'added-later',
        question:
          'A Delete lock is placed on a resource group. Two weeks later a new storage account is created in that group. Is the storage account protected by the lock?',
        correct: 'Yes: resources in the group inherit the lock, including ones added later',
        wrong: [
          'No: the lock covers only resources that existed when it was created',
          'No: a lock on a resource group protects the group, not its resources',
          'Yes, but only after the lock is removed and created again',
        ],
        why: 'A lock at a parent scope is inherited by all resources within it, and resources added afterwards inherit it too. It is not a snapshot of what existed at the time, it does cover the resources and not only the container, and nothing has to be recreated for new resources to be included.',
      },
      {
        key: 'most-restrictive',
        difficulty: 4,
        question:
          'A resource group has a ReadOnly lock. A virtual network inside it has its own Delete lock. An Owner tries to change a setting of the virtual network. What is the result?',
        correct: 'The change is refused: the more restrictive inherited lock applies',
        wrong: [
          'The change succeeds: the lock on the resource itself takes priority',
          'The change succeeds: two locks on one resource cancel each other',
          'The change is refused: a Delete lock also blocks changes',
        ],
        why: 'The virtual network inherits the ReadOnly lock from its resource group, and when several locks apply, the most restrictive one takes precedence, so the change is blocked. A lock placed directly on a resource does not override a stricter inherited one, locks never cancel out, and a Delete lock by itself permits changes.',
        hint: 'List every lock that reaches the resource, including inherited ones, and ask which of them is stricter.',
      },
    ],
  ),
  ...selectFamily(
    'azf-governance-compliance-lock-scopes',
    3,
    'Locks are placed on things that hold or are resources. Rule out levels that sit above subscriptions or outside the resource hierarchy.',
    [
      {
        key: 'levels',
        question: 'At which levels can a resource lock be applied?',
        right: ['A subscription', 'A resource group', 'A single resource'],
        wrong: ['A management group', 'A Microsoft Entra tenant', 'An Azure region'],
        why: 'Locks can be placed on a subscription, a resource group or an individual resource, and are inherited downward. A management group cannot be locked, a tenant is a directory and not part of the resource hierarchy, and a region is a location, not a scope that holds resources.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-lock-roles',
    3,
    'Keep two things apart: whom a lock restricts, and who is permitted to take a lock off.',
    [
      {
        key: 'owner-delete',
        question:
          'A storage account has a Delete lock. Kofi, who is Owner of the subscription, tries to delete the storage account. What happens?',
        correct: 'The deletion is refused until the lock is removed',
        wrong: [
          'The deletion succeeds, because Owner outranks a lock',
          'The deletion succeeds, and the lock moves to the resource group',
          'The deletion is refused, and Kofi loses the Owner role',
        ],
        why: 'Locks apply to all users and roles, so even an Owner is stopped. Kofi must first remove the lock, a deliberate second step, and can then delete the storage account. A lock never moves by itself, and a refused operation has no effect on role assignments.',
      },
      {
        key: 'who-can-remove',
        difficulty: 4,
        question:
          'A resource group has a Delete lock. Priscila holds Contributor on the resource group, and Henrik holds Owner. The group must now be deleted. Who can remove the lock so that the deletion can go ahead?',
        correct: 'Henrik only, because managing locks requires more than Contributor',
        wrong: [
          'Priscila only, because locks are managed by Contributors',
          'Either of them, because both can delete resources',
          'Neither of them, because a lock can never be removed',
        ],
        why: 'Creating and removing locks needs a permission that the Owner and User Access Administrator roles include and Contributor does not. Henrik can remove the lock and the deletion can then proceed. Priscila can manage resources but not locks, and locks are removable by design.',
      },
    ],
  ),
  ...selectFamily(
    'azf-governance-compliance-lock-rules',
    4,
    'Check each statement against what the two lock types block, where locks can be placed, and whom they bind.',
    [
      {
        key: 'true-statements',
        question: 'Which statements about resource locks are accurate?',
        right: [
          'A lock on a resource group also covers the resources in it',
          'A lock applies to users with the Owner role too',
        ],
        wrong: [
          'A ReadOnly lock still allows the resource to be deleted',
          'A lock can be placed on a management group',
          'A Delete lock stops settings from being changed',
        ],
        why: 'Locks are inherited by the resources inside a locked scope and bind every user, Owners included. A ReadOnly lock blocks deletion as well as changes. Locks can be placed on subscriptions, resource groups and resources, not on management groups. A Delete lock leaves settings changeable and only prevents removal.',
      },
    ],
  ),
  ...scenarioFamily(
    'azf-governance-compliance-lock-choice',
    4,
    'Write down what must be prevented and what must remain possible, then test each option against both.',
    [
      {
        key: 'owners-safeguard',
        question:
          'Three administrators need the Owner role on a subscription for their daily work. Management wants an extra safeguard so that none of them deletes the central key vault by mistake. Which measure is designed for this?',
        correct: 'A Delete lock on the key vault',
        wrong: [
          'Changing the three administrators to the Reader role',
          'A policy with the audit effect on the subscription',
          'A Conditional Access policy that requires MFA',
        ],
        why: 'A Delete lock stops deletion for everyone, Owners included, without reducing what the administrators can otherwise do. Reader would take away the access their work requires. An audit policy reports and blocks nothing, and Conditional Access governs sign-in, not what happens to a resource afterwards.',
      },
      {
        key: 'keep-managing',
        difficulty: 5,
        question:
          'The resource group `rg-prod` holds the virtual machines of a live service, and more machines are added from time to time. The operations lead wants to rule out accidental deletion of any of them. On-call engineers, who are Contributors, must still be able to resize the machines and change their settings at any hour without asking anyone to remove a lock. Which measure meets both needs?',
        correct: 'A Delete lock on `rg-prod`',
        wrong: [
          'A ReadOnly lock on `rg-prod`',
          'A Delete lock on each existing virtual machine',
          'The Reader role for the engineers on `rg-prod`',
        ],
        why: 'A Delete lock on the resource group prevents deletion of every machine in it, including future ones, and leaves changes possible. ReadOnly also prevents deletion but blocks resizing and other changes, and Contributors cannot remove it. Locks on the existing machines would miss machines added later, and Reader would stop the engineers from managing anything.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const identityGovernanceQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'azf-identity-access': identityAccess,
  'azf-security-model': securityModel,
  'azf-governance-compliance': governanceCompliance,
};
