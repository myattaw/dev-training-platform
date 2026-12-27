import type { LessonSource } from '@pracstack/content-model';
import { doc, text, yaml } from '../helpers';

const VERSIONS = 'Kubernetes v1.37 and kubectl v1.37';

const storageLesson: LessonSource = {
  skillId: 'k8s-storage',
  version: 1,
  versions: VERSIONS,
  summary:
    'Where a Pod keeps its files: volumes that live and die with the Pod, PersistentVolumes and claims that outlive it, and the storage classes that create volumes on demand.',
  introduction: [
    {
      kind: 'paragraph',
      text: "You know from containers that a file written inside a container lands in a writable layer that belongs to that one container. Kubernetes makes this more pressing, because it replaces containers all the time. When a container crashes, the kubelet (the agent on each node that runs Pods) starts a new container from the image, and everything the old one wrote outside a volume is gone. A second problem is sharing: two containers in one Pod have separate file systems and cannot see each other's files.",
    },
    {
      kind: 'paragraph',
      text: 'A volume solves both. A volume is a directory that is made available to the containers of a Pod, backed by something outside the container file system. It is declared in two places. `spec.volumes` lists the volumes of the Pod, each with a name and a type that says where the data comes from. `volumeMounts` in each container says at which path that container wants to see which volume, by name. A mount whose name matches no volume of the Pod is a validation error, and the same volume can be mounted into several containers at different paths.',
    },
    {
      kind: 'paragraph',
      text: 'Volume types fall into two groups by lifetime. Ephemeral volumes belong to the Pod: they are created with it and deleted with it. They survive a container restart, which is already more than the writable layer does, but not the deletion of the Pod. Persistent volumes have a life of their own. The data is kept somewhere outside the Pod, such as a network disk, and a new Pod can pick it up again, on another node if the storage allows.',
    },
    {
      kind: 'list',
      items: [
        '`emptyDir`: an empty directory on the node, created when the Pod is assigned to the node and deleted when the Pod leaves it. Scratch space, and the usual way to share files between the containers of a Pod.',
        '`configMap`, `secret`, `downwardAPI`: read-only files generated from a ConfigMap, a Secret, or fields of the Pod itself (its labels, annotations, name). `projected` combines several of these sources in one directory.',
        'Generic ephemeral volume (`ephemeral` with a `volumeClaimTemplate`): storage from a storage class with the lifetime of the Pod. Kubernetes creates a claim named `<pod>-<volume>` that the Pod owns, and deletes it with the Pod.',
        '`hostPath`: a file or directory of the node. It outlives the Pod but belongs to one node, and it opens the node file system to the container. Avoid it unless you are writing a node-level agent.',
        '`persistentVolumeClaim`: a reference to a claim, which leads to persistent storage. This is the type for data that matters.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Persistent storage is split over two objects so that application authors do not need to know the storage system. A PersistentVolume (PV) is a cluster-scoped object that represents one piece of real storage: its capacity, its access modes, and how to reach it. A PersistentVolumeClaim (PVC) is a namespaced request: "I need 20Gi that I can mount read-write". The control plane binds a claim to a volume that satisfies it, one to one, and the Pod refers to the claim by name. A Pod can only use a claim in its own namespace.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  pod["Pod: volumes entry with claimName"] --> pvc["PersistentVolumeClaim (namespaced request)"]
  pvc -->|bound one to one| pv["PersistentVolume (cluster-scoped)"]
  pv --> disk[("Storage: network disk, NFS share, local disk")]
  pvc -.->|storageClassName| sc["StorageClass"]
  sc -.->|provisioner creates| pv`,
      caption:
        'A Pod names a PersistentVolumeClaim in its volumes list. The claim is a namespaced request that is bound one to one to a cluster-scoped PersistentVolume, which represents real storage such as a network disk, an NFS share or a local disk. With dynamic provisioning, the claim names a StorageClass, and the provisioner of that class creates the PersistentVolume for the claim.',
    },
    {
      kind: 'paragraph',
      text: 'Volumes come into existence in one of two ways. With static provisioning, an administrator creates PV objects by hand for storage that already exists, and claims are matched against them. With dynamic provisioning, a StorageClass names a provisioner (today a CSI driver, a plug-in that talks to a storage system), and a new volume of exactly the requested size is created whenever a claim asks for that class. The life of a volume then has four stages: provisioning, binding to a claim, use by Pods, and reclaiming after the claim is deleted.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Run everything in this lesson on a cluster of your own: kind, minikube and similar local clusters ship with a default storage class. Create a claim, watch it with `kubectl get pvc -w`, write a file from a Pod, delete the Pod and start another one with the same claim. Then delete the claim and look at `kubectl get pv`.',
    },
  ],
  concepts: [
    {
      term: '`emptyDir` and its options',
      text: 'By default an `emptyDir` lives on the disk of the node. `medium: Memory` makes it a tmpfs, a file system held in RAM: fast, never written to disk, and every file counts against the memory limit of the container that wrote it. `sizeLimit` caps how much the volume may hold. In both forms the data survives container crashes and is deleted for good when the Pod is removed from the node.',
    },
    {
      term: 'How a claim finds a volume',
      text: 'A claim binds to a volume when four things agree. The `storageClassName` must be the same. The volume must offer the access mode the claim requests. The capacity of the volume must be at least the requested size; a larger volume is fine, and the claim then reports the full capacity of the volume. If the claim has a `selector`, the labels of the volume must match it as well. A claim with no match stays Pending for as long as it takes, and binds as soon as a suitable volume appears. A claim with a selector is never provisioned dynamically.',
    },
    {
      term: 'Access modes',
      text: '`ReadWriteOnce` (shown as RWO): read-write by a single node; several Pods on that node can share the volume. `ReadOnlyMany` (ROX): read-only by many nodes. `ReadWriteMany` (RWX): read-write by many nodes, which needs storage that supports it, such as a network file system. `ReadWriteOncePod` (RWOP): read-write by one single Pod in the whole cluster, for CSI volumes. Access modes describe what the storage can do and are used for matching; they are not a write-protection feature.',
    },
    {
      term: 'Phases and reclaim policies',
      text: 'A PV is `Available` (free), `Bound` (bound to a claim), `Released` (its claim was deleted, the storage is not yet reclaimed) or `Failed` (automatic reclamation failed). What happens after the claim is deleted is decided by `persistentVolumeReclaimPolicy` on the PV. `Delete` removes the PV and the storage behind it. `Retain` keeps both: the PV becomes Released, still holds the data and the reference to the old claim, and is not bound again until an administrator cleans it up. A third policy, `Recycle`, is deprecated; use dynamic provisioning instead.',
    },
    {
      term: 'StorageClass',
      text: 'A StorageClass describes a kind of storage that can be created on demand. `provisioner` names the driver, and `parameters` are passed to it and mean whatever the driver defines. `reclaimPolicy` is copied to each PV it creates and defaults to `Delete`. `volumeBindingMode` defaults to `Immediate`; `allowVolumeExpansion: true` permits growing claims. Except for `allowVolumeExpansion`, these fields cannot be changed once the class exists. `kubectl get storageclass` (short: `sc`) shows them as columns.',
    },
    {
      term: 'The default class and the empty string',
      text: 'A class with the annotation `storageclass.kubernetes.io/is-default-class: "true"` is the default; kubectl prints `(default)` after its name. A claim that leaves out `storageClassName` receives the default class. A claim with `storageClassName: ""` is different: it explicitly asks for a volume without a class, which switches dynamic provisioning off, so it can only bind to a pre-created PV that has no class either.',
    },
    {
      term: 'Volume binding mode',
      text: 'With `Immediate`, a volume is provisioned and bound the moment the claim is created, before any Pod exists. If the storage is tied to a zone or a node, the volume may end up where the Pod cannot run. `WaitForFirstConsumer` delays provisioning and binding until a Pod that uses the claim is scheduled, so that the volume is created where that Pod will run. Until then the claim is Pending, and that is normal.',
    },
    {
      term: 'Expanding a claim and protection against deletion',
      text: 'To grow a volume, raise `spec.resources.requests.storage` in the claim. This works only if the class has `allowVolumeExpansion: true`; the existing volume is resized, and shrinking is not supported. Deleting is guarded too: a claim that a Pod still uses carries the finalizer `kubernetes.io/pvc-protection`. After `kubectl delete pvc` it shows `Terminating` and is only removed once no Pod uses it.',
    },
    {
      term: 'Volume mode and StatefulSet claim templates',
      text: '`volumeMode` is `Filesystem` by default: the volume is mounted as a directory through `volumeMounts`. With `Block` the container receives a raw block device instead, listed under `volumeDevices` with a `devicePath`. A StatefulSet can create claims itself: for every entry in `volumeClaimTemplates`, each Pod gets its own claim named `<template>-<pod>`, for example `www-web-0`. These claims are kept when the StatefulSet is scaled down or deleted, unless a retention policy says otherwise.',
    },
  ],
  examples: [
    {
      title: 'A claim, and a Pod that uses it',
      goal: 'Give a single-replica application 5Gi of storage from the default class that survives the Pod.',
      code: yaml(`apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: guestbook-data
  namespace: demo
spec:
  accessModes: ["ReadWriteOnce"]
  resources:
    requests:
      storage: 5Gi
---
apiVersion: v1
kind: Pod
metadata:
  name: guestbook
  namespace: demo
spec:
  containers:
    - name: guestbook
      image: registry.example.com/guestbook:1.0
      volumeMounts:
        - name: data
          mountPath: /var/lib/guestbook
  volumes:
    - name: data
      persistentVolumeClaim:
        claimName: guestbook-data`),
      steps: [
        'The claim has no `storageClassName`, so it receives the default class of the cluster, whose provisioner creates a 5Gi volume.',
        'The Pod lists the claim under `volumes` with `claimName`, and the container mounts that volume by its name, `data`.',
        'Claim and Pod are in the same namespace, `demo`. A claim in another namespace would not be found, and the Pod would stay Pending.',
        'Delete the Pod and create it again: the files under `/var/lib/guestbook` are still there, because they live in the volume behind the claim.',
      ],
    },
    {
      title: 'Reading why a claim is Pending',
      goal: 'Find out from status and events whether a Pending claim is a problem.',
      code: text(`$ kubectl get pvc -n demo
NAME          STATUS    VOLUME   CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
tiles-cache   Pending                                      local-ssd      <unset>                 3m

$ kubectl describe pvc tiles-cache -n demo
...
Events:
  Type    Reason                Age                 From                         Message
  ----    ------                ----                ----                         -------
  Normal  WaitForFirstConsumer  5s (x13 over 3m)    persistentvolume-controller  waiting for first consumer to be created before binding`),
      steps: [
        'Start with `kubectl get pvc`: STATUS is Pending and VOLUME is empty, so nothing is bound yet.',
        '`kubectl describe pvc` shows the events. The reason is `WaitForFirstConsumer` and the type is Normal: the class uses delayed binding and is waiting for a Pod.',
        'Nothing is broken. Once a Pod that uses `tiles-cache` is scheduled, the volume is provisioned for the node or zone of that Pod and the claim becomes Bound.',
        'Other events tell other stories: `ProvisioningFailed` with "storageclass ... not found" means the class name in the claim is wrong, and "no persistent volumes available for this claim and no storage class is set" means there is neither a matching PV nor a default class.',
      ],
    },
    {
      title: 'A storage class for data you want to keep',
      goal: 'Define a class whose volumes follow the Pod to the right zone, can grow, and are not destroyed with their claim.',
      code: yaml(`apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: durable
provisioner: csi.disks.example
parameters:
  type: ssd
reclaimPolicy: Retain
volumeBindingMode: WaitForFirstConsumer
allowVolumeExpansion: true`),
      steps: [
        '`provisioner` and `parameters` belong to the storage driver; the values here are invented. Your cluster documents its own.',
        '`reclaimPolicy: Retain` means that deleting a claim leaves the PV in phase Released with the data intact. Without the line, the policy would be `Delete`.',
        '`volumeBindingMode: WaitForFirstConsumer` creates each volume only when its Pod is scheduled. Without the line, the mode would be `Immediate`.',
        '`allowVolumeExpansion: true` lets you later edit a claim from, say, 5Gi to 8Gi. Check with `kubectl get sc`: the ALLOWVOLUMEEXPANSION column shows `true`.',
      ],
    },
    {
      title: 'What is left after deleting a claim',
      goal: 'Follow a statically provisioned volume with the `Retain` policy through its phases.',
      code: text(`$ kubectl get pv
NAME        CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS   CLAIM                 STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
nfs-pv-01   100Gi      RWX            Retain           Bound    demo/photo-library    nfs-manual     <unset>                          45d

$ kubectl delete pvc photo-library -n demo
persistentvolumeclaim "photo-library" deleted

$ kubectl get pv
NAME        CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS     CLAIM                 STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
nfs-pv-01   100Gi      RWX            Retain           Released   demo/photo-library    nfs-manual     <unset>                          45d`),
      steps: [
        'Before: the volume is Bound, and the CLAIM column names the claim as `<namespace>/<name>`.',
        'No Pod uses the claim, so it is deleted at once. Had a Pod been using it, the claim would have shown `Terminating` until that Pod was gone.',
        'After: the volume is Released, not Available. The data is still on it, and the CLAIM column still points at the deleted claim.',
        'A new claim, even one with the same name, does not bind to a Released volume. An administrator decides what happens to the data and then recreates the PV or clears its claim reference.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Treating `emptyDir` as durable storage',
      text: 'Because an `emptyDir` survives container restarts, it can look persistent during a quick test. It is not: a rollout, a node drain or a `kubectl delete pod` removes the Pod and the directory with it. Anything that must outlive the Pod needs a PersistentVolumeClaim.',
    },
    {
      title: 'Reading `ReadWriteOnce` as "one Pod"',
      text: 'The "once" counts nodes. Two Pods on the same node can both mount an RWO volume read-write, while a Pod on a second node cannot. If the requirement is really a single Pod, use `ReadWriteOncePod`; if replicas on several nodes must write the same files, you need `ReadWriteMany` and storage that provides it.',
    },
    {
      title: 'Confusing a missing class with an empty class',
      text: 'Leaving `storageClassName` out means "use the default class". Writing `storageClassName: ""` means "no class, and do not provision anything". The second form is right for binding to a hand-made PV without a class, and a common reason for a claim that stays Pending on a cluster where dynamic provisioning otherwise works.',
    },
    {
      title: 'Assuming that deleting a claim keeps the data',
      text: 'Dynamically provisioned volumes inherit `Delete` from their class unless the class says `Retain`. Deleting the claim then deletes the PV and the disk. Check the RECLAIM POLICY column of `kubectl get pv` first, and patch `spec.persistentVolumeReclaimPolicy` of the PV to `Retain` if the data must stay.',
    },
    {
      title: 'Using `hostPath` for application data',
      text: 'A `hostPath` volume works on a one-node test cluster and then fails quietly on a real one: each node has its own directory, so a rescheduled Pod finds different files or none. It also gives the container access to the file system of the node, which the baseline Pod Security Standard forbids. Use a claim, or `emptyDir` for scratch data.',
    },
  ],
  docs: [
    doc('Kubernetes: Volumes', 'https://kubernetes.io/docs/concepts/storage/volumes/'),
    doc(
      'Kubernetes: Persistent Volumes',
      'https://kubernetes.io/docs/concepts/storage/persistent-volumes/',
    ),
    doc(
      'Kubernetes: Storage Classes',
      'https://kubernetes.io/docs/concepts/storage/storage-classes/',
    ),
    doc(
      'Kubernetes: Ephemeral Volumes',
      'https://kubernetes.io/docs/concepts/storage/ephemeral-volumes/',
    ),
    doc(
      'Kubernetes: Dynamic Volume Provisioning',
      'https://kubernetes.io/docs/concepts/storage/dynamic-provisioning/',
    ),
  ],
};

const rbacLesson: LessonSource = {
  skillId: 'k8s-rbac',
  version: 1,
  versions: VERSIONS,
  summary:
    'How the API server decides who is calling and what they may do: authentication, RBAC authorization with roles and bindings, admission control, and the ServiceAccounts that give workloads an identity.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Everything in Kubernetes happens through the API server. `kubectl`, the controllers, the kubelets and your own applications all send it HTTP requests: "list the Pods in this namespace", "create this Deployment". Securing a cluster therefore starts with one question: which requests does the API server accept? Every request passes three stages in a fixed order, and a request that fails one stage never reaches the next.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  req([Request]) --> authn{"Authentication: who is this?"}
  authn -->|unknown: 401| stop1([Rejected])
  authn --> authz{"Authorization: may they do this?"}
  authz -->|no rule allows it: 403| stop2([Rejected])
  authz --> mut["Mutating admission"]
  mut --> val{"Validating admission"}
  val -->|rejected| stop3([Rejected])
  val --> etcd[("Stored in etcd")]`,
      caption:
        'A request to the API server is first authenticated; a request whose sender cannot be identified is rejected with status 401. It is then authorized; if no rule allows the action, it is rejected with status 403. Requests that change something then pass mutating admission controllers, which may modify the object, and validating admission controllers, which may reject it. Only then is the object stored in etcd.',
    },
    {
      kind: 'paragraph',
      text: 'Authentication establishes an identity: a user name and a list of groups. Kubernetes has no User object and no command that creates a user. A person proves who they are with a credential that was issued outside the API: a client certificate signed by the certificate authority of the cluster, where the common name (CN) of the subject becomes the user name and each organization (O) becomes a group, or a bearer token, for example from a company identity provider. Workloads are different: they use ServiceAccounts, which are real API objects. A request that cannot be authenticated is answered with 401 Unauthorized.',
    },
    {
      kind: 'paragraph',
      text: 'Authorization decides whether that identity may perform this action: a verb (such as `get`, `list`, `watch`, `create`, `update`, `patch`, `delete`) on a resource in an API group, in a namespace or cluster-wide. The standard authorizer is RBAC, role-based access control, described below. Clusters also run the Node authorizer, a special-purpose mode that gives each kubelet access to what the Pods on its own node need. Access is denied by default: if no authorizer allows the request, the answer is 403 Forbidden.',
    },
    {
      kind: 'paragraph',
      text: 'Admission control comes last and only applies to requests that create, change or delete objects; reads skip it. Admission controllers are plug-ins in the API server that look at the object itself. Mutating controllers run first and may change it: `LimitRanger` fills in default resource requests, and the `ServiceAccount` controller sets `default` as the account of a Pod that names none. Validating controllers run afterwards, see the final object and can only accept or reject it: `ResourceQuota` refuses what would exceed a quota, `PodSecurity` enforces the Pod Security Standards, and a ValidatingAdmissionPolicy lets you write your own rules as expressions.',
    },
    {
      kind: 'paragraph',
      text: 'RBAC uses four kinds of object from the API group `rbac.authorization.k8s.io`. A Role is a list of rules inside one namespace. A ClusterRole is the same list without a namespace, so it can also name cluster-scoped resources such as nodes. Rules only allow; there is no way to write a deny. A role does nothing until it is bound: a RoleBinding grants a role to subjects within the namespace of the binding, and a ClusterRoleBinding grants a ClusterRole across the whole cluster.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Practice this on a cluster of your own (kind or minikube will do), where you are an administrator. Create a namespace, a ServiceAccount, a Role and a RoleBinding, and test each step with `kubectl auth can-i ... --as=...`. Then start a Pod with that ServiceAccount and call the API from inside it. The exams this track prepares for are solved at a command line, and so is this skill.',
    },
  ],
  concepts: [
    {
      term: 'Rules: API groups, resources, verbs',
      text: 'Each rule combines `apiGroups`, `resources` and `verbs`. The core group, which holds Pods, Services, ConfigMaps and Secrets, is written as the empty string `""`; Deployments are in `apps`, Jobs in `batch`. Resources are plural and lower case. A subresource is written with a slash: `pods/log` for logs, `deployments/scale` for scaling. Permission on `pods` does not include `pods/log`. `resourceNames` narrows a rule to named objects, which works for verbs that address one object, such as `get` and `update`, but cannot restrict a top-level `create`.',
    },
    {
      term: 'RoleBinding and ClusterRoleBinding',
      text: 'A binding has `subjects` (who) and one `roleRef` (which role). The scope comes from the binding. A RoleBinding may refer to a Role of its namespace or to a ClusterRole; in both cases the permissions apply only in the namespace of the binding. That is how one ClusterRole, such as `view`, is reused in many namespaces. A ClusterRoleBinding always refers to a ClusterRole and grants it everywhere, including for cluster-scoped resources. `roleRef` is immutable: to point a binding at another role, delete it and create a new one.',
    },
    {
      term: 'Subjects',
      text: 'A subject is a `User`, a `Group` or a `ServiceAccount`. Users and groups are just strings that are compared with the authenticated identity; nothing has to exist in the cluster. A ServiceAccount subject needs a `namespace` next to its name, and it may come from a different namespace than the binding. To the API server a ServiceAccount is the user `system:serviceaccount:<namespace>:<name>`.',
    },
    {
      term: 'Permissions add up',
      text: 'The permissions of an identity are the union of every rule in every role bound to it, directly or through a group. No role can take away what another grants, and there is no precedence between them. To remove a permission you remove or replace the binding that grants it. This is also why least privilege matters: start from nothing and add exactly what is needed.',
    },
    {
      term: 'Built-in roles',
      text: 'Four user-facing ClusterRoles exist in every cluster. `view` reads most objects in a namespace but not Secrets, and not roles or bindings. `edit` reads and writes most objects, Secrets included, but not roles and bindings. `admin`, meant for a RoleBinding, adds managing Roles and RoleBindings in the namespace. `cluster-admin` allows everything. `view`, `edit` and `admin` are aggregated ClusterRoles: their rules are collected from every ClusterRole carrying a label such as `rbac.authorization.k8s.io/aggregate-to-view: "true"`, which is how custom resources are added to them.',
    },
    {
      term: 'ServiceAccounts and their tokens',
      text: 'Every namespace has a ServiceAccount named `default`, and a Pod that sets no `spec.serviceAccountName` runs as it. Kubernetes mounts a projected volume at `/var/run/secrets/kubernetes.io/serviceaccount` with three files: `token`, a short-lived token that the kubelet obtains for this Pod and renews before it expires; `ca.crt`, to verify the API server; and `namespace`. Set `automountServiceAccountToken: false` on the Pod or the ServiceAccount (the Pod wins when both are set) for workloads that never call the API. `kubectl create token <name>` prints a time-limited token for use outside a Pod.',
    },
    {
      term: 'Checking access with `kubectl auth can-i`',
      text: '`kubectl auth can-i <verb> <resource> -n <namespace>` asks the authorizer and prints `yes` or `no`. `--as=<user>` asks on behalf of someone else (you need permission to impersonate), and for a ServiceAccount the user is `--as=system:serviceaccount:<namespace>:<name>`. `--list` prints everything the identity may do in a namespace. `--subresource=log` asks about a subresource.',
    },
    {
      term: 'Protection against privilege escalation',
      text: 'Being allowed to create roles and bindings does not let you hand out arbitrary power. You can only create or change a role that contains permissions you already hold, and only bind a role whose permissions you hold, unless you have been given the special verbs `escalate` or `bind` for it.',
    },
  ],
  examples: [
    {
      title: 'A Role and a RoleBinding for a ServiceAccount',
      goal: 'Let a monitoring agent read Pods and their logs in one namespace, and nothing else.',
      code: yaml(`apiVersion: v1
kind: ServiceAccount
metadata:
  name: log-collector
  namespace: web
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-log-reader
  namespace: web
rules:
  - apiGroups: [""]
    resources: ["pods", "pods/log"]
    verbs: ["get", "list", "watch"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: log-collector-reads-logs
  namespace: web
subjects:
  - kind: ServiceAccount
    name: log-collector
    namespace: web
roleRef:
  kind: Role
  name: pod-log-reader
  apiGroup: rbac.authorization.k8s.io`),
      steps: [
        'The Role lives in `web`. Its single rule names the core group `""` and two resources: `pods`, and the subresource `pods/log` that `kubectl logs` reads.',
        'The RoleBinding, also in `web`, has one subject: the ServiceAccount, identified by name and namespace.',
        '`roleRef` points at the Role by kind and name. The API server does not check that the role exists, so a typo here creates a binding that grants nothing.',
        'A Pod gets these permissions by setting `serviceAccountName: log-collector` in its spec. Without that line it runs as `default` and is forbidden.',
      ],
    },
    {
      title: 'The same thing with imperative commands, and a check',
      goal: 'Create the objects with kubectl and verify the result without starting a Pod.',
      code: text(`$ kubectl create serviceaccount log-collector -n web
serviceaccount/log-collector created
$ kubectl create role pod-log-reader --verb=get,list,watch --resource=pods,pods/log -n web
role.rbac.authorization.k8s.io/pod-log-reader created
$ kubectl create rolebinding log-collector-reads-logs --role=pod-log-reader --serviceaccount=web:log-collector -n web
rolebinding.rbac.authorization.k8s.io/log-collector-reads-logs created

$ kubectl auth can-i list pods -n web --as=system:serviceaccount:web:log-collector
yes
$ kubectl auth can-i delete pods -n web --as=system:serviceaccount:web:log-collector
no
$ kubectl auth can-i list pods -n kube-system --as=system:serviceaccount:web:log-collector
no`),
      steps: [
        '`kubectl create role` takes `--verb` and `--resource`; `kubectl create rolebinding` takes `--role` or `--clusterrole` and the subjects as `--user`, `--group` or `--serviceaccount=<namespace>:<name>`.',
        'The first check prints `yes`: listing Pods in `web` is covered by the Role.',
        'The second prints `no`: `delete` is not among the verbs, and whatever is not granted is denied.',
        'The third prints `no`: a RoleBinding in `web` gives nothing in `kube-system`.',
      ],
    },
    {
      title: 'One ClusterRole, granted in a single namespace',
      goal: 'Give the group `qa-team` read access to the namespace `staging` using the built-in role `view`.',
      code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: qa-team-view
  namespace: staging
subjects:
  - kind: Group
    name: qa-team
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: ClusterRole
  name: view
  apiGroup: rbac.authorization.k8s.io`),
      steps: [
        'The role is a ClusterRole, but the binding is a RoleBinding in `staging`, so the rules of `view` apply in `staging` only.',
        'The subject is a group. Anyone whose certificate or token places them in `qa-team` gets the access; no object for the group exists.',
        'Members can list Deployments and read ConfigMaps in `staging`. They cannot read Secrets there, because `view` does not include them.',
        'Had this been a ClusterRoleBinding, the group could read every namespace. Choosing the kind of binding is choosing the scope.',
      ],
    },
    {
      title: 'Reading a "forbidden" error',
      goal: 'Work out the missing permission from the message alone.',
      code: text(`$ kubectl logs job/nightly-export -n web
Error from server (Forbidden): jobs.batch "nightly-export" is forbidden: User "system:serviceaccount:web:log-collector" cannot get resource "jobs" in API group "batch" in the namespace "web"`),
      steps: [
        'Who: `system:serviceaccount:web:log-collector`. Check first that this is the identity you expected; an unexpected `default` here means the Pod names no ServiceAccount.',
        'What: the verb `get` on the resource `jobs` in the API group `batch`. Before reading logs, kubectl has to look up the Job.',
        'Where: the namespace `web`. A message ending in "at the cluster scope" would instead point at a cluster-scoped resource or a request across all namespaces.',
        'The fix is a rule with `apiGroups: ["batch"]`, `resources: ["jobs"]`, `verbs: ["get"]` in a role that is bound to this ServiceAccount in `web`.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Writing the wrong API group',
      text: 'A rule with `apiGroups: [""]` and `resources: ["deployments"]` is accepted and matches nothing, because Deployments are in the group `apps`. The API server does not validate that a rule refers to something real. Find the group with `kubectl api-resources`, and test the result with `kubectl auth can-i`.',
      wrong: yaml(`rules:
  - apiGroups: [""]
    resources: ["deployments"]
    verbs: ["get", "list"]`),
      right: yaml(`rules:
  - apiGroups: ["apps"]
    resources: ["deployments"]
    verbs: ["get", "list"]`),
    },
    {
      title: 'Using a ClusterRoleBinding where a RoleBinding was meant',
      text: 'Because the built-in roles are ClusterRoles, it is tempting to bind them with a ClusterRoleBinding. That grants the role in every namespace, `kube-system` included. For access to one namespace, bind the ClusterRole with a RoleBinding in that namespace.',
    },
    {
      title: 'Trying to forbid something with a rule',
      text: 'There is no deny in RBAC. A role with fewer verbs does not reduce what another binding already grants, because permissions add up. Find the binding that grants too much with `kubectl get rolebindings,clusterrolebindings -A -o wide`, and replace it.',
    },
    {
      title: 'Forgetting the namespace of a ServiceAccount subject',
      text: 'A ServiceAccount is identified by namespace and name. A binding whose subject says `namespace: default` grants nothing to the account of the same name in `web`. The same care applies on the command line: `--serviceaccount=web:log-collector` and `--as=system:serviceaccount:web:log-collector`.',
    },
    {
      title: 'Granting permissions to the `default` ServiceAccount',
      text: 'Every Pod that names no ServiceAccount runs as `default`, so a role bound to `default` is shared by all of them. Create a ServiceAccount per workload, bind the role to it, and set `serviceAccountName` in the Pod template.',
    },
  ],
  docs: [
    doc(
      'Kubernetes: Controlling Access to the Kubernetes API',
      'https://kubernetes.io/docs/concepts/security/controlling-access/',
    ),
    doc(
      'Kubernetes: Using RBAC Authorization',
      'https://kubernetes.io/docs/reference/access-authn-authz/rbac/',
    ),
    doc(
      'Kubernetes: Authorization',
      'https://kubernetes.io/docs/reference/access-authn-authz/authorization/',
    ),
    doc(
      'Kubernetes: Admission Control',
      'https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/',
    ),
    doc(
      'Kubernetes: Configure Service Accounts for Pods',
      'https://kubernetes.io/docs/tasks/configure-pod-container/configure-service-account/',
    ),
  ],
};

const securityContextLesson: LessonSource = {
  skillId: 'k8s-security-context',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to limit what the processes in a Pod may do with security contexts, and how Pod Security Admission makes a namespace refuse Pods that are not hardened.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A container is an ordinary Linux process that the kernel has fenced in. By default the fence is lower than most people expect: many images run as root, the process keeps a set of root powers, and it can write anywhere in its own file system. If an attacker takes over such a process, every one of those defaults is a tool for getting further, in the worst case onto the node. A security context is the part of a Pod manifest where you raise the fence: you state which user the process runs as and which powers it has.',
    },
    {
      kind: 'paragraph',
      text: 'The field `securityContext` appears at two levels. `spec.securityContext` holds settings for the Pod as a whole, and they apply to every container in it. `spec.containers[*].securityContext` holds settings for one container. Where a field exists at both levels, the container value overrides the Pod value for that container. Some fields exist at only one level: `fsGroup` is Pod-level only, because it concerns the volumes of the Pod, while `privileged`, `capabilities`, `allowPrivilegeEscalation` and `readOnlyRootFilesystem` are container-level only.',
    },
    {
      kind: 'list',
      items: [
        'Who the process is: `runAsUser`, `runAsGroup`, `runAsNonRoot`, and for volumes `fsGroup` and `supplementalGroups`.',
        'Which root powers it has: `capabilities`, `privileged`, `allowPrivilegeEscalation`.',
        'What it may write: `readOnlyRootFilesystem`.',
        'Which kernel filters confine it: `seccompProfile` for system calls, `appArmorProfile` and `seLinuxOptions` for the AppArmor and SELinux security modules.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'A security context is something each author chooses for their own Pod. A cluster also needs a way to insist. The Pod Security Standards are three predefined levels of what a Pod may contain. `privileged` allows anything. `baseline` forbids the known ways out of a container (privileged containers, host namespaces, `hostPath` volumes and the like) while accepting an ordinary Pod with no security context at all. `restricted` requires current hardening practice. Pod Security Admission is the built-in admission controller that checks Pods against a level, configured with labels on each namespace. It replaced PodSecurityPolicy, which was removed in Kubernetes v1.25; a manifest of that kind no longer applies.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  create([Request to create a Pod]) --> lookup["Read the pod-security labels of the namespace"]
  lookup --> enforce{"Violates the enforce level?"}
  enforce -->|yes| reject([Pod rejected with a Forbidden error])
  enforce -->|no| warn{"Violates the warn or audit level?"}
  warn -->|yes| admitw([Pod admitted, warning returned or audit annotation added])
  warn -->|no| admit([Pod admitted])`,
      caption:
        'When a Pod is created, Pod Security Admission reads the pod-security labels of the namespace. If the Pod violates the level of the enforce label, it is rejected with a Forbidden error. Otherwise, if it violates the level of the warn or audit label, it is admitted, and a warning is returned to the client or an annotation is added to the audit log. If it violates neither, it is admitted without comment.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Try each setting on a cluster of your own, such as kind or minikube. Start a Pod with a security context, run `kubectl exec <pod> -- id`, and try to write a file where you should not be able to. Label a test namespace with `pod-security.kubernetes.io/enforce=restricted` and apply an unhardened Pod to read the rejection yourself. Only running it shows you how an application reacts to being confined.',
    },
  ],
  concepts: [
    {
      term: 'User, group and `runAsNonRoot`',
      text: '`runAsUser` and `runAsGroup` set the user ID and primary group ID of the processes, whatever the image says. If `runAsGroup` is left out, the primary group is 0, the root group. `runAsNonRoot: true` chooses nothing; it makes the kubelet verify, before the container starts, that the user is not root. If the image would run as root, the container is not created and the Pod shows `CreateContainerConfigError`. The check needs a number: an image whose user is given by name cannot be verified, so set `runAsUser` or use a numeric `USER` in the image.',
    },
    {
      term: '`fsGroup` and `supplementalGroups`',
      text: 'A non-root process often cannot write to a freshly mounted volume. `fsGroup`, at Pod level, tells Kubernetes to make the volumes of the Pod owned by that group ID (for volume types that support it) and to add the group to every process as a supplementary group. `supplementalGroups` simply lists further group IDs for the processes.',
    },
    {
      term: 'Capabilities',
      text: 'Linux divides the power of root into capabilities, such as binding ports below 1024 (`NET_BIND_SERVICE`), changing file owners (`CHOWN`) or configuring the network (`NET_ADMIN`). A container runtime grants a default subset. Under `capabilities`, `drop` removes and `add` grants; names are written without the `CAP_` prefix that Linux uses. The safe pattern is `drop: ["ALL"]` followed by adding only what the application needs.',
    },
    {
      term: '`privileged` and `allowPrivilegeEscalation`',
      text: '`privileged: true` removes almost all confinement: the container gets every capability and the devices of the node, and seccomp and AppArmor profiles no longer apply. It is meant for a few node-level system components. `allowPrivilegeEscalation: false` is the opposite kind of setting: it prevents a process from gaining more privileges than its parent, for example through a setuid binary. It defaults to true, and it cannot be set to false on a privileged container, a combination the API server rejects.',
    },
    {
      term: '`readOnlyRootFilesystem`',
      text: 'With `readOnlyRootFilesystem: true`, the file system that comes from the image is mounted read-only, for root as well. An attacker cannot replace binaries or drop tools into it. Mounted volumes are separate and stay writable, so give the application an `emptyDir` at each path where it has to write, such as `/tmp` or a cache directory.',
    },
    {
      term: 'seccomp, AppArmor and SELinux',
      text: 'A seccomp profile filters the system calls a process may make. `seccompProfile.type` is `RuntimeDefault` (the default profile of the container runtime), `Localhost` (a profile file on the node, named in `localhostProfile`) or `Unconfined` (no filter). Unless the node is configured otherwise, a container with no profile runs unconfined. `appArmorProfile` takes the same three types for AppArmor; older manifests used an annotation instead. `seLinuxOptions` assigns SELinux labels (`user`, `role`, `type`, `level`). Recognize these fields; the node must have the module enabled for them to matter.',
    },
    {
      term: 'Sharing the node: `hostNetwork`, `hostPID`, `hostPath`',
      text: 'These Pod settings step outside the container. `hostNetwork: true` puts the Pod in the network namespace of the node, so it uses the address and ports of the node. `hostPID: true` lets it see every process on the node. A `hostPath` volume exposes node files. Each is a serious risk in an application Pod, and the baseline standard forbids all three.',
    },
    {
      term: 'What `restricted` requires',
      text: 'Everything in baseline, and in addition: every container sets `allowPrivilegeEscalation: false`; every container drops `ALL` capabilities and may add back only `NET_BIND_SERVICE`; the Pod or each container sets `runAsNonRoot: true`, and `runAsUser` is not 0; the Pod or each container sets `seccompProfile.type` to `RuntimeDefault` or `Localhost`; and only certain volume types are allowed (`configMap`, `secret`, `emptyDir`, `persistentVolumeClaim`, `projected`, `downwardAPI`, `csi`, `ephemeral`). Init containers count too. A read-only root file system is good practice but not on this list.',
    },
    {
      term: 'Pod Security Admission labels',
      text: 'A namespace opts in with labels of the form `pod-security.kubernetes.io/<mode>: <level>`. The modes are `enforce` (a violating Pod is rejected), `warn` (the client gets a warning) and `audit` (an annotation is added to the audit log); each can have its own level. `pod-security.kubernetes.io/<mode>-version` pins a mode to the definition of a Kubernetes minor version such as `v1.37`, or `latest`. `enforce` acts on Pods only. A Deployment whose template violates the level is still created (with a warning if `warn` is set); its ReplicaSet then fails to create Pods and records that in its events.',
    },
  ],
  examples: [
    {
      title: 'A Pod that meets the restricted standard',
      goal: 'Harden a web application so that a namespace enforcing `restricted` admits it.',
      code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: brochure
  namespace: public-site
spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 10001
    runAsGroup: 10001
    seccompProfile:
      type: RuntimeDefault
  containers:
    - name: brochure
      image: registry.example.com/brochure:2.0
      securityContext:
        allowPrivilegeEscalation: false
        readOnlyRootFilesystem: true
        capabilities:
          drop: ["ALL"]
      volumeMounts:
        - name: tmp
          mountPath: /tmp
  volumes:
    - name: tmp
      emptyDir: {}`),
      steps: [
        'Pod level: a numeric non-root user and group, `runAsNonRoot: true` as a safeguard, and the runtime default seccomp profile. These cover every container of the Pod.',
        'Container level: no privilege escalation and no capabilities. These two fields do not exist at Pod level, so each container, init containers included, must set them.',
        '`readOnlyRootFilesystem: true` goes beyond what `restricted` demands. Because of it, the application gets an `emptyDir` at `/tmp` for its temporary files.',
        'The image has to cooperate: it must work as an arbitrary non-root user and listen on a port above 1023.',
      ],
    },
    {
      title: 'Checking who the process is',
      goal: 'Confirm from inside the container that the identity settings took effect.',
      code: text(`# Pod-level securityContext of the Pod "ident":
#   runAsUser: 1200, runAsGroup: 3200, fsGroup: 2200, supplementalGroups: [4200]

$ kubectl exec ident -- id
# prints uid=1200 and gid=3200, and a groups list that contains 2200, 3200 and 4200

$ kubectl exec ident -- sh -c 'touch /data/probe && ls -ln /data'
# the listing shows probe owned by user 1200 and group 2200`),
      steps: [
        'The uid is the value of `runAsUser`, and the gid is the value of `runAsGroup`. Without `runAsGroup`, the gid would be 0.',
        'The supplementary groups contain the `fsGroup` and every entry of `supplementalGroups`.',
        '`/data` is a mounted volume. Because of `fsGroup`, a file created there belongs to group 2200, not to the primary group 3200.',
        'The exact layout of the output depends on the image; what matters is which numbers appear where.',
      ],
    },
    {
      title: 'Reading a Pod Security rejection',
      goal: 'Turn the error message into the list of fields to add.',
      code: text(`$ kubectl label namespace public-site pod-security.kubernetes.io/enforce=restricted
namespace/public-site labeled

$ kubectl run plain --image=nginx -n public-site
Error from server (Forbidden): pods "plain" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "plain" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "plain" must set securityContext.capabilities.drop=["ALL"]), runAsNonRoot != true (pod or container "plain" must set securityContext.runAsNonRoot=true), seccompProfile (pod or container "plain" must set securityContext.seccompProfile.type to "RuntimeDefault" or "Localhost")`),
      steps: [
        '`violates PodSecurity "restricted:latest"` names the level and the policy version that were enforced.',
        'Four checks failed, separated by commas. Each one is followed by the remedy in parentheses.',
        'The remedy says where a field may go. "container ... must set" means container level only; "pod or container" means either level is accepted.',
        'Fixing the manifest is not always enough: this image starts as root, so with `runAsNonRoot: true` the Pod would be admitted and then fail on the node until a non-root user is set and the image supports it.',
      ],
    },
    {
      title: 'A Deployment that is accepted and still has no Pods',
      goal: 'Find the rejection when the Pods are created by a controller.',
      code: text(`$ kubectl create deployment plain --image=nginx --replicas=2 -n public-site
deployment.apps/plain created

$ kubectl get deployment plain -n public-site
NAME    READY   UP-TO-DATE   AVAILABLE   AGE
plain   0/2     0            0           90s

$ kubectl describe replicaset -n public-site -l app=plain
...
Events (abridged):
  Warning  FailedCreate  replicaset-controller  Error creating: pods ... is forbidden: violates PodSecurity "restricted:latest": ...`),
      steps: [
        'The Deployment is created, because the `enforce` mode looks only at Pod objects. No warning is printed here, since the namespace has no `warn` label.',
        'READY stays at 0/2, and `kubectl get pods` finds nothing: the Pods were never created.',
        'The ReplicaSet is the one that asks for the Pods, so the rejection is recorded as `FailedCreate` events on the ReplicaSet.',
        'Adding the label `pod-security.kubernetes.io/warn=restricted` to the namespace would have shown the problem at once, when the Deployment was applied.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Putting container-only fields at Pod level',
      text: '`capabilities`, `privileged`, `allowPrivilegeEscalation` and `readOnlyRootFilesystem` do not exist in the Pod-level `securityContext`. kubectl reports an unknown field and the manifest is refused. Set them for each container.',
      wrong: yaml(`spec:
  securityContext:
    allowPrivilegeEscalation: false
  containers:
    - name: app
      image: registry.example.com/app:1.0`),
      right: yaml(`spec:
  containers:
    - name: app
      image: registry.example.com/app:1.0
      securityContext:
        allowPrivilegeEscalation: false`),
    },
    {
      title: 'Expecting `runAsNonRoot` to pick a user',
      text: '`runAsNonRoot: true` is a check, not a setting. With an image that runs as root, or one that names its user instead of numbering it, the container is not started. Pair it with a numeric `runAsUser`, or build the image with a numeric non-root `USER`.',
    },
    {
      title: 'Writing capability names the Linux way',
      text: 'The manifest wants `NET_BIND_SERVICE`, not `CAP_NET_BIND_SERVICE`. And adding a capability without dropping the rest leaves the whole default set in place; write `drop: ["ALL"]` first.',
    },
    {
      title: 'Reaching for `privileged: true` to fix a permission error',
      text: 'It makes "permission denied" go away because it removes nearly every protection. Find the one thing the process needs: a group on the volume (`fsGroup`), a writable directory (`emptyDir`), or a single capability.',
    },
    {
      title: 'Assuming that labeling a namespace fixes running Pods',
      text: 'Pod Security Admission judges Pods when they are created or updated. Existing Pods that violate a new `enforce` level keep running; kubectl only prints a warning that lists them. They fail later, when they are replaced. Preview the effect with `kubectl label --dry-run=server` before you enforce.',
    },
  ],
  docs: [
    doc(
      'Kubernetes: Configure a Security Context for a Pod or Container',
      'https://kubernetes.io/docs/tasks/configure-pod-container/security-context/',
    ),
    doc(
      'Kubernetes: Pod Security Standards',
      'https://kubernetes.io/docs/concepts/security/pod-security-standards/',
    ),
    doc(
      'Kubernetes: Pod Security Admission',
      'https://kubernetes.io/docs/concepts/security/pod-security-admission/',
    ),
    doc(
      'Kubernetes: Enforce Pod Security Standards with Namespace Labels',
      'https://kubernetes.io/docs/tasks/configure-pod-container/enforce-standards-namespace-labels/',
    ),
    doc(
      'Kubernetes: Linux kernel security constraints for Pods and containers',
      'https://kubernetes.io/docs/concepts/security/linux-kernel-security-constraints/',
    ),
  ],
};

export const storageSecurityLessons: readonly LessonSource[] = [
  storageLesson,
  rbacLesson,
  securityContextLesson,
];
