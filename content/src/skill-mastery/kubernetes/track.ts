import type { QuestionSource, TrackSource } from '@pracstack/content-model';
import { administrationQuestions } from './administration';
import { configQuestions } from './config';
import { coreQuestions } from './core';
import { networkingQuestions } from './networking';
import { storageSecurityQuestions } from './storage-security';

const BANK: Readonly<Record<string, readonly QuestionSource[]>> = {
  ...coreQuestions,
  ...configQuestions,
  ...networkingQuestions,
  ...storageSecurityQuestions,
  ...administrationQuestions,
};

const questions = (skillId: string): readonly QuestionSource[] => BANK[skillId] ?? [];

/**
 * Kubernetes, from the architecture and the first Pod to networking, storage,
 * security, packaging, cluster administration and troubleshooting. The skills
 * cover the competencies of the CKA and CKAD curricula (Kubernetes v1.37;
 * content/src/certifications/k8s-cka.ts and k8s-ckad.ts map them), and the
 * track stands on its own as a Kubernetes course.
 *
 * PracStack has no cluster for learners: every question is built around a
 * realistic artifact (a manifest, a kubectl command and its output, events or
 * logs) shown as text, and asks what it does, why it fails or how to change
 * it. That teaches and tests understanding. It does not replace practice on a
 * real cluster, which the CKA and CKAD exams require: they are solved at a
 * command line.
 */
