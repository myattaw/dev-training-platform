import type { QuestionSource, TrackSource } from '@pracstack/content-model';
import { architectureServicesQuestions } from './architecture-services';
import { cloudConceptsQuestions } from './cloud-concepts';
import { identityGovernanceQuestions } from './identity-governance';
import { managementMonitoringQuestions } from './management-monitoring';

const BANK: Readonly<Record<string, readonly QuestionSource[]>> = {
  ...cloudConceptsQuestions,
  ...architectureServicesQuestions,
  ...identityGovernanceQuestions,
  ...managementMonitoringQuestions,
};

const questions = (skillId: string): readonly QuestionSource[] => BANK[skillId] ?? [];

/**
 * Azure Fundamentals: what cloud computing is, how Microsoft Azure is
 * organized, what its core services are for, and how it is governed, paid for
 * and monitored. Written for someone with no cloud background. The skills
 * follow the skill groups of the Microsoft Azure Fundamentals study guide
 * (AZ-900; content/src/certifications/azure-az-900.ts maps them), but the
 * track is useful on its own as a first Azure course.
 *
 * Questions are original recognition and scenario items; nothing runs against
 * Azure, so every answer key is reviewed by hand.
 */
export const azureFundamentalsTrack: TrackSource = {
  id: 'azure-fundamentals',
  name: 'Azure Fundamentals',
  category: 'cloud',
  description:
    'A first course in Microsoft Azure for people with no cloud background: cloud concepts and service types, how Azure is organized into regions, subscriptions and resource groups, the core compute, networking, storage and identity services, and how Azure is secured, governed, paid for and monitored. Covers every skill group of the Microsoft Azure Fundamentals exam (AZ-900); no Azure subscription is needed.',
  topics: [
    {
      id: 'azf-cloud-concepts',
      name: 'Cloud concepts',
      description:
        'What cloud computing is, what it offers, and the kinds of service a cloud provides.',
      skills: [
        {
          // AZ-900: Describe cloud computing
          id: 'azf-cloud-computing',
          name: 'Cloud computing',
          description:
            'What cloud computing is, the shared responsibility model, public, private and hybrid cloud models and their use cases, the consumption-based model, cloud pricing models, and serverless.',
          objectives: [
            'Define cloud computing and the shared responsibility model.',
            'Tell public, private and hybrid clouds apart and choose one for a situation.',
            'Explain the consumption-based model and what serverless means.',
          ],
          questions: questions('azf-cloud-computing'),
        },
        {
          // AZ-900: Describe the benefits of using cloud services
          id: 'azf-cloud-benefits',
          prerequisites: ['azf-cloud-computing'],
          name: 'Benefits of cloud services',
          description:
            'High availability and scalability, reliability and predictability, security and governance, and manageability in the cloud.',
          objectives: [
            'Tell high availability, scalability, elasticity and reliability apart.',
            'Explain predictability of performance and of cost.',
            'Describe how the cloud helps with security, governance and manageability.',
          ],
          questions: questions('azf-cloud-benefits'),
        },
        {
          // AZ-900: Describe cloud service types
          id: 'azf-service-types',
          prerequisites: ['azf-cloud-computing'],
          name: 'Cloud service types',
          description:
            'Infrastructure as a service, platform as a service and software as a service: what each provides, who manages what, and the use cases for each.',
          objectives: [
            'Describe IaaS, PaaS and SaaS and what the customer manages in each.',
            'Classify a service as IaaS, PaaS or SaaS.',
            'Choose a service type for a requirement.',
          ],
          questions: questions('azf-service-types'),
        },
      ],
    },
    {
      id: 'azf-architecture-services',
      name: 'Azure architecture and services',
      description:
        'How Azure is laid out physically and logically, and its core compute, networking, storage, identity and security services.',
      skills: [
        {
          // AZ-900: Describe the core architectural components of Azure
          id: 'azf-core-architecture',
          prerequisites: ['azf-cloud-computing'],
          name: 'Core architectural components',
          description:
            'Azure regions, region pairs and sovereign regions, availability zones, datacenters, resources and resource groups, subscriptions, management groups, and how these form a hierarchy.',
          objectives: [
            'Describe regions, region pairs, sovereign regions and availability zones.',
            'Explain resources, resource groups, subscriptions and management groups.',
            'Place a governance or billing boundary at the right level of the hierarchy.',
          ],
          questions: questions('azf-core-architecture'),
        },
        {
          // AZ-900: Describe Azure compute and networking services (compute part)
          id: 'azf-compute',
          prerequisites: ['azf-core-architecture', 'azf-service-types'],
          name: 'Compute services',
          description:
            'Containers, virtual machines and functions compared; virtual machine options including Virtual Machine Scale Sets, availability sets and Azure Virtual Desktop; the resources a virtual machine needs; and application hosting options including web apps.',
          objectives: [
            'Compare virtual machines, containers and functions and choose one.',
            'Describe scale sets, availability sets and Azure Virtual Desktop.',
            'Choose an application hosting option, and list what a virtual machine requires.',
          ],
          questions: questions('azf-compute'),
        },
        {
          // AZ-900: Describe Azure compute and networking services (networking part)
          id: 'azf-networking',
          prerequisites: ['azf-core-architecture'],
          name: 'Networking services',
          description:
            'Azure virtual networks and subnets, peering, Azure DNS, Azure VPN Gateway and Azure ExpressRoute, and public and private endpoints.',
          objectives: [
            'Describe virtual networks, subnets and peering.',
            'Choose between VPN Gateway and ExpressRoute to connect a site to Azure.',
            'Explain Azure DNS and the difference between public and private endpoints.',
          ],
          questions: questions('azf-networking'),
        },
        {
          // AZ-900: Describe Azure storage services
          id: 'azf-storage',
          prerequisites: ['azf-core-architecture'],
          name: 'Storage services',
          description:
            'Azure Storage services compared, storage tiers, redundancy options, storage account options and storage types, moving files with AzCopy, Azure Storage Explorer and Azure File Sync, and migrating with Azure Migrate and Azure Data Box.',
          objectives: [
            'Compare the Azure Storage services and choose one for a kind of data.',
            'Choose an access tier and a redundancy option.',
            'Choose a tool to move files or migrate to Azure.',
          ],
          questions: questions('azf-storage'),
        },
        {
          // AZ-900: Describe Azure identity, access, and security (identity and access part)
          id: 'azf-identity-access',
          prerequisites: ['azf-core-architecture'],
          name: 'Identity and access',
          description:
            'Directory services (Microsoft Entra ID and Microsoft Entra Domain Services), authentication methods including single sign-on, multifactor authentication and passwordless, external identities, Microsoft Entra Conditional Access, and Azure role-based access control.',
          objectives: [
            'Describe Microsoft Entra ID and Microsoft Entra Domain Services.',
            'Compare authentication methods and explain Conditional Access and external identities.',
            'Explain Azure role-based access control: roles, scopes and inheritance.',
          ],
          questions: questions('azf-identity-access'),
        },
        {
          // AZ-900: Describe Azure identity, access, and security (security model part)
          id: 'azf-security-model',
          prerequisites: ['azf-identity-access'],
          name: 'Zero Trust, defense in depth and Defender for Cloud',
          description:
            'The Zero Trust model, the layers of defense in depth, and the purpose of Microsoft Defender for Cloud.',
          objectives: [
            'State the principles of Zero Trust.',
            'Name the layers of defense in depth and place a control in its layer.',
            'Describe what Microsoft Defender for Cloud is for.',
          ],
          questions: questions('azf-security-model'),
        },
      ],
    },
    {
      id: 'azf-management-governance',
      name: 'Azure management and governance',
      description:
        'What Azure costs and how to control it, how resources are governed and kept compliant, the tools that manage and deploy them, and the tools that monitor them.',
      skills: [
        {
          // AZ-900: Describe cost management in Azure
          id: 'azf-cost-management',
          prerequisites: ['azf-core-architecture'],
          name: 'Cost management',
          description:
            'The factors that affect costs in Azure, the pricing calculator, cost management capabilities, and the purpose of tags.',
          objectives: [
            'List the factors that affect what Azure resources cost.',
            'Choose between the pricing calculator and cost management for a task.',
            'Use tags to organize resources and attribute cost.',
          ],
          questions: questions('azf-cost-management'),
        },
        {
          // AZ-900: Describe features and tools in Azure for governance and compliance
          id: 'azf-governance-compliance',
          prerequisites: ['azf-core-architecture'],
          name: 'Governance and compliance',
          description: 'The purpose of Microsoft Purview, of Azure Policy and of resource locks.',
          objectives: [
            'Describe what Microsoft Purview is for.',
            'Explain what Azure Policy enforces and how it differs from role-based access control.',
            'Choose a resource lock type to prevent deletion or change.',
          ],
          questions: questions('azf-governance-compliance'),
        },
        {
          // AZ-900: Describe features and tools for managing and deploying Azure resources
          id: 'azf-management-tools',
          prerequisites: ['azf-core-architecture'],
          name: 'Managing and deploying resources',
          description:
            'The Azure portal, Azure Cloud Shell with the Azure CLI and Azure PowerShell, the purpose of Azure Arc, infrastructure as code, and Azure Resource Manager and ARM templates.',
          objectives: [
            'Choose between the portal, Cloud Shell, the Azure CLI and Azure PowerShell.',
            'Describe what Azure Arc is for.',
            'Explain infrastructure as code, Azure Resource Manager and ARM templates.',
          ],
          questions: questions('azf-management-tools'),
        },
        {
          // AZ-900: Describe monitoring tools in Azure
          id: 'azf-monitoring',
          prerequisites: ['azf-management-tools'],
          name: 'Monitoring tools',
          description:
            'The purpose of Azure Advisor, Azure Service Health, and Azure Monitor with Log Analytics, Azure Monitor alerts and Application Insights.',
          objectives: [
            'Describe what Azure Advisor recommends.',
            'Tell Azure Service Health from Azure Monitor.',
            'Describe Log Analytics, alerts and Application Insights within Azure Monitor.',
          ],
          questions: questions('azf-monitoring'),
        },
      ],
    },
  ],
};
