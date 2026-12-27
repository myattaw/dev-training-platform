import type { CertificationSource } from '@pracstack/content-model';
import { CHECKED_AT, objective } from './helpers';

/**
 * Microsoft Azure Developer Associate (AZ-204): RETIRED on 31 July 2026.
 * Listed so that learners who look for it find out, with the last published
 * skills outline ("skills measured as of January 14, 2026") for reference.
 * No preparation path is offered or planned. The "Azure for developers" track
 * teaches several of these topics as job skills.
 */
export const azureAz204: CertificationSource = {
  id: 'azure-az-204',
  version: 1,
  provider: 'microsoft',
  title: 'Microsoft Certified: Azure Developer Associate',
  examCode: 'AZ-204',
  level: 'associate',
  examStatus: 'retired',
  availability: 'not-offered',
  summary:
    'Retired on July 31, 2026: the exam can no longer be taken, so PracStack does not offer a preparation path for it. The Azure for developers track covers many of its topics as job skills.',
  audience:
    'Developers with at least two years of programming experience who built solutions on Azure across all phases of development.',
  prerequisites: [],
  source: {
    guideUrl:
      'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-204',
    certificationUrl:
      'https://learn.microsoft.com/en-us/credentials/certifications/azure-developer/',
    guidePublishedAt: '2026-01-14',
    checkedAt: CHECKED_AT,
    retiresAt: '2026-07-31',
    statusNote:
      'Microsoft retired this exam on July 31, 2026, together with the certification and its renewal assessment. The official pages read on the check date name no replacement exam.',
  },
  examFormat: {
    questionTypes: [],
    notes: ['The exam is retired and can no longer be scheduled.'],
  },
  domains: [
    {
      id: 'az204-compute',
      title: 'Develop Azure compute solutions',
      officialWeightRange: [25, 30],
      objectives: [
        objective(
          'az204-containers',
          'Implement containerized solutions',
          'Implement containerized solutions',
          'Container images, Azure Container Registry, Azure Container Instances and Azure Container Apps.',
          'apply',
        ),
        objective(
          'az204-app-service',
          'Implement Azure App Service Web Apps',
          'Implement Azure App Service Web Apps',
          'Creating web apps, diagnostics and logging, deployment, settings, autoscaling and deployment slots.',
          'apply',
        ),
        objective(
          'az204-functions',
          'Implement Azure Functions',
          'Implement Azure Functions',
          'Function apps, input and output bindings, and triggers.',
          'apply',
        ),
      ],
    },
    {
      id: 'az204-storage',
      title: 'Develop for Azure storage',
      officialWeightRange: [15, 20],
      objectives: [
        objective(
          'az204-cosmos-db',
          'Develop solutions that use Azure Cosmos DB',
          'Develop solutions that use Azure Cosmos DB',
          'SDK operations on containers and items, consistency levels and the change feed.',
          'apply',
        ),
        objective(
          'az204-blob-storage',
          'Develop solutions that use Azure Blob Storage',
          'Develop solutions that use Azure Blob Storage',
          'Properties and metadata, SDK data operations, storage policies and lifecycle management.',
          'apply',
        ),
      ],
    },
    {
      id: 'az204-security',
      title: 'Implement Azure security',
      officialWeightRange: [15, 20],
      objectives: [
        objective(
          'az204-authentication',
          'Implement user authentication and authorization',
          'Implement user authentication and authorization',
          'The Microsoft identity platform, Microsoft Entra ID, shared access signatures and Microsoft Graph.',
          'apply',
        ),
        objective(
          'az204-secure-solutions',
          'Implement secure Azure solutions',
          'Implement secure Azure solutions',
          'Azure App Configuration and Key Vault, keys, secrets and certificates, and managed identities.',
          'apply',
        ),
      ],
    },
    {
      id: 'az204-monitoring',
      title: 'Monitor and troubleshoot Azure solutions',
      officialWeightRange: [5, 10],
      objectives: [
        objective(
          'az204-application-insights',
          'Monitor and troubleshoot solutions by using Azure Monitor Application Insights',
          'Monitor and troubleshoot solutions by using Azure Monitor Application Insights',
          'Metrics, logs and traces, availability tests and alerts, and instrumenting an application.',
          'troubleshoot',
        ),
      ],
    },
    {
      id: 'az204-integration',
      title: 'Connect to and consume Azure services and third-party services',
      officialWeightRange: [20, 25],
      objectives: [
        objective(
          'az204-api-management',
          'Implement Azure API Management',
          'Implement Azure API Management',
          'API Management instances, creating and documenting APIs, access and policies.',
          'apply',
        ),
        objective(
          'az204-events',
          'Develop event-based solutions',
          'Develop event-based solutions',
          'Azure Event Grid and Azure Event Hubs.',
          'apply',
        ),
        objective(
          'az204-messages',
          'Develop message-based solutions',
          'Develop message-based solutions',
          'Azure Service Bus and Azure Queue Storage.',
          'apply',
        ),
      ],
    },
  ],
};