export const kubernetesTrack: TrackSource = {
  id: 'kubernetes',
  name: 'Kubernetes',
  category: 'enterprise',
  description:
    'Kubernetes for developers and administrators: the architecture and kubectl, Pods and workload resources, rollouts, configuration and Secrets, resources and scheduling, probes and debugging, Services, Ingress and the Gateway API, network policies, storage, RBAC and security contexts, Helm and Kustomize, cluster lifecycle with kubeadm, and troubleshooting. You read manifests, commands and their output and decide what they do; nothing runs in the browser, so practice on a cluster of your own as you go. Covers the topics of the CKA and CKAD curricula; those exams are hands-on, so questions here are preparation, not a substitute for cluster practice.',
  topics: [
    {
      id: 'k8s-core',
      name: 'Core concepts and workloads',
      description:
        'How a cluster is put together, how to talk to it, and the resources that run applications.',
      skills: [
        {
          id: 'k8s-architecture',
          name: 'Cluster architecture and kubectl',
          description:
            'The control plane and node components, the API and its objects, desired state and controllers, namespaces, labels and selectors, declarative manifests, kubeconfig contexts, and working with kubectl.',
          objectives: [
            'Name the control plane and node components and what each does.',
            'Read a manifest and explain apiVersion, kind, metadata, spec and status.',
            'Use kubectl to create, inspect, explain and change resources in the right namespace and context.',
          ],
          questions: questions('k8s-architecture'),
        },
        {
          id: 'k8s-pods',
          prerequisites: ['k8s-architecture'],
          name: 'Pods and multi-container patterns',
          description:
            'Pods as the unit of scheduling: containers that share a network and volumes, the Pod lifecycle and phases, restart policies, init containers, sidecars and other multi-container patterns, and ephemeral containers.',
          objectives: [
            'Read a Pod manifest and predict how it starts and restarts.',
            'Choose between an init container, a sidecar and a separate Pod.',
            'Read a Pod status and say what state each container is in.',
          ],
          questions: questions('k8s-pods'),
        },
        {
          id: 'k8s-workloads',
          prerequisites: ['k8s-pods'],
          name: 'Workload resources',
          description:
            'Choosing and using the right workload resource: Deployments and ReplicaSets, DaemonSets, StatefulSets, Jobs and CronJobs, and the primitives that make applications self-healing.',
          objectives: [
            'Choose a workload resource for an application.',
            'Explain how a Deployment, its ReplicaSets and its Pods relate.',
            'Read a Job or CronJob and predict when and how often it runs.',
          ],
          questions: questions('k8s-workloads'),
        },
        {
          id: 'k8s-rollouts',
          prerequisites: ['k8s-workloads'],
          name: 'Rolling updates, rollbacks and deployment strategies',
          description:
            'Updating applications: rolling updates and their settings, rollout status, history and rollbacks, the Recreate strategy, and implementing blue/green and canary releases with Kubernetes primitives.',
          objectives: [
            'Predict how a rolling update proceeds from maxSurge and maxUnavailable.',
            'Roll back a Deployment and read its rollout history.',
            'Implement a blue/green or canary release with Deployments, labels and Services.',
          ],
          questions: questions('k8s-rollouts'),
        },
      ],
    },
    {
      id: 'k8s-configuration-scheduling',
      name: 'Configuration, resources and observability',
      description:
        'Configuring applications, giving them the resources and placement they need, and seeing what they are doing.',
      skills: [
        {
          id: 'k8s-configuration',
          prerequisites: ['k8s-pods'],
          name: 'ConfigMaps and Secrets',
          description:
            'Configuring applications with ConfigMaps and Secrets: creating them, consuming them as environment variables and as mounted files, updates and what picks them up, immutability, and what a Secret does and does not protect.',
          objectives: [
            'Create a ConfigMap or Secret and consume it in a Pod.',
            'Predict whether a running Pod sees a changed value.',
            'Explain how Secrets are stored and what limits access to them.',
          ],
          questions: questions('k8s-configuration'),
        },
        {
          id: 'k8s-resources-scheduling',
          prerequisites: ['k8s-workloads'],
          name: 'Resources, scheduling and autoscaling',
          description:
            'Requests and limits, quality-of-service classes, ResourceQuotas and LimitRanges, how the scheduler places Pods, node selectors and affinity, taints and tolerations, topology spread, priority, and workload autoscaling.',
          objectives: [
            'Set requests and limits and predict what happens when a container exceeds them.',
            'Explain why a Pod is Pending and steer Pods to or away from nodes.',
            'Configure a HorizontalPodAutoscaler and say what it needs to work.',
          ],
          questions: questions('k8s-resources-scheduling'),
        },
        {
          id: 'k8s-observability',
          prerequisites: ['k8s-pods'],
          name: 'Probes, logs and debugging applications',
          description:
            'Keeping applications healthy and finding out what is wrong: liveness, readiness and startup probes, container logs, events, resource usage with kubectl top, kubectl describe and debug, and API deprecations.',
          objectives: [
            'Choose and configure liveness, readiness and startup probes.',
            'Find the cause of a failing Pod from its status, events and logs.',
            'Debug a running or crashed container, and handle a deprecated API version.',
          ],
          questions: questions('k8s-observability'),
        },
      ],
    },
    {
      id: 'k8s-networking',
      name: 'Services and networking',
      description:
        'How Pods reach each other, how applications are exposed, and how traffic is restricted.',
      skills: [
        {
          id: 'k8s-services',
          prerequisites: ['k8s-workloads'],
          name: 'Services, endpoints and DNS',
          description:
            'Connectivity between Pods, Services and their types (ClusterIP, NodePort, LoadBalancer, headless and ExternalName), selectors and EndpointSlices, ports and target ports, and name resolution with CoreDNS.',
          objectives: [
            'Choose a Service type and wire it to Pods with a selector and ports.',
            'Explain why a Service has no endpoints.',
            'Resolve a Service by its DNS name from the same or another namespace.',
          ],
          questions: questions('k8s-services'),
        },
        {
          id: 'k8s-ingress-gateway',
          prerequisites: ['k8s-services'],
          name: 'Ingress and the Gateway API',
          description:
            'Exposing HTTP applications: Ingress resources, Ingress controllers and classes, host and path rules and TLS, and the Gateway API with GatewayClass, Gateway and HTTPRoute.',
          objectives: [
            'Read an Ingress and say where a request is routed.',
            'Explain what an Ingress controller does and why an Ingress alone does nothing.',
            'Read a Gateway and an HTTPRoute and compare them with an Ingress.',
          ],
          questions: questions('k8s-ingress-gateway'),
        },
        {
          id: 'k8s-network-policies',
          prerequisites: ['k8s-services'],
          name: 'Network policies',
          description:
            'Restricting traffic between Pods: how NetworkPolicies select Pods, ingress and egress rules, pod, namespace and IP block selectors, default-deny policies, how policies combine, and the network plugin they depend on.',
          objectives: [
            'Read a NetworkPolicy and say which traffic it allows.',
            'Write a default-deny policy and open exactly what an application needs.',
            'Explain why a policy has no effect on a cluster.',
          ],
          questions: questions('k8s-network-policies'),
        },
      ],
    },
    {
      id: 'k8s-storage-security',
      name: 'Storage and security',
      description: 'Giving applications durable storage, and controlling who and what can do what.',
      skills: [
        {
          id: 'k8s-storage',
          prerequisites: ['k8s-pods'],
          name: 'Volumes, persistent volumes and storage classes',
          description:
            'Ephemeral and persistent volumes, PersistentVolumes and PersistentVolumeClaims, access modes, reclaim policies, storage classes and dynamic provisioning, volume binding modes, and expanding volumes.',
          objectives: [
            'Choose between an ephemeral volume and a persistent one.',
            'Explain how a claim binds to a volume and why a claim stays Pending.',
            'Configure a storage class, access mode and reclaim policy for a requirement.',
          ],
          questions: questions('k8s-storage'),
        },
        {
          id: 'k8s-rbac',
          prerequisites: ['k8s-architecture'],
          name: 'RBAC, ServiceAccounts and API access',
          description:
            'Authentication, authorization and admission control; role-based access control with Roles, ClusterRoles and their bindings; ServiceAccounts and their tokens; and checking access with kubectl auth can-i.',
          objectives: [
            'Read a Role and a binding and say exactly what they allow, and where.',
            'Give a workload the API access it needs through a ServiceAccount.',
            'Describe the path of an API request through authentication, authorization and admission.',
          ],
          questions: questions('k8s-rbac'),
        },
        {
          id: 'k8s-security-context',
          prerequisites: ['k8s-pods'],
          name: 'Security contexts and Pod security',
          description:
            'Application security in a Pod: security contexts at Pod and container level, running as non-root, capabilities, privilege escalation, read-only root file systems, seccomp, and Pod Security Standards with Pod Security Admission.',
          objectives: [
            'Read a securityContext and say what the container may do.',
            'Harden a Pod to meet the restricted Pod Security Standard.',
            'Explain why a Pod was rejected by Pod Security Admission.',
          ],
          questions: questions('k8s-security-context'),
        },
      ],
    },
    {
      id: 'k8s-administration',
      name: 'Cluster administration and troubleshooting',
      description:
        'Installing, extending and upgrading a cluster, packaging what runs on it, and finding out why it is not working.',
      skills: [
        {
          id: 'k8s-cluster-lifecycle',
          prerequisites: ['k8s-architecture'],
          name: 'Cluster installation and lifecycle with kubeadm',
          description:
            'Preparing infrastructure for a cluster, creating and joining nodes with kubeadm, highly available control planes, upgrading a cluster, draining and cordoning nodes, backing up and restoring etcd, and certificates.',
          objectives: [
            'Order the steps of a kubeadm installation and of a cluster upgrade.',
            'Take a node out of service safely and bring it back.',
            'Describe a highly available control plane and back up etcd.',
          ],
          questions: questions('k8s-cluster-lifecycle'),
        },
        {
          id: 'k8s-packaging-extensions',
          prerequisites: ['k8s-workloads'],
          name: 'Helm, Kustomize and extending Kubernetes',
          description:
            'Installing and managing applications with Helm, customizing manifests with Kustomize, custom resource definitions and operators, and the extension interfaces for networking, storage and container runtimes (CNI, CSI, CRI).',
          objectives: [
            'Install, upgrade and roll back a Helm release and override its values.',
            'Read a kustomization and predict the manifests it produces.',
            'Explain what a CRD and an operator add, and what CNI, CSI and CRI are for.',
          ],
          questions: questions('k8s-packaging-extensions'),
        },
        {
          id: 'k8s-troubleshooting',
          prerequisites: ['k8s-observability', 'k8s-services'],
          name: 'Troubleshooting clusters, nodes and networking',
          description:
            'Diagnosing a cluster: nodes that are NotReady, the kubelet and container runtime, control plane components and static Pods, cluster and application resource usage, container output streams, and Services and networking that do not work.',
          objectives: [
            'Find why a node is NotReady or a control plane component is down.',
            'Trace a request that fails between a client, a Service and its Pods.',
            'Work from symptoms to a cause with events, logs and component status.',
          ],
          questions: questions('k8s-troubleshooting'),
        },
      ],
    },
  ],
};
