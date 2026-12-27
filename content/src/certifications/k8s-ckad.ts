import type { CertificationSource } from '@pracstack/content-model';
import { CHECKED_AT } from './helpers';
import { competency, HANDS_ON_NOTE, K8S_EXAM_NOTES } from './k8s-shared';

/**
 * Certified Kubernetes Application Developer (CKAD). Domains, weights and
 * competencies follow the Linux Foundation certification page and the CNCF
 * curriculum (Kubernetes v1.37), read on the check date; summaries are in our
 * own words. Every competency is hands-on, so this is listed as in progress:
 * see k8s-shared.ts.
 */
export const k8sCkad: CertificationSource = {
  id: 'k8s-ckad',
  version: 1,
  provider: 'linux-foundation',
  title: 'Certified Kubernetes Application Developer',
  examCode: 'CKAD',
  level: 'performance-based',
  examStatus: 'active',
  availability: 'in-progress',
  availabilityNote: HANDS_ON_NOTE,
  summary:
    'Designing, building, deploying and configuring applications on Kubernetes, tested by solving tasks at a command line. PracStack teaches the concepts; the exam needs practice on a real cluster.',
  audience: 'Developers and engineers who build, deploy and configure applications on Kubernetes.',
  prerequisites: [
    'The Docker and containers track, or equivalent knowledge of images and containers.',
    'Comfort at a Linux command line and with a terminal editor.',
    'A cluster of your own to practice on (kind, minikube or similar).',
  ],
  source: {
    guideUrl: 'https://github.com/cncf/curriculum',
    certificationUrl:
      'https://training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/',
    guideVersion: '1.37',
    checkedAt: CHECKED_AT,
    statusNote:
      'The exam runs on Kubernetes v1.37 and moves to each new minor version about four to eight weeks after its release, so the curriculum version changes several times a year.',
  },
  examFormat: {
    durationMinutes: 120,
    questionTypes: ['Performance-based tasks solved at a command line on a live cluster'],
    notes: [
      ...K8S_EXAM_NOTES,
      'During the exam you may use the Kubernetes documentation and blog and the Helm documentation, in the browser of the exam desktop.',
    ],
  },
  domains: [
    {
      id: 'ckad-design-build',
      title: 'Application Design and Build',
      officialWeightPercent: 20,
      objectives: [
        competency(
          'ckad-db-images',
          'Application Design and Build',
          'Define, build and modify container images',
          'Writing and changing a Dockerfile, building and tagging an image, and pushing it to a registry.',
          ['dkr-dockerfile', 'dkr-build-optimization', 'dkr-registries'],
        ),
        competency(
          'ckad-db-workloads',
          'Application Design and Build',
          'Choose and use the right workload resource (Deployment, DaemonSet, CronJob, etc.)',
          'Deployments, DaemonSets, StatefulSets, Jobs and CronJobs, and which fits an application.',
          ['k8s-workloads'],
        ),
        competency(
          'ckad-db-multi-container',
          'Application Design and Build',
          'Understand multi-container Pod design patterns (e.g. sidecar, init and others)',
          'Init containers, sidecars and other patterns of containers that share a Pod.',
          ['k8s-pods'],
        ),
        competency(
          'ckad-db-volumes',
          'Application Design and Build',
          'Utilize persistent and ephemeral volumes',
          'Ephemeral volumes such as emptyDir, and persistent storage through claims.',
          ['k8s-storage'],
        ),
      ],
    },
    {
      id: 'ckad-deployment',
      title: 'Application Deployment',
      officialWeightPercent: 20,
      objectives: [
        competency(
          'ckad-dep-strategies',
          'Application Deployment',
          'Use Kubernetes primitives to implement common deployment strategies (e.g. blue/green or canary)',
          'Blue/green and canary releases built from Deployments, labels and Services.',
          ['k8s-rollouts'],
        ),
        competency(
          'ckad-dep-rolling',
          'Application Deployment',
          'Understand Deployments and how to perform rolling updates',
          'How a Deployment rolls out a change, the settings that control it, and rolling back.',
          ['k8s-rollouts', 'k8s-workloads'],
        ),
        competency(
          'ckad-dep-helm',
          'Application Deployment',
          'Use the Helm package manager to deploy existing packages',
          'Installing, upgrading and rolling back a chart and overriding its values.',
          ['k8s-packaging-extensions'],
        ),
        competency(
          'ckad-dep-kustomize',
          'Application Deployment',
          'Kustomize',
          'Customizing manifests with a kustomization: overlays, patches, images and generators.',
          ['k8s-packaging-extensions'],
        ),
      ],
    },
    {
      id: 'ckad-observability',
      title: 'Application Observability and Maintenance',
      officialWeightPercent: 15,
      objectives: [
        competency(
          'ckad-obs-deprecations',
          'Application Observability and Maintenance',
          'Understand API deprecations',
          'API versions that are deprecated and removed, and moving a manifest to a served version.',
          ['k8s-observability'],
        ),
        competency(
          'ckad-obs-probes',
          'Application Observability and Maintenance',
          'Implement probes and health checks',
          'Liveness, readiness and startup probes, their handlers and timing.',
          ['k8s-observability'],
        ),
        competency(
          'ckad-obs-cli',
          'Application Observability and Maintenance',
          'Use built-in CLI tools to monitor Kubernetes applications',
          'Watching applications with kubectl get, describe, top and events.',
          ['k8s-observability'],
        ),
        competency(
          'ckad-obs-logs',
          'Application Observability and Maintenance',
          'Utilize container logs',
          'Reading the logs of current and previous containers, and of one container among several.',
          ['k8s-observability'],
        ),
        competency(
          'ckad-obs-debugging',
          'Application Observability and Maintenance',
          'Debugging in Kubernetes',
          'Finding why a Pod does not start or keeps restarting, and debugging a running or crashed container.',
          ['k8s-observability', 'k8s-troubleshooting'],
          'troubleshoot',
        ),
      ],
    },
    {
      id: 'ckad-environment',
      title: 'Application Environment, Configuration and Security',
      officialWeightPercent: 25,
      objectives: [
        competency(
          'ckad-env-extensions',
          'Application Environment, Configuration and Security',
          'Discover and use resources that extend Kubernetes (CRD, Operators)',
          'Finding custom resource definitions on a cluster and creating custom resources for an operator.',
          ['k8s-packaging-extensions'],
        ),
        competency(
          'ckad-env-auth',
          'Application Environment, Configuration and Security',
          'Understand authentication, authorization and admission control',
          'The path of an API request through authentication, authorization and admission, and role-based access control.',
          ['k8s-rbac'],
        ),
        competency(
          'ckad-env-quotas',
          'Application Environment, Configuration and Security',
          'Understand requests, limits, quotas',
          'Requests and limits, quality-of-service classes, LimitRanges and ResourceQuotas.',
          ['k8s-resources-scheduling'],
        ),
        competency(
          'ckad-env-configmaps',
          'Application Environment, Configuration and Security',
          'Understand ConfigMaps',
          'Creating ConfigMaps and consuming them as environment variables and files.',
          ['k8s-configuration'],
        ),
        competency(
          'ckad-env-resources',
          'Application Environment, Configuration and Security',
          'Define resource requirements',
          'Setting CPU and memory requests and limits for a container.',
          ['k8s-resources-scheduling'],
        ),
        competency(
          'ckad-env-secrets',
          'Application Environment, Configuration and Security',
          'Create & consume Secrets',
          'Creating Secrets of the common types and consuming them, and what a Secret protects.',
          ['k8s-configuration'],
        ),
        competency(
          'ckad-env-serviceaccounts',
          'Application Environment, Configuration and Security',
          'Understand ServiceAccounts',
          'ServiceAccounts as the identity of a workload, their tokens, and giving them API access.',
          ['k8s-rbac'],
        ),
        competency(
          'ckad-env-security',
          'Application Environment, Configuration and Security',
          'Understand Application Security (SecurityContexts, Capabilities, etc.)',
          'Security contexts, running as non-root, capabilities and Pod Security Standards.',
          ['k8s-security-context'],
        ),
      ],
    },
    {
      id: 'ckad-networking',
      title: 'Services and Networking',
      officialWeightPercent: 20,
      objectives: [
        competency(
          'ckad-net-policies',
          'Services and Networking',
          'Demonstrate basic understanding of NetworkPolicies',
          'Reading a NetworkPolicy and saying which traffic it allows.',
          ['k8s-network-policies'],
        ),
        competency(
          'ckad-net-services',
          'Services and Networking',
          'Provide and troubleshoot access to applications via services',
          'Exposing an application with a Service and finding out why it cannot be reached.',
          ['k8s-services'],
          'troubleshoot',
        ),
        competency(
          'ckad-net-ingress',
          'Services and Networking',
          'Use Ingress rules to expose applications',
          'Ingress rules by host and path, and the controller they depend on.',
          ['k8s-ingress-gateway'],
        ),
      ],
    },
  ],
};
