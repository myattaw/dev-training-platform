import type { CertificationSource } from '@pracstack/content-model';
import { CHECKED_AT } from './helpers';
import { competency, HANDS_ON_NOTE, K8S_EXAM_NOTES } from './k8s-shared';

/**
 * Certified Kubernetes Administrator (CKA). Domains, weights and competencies
 * follow the Linux Foundation certification page and the CNCF curriculum
 * (Kubernetes v1.37), read on the check date; summaries are in our own words.
 * Every competency is hands-on, so this is listed as in progress: see
 * k8s-shared.ts.
 */
export const k8sCka: CertificationSource = {
  id: 'k8s-cka',
  version: 1,
  provider: 'linux-foundation',
  title: 'Certified Kubernetes Administrator',
  examCode: 'CKA',
  level: 'performance-based',
  examStatus: 'active',
  availability: 'in-progress',
  availabilityNote: HANDS_ON_NOTE,
  summary:
    'Installing, configuring, managing and troubleshooting Kubernetes clusters, tested by solving tasks at a command line. PracStack teaches the concepts; the exam needs practice on real clusters.',
  audience: 'Cluster administrators, platform and cloud engineers who run Kubernetes clusters.',
  prerequisites: [
    'The Docker and containers track, or equivalent knowledge of images and containers.',
    'Comfort at a Linux command line: files, services, logs and a terminal editor.',
    'A cluster of your own to practice on (kind, minikube, or kubeadm on virtual machines).',
  ],
  source: {
    guideUrl: 'https://github.com/cncf/curriculum',
    certificationUrl:
      'https://training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/',
    guideVersion: '1.37',
    checkedAt: CHECKED_AT,
    statusNote:
      'The exam runs on Kubernetes v1.37 and moves to each new minor version about four to eight weeks after its release, so the curriculum version changes several times a year.',
  },
  examFormat: {
    durationMinutes: 120,
    questionTypes: ['Performance-based tasks solved at a command line on live clusters'],
    notes: [
      ...K8S_EXAM_NOTES,
      'During the exam you may use the Kubernetes documentation and blog, the Helm documentation and the Gateway API documentation, in the browser of the exam desktop.',
    ],
  },
  domains: [
    {
      id: 'cka-storage',
      title: 'Storage',
      officialWeightPercent: 10,
      objectives: [
        competency(
          'cka-storage-classes',
          'Storage',
          'Implement storage classes and dynamic volume provisioning',
          'StorageClasses, provisioners, the default class, volume binding modes and how a claim gets a volume created for it.',
          ['k8s-storage'],
        ),
        competency(
          'cka-volume-types',
          'Storage',
          'Configure volume types, access modes and reclaim policies',
          'Ephemeral and persistent volume types, the access modes and what each allows, and what happens to a volume when its claim is deleted.',
          ['k8s-storage'],
        ),
        competency(
          'cka-pv-pvc',
          'Storage',
          'Manage persistent volumes and persistent volume claims',
          'Creating PersistentVolumes and claims, how they bind, using a claim in a Pod, expanding it, and finding out why a claim stays Pending.',
          ['k8s-storage'],
        ),
      ],
    },
    {
      id: 'cka-troubleshooting',
      title: 'Troubleshooting',
      officialWeightPercent: 30,
      objectives: [
        competency(
          'cka-ts-nodes',
          'Troubleshooting',
          'Troubleshoot clusters and nodes',
          'Nodes that are NotReady: node conditions, the kubelet and its logs, the container runtime and the network plugin.',
          ['k8s-troubleshooting'],
          'troubleshoot',
        ),
        competency(
          'cka-ts-components',
          'Troubleshooting',
          'Troubleshoot cluster components',
          'Control plane components running as static Pods, what each failure looks like, and working without a reachable API server.',
          ['k8s-troubleshooting'],
          'troubleshoot',
        ),
        competency(
          'cka-ts-usage',
          'Troubleshooting',
          'Monitor cluster and application resource usage',
          'Resource usage of nodes and Pods with kubectl top, what it depends on, and reading pressure conditions and evictions.',
          ['k8s-observability', 'k8s-troubleshooting'],
          'troubleshoot',
        ),
        competency(
          'cka-ts-output',
          'Troubleshooting',
          'Manage and evaluate container output streams',
          'Container logs from standard output and standard error: current and previous containers, several containers, and where the node keeps them.',
          ['k8s-observability', 'k8s-troubleshooting'],
          'troubleshoot',
        ),
        competency(
          'cka-ts-networking',
          'Troubleshooting',
          'Troubleshoot services and networking',
          'Services without endpoints, wrong ports, failing name resolution, network policies that block traffic, and kube-proxy.',
          ['k8s-troubleshooting', 'k8s-services'],
          'troubleshoot',
        ),
      ],
    },
    {
      id: 'cka-workloads',
      title: 'Workloads & Scheduling',
      officialWeightPercent: 15,
      objectives: [
        competency(
          'cka-wl-rollouts',
          'Workloads & Scheduling',
          'Understand application deployments and how to perform rolling update and rollbacks',
          'Deployments and ReplicaSets, rolling updates and their settings, rollout status and history, and rolling back.',
          ['k8s-rollouts', 'k8s-workloads'],
        ),
        competency(
          'cka-wl-config',
          'Workloads & Scheduling',
          'Use ConfigMaps and Secrets to configure applications',
          'Creating ConfigMaps and Secrets and consuming them as environment variables and mounted files.',
          ['k8s-configuration'],
        ),
        competency(
          'cka-wl-autoscaling',
          'Workloads & Scheduling',
          'Configure workload autoscaling',
          'The HorizontalPodAutoscaler, the metrics and requests it depends on, and how it chooses a replica count.',
          ['k8s-resources-scheduling'],
        ),
        competency(
          'cka-wl-self-healing',
          'Workloads & Scheduling',
          'Understand the primitives used to create robust, self-healing, application deployments',
          'Workload resources that replace failed Pods, restart policies, and probes that restart containers or take them out of rotation.',
          ['k8s-workloads', 'k8s-pods', 'k8s-observability'],
        ),
        competency(
          'cka-wl-scheduling',
          'Workloads & Scheduling',
          'Configure Pod admission and scheduling (limits, node affinity, etc.)',
          'Requests and limits, LimitRanges and ResourceQuotas, node selectors and affinity, taints and tolerations, and why a Pod stays Pending.',
          ['k8s-resources-scheduling'],
        ),
      ],
    },
    {
      id: 'cka-cluster',
      title: 'Cluster Architecture, Installation & Configuration',
      officialWeightPercent: 25,
      objectives: [
        competency(
          'cka-cl-rbac',
          'Cluster Architecture, Installation & Configuration',
          'Manage role based access control (RBAC)',
          'Roles, ClusterRoles and their bindings, ServiceAccounts, and checking what a subject may do.',
          ['k8s-rbac'],
        ),
        competency(
          'cka-cl-infrastructure',
          'Cluster Architecture, Installation & Configuration',
          'Prepare underlying infrastructure for installing a Kubernetes cluster',
          'What a node needs before installation: a container runtime, kernel and network settings, and the Kubernetes packages.',
          ['k8s-cluster-lifecycle'],
        ),
        competency(
          'cka-cl-kubeadm',
          'Cluster Architecture, Installation & Configuration',
          'Create and manage Kubernetes clusters using kubeadm',
          'Initializing a control plane, installing a network plugin and joining nodes with kubeadm.',
          ['k8s-cluster-lifecycle'],
        ),
        competency(
          'cka-cl-lifecycle',
          'Cluster Architecture, Installation & Configuration',
          'Manage the lifecycle of Kubernetes clusters',
          'Upgrading a cluster in the right order, draining and cordoning nodes, backing up and restoring etcd, and certificates.',
          ['k8s-cluster-lifecycle'],
        ),
        competency(
          'cka-cl-ha',
          'Cluster Architecture, Installation & Configuration',
          'Implement and configure a highly-available control plane',
          'Several control plane nodes behind a load balancer, stacked and external etcd, and etcd quorum.',
          ['k8s-cluster-lifecycle', 'k8s-architecture'],
        ),
        competency(
          'cka-cl-helm-kustomize',
          'Cluster Architecture, Installation & Configuration',
          'Use Helm and Kustomize to install cluster components',
          'Installing, upgrading and rolling back Helm releases with values, and building manifests from a kustomization.',
          ['k8s-packaging-extensions'],
        ),
        competency(
          'cka-cl-interfaces',
          'Cluster Architecture, Installation & Configuration',
          'Understand extension interfaces (CNI, CSI, CRI, etc.)',
          'The plugin interfaces for Pod networking, storage and container runtimes, and what each is responsible for.',
          ['k8s-packaging-extensions'],
        ),
        competency(
          'cka-cl-crds',
          'Cluster Architecture, Installation & Configuration',
          'Understand CRDs, install and configure operators',
          'Custom resource definitions, custom resources, and operators that act on them.',
          ['k8s-packaging-extensions'],
        ),
      ],
    },
    {
      id: 'cka-networking',
      title: 'Services & Networking',
      officialWeightPercent: 20,
      objectives: [
        competency(
          'cka-net-pods',
          'Services & Networking',
          'Understand connectivity between Pods',
          'The Pod network model: every Pod has an address, Pods reach each other directly, and Pod addresses do not last.',
          ['k8s-services'],
        ),
        competency(
          'cka-net-policies',
          'Services & Networking',
          'Define and enforce Network Policies',
          'Selecting Pods, ingress and egress rules, default-deny policies, how policies combine, and the plugin that enforces them.',
          ['k8s-network-policies'],
        ),
        competency(
          'cka-net-services',
          'Services & Networking',
          'Use ClusterIP, NodePort, LoadBalancer service types and endpoints',
          'Service types, selectors, ports and target ports, and the endpoints behind a Service.',
          ['k8s-services'],
        ),
        competency(
          'cka-net-gateway',
          'Services & Networking',
          'Use the Gateway API to manage Ingress traffic',
          'GatewayClass, Gateway and HTTPRoute, how routes attach to gateways, and how this compares with Ingress.',
          ['k8s-ingress-gateway'],
        ),
        competency(
          'cka-net-ingress',
          'Services & Networking',
          'Know how to use Ingress controllers and Ingress resources',
          'Ingress rules by host and path, TLS, Ingress classes, and the controller that makes an Ingress work.',
          ['k8s-ingress-gateway'],
        ),
        competency(
          'cka-net-dns',
          'Services & Networking',
          'Understand and use CoreDNS',
          'Service and Pod DNS names, search domains, and the CoreDNS Deployment and its configuration.',
          ['k8s-services'],
        ),
      ],
    },
  ],
};
