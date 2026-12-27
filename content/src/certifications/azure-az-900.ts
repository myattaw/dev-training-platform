import type { CertificationSource } from '@pracstack/content-model';
import { CHECKED_AT, objective, skill } from './helpers';

/** Skills of the Azure Fundamentals track, written for this exam's skill groups. */
const teaches = (...skillIds: string[]) => skillIds.map((id) => skill(id, 'explain'));

/**
 * Microsoft Azure Fundamentals (AZ-900). Skill areas, weight ranges and skill
 * groups follow the official study guide ("skills measured as of July 20,
 * 2026"); summaries are in our own words.
 */
export const azureAz900: CertificationSource = {
  id: 'azure-az-900',
  version: 1,
  provider: 'microsoft',
  title: 'Microsoft Certified: Azure Fundamentals',
  examCode: 'AZ-900',
  level: 'foundational',
  examStatus: 'active',
  availability: 'available',
  summary:
    'The entry-level Azure certification: cloud concepts, Azure architecture and services, and Azure management and governance.',
  audience:
    'Technology professionals who want to show foundational knowledge of cloud concepts and Microsoft Azure, with some background in infrastructure, databases or software development.',
  prerequisites: ['No Azure experience is needed.'],
  source: {
    guideUrl:
      'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-900',
    certificationUrl:
      'https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/',
    guidePublishedAt: '2026-07-20',
    checkedAt: CHECKED_AT,
    statusNote:
      'AZ-900 is active. The skills outline was last revised on July 20, 2026 (minor changes); no retirement is announced.',
  },
  examFormat: {
    durationMinutes: 45,
    questionTypes: ['Not listed by Microsoft; the exam may include interactive components'],
    notes: [
      'A score of 700 or greater is required to pass.',
      'Microsoft does not publish the number of questions. PracStack’s mock exam uses 40 in the same 45 minutes; the real exam may have more or fewer.',
      'Proctored, scheduled through Pearson VUE.',
    ],
  },
  // Microsoft does not publish the number of questions: 40 in the exam's 45 minutes is our choice.
  mockExam: { questionCount: 40, durationMinutes: 45, benchmarkPercent: 75 },
  domains: [
    {
      id: 'az900-cloud-concepts',
      title: 'Describe cloud concepts',
      officialWeightRange: [25, 30],
      objectives: [
        objective(
          'az900-cloud-computing',
          'Describe cloud computing',
          'Describe cloud computing',
          'What cloud computing is, the shared responsibility model, public, private and hybrid clouds, the consumption-based model, cloud pricing models and serverless.',
          'explain',
          [...teaches('azf-cloud-computing')],
        ),
        objective(
          'az900-cloud-benefits',
          'Describe the benefits of using cloud services',
          'Describe the benefits of using cloud services',
          'High availability and scalability, reliability and predictability, security and governance, and manageability.',
          'explain',
          [...teaches('azf-cloud-benefits')],
        ),
        objective(
          'az900-service-types',
          'Describe cloud service types',
          'Describe cloud service types',
          'Infrastructure, platform and software as a service, and the use cases for each.',
          'explain',
          [...teaches('azf-service-types')],
        ),
      ],
    },
    {
      id: 'az900-architecture-services',
      title: 'Describe Azure architecture and services',
      officialWeightRange: [35, 40],
      objectives: [
        objective(
          'az900-core-architecture',
          'Describe the core architectural components of Azure',
          'Describe the core architectural components of Azure',
          'Regions, region pairs and sovereign regions, availability zones, datacenters, resources and resource groups, subscriptions, management groups and their hierarchy.',
          'explain',
          [...teaches('azf-core-architecture')],
        ),
        objective(
          'az900-compute-networking',
          'Describe Azure compute and networking services',
          'Describe Azure compute and networking services',
          'Containers, virtual machines and functions, virtual machine options, application hosting, virtual networking, VPN Gateway, ExpressRoute, and public and private endpoints.',
          'explain',
          [...teaches('azf-compute', 'azf-networking')],
        ),
        objective(
          'az900-storage',
          'Describe Azure storage services',
          'Describe Azure storage services',
          'Storage services, tiers, redundancy options, storage account types, ways to move files and migration options.',
          'explain',
          [...teaches('azf-storage')],
        ),
        objective(
          'az900-identity-security',
          'Describe Azure identity, access, and security',
          'Describe Azure identity, access, and security',
          'Microsoft Entra ID and Domain Services, authentication methods, external identities, Conditional Access, role-based access control, Zero Trust, defense in depth and Microsoft Defender for Cloud.',
          'explain',
          [
            ...teaches('azf-identity-access', 'azf-security-model'),
            skill('az-identity-security', 'awareness'),
          ],
        ),
      ],
    },
    {
      id: 'az900-management-governance',
      title: 'Describe Azure management and governance',
      officialWeightRange: [30, 35],
      objectives: [
        objective(
          'az900-cost-management',
          'Describe cost management in Azure',
          'Describe cost management in Azure',
          'What affects costs, the pricing calculator, cost management capabilities and tags.',
          'explain',
          [...teaches('azf-cost-management')],
        ),
        objective(
          'az900-governance-compliance',
          'Describe features and tools in Azure for governance and compliance',
          'Describe features and tools in Azure for governance and compliance',
          'Microsoft Purview, Azure Policy and resource locks.',
          'explain',
          [...teaches('azf-governance-compliance')],
        ),
        objective(
          'az900-managing-deploying',
          'Describe features and tools for managing and deploying Azure resources',
          'Describe features and tools for managing and deploying Azure resources',
          'The Azure portal, Cloud Shell, the Azure CLI and Azure PowerShell, Azure Arc, infrastructure as code, and Azure Resource Manager and its templates.',
          'explain',
          [...teaches('azf-management-tools')],
        ),
        objective(
          'az900-monitoring',
          'Describe monitoring tools in Azure',
          'Describe monitoring tools in Azure',
          'Azure Advisor, Azure Service Health, and Azure Monitor with Log Analytics, alerts and Application Insights.',
          'explain',
          [...teaches('azf-monitoring')],
        ),
      ],
    },
  ],
};
