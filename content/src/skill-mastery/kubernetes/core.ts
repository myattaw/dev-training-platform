import type { QuestionSource } from '@pracstack/content-model';
import { plain, yaml } from '../helpers';
import { configBlankFamily, scenarioFamily, selectFamily } from './builders';

/*
 * Core concepts and workloads: the cluster architecture and kubectl, Pods and
 * multi-container patterns, workload resources, and rollouts. Artifacts
 * (manifests, kubectl commands with their output, events, status excerpts) are
 * shown as text; nothing is run, so every key is reviewed by hand against the
 * Kubernetes documentation.
 */

const architecture: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-architecture-control-plane-roles',
    1,
    'Each control plane component has one job: serve the API, store the data, pick a node, or run the control loops.',
    [
      {
        key: 'state-store',
        question:
          'The output below is from a cluster installed with kubeadm. Which of the listed components is the store in which the cluster keeps every API object, such as Deployments and Secrets?',
        code: plain(`$ kubectl get pods -n kube-system
NAME                                READY   STATUS    RESTARTS   AGE
coredns-7c8d9f6b5d-4kq2x            1/1     Running   0          9d
etcd-cp-1                           1/1     Running   0          9d
kube-apiserver-cp-1                 1/1     Running   0          9d
kube-controller-manager-cp-1        1/1     Running   0          9d
kube-proxy-8w2lm                    1/1     Running   0          9d
kube-scheduler-cp-1                 1/1     Running   0          9d`),
        correct: '`etcd-cp-1`, the key-value store behind the API server',
        wrong: [
          '`kube-apiserver-cp-1`, which keeps the objects in its own memory',
          '`kube-controller-manager-cp-1`, which records what it creates',
          '`coredns-7c8d9f6b5d-4kq2x`, which stores the names of all objects',
        ],
        why: 'etcd is the consistent key-value store that holds all API data of the cluster. The kube-apiserver is the front door: it validates requests and reads and writes etcd, but it does not hold the data itself. The controller manager runs control loops through the API, and CoreDNS answers DNS queries for Services and Pods.',
      },
      {
        key: 'unassigned-pod',
        difficulty: 2,
        question:
          'A Pod was created a few seconds ago and looks as shown. Which component is responsible for the step that has not happened yet?',
        code: plain(`$ kubectl get pod report-builder -o wide
NAME             READY   STATUS    RESTARTS   AGE   IP       NODE     NOMINATED NODE   READINESS GATES
report-builder   0/1     Pending   0          4s    <none>   <none>   <none>           <none>`),
        correct: 'The kube-scheduler, which picks a node for a Pod that has none',
        wrong: [
          'The kubelet, which picks the node that has the most free memory',
          'The kube-proxy, which gives the Pod its IP address on a node',
          'The etcd server, which moves the Pod record to a node of its choice',
        ],
        why: 'The `NODE` column is `<none>`: the Pod exists in the API but is not bound to a node. Finding a suitable node for such a Pod is the job of the kube-scheduler. A kubelet only acts on Pods already bound to its own node, kube-proxy implements Services and assigns no Pod addresses, and etcd only stores data.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-architecture-node-components',
    2,
    'Separate what must run on a machine so that it can run Pods from what makes decisions for the whole cluster.',
    [
      {
        key: 'on-every-node',
        question:
          'The excerpt describes a worker node of a typical cluster. Which components run on this node itself so that it can run Pods and take part in Service networking?',
        code: plain(`$ kubectl describe node worker-2
...
System Info:
  OS Image:                   Ubuntu 24.04.3 LTS
  Container Runtime Version:  containerd://2.1.4
  Kubelet Version:            v1.37.1
...`),
        right: [
          'The kubelet, which starts the containers of Pods bound to the node',
          'A container runtime such as containerd, which runs the containers',
          'kube-proxy, which maintains the network rules that implement Services',
        ],
        wrong: [
          'The kube-scheduler, which decides which Pods the node receives',
          'An etcd member, which stores the Pods that belong to the node',
          'The kube-controller-manager, which restarts failed containers',
        ],
        why: 'A node needs the kubelet (the agent that makes sure the containers of its Pods run), a container runtime that actually runs them, and in most clusters kube-proxy for Service traffic. The scheduler, etcd and the controller manager are control plane components. Restarting a failed container in place is done by the kubelet, not by a controller.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-missing-component',
    3,
    'Ask which component is absent from a cluster that runs on your laptop, and what it would normally talk to.',
    [
      {
        key: 'pending-load-balancer',
        question:
          'On a local cluster created with kind, a Service of type `LoadBalancer` stays as shown. The Pods behind it are healthy and reachable inside the cluster. Which component would normally fill in the missing value on a managed cloud cluster?',
        code: plain(`$ kubectl get service storefront
NAME         TYPE           CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
storefront   LoadBalancer   10.96.143.201   <pending>     80:31044/TCP   12m`),
        correct: 'The cloud-controller-manager, which asks the cloud for a load balancer',
        wrong: [
          'The kube-scheduler, which assigns an external address to each Service',
          'The kubelet of each node, which requests a public address at startup',
          'The etcd cluster, which allocates addresses from its own stored pool',
        ],
        why: 'Controllers that depend on a cloud provider, such as the one that creates an external load balancer for a Service, run in the cloud-controller-manager. A local cluster has no cloud to call, so the external address stays pending. The scheduler only places Pods, kubelets run Pods, and etcd stores objects without allocating anything.',
      },
      {
        key: 'scheduler-down',
        difficulty: 4,
        question:
          'The first command shows the control plane of a cluster, the second a Deployment that was scaled from 3 to 5 replicas ten minutes ago. Nothing else is wrong. What explains the state of the Pods?',
        code: plain(`$ kubectl get pods -n kube-system -l tier=control-plane
NAME                           READY   STATUS             RESTARTS        AGE
etcd-cp-1                      1/1     Running            0               31d
kube-apiserver-cp-1            1/1     Running            0               31d
kube-controller-manager-cp-1   1/1     Running            0               31d
kube-scheduler-cp-1            0/1     CrashLoopBackOff   14 (2m ago)     50m

$ kubectl get pods -l app=quotes -o wide
NAME                      READY   STATUS    RESTARTS   AGE   IP            NODE       NOMINATED NODE   READINESS GATES
quotes-6d9c7b5f48-2xk8p   1/1     Running   0          6d    10.244.1.17   worker-1   <none>           <none>
quotes-6d9c7b5f48-9fjqd   1/1     Running   0          6d    10.244.2.9    worker-2   <none>           <none>
quotes-6d9c7b5f48-hm4tz   1/1     Running   0          6d    10.244.1.18   worker-1   <none>           <none>
quotes-6d9c7b5f48-p7c2v   0/1     Pending   0          10m   <none>        <none>     <none>           <none>
quotes-6d9c7b5f48-wq5ls   0/1     Pending   0          10m   <none>        <none>     <none>           <none>`),
        correct:
          'The controllers created the new Pods, but nothing assigns them to a node; running Pods are unaffected',
        wrong: [
          'The controller manager cannot create Pods without the scheduler, so the two Pods are placeholders',
          'The kubelets stop starting containers while any control plane component is failing',
          'The API server refuses to store new Pods until the scheduler reports that it is healthy',
        ],
        why: 'The components are independent control loops around the API. The Deployment and ReplicaSet controllers did their part: two new Pod objects exist. Binding a Pod to a node is the only job of the scheduler, and it is down, so the new Pods stay Pending with no node. The kubelets keep running the three Pods that were bound earlier.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-reconciliation',
    3,
    'A controller compares what you asked for with what exists and acts on the difference, again and again.',
    [
      {
        key: 'deleted-pod',
        question:
          'A Deployment named `mailer` asks for 3 replicas, and its Pods are listed below. A developer then runs the last command. What does the cluster look like a minute later?',
        code: plain(`$ kubectl get pods -l app=mailer
NAME                      READY   STATUS    RESTARTS   AGE
mailer-5b8f6c7d9c-7tkzn   1/1     Running   0          2d
mailer-5b8f6c7d9c-d4w8q   1/1     Running   0          2d
mailer-5b8f6c7d9c-x9v2j   1/1     Running   0          2d

$ kubectl delete pod mailer-5b8f6c7d9c-d4w8q`),
        correct: 'Three Pods run again: a new Pod with a new name replaced the deleted one',
        wrong: [
          'Two Pods run, and the Deployment now records 2 as its replica count',
          'Three Pods run, and the deleted Pod came back under its old name',
          'Two Pods run until someone applies the Deployment manifest again',
        ],
        why: 'The desired state is 3 replicas. When a Pod disappears, the ReplicaSet controller of the Deployment sees 2 Pods where 3 are wanted and creates one more, with a new generated name. Deleting a Pod never changes `spec.replicas`, and no one has to apply anything again: reconciliation runs continuously.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-architecture-spec-status',
    4,
    'One part of an object is written by you, the other by the system. Which is which, and what does a gap between them mean?',
    [
      {
        key: 'converging',
        question:
          'The excerpt is from `kubectl get deployment ledger -o yaml`, taken shortly after the manifest was applied. Which statements about it are correct?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: ledger
  namespace: finance
  generation: 3
spec:
  replicas: 4
  # ...
status:
  observedGeneration: 3
  replicas: 4
  updatedReplicas: 4
  readyReplicas: 2
  availableReplicas: 2
  unavailableReplicas: 2`),
        right: [
          '`spec` is the desired state that the user declares; `status` is what the controllers observed',
          'Two of the four Pods are not ready yet, so the cluster is still converging on the desired state',
        ],
        wrong: [
          'The Deployment is broken, because `status` must equal `spec` at the moment the object is stored',
          'Putting `readyReplicas: 4` in the manifest and applying it makes four Pods ready',
          '`status` is the part a user writes, and `spec` is filled in by the API server afterwards',
          'The manifest has to be applied a second time before the remaining two Pods are started',
        ],
        why: 'A user writes `spec`; controllers and the kubelet report what they see in `status`. A difference between the two is normal while the system works toward the desired state: here four Pods exist and two are ready so far. Status cannot be set by declaring it in a manifest, and no second apply is needed, because reconciliation continues on its own.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-manifest-fields',
    1,
    'Four top-level fields appear in nearly every manifest. Which one names the schema, and which one names the object?',
    [
      {
        key: 'identity',
        question:
          'Which fields of this manifest together tell the API server which type of object is being described, as opposed to which object it is?',
        code: yaml(`apiVersion: v1
kind: ConfigMap
metadata:
  name: pricing-rules
  namespace: shop
  labels:
    app: pricing
data:
  currency: EUR`),
        correct: '`apiVersion` and `kind`',
        wrong: [
          '`metadata.name` and `metadata.namespace`',
          '`kind` and `metadata.labels`',
          '`apiVersion` and `data`',
        ],
        why: '`apiVersion` names the API group and version, and `kind` the type within it; together they select the schema. `metadata.name` and `metadata.namespace` identify one object of that type. Labels are free-form metadata for selection, and `data` is the content of this ConfigMap, the part that other kinds call `spec`.',
      },
      {
        key: 'wrong-group',
        difficulty: 3,
        question:
          'A developer applies this manifest, and `kubectl apply` reports that it finds no match for kind `Deployment` in version `v1`. The cluster is healthy. What is the fix?',
        code: yaml(`apiVersion: v1
kind: Deployment
metadata:
  name: tracker
spec:
  replicas: 2
  selector:
    matchLabels:
      app: tracker
  template:
    metadata:
      labels:
        app: tracker
    spec:
      containers:
        - name: tracker
          image: registry.example.com/tracker:2.4`),
        correct: 'Change `apiVersion` to `apps/v1`, the group and version that contain Deployment',
        wrong: [
          'Change `kind` to `deployment`, because kinds are written in lowercase',
          'Add `metadata.namespace`, because `v1` objects need a namespace',
          'Install the Deployment resource first with `kubectl api-resources`',
        ],
        why: '`apiVersion: v1` is the core group, which holds Pods, Services, ConfigMaps and similar kinds. Deployment belongs to the `apps` group, so its `apiVersion` is `apps/v1`. Kinds are written in CamelCase, a missing namespace just means the current one is used, and `kubectl api-resources` only lists resource types; it installs nothing.',
      },
    ],
  ),
  ...configBlankFamily(
    'k8s-architecture-api-group-blank',
    2,
    'Core kinds use a bare version. Every other built-in kind is written as group, slash, version.',
    [
      {
        key: 'cronjob',
        prompt:
          'Complete the manifest with the `apiVersion` under which the stable CronJob kind is served.',
        template: yaml(`apiVersion: {{blank:version}}
kind: CronJob
metadata:
  name: nightly-export
spec:
  schedule: "15 2 * * *"
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: export
              image: registry.example.com/export:1.8`),
        blanks: { version: ['batch/v1'] },
        why: 'Jobs and CronJobs live in the `batch` API group, and the stable version is `v1`, so the manifest starts with `apiVersion: batch/v1`. A bare `v1` would mean the core group, which contains Pods and Services but no CronJob, and `apps/v1` is the group of Deployments, StatefulSets and DaemonSets.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-namespaces',
    2,
    'Which namespace does a command use when you name none?',
    [
      {
        key: 'empty-list',
        question:
          'A developer runs the three commands below in one terminal, one after the other. The Deployment starts without problems. Why does the last command find nothing?',
        code: plain(`$ kubectl create namespace shop
namespace/shop created
$ kubectl create deployment basket --image=nginx:1.29 -n shop
deployment.apps/basket created
$ kubectl get pods
No resources found in default namespace.`),
        correct:
          'It looks in the namespace of the current context, `default`; the Pods are in `shop`',
        wrong: [
          'A Deployment made with `kubectl create` starts its Pods only after `kubectl apply`',
          'Pods of a Deployment are hidden from `kubectl get pods` unless `-o wide` is added',
          'The namespace `shop` is new, and its Pods are listed only after a context switch',
        ],
        why: 'A namespaced command without `-n` uses the namespace of the current context, which is `default` unless it was changed. The Deployment and its Pods were created in `shop`, so `kubectl get pods -n shop` (or `-A` for all namespaces) shows them. Nothing has to be applied again, and no output format hides Pods.',
      },
      {
        key: 'node-with-namespace',
        difficulty: 4,
        question:
          'The first command shows part of the resource list of a cluster with three nodes. A team that works only in the namespace `team-a` then runs the second command. What does it print?',
        code: plain(`$ kubectl api-resources --namespaced=false
NAME                SHORTNAMES   APIVERSION          NAMESPACED   KIND
namespaces          ns           v1                  false        Namespace
nodes               no           v1                  false        Node
persistentvolumes   pv           v1                  false        PersistentVolume
storageclasses      sc           storage.k8s.io/v1   false        StorageClass
...

$ kubectl get nodes -n team-a`),
        correct: 'All three nodes: a Node is cluster-scoped, so the namespace option has no effect',
        wrong: [
          'Only the nodes on which Pods of the namespace `team-a` are running',
          'Nothing, because no Node object was ever created in `team-a`',
          'An error saying that `team-a` contains no resource type named nodes',
        ],
        why: 'The `NAMESPACED` column is `false` for nodes: a Node exists once for the whole cluster and belongs to no namespace. A namespace given for a cluster-scoped resource is simply not used, so the command lists every node. Namespaces divide namespaced objects such as Pods and Services; they do not divide the machines.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-architecture-cluster-scoped',
    3,
    'Ask whether the thing belongs to one team or project, or to the cluster as a whole.',
    [
      {
        key: 'not-namespaced',
        question:
          'A platform team writes the policy below and has to list the kinds that count as cluster-scoped. Which kinds exist outside of any namespace?',
        code: plain(`# access-policy.txt
# Developers may create and change namespaced objects in their own namespace.
# Cluster-scoped objects are changed by the platform team only.`),
        right: ['Node', 'PersistentVolume', 'Namespace'],
        wrong: ['Deployment', 'Service', 'ConfigMap'],
        why: 'Nodes, PersistentVolumes and Namespaces themselves are not in any namespace: there is one set for the whole cluster. Deployments, Services and ConfigMaps are namespaced, so two namespaces can each hold an object with the same name. `kubectl api-resources --namespaced=false` prints the complete list of cluster-scoped types.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-label-selectors',
    3,
    'Evaluate each requirement for each Pod. A comma means every requirement must hold.',
    [
      {
        key: 'set-based',
        question:
          "Given the Pods below, how many Pods does `kubectl get pods -l 'env in (staging,qa)'` list?",
        code: plain(`$ kubectl get pods --show-labels
NAME        READY   STATUS    RESTARTS   AGE   LABELS
api-a       1/1     Running   0          3h    app=api,env=prod,tier=web
api-b       1/1     Running   0          3h    app=api,env=staging,tier=web
worker-a    1/1     Running   0          3h    app=worker,env=qa,tier=batch
worker-b    1/1     Running   0          3h    app=worker,tier=batch
cache-a     1/1     Running   0          3h    app=cache,env=staging,tier=data`),
        correct: 'Three: `api-b`, `worker-a` and `cache-a`',
        wrong: [
          'Two: `api-b` and `cache-a`',
          'Four: every Pod except `api-a`',
          'One: only `worker-a`',
        ],
        why: 'A set-based requirement `env in (staging,qa)` matches objects whose `env` label has one of the listed values. `api-b` and `cache-a` have `env=staging` and `worker-a` has `env=qa`. `api-a` has another value, and `worker-b` has no `env` label at all, so `in` cannot match it.',
      },
      {
        key: 'inequality-missing-label',
        difficulty: 4,
        question:
          "Given the Pods below, which Pods does `kubectl get pods -l 'tier=batch,env!=prod'` list?",
        code: plain(`$ kubectl get pods --show-labels
NAME        READY   STATUS    RESTARTS   AGE   LABELS
sync-1      1/1     Running   0          1d    app=sync,env=prod,tier=batch
sync-2      1/1     Running   0          1d    app=sync,env=dev,tier=batch
mail-1      1/1     Running   0          1d    app=mail,tier=batch
site-1      1/1     Running   0          1d    app=site,env=dev,tier=web`),
        correct: '`sync-2` and `mail-1`',
        wrong: ['`sync-2` only', '`sync-2`, `mail-1` and `site-1`', '`sync-1` and `sync-2`'],
        why: 'The comma joins requirements with AND. `tier=batch` leaves `sync-1`, `sync-2` and `mail-1`. `env!=prod` matches every object whose `env` label is not `prod`, including objects that have no `env` label, so `mail-1` stays and `sync-1` drops out. `site-1` fails the first requirement.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-architecture-labels-annotations',
    2,
    'Both are key-value metadata. Only one of them can be used to pick objects.',
    [
      {
        key: 'metadata-block',
        question: 'Which statements about the metadata of this Pod are correct?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: ledger-7
  labels:
    app: ledger
    tier: backend
  annotations:
    example.com/on-call: "payments-team@example.com"
    example.com/build-url: "https://ci.example.com/builds/8841"
spec:
  containers:
    - name: ledger
      image: registry.example.com/ledger:3.2`),
        right: [
          'A Service or `kubectl get pods -l app=ledger` can select the Pod by its labels',
          'The annotations hold descriptive data for people and tools and cannot be used in a selector',
        ],
        wrong: [
          'The annotation `example.com/on-call` makes Kubernetes send alerts to that address',
          'Labels may hold long free text such as a URL, while annotations are limited to short values',
          '`kubectl get pods -l example.com/on-call` lists every Pod that carries that annotation',
        ],
        why: 'Labels are identifying key-value pairs with short, restricted values, and selectors (of Services, workload controllers and `kubectl get -l`) match on them. Annotations carry non-identifying information of any shape, such as a contact or a build link; Kubernetes itself gives the ones above no meaning, and `-l` searches labels only.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-create-vs-apply',
    3,
    'One command says "make this object". The other says "make the cluster look like this file".',
    [
      {
        key: 'create-twice',
        question:
          'A pipeline runs the same command on every commit. The first run succeeded; the second run ends as shown, although the image tag in `web.yaml` was changed. Which change makes the pipeline work on every run?',
        code: plain(`$ kubectl create -f web.yaml
Error from server (AlreadyExists): error when creating "web.yaml": deployments.apps "web" already exists`),
        correct:
          'Use `kubectl apply -f web.yaml`, which creates the object or updates it to match the file',
        wrong: [
          'Use `kubectl create -f web.yaml --dry-run=client`, which skips objects that already exist',
          'Use `kubectl run -f web.yaml`, which replaces the Pods of an existing Deployment',
          'Use `kubectl explain -f web.yaml`, which merges the file into the existing object',
        ],
        why: '`kubectl create` is imperative: it asks for a new object and fails when one with that name exists. `kubectl apply` is declarative: it compares the file with the live object and creates or patches as needed, so it can run repeatedly. A client-side dry run sends nothing, `kubectl run` starts a Pod from an image, and `explain` prints field documentation.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-dry-run',
    2,
    'Read the option literally: where does a client-side dry run stop?',
    [
      {
        key: 'generate-manifest',
        question:
          'A developer runs the command below against a healthy cluster. What is true afterwards?',
        code: plain(
          `$ kubectl create deployment cart --image=nginx:1.29 --replicas=2 --dry-run=client -o yaml > cart.yaml`,
        ),
        correct: '`cart.yaml` holds a Deployment manifest, and nothing was created in the cluster',
        wrong: [
          'The Deployment `cart` runs with 2 replicas, and `cart.yaml` holds a copy of it',
          'The Deployment `cart` exists with 0 replicas until `cart.yaml` is applied',
          '`cart.yaml` holds the manifests of two Pods, which were created in the cluster',
        ],
        why: 'With `--dry-run=client` kubectl builds the object locally and sends no create request; `-o yaml` prints it, here into a file. The result is a starting manifest to edit and then `kubectl apply`. No Deployment exists yet, and `kubectl create deployment` generates a Deployment, never bare Pods.',
      },
      {
        key: 'run-generates-pod',
        difficulty: 3,
        question:
          'What kind of object does the generated YAML describe, and how many of them would exist if the same command were run without `--dry-run=client -o yaml`?',
        code: plain(
          `$ kubectl run pinger --image=busybox:1.37 --restart=Never --dry-run=client -o yaml -- ping -c 3 10.0.0.7`,
        ),
        correct: 'A single Pod named `pinger`, with no controller that would replace it',
        wrong: [
          'A Deployment named `pinger` with one replica and a ReplicaSet behind it',
          'A Job named `pinger` that retries the command until it succeeds',
          'A Pod template named `pinger`, from which Pods are created later',
        ],
        why: '`kubectl run` creates exactly one bare Pod; `--restart` only sets its `restartPolicy`. Everything after `--` becomes the arguments of the container. No Deployment or Job is involved, so nothing recreates the Pod if it is deleted. To generate a Deployment or a Job, use `kubectl create deployment` or `kubectl create job`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-get-formats',
    3,
    'Decide whether you need a table, the whole object, or one value cut out of it.',
    [
      {
        key: 'jsonpath-image',
        question:
          'A script needs exactly the image of the first container of the Pod `resizer` as its only output, with no header. Which command prints that?',
        code: plain(`$ kubectl get pod resizer
NAME      READY   STATUS    RESTARTS   AGE
resizer   1/1     Running   0          40m`),
        correct: "`kubectl get pod resizer -o jsonpath='{.spec.containers[0].image}'`",
        wrong: [
          '`kubectl explain pod.spec.containers.image --recursive`',
          '`kubectl get pod resizer -o wide --show-labels`',
          "`kubectl describe pod resizer -o jsonpath='{.image}'`",
        ],
        why: '`-o jsonpath` evaluates a path against the object and prints just the value, here the `image` of the first entry of `spec.containers`. `kubectl explain` prints schema documentation, not data of a live object. `-o wide` adds columns such as IP and node but no image for a Pod, and `kubectl describe` has no output-format option.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-architecture-find-node',
    3,
    'Which commands read the live object, and which of those show where it runs?',
    [
      {
        key: 'where-is-it-running',
        question: 'The Pod below is running. Which commands show the name of the node it runs on?',
        code: plain(`$ kubectl get pod thumbnailer -n media
NAME          READY   STATUS    RESTARTS   AGE
thumbnailer   1/1     Running   0          3h`),
        right: [
          '`kubectl get pod thumbnailer -n media -o wide`',
          '`kubectl describe pod thumbnailer -n media`',
          "`kubectl get pod thumbnailer -n media -o jsonpath='{.spec.nodeName}'`",
        ],
        wrong: [
          '`kubectl explain pod.spec.nodeName`',
          '`kubectl get pod thumbnailer -n media --show-labels`',
          '`kubectl api-resources --namespaced=true`',
        ],
        why: 'The wide table adds `IP` and `NODE` columns, `kubectl describe` prints a `Node:` line, and the scheduler records its decision in `spec.nodeName`, which JSONPath can print. `kubectl explain` documents the field without reading any Pod, `--show-labels` adds only the labels, and `api-resources` lists resource types.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-explain',
    1,
    'One command reads the API schema of the cluster; the others read objects.',
    [
      {
        key: 'field-docs',
        question:
          'A developer cannot remember which fields are allowed under the update strategy of a Deployment and runs the command below. What does it print?',
        code: plain(`$ kubectl explain deployment.spec.strategy`),
        correct: 'The documentation of that field and its sub-fields, taken from the API schema',
        wrong: [
          'The strategy settings of every Deployment in the current namespace',
          'A list of the events that the last rollout of each Deployment produced',
          'A YAML manifest of a Deployment with the default strategy filled in',
        ],
        why: '`kubectl explain` describes a resource type or one of its fields: the type of the field, its description and the fields below it, as the API server publishes them. It needs no existing object and shows no live data. For the values of an existing Deployment use `kubectl get deployment <name> -o yaml`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-architecture-api-resources',
    2,
    'Read the row column by column: the name to type, an abbreviation, the group and version, the scope, and the kind.',
    [
      {
        key: 'read-a-row',
        question: 'Which statements follow from this output?',
        code: plain(`$ kubectl api-resources --api-group=apps
NAME                  SHORTNAMES   APIVERSION   NAMESPACED   KIND
controllerrevisions                apps/v1      true         ControllerRevision
daemonsets            ds           apps/v1      true         DaemonSet
deployments           deploy       apps/v1      true         Deployment
replicasets           rs           apps/v1      true         ReplicaSet
statefulsets          sts          apps/v1      true         StatefulSet`),
        right: [
          '`kubectl get deploy` and `kubectl get deployments` list the same objects',
          'A StatefulSet manifest starts with `apiVersion: apps/v1` and `kind: StatefulSet`',
        ],
        wrong: [
          'A DaemonSet is cluster-scoped, because it places a Pod on every node',
          'The output lists the Deployments that currently exist in the `apps` namespace',
          'A ReplicaSet manifest must use `kind: rs`, the registered short name',
        ],
        why: 'The table lists resource types, not objects. `SHORTNAMES` are abbreviations accepted by kubectl, `APIVERSION` and `KIND` are what a manifest must say, and `NAMESPACED` is `true` for all five, including DaemonSet. `apps` here is an API group, not a namespace, and a short name is never valid as `kind`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-kubeconfig',
    3,
    'A context is a named triple: a cluster, a user and an optional namespace. `current-context` picks one.',
    [
      {
        key: 'where-does-it-go',
        question:
          'With this kubeconfig, a developer runs `kubectl get pods` with no other options. Which cluster and namespace does the request go to?',
        code: yaml(`apiVersion: v1
kind: Config
current-context: lab-dev
clusters:
  - name: lab
    cluster:
      server: https://lab.k8s.example.com:6443
  - name: live
    cluster:
      server: https://live.k8s.example.com:6443
users:
  - name: dev-user
    user: {}
  - name: ops-user
    user: {}
contexts:
  - name: lab-dev
    context:
      cluster: lab
      user: dev-user
      namespace: orders
  - name: live-ops
    context:
      cluster: live
      user: ops-user`),
        correct: 'The cluster `lab`, namespace `orders`',
        wrong: [
          'The cluster `lab`, namespace `default`',
          'The cluster `live`, namespace `default`',
          'The cluster `live`, namespace `orders`',
        ],
        why: '`current-context` is `lab-dev`, and that context combines the cluster `lab`, the user `dev-user` and the namespace `orders`. kubectl uses all three for a command that names nothing else. The context `live-ops` is only used after `kubectl config use-context live-ops` or with `--context live-ops`; it has no namespace, so it would use `default`.',
      },
      {
        key: 'set-namespace',
        difficulty: 4,
        question:
          'The output shows the contexts of a kubeconfig. The developer then runs the second command. What is true for the commands that follow?',
        code: plain(`$ kubectl config get-contexts
CURRENT   NAME        CLUSTER   AUTHINFO    NAMESPACE
*         lab-dev     lab       dev-user    orders
          lab-admin   lab       lab-admin
          live-ops    live      ops-user    orders

$ kubectl config set-context --current --namespace=billing`),
        correct:
          'Commands without `-n` use `billing` in `lab-dev`; the other two contexts keep their settings',
        wrong: [
          'Commands without `-n` use `billing` in every context that points at the cluster `lab`',
          'A namespace named `billing` is created in the cluster `lab` and becomes its default',
          'Only the next command uses `billing`; after it the context returns to `orders`',
        ],
        why: '`kubectl config set-context --current --namespace=billing` edits the kubeconfig file: it stores `billing` as the namespace of the current context, `lab-dev`. The change lasts until it is changed again and touches no other context, not even one for the same cluster. It sends nothing to the cluster, so it creates no namespace.',
      },
      {
        key: 'one-off-context',
        difficulty: 5,
        question:
          'The contexts of a kubeconfig are shown first. A cleanup script then runs the two commands below it. Both clusters have a Pod named `old-importer` in the namespaces `default` and `orders`. Which Pod does the script delete?',
        code: plain(`$ kubectl config get-contexts
CURRENT   NAME        CLUSTER   AUTHINFO    NAMESPACE
          lab-dev     lab       dev-user    orders
*         live-ops    live      ops-user

$ kubectl --context lab-dev get pod old-importer
NAME           READY   STATUS    RESTARTS   AGE
old-importer   1/1     Running   0          8d
$ kubectl delete pod old-importer`),
        correct: 'The Pod in the namespace `default` of the cluster `live`',
        wrong: [
          'The Pod in the namespace `orders` of the cluster `lab`',
          'The Pod in the namespace `orders` of the cluster `live`',
          'The Pod in the namespace `default` of the cluster `lab`',
        ],
        why: '`--context` applies to one command and does not change `current-context`. The `get` therefore looked at `lab`, namespace `orders`, but the `delete` has no such option and uses the current context `live-ops`: the cluster `live`, and, since that context names no namespace, `default`. Checking in one context and acting in another is a classic way to delete the wrong thing.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-architecture-live-changes',
    4,
    'Which fields does the file mention? Those are the ones `kubectl apply` owns.',
    [
      {
        key: 'apply-reverts-edit',
        question:
          'The Deployment `web` was created with `kubectl apply -f web.yaml` from the file below. During an incident an engineer runs `kubectl edit deployment web` and changes `replicas` to 6. Later the pipeline runs `kubectl apply -f web.yaml` with the unchanged file. How many replicas does the Deployment ask for afterwards?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels:
      app: web
  template:
    metadata:
      labels:
        app: web
    spec:
      containers:
        - name: web
          image: registry.example.com/web:5.1`),
        correct: '3, because the file states `replicas: 3` and apply sets the field back',
        wrong: [
          '6, because a value set with `kubectl edit` takes precedence over a file',
          '6, because apply only adds fields and never changes existing ones',
          '9, because apply adds the replicas of the file to the live value',
        ],
        why: '`kubectl apply` makes the live object match every field the file declares. The file says `replicas: 3`, so the manual change to 6 is overwritten on the next apply. A live edit is therefore temporary unless the file is changed too. Apply does change existing fields, and replica counts are never added together.',
      },
      {
        key: 'scale-field-not-in-file',
        difficulty: 5,
        question:
          'The Deployment `feed` has always been managed with `kubectl apply -f feed.yaml`, and the file has never contained a `replicas` field. An operator ran the first command an hour ago. Now the image tag in the file is changed to `4.8` and the second command runs. What does the Deployment look like afterwards?',
        code: plain(`$ kubectl scale deployment feed --replicas=5
deployment.apps/feed scaled

$ kubectl apply -f feed.yaml
deployment.apps/feed configured`),
        correct:
          'It runs image `4.8` with 5 replicas, because the file says nothing about replicas',
        wrong: [
          'It runs image `4.8` with 1 replica, because an omitted field is reset to its default',
          'It keeps the old image with 5 replicas, because a scaled Deployment ignores apply',
          'It runs image `4.8` with 0 replicas until `replicas` is added to the file',
        ],
        why: '`kubectl apply` changes the fields that the file declares and removes fields that an earlier applied file declared and the current one dropped. `replicas` was never in the file, so apply leaves the value written by `kubectl scale` alone and only updates the image. This is why a manifest for an autoscaled Deployment omits `replicas`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-architecture-request-path',
    5,
    'Follow the object: who receives it, who stores it, who reacts to it, and who finally starts a process.',
    [
      {
        key: 'apply-a-deployment',
        question:
          'A developer runs the command below, and a minute later two Pods are running on two different nodes. Which statements describe how that happened?',
        code: plain(`$ kubectl apply -f notifier.yaml
deployment.apps/notifier created`),
        right: [
          'kubectl sent the manifest to the kube-apiserver, which validated it and stored it in etcd',
          'The scheduler only recorded a node for each Pod; the kubelet of that node started the containers',
        ],
        wrong: [
          'kubectl sent the manifest to the kubelet of each node, which reported the result to the API server',
          'The scheduler created the two Pods from the Deployment and started their containers on the nodes',
          'The controller manager wrote the Pods into etcd directly, bypassing the kube-apiserver',
          'The container runtime of each node watched etcd for new Pods and pulled the image',
        ],
        why: 'Every component talks to the kube-apiserver, and only the API server reads and writes etcd. The Deployment controller created a ReplicaSet and the ReplicaSet controller created the Pod objects, all through the API. The scheduler then bound each Pod to a node, and the kubelet there told the container runtime to pull the image and start the containers.',
      },
    ],
  ),
];

const pods: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-pods-shared-network',
    1,
    'The containers of one Pod share a network namespace. What does that mean for addresses, and for `localhost`?',
    [
      {
        key: 'one-address',
        question:
          'This Pod is created and both containers start. How many IP addresses does the Pod have in the cluster network, and where do its two containers run?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: catalog
spec:
  containers:
    - name: api
      image: registry.example.com/catalog-api:3.0
    - name: metrics
      image: registry.example.com/metrics-agent:1.4`),
        correct: 'One address shared by both containers, which always run on the same node',
        wrong: [
          'Two addresses, one per container, and both containers run on the same node',
          'One address shared by both containers, which may be placed on different nodes',
          'Two addresses, one per container, and each container is scheduled on its own',
        ],
        why: 'The Pod, not the container, is the unit that is scheduled and that gets an IP address. All containers of a Pod are placed together on one node and share one network namespace, so they share the address and the port space. If two parts must scale or be placed separately, they belong in separate Pods.',
      },
      {
        key: 'localhost-between-containers',
        difficulty: 2,
        question:
          'In this Pod the `gateway` container must call the HTTP server of the `renderer` container. Which address should `gateway` use?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: pages
spec:
  containers:
    - name: gateway
      image: registry.example.com/gateway:2.2
      ports:
        - containerPort: 8080
    - name: renderer
      image: registry.example.com/renderer:1.9
      ports:
        - containerPort: 9000`),
        correct: '`http://localhost:9000`, because both containers share one network namespace',
        wrong: [
          '`http://renderer:9000`, because each container name resolves inside the Pod',
          '`http://pages.renderer:9000`, the Pod name followed by the container name',
          '`http://localhost:8080`, because all traffic enters through the first container',
        ],
        why: 'Containers in a Pod share the loopback interface, so one reaches the other at `localhost` and the port the other listens on, here 9000. Container names are not DNS names. Port 8080 is where `gateway` itself listens. This is the opposite of plain Docker, where `localhost` in a container means only that container.',
      },
      {
        key: 'port-clash',
        difficulty: 3,
        question:
          'Both images in this Pod start a server that listens on port 8080 on all interfaces. The Pod is created; the first container starts normally. What happens to the second?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: twins
spec:
  containers:
    - name: public-api
      image: registry.example.com/public-api:1.0
    - name: admin-api
      image: registry.example.com/admin-api:1.0`),
        correct:
          'Its server cannot bind port 8080, which is taken within the shared network namespace',
        wrong: [
          'It starts normally, because every container has a port space of its own',
          'It is never started, because the API server rejects Pods without a `ports` list',
          'It starts normally, and requests are spread over both servers in turn',
        ],
        why: 'One network namespace means one set of ports. The second process to bind 8080 gets an "address already in use" error, usually exits, and is restarted with a growing back-off. The API server does not inspect what images listen on, and `ports` is optional. Give the two servers different ports, or put them in separate Pods.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-shared-volume',
    2,
    'File systems are per container. What has to exist for two containers to see the same files?',
    [
      {
        key: 'emptydir-between-containers',
        question:
          'The `builder` container writes `index.html` into `/work/out` every minute. What does the nginx container serve at `/index.html`?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: docs-site
spec:
  volumes:
    - name: site
      emptyDir: {}
  containers:
    - name: builder
      image: registry.example.com/docs-builder:4.1
      volumeMounts:
        - name: site
          mountPath: /work/out
    - name: web
      image: nginx:1.29
      volumeMounts:
        - name: site
          mountPath: /usr/share/nginx/html`),
        correct: 'The file that `builder` wrote, because both containers mount the same volume',
        wrong: [
          'The default nginx page, because the two mount paths are different',
          'Nothing, because an `emptyDir` volume can be mounted by one container only',
          'The default nginx page, because containers in a Pod share no files',
        ],
        why: 'Each container has its own root file system, but a volume declared at Pod level can be mounted into several containers, each at a path of its choice. Both mounts point at the same `emptyDir` directory, so nginx finds the file under its own document root. The volume lives as long as the Pod and starts out empty.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-phases',
    1,
    'A phase is a one-word summary of the whole Pod. Which one fits a Pod whose work is done?',
    [
      {
        key: 'succeeded',
        question:
          'The only container of this Pod prints a line and exits with code 0. What is the phase of the Pod afterwards?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: say-once
spec:
  restartPolicy: Never
  containers:
    - name: say
      image: busybox:1.37
      command: ["echo", "import finished"]`),
        correct: '`Succeeded`: all containers ended successfully and will not be restarted',
        wrong: [
          '`Failed`: a Pod whose containers have all stopped counts as failed',
          '`Running`: the Pod stays in this phase until someone deletes it',
          '`Pending`: the Pod waits for its container to be started again',
        ],
        why: 'A Pod reaches `Succeeded` when all its containers have terminated with success and none will be restarted, which is the case with `restartPolicy: Never` and exit code 0. `Failed` requires at least one container that ended in failure. `kubectl get pods` shows such a Pod with the status `Completed`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-pods-pending',
    2,
    'Pending covers everything between "the API accepted the Pod" and "its containers are up".',
    [
      {
        key: 'what-pending-covers',
        question:
          'A Pod has shown the status below for several minutes. Which situations are consistent with the phase `Pending`?',
        code: plain(`$ kubectl get pod video-encoder
NAME            READY   STATUS    RESTARTS   AGE
video-encoder   0/1     Pending   0          6m`),
        right: [
          'No node satisfies the requirements of the Pod, so it has not been scheduled',
          'The Pod is bound to a node, and a large image is still being downloaded',
        ],
        wrong: [
          'The container started and exited with a non-zero exit code',
          'The container is running but has not answered its first request',
          'The node of the Pod stopped reporting to the control plane',
        ],
        why: '`Pending` means the Pod was accepted but its containers are not all set up: it may still be waiting for the scheduler, or the node may be pulling images. A container that already ran and failed puts the Pod in `Running` (if it is restarted) or `Failed`. A running container means `Running`, and a node that went silent leads to `Unknown`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-pods-crashloop-status',
    4,
    'Compare the phase of the Pod with the state of its container. They are two different fields.',
    [
      {
        key: 'phase-versus-state',
        question:
          'The excerpt is from `kubectl get pod ticker -o yaml`. The same Pod appears in `kubectl get pods` with the status `CrashLoopBackOff`. Which statements are correct?',
        code: yaml(`spec:
  restartPolicy: Always
  # ...
status:
  phase: Running
  containerStatuses:
    - name: ticker
      ready: false
      restartCount: 7
      state:
        waiting:
          reason: CrashLoopBackOff
      lastState:
        terminated:
          exitCode: 1
          reason: Error`),
        right: [
          'The container started and exited with an error; the kubelet waits before starting it again',
          '`CrashLoopBackOff` is a reason for a container in the `Waiting` state, not a Pod phase',
        ],
        wrong: [
          'The Pod is in the phase `Failed`, which kubectl displays as `CrashLoopBackOff`',
          'The image could not be pulled, so the container has never been started',
          'The Pod is healthy, because the phase `Running` means its container is ready',
          'The restart count of 7 means the Pod was rescheduled to seven different nodes',
        ],
        why: 'The phase stays `Running` while a container is being restarted. The container itself is `Waiting` with reason `CrashLoopBackOff`: it ran, terminated with exit code 1, and the kubelet delays each new attempt with an increasing back-off. The STATUS column of `kubectl get pods` shows that reason. Restarts happen in place, on the same node, and `ready: false` shows the Pod is not serving.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-container-states',
    2,
    'Read the state, the reason and the events together: did the container ever run?',
    [
      {
        key: 'image-pull-backoff',
        question:
          'What is the most likely cause of the state shown in this excerpt of `kubectl describe pod invoicer`?',
        code: plain(`Containers:
  invoicer:
    Image:          registry.example.com/invoicer:2.7.1-rc
    State:          Waiting
      Reason:       ImagePullBackOff
    Ready:          False
    Restart Count:  0
Events:
  Type     Reason     Age                From               Message
  ----     ------     ----               ----               -------
  Normal   Scheduled  3m                 default-scheduler  Successfully assigned billing/invoicer to worker-3
  Warning  Failed     70s (x4 over 3m)   kubelet            Error: ErrImagePull
  Warning  Failed     45s (x6 over 3m)   kubelet            Error: ImagePullBackOff`),
        correct: 'The node cannot pull the image: the name or tag is wrong, or access is denied',
        wrong: [
          'The application crashes at startup and is being restarted with a delay',
          'No node has enough free CPU, so the Pod is waiting to be scheduled',
          'The container exceeded its memory limit and was killed by the node',
        ],
        why: 'The Pod was scheduled, but the container is `Waiting` with `ImagePullBackOff` and a restart count of 0: it never ran. The kubelet failed to pull the image and now retries with a growing delay. Typical causes are a misspelled repository or tag, or a private registry without pull credentials. A crashing application would show restarts and `CrashLoopBackOff`.',
      },
      {
        key: 'exits-cleanly-forever',
        difficulty: 4,
        question:
          'A developer packaged a database migration script as a bare Pod. The excerpt below is from `kubectl describe pod schema-update` after ten minutes. The script itself works. What explains the restarts, and what is the appropriate change?',
        code: plain(`Containers:
  migrate:
    Image:          registry.example.com/schema-update:14
    State:          Waiting
      Reason:       CrashLoopBackOff
    Last State:     Terminated
      Reason:       Completed
      Exit Code:    0
    Ready:          False
    Restart Count:  6`),
        correct:
          'The default `restartPolicy: Always` restarts even a successful exit; run it as a Job or set `Never`',
        wrong: [
          'Exit code 0 is treated as a failure for Pods; make the script exit with code 1 when it is done',
          'The image is pulled again on every start and fails; set `imagePullPolicy: IfNotPresent`',
          'The node keeps evicting the Pod; add a second container so that the Pod stays in `Running`',
        ],
        why: 'The last state is `Completed` with exit code 0: the script succeeds every time. A Pod defaults to `restartPolicy: Always`, under which the kubelet restarts a container after any exit, with a back-off that shows as `CrashLoopBackOff`. A task that should run once to completion belongs in a Job, or at least in a Pod with `restartPolicy: Never` or `OnFailure`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-restart-policy',
    3,
    'Combine the policy with the exit code: is this exit one that the policy restarts?',
    [
      {
        key: 'on-failure-nonzero',
        question:
          'The container of this Pod exits with code 3 the first time it runs and with code 0 the second time. What does the Pod look like at the end?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: fetch-rates
spec:
  restartPolicy: OnFailure
  containers:
    - name: fetch
      image: registry.example.com/fetch-rates:1.2`),
        correct: 'The same Pod, phase `Succeeded`, with a restart count of 1',
        wrong: [
          'A second Pod with a new name, phase `Succeeded`, and the first Pod `Failed`',
          'The same Pod, phase `Failed`, because the first exit code was not zero',
          'The same Pod, phase `Running`, because it is restarted after the second exit too',
        ],
        why: '`OnFailure` restarts a container only when it exits with a non-zero code. The first exit (code 3) is a failure, so the kubelet restarts the container in the same Pod on the same node, and the restart count becomes 1. The second exit (code 0) is a success, so nothing is restarted and the Pod ends in `Succeeded`. A restart never creates a new Pod.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-command-args',
    3,
    '`command` replaces the ENTRYPOINT of the image and `args` replaces its CMD. What is left untouched here?',
    [
      {
        key: 'args-only',
        question:
          'The image `registry.example.com/exporter:2.0` was built from the Dockerfile lines shown in the comment. Which process does the container of this Pod run?',
        code: yaml(`# Dockerfile of the image:
#   ENTRYPOINT ["/usr/local/bin/exporter"]
#   CMD ["--interval", "60"]
apiVersion: v1
kind: Pod
metadata:
  name: exporter
spec:
  containers:
    - name: exporter
      image: registry.example.com/exporter:2.0
      args: ["--interval", "15", "--verbose"]`),
        correct: '`/usr/local/bin/exporter --interval 15 --verbose`',
        wrong: [
          '`/usr/local/bin/exporter --interval 60 --interval 15 --verbose`',
          '`--interval 15 --verbose`, which fails because it is not a program',
          '`/usr/local/bin/exporter --interval 60`',
        ],
        why: 'The manifest sets `args` but no `command`. `args` replaces the CMD of the image, while the ENTRYPOINT stays in place, so the entrypoint runs with the new arguments. The default arguments are replaced as a whole, not appended to. To replace the program itself, set `command`.',
      },
      {
        key: 'no-shell-expansion',
        difficulty: 4,
        question:
          'What does `kubectl logs greeter` print for this Pod? The busybox image sets the environment variable `HOME` to `/root`.',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: greeter
spec:
  restartPolicy: Never
  containers:
    - name: greeter
      image: busybox:1.37
      env:
        - name: TARGET
          value: "warehouse"
      command: ["echo"]
      args: ["sync $(TARGET) from $HOME"]`),
        correct: '`sync warehouse from $HOME`',
        wrong: [
          '`sync warehouse from /root`',
          '`sync $(TARGET) from $HOME`',
          '`sync $(TARGET) from /root`',
        ],
        why: 'Kubernetes itself replaces `$(TARGET)` in `command` and `args` with the value of a variable defined for the container. The command is not run through a shell, so the shell syntax `$HOME` reaches `echo` as plain text. To get shell expansion, run a shell explicitly, for example `command: ["sh", "-c", "echo sync $TARGET from $HOME"]`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-image-pull-policy',
    3,
    'When `imagePullPolicy` is omitted, the tag decides the default.',
    [
      {
        key: 'defaults',
        question:
          'Neither container sets `imagePullPolicy`. Which policies does the API server fill in when the Pod is created?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: mixed
spec:
  containers:
    - name: proxy
      image: nginx
    - name: app
      image: registry.example.com/orders:6.3.0`),
        correct: '`Always` for `proxy` and `IfNotPresent` for `app`',
        wrong: [
          '`IfNotPresent` for `proxy` and `Always` for `app`',
          '`IfNotPresent` for both containers',
          '`Always` for both containers',
        ],
        why: 'An image without a tag means `:latest`, and for `:latest` (or no tag) the default policy is `Always`: the kubelet contacts the registry at every container start. For any other tag the default is `IfNotPresent`: the image is pulled only when the node does not have it. The default is set once, when the object is created.',
      },
      {
        key: 'moved-tag',
        difficulty: 4,
        question:
          'A team rebuilt its image with a bug fix and pushed it under the existing tag `6.3.0`. They delete the Pod below; its Deployment creates a replacement, which lands on the same node as before and still has the bug. The manifest sets no pull policy. Why?',
        code: plain(`$ kubectl get pod orders-7f6d5c4b8-kx2rw -o jsonpath='{.spec.containers[0].image}{"\\n"}{.spec.containers[0].imagePullPolicy}{"\\n"}'
registry.example.com/orders:6.3.0
IfNotPresent`),
        correct:
          'The node already has an image named `orders:6.3.0`, so the kubelet does not pull again',
        wrong: [
          'A replacement Pod reuses the stopped container of the Pod it replaces',
          'The registry rejects a second push to a tag that already exists',
          'The Deployment pins the image digest of its first rollout for all later Pods',
        ],
        why: 'With `IfNotPresent` the kubelet pulls only when the image reference is absent from the node. The old content is cached under the same name and tag, so the new Pod starts from it. Publish every build under a new tag (or reference a digest) and update the manifest; `imagePullPolicy: Always` also works but hides which version runs.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-init-containers',
    2,
    'Init containers run one after another, each to completion, before any app container starts.',
    [
      {
        key: 'init-progress',
        question:
          'This Pod defines two init containers and one app container. What does the status mean?',
        code: plain(`$ kubectl get pod importer
NAME       READY   STATUS     RESTARTS   AGE
importer   0/1     Init:1/2   0          25s`),
        correct:
          'The first init container completed; the second has not, and the app container has not started',
        wrong: [
          'One of two app containers is ready, and the other is still initializing',
          'Both init containers run in parallel, and one of them has finished so far',
          'The app container runs, and one init container is still finishing beside it',
        ],
        why: '`Init:N/M` means N of M init containers have completed. Init containers run strictly in the order listed, one at a time, and each must succeed before the next starts. App containers are started only after the last init container has completed, so `READY` is still `0/1`.',
      },
      {
        key: 'init-keeps-failing',
        difficulty: 3,
        question:
          'The Service `ledger-db` does not exist yet, so the lookup in the init container fails. The Pod uses the default restart policy. What happens?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: ledger-api
spec:
  initContainers:
    - name: wait-for-db
      image: busybox:1.37
      command: ["sh", "-c", "nslookup ledger-db"]
  containers:
    - name: api
      image: registry.example.com/ledger-api:5.0`),
        correct:
          'The init container is retried with a back-off, and `api` is not started until it succeeds',
        wrong: [
          'The init container fails once, is skipped, and `api` starts without the check',
          'The Pod goes to the phase `Failed` at the first failure and is never retried',
          '`api` starts at once, and the init container keeps retrying next to it',
        ],
        why: 'With the default Pod `restartPolicy: Always` a failed init container is run again, with an increasing delay, until it succeeds; the status shows `Init:Error` and then `Init:CrashLoopBackOff`. App containers never start before all init containers have completed. Only with `restartPolicy: Never` would the failure mark the whole Pod as failed.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-pods-init-facts',
    3,
    'Think about order, about completion, and about what a later container can rely on.',
    [
      {
        key: 'two-inits',
        question: 'Which statements about the startup of this Pod are correct?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: storefront
spec:
  volumes:
    - name: assets
      emptyDir: {}
  initContainers:
    - name: fetch-assets
      image: registry.example.com/asset-fetcher:1.1
      volumeMounts:
        - name: assets
          mountPath: /assets
    - name: check-assets
      image: busybox:1.37
      command: ["sh", "-c", "test -f /assets/manifest.json"]
      volumeMounts:
        - name: assets
          mountPath: /assets
  containers:
    - name: web
      image: registry.example.com/storefront:8.2
      volumeMounts:
        - name: assets
          mountPath: /srv/assets`),
        right: [
          '`check-assets` starts only after `fetch-assets` has exited successfully',
          '`web` finds the files that `fetch-assets` wrote, because the volume outlives the init containers',
        ],
        wrong: [
          '`fetch-assets` keeps running beside `web` and refreshes the files periodically',
          '`web` starts in parallel with `fetch-assets` and waits for the files to appear',
          'The two init containers start together, and the faster one finishes first',
        ],
        why: 'Init containers run in the listed order and each must run to completion with success before the next one starts; `web` starts only after both. They are gone once they have completed, but what they wrote to a Pod volume remains, which is how an init container prepares files for the application. A helper that must keep running needs a sidecar instead.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-sidecar-order',
    4,
    'One entry in `initContainers` is different from the others. What does its extra field change about waiting?',
    [
      {
        key: 'mixed-init-list',
        question:
          'In which order do the containers of this Pod start, and which of them are running once `app` is up?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: checkout
spec:
  initContainers:
    - name: load-config
      image: registry.example.com/config-loader:2.0
    - name: mesh-proxy
      image: registry.example.com/mesh-proxy:1.12
      restartPolicy: Always
    - name: warm-cache
      image: registry.example.com/cache-warmer:1.3
  containers:
    - name: app
      image: registry.example.com/checkout:9.4`),
        correct:
          '`load-config` completes, `mesh-proxy` starts, `warm-cache` completes, `app` starts; `mesh-proxy` and `app` run',
        wrong: [
          '`load-config` completes, `warm-cache` completes, then `mesh-proxy` and `app` start; both run',
          '`load-config` completes, `mesh-proxy` completes, `warm-cache` completes, `app` starts; only `app` runs',
          'All three init containers start together, `app` starts when two have completed; all four run',
        ],
        why: 'An init container with `restartPolicy: Always` is a sidecar. It keeps its place in the init order, but the kubelet waits only for it to have started, not to finish, before moving on. So `warm-cache` can already use the proxy, and the proxy stays up for the whole life of the Pod next to `app`, and is restarted if it exits.',
      },
      {
        key: 'job-with-helper',
        difficulty: 5,
        question:
          'This Job never completes: hours after `report` exited with code 0, its Pod still has one running container and is not `Succeeded`. The `log-shipper` process is designed to run forever, and it must keep shipping until `report` has finished. Which change makes the Job complete while keeping the logs shipped?',
        code: yaml(`apiVersion: batch/v1
kind: Job
metadata:
  name: monthly-report
spec:
  template:
    spec:
      restartPolicy: Never
      volumes:
        - name: logs
          emptyDir: {}
      containers:
        - name: report
          image: registry.example.com/report:3.3
          volumeMounts:
            - name: logs
              mountPath: /var/log/report
        - name: log-shipper
          image: registry.example.com/log-shipper:2.5
          volumeMounts:
            - name: logs
              mountPath: /logs`),
        correct:
          'Move `log-shipper` to `initContainers` and give that container `restartPolicy: Always`',
        wrong: [
          'Move `log-shipper` to `initContainers` without further changes, so that it runs first',
          'Change the Pod `restartPolicy` to `OnFailure`, so that the Pod may end with one container running',
          'Swap the two entries of `containers`, so that the Pod follows the exit of the last container',
        ],
        why: 'A Pod succeeds only when all its regular containers have terminated, and `log-shipper` never does. As a sidecar (an init container with `restartPolicy: Always`) it starts before `report`, runs beside it, and does not keep the Pod from completing: the kubelet stops it after the main container has finished. A plain init container would block `report` forever, because it must exit before app containers start.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-pods-sidecar-facts',
    3,
    'A sidecar is declared among the init containers but behaves differently from them in two ways.',
    [
      {
        key: 'restartable-init',
        question:
          'Which statements about the `tailer` container in this excerpt of a Pod spec are correct?',
        code: yaml(`spec:
  restartPolicy: OnFailure
  initContainers:
    - name: tailer
      image: registry.example.com/tailer:1.0
      restartPolicy: Always
  containers:
    - name: batch
      image: registry.example.com/batch:4.4`),
        right: [
          'It keeps running while `batch` runs, instead of having to finish before `batch` starts',
          'It is restarted whenever it exits, whatever the Pod-level `restartPolicy` says',
        ],
        wrong: [
          'It is restarted only after a non-zero exit, because the Pod uses `OnFailure`',
          'It starts after `batch`, because containers with `Always` are started last',
          'The manifest is rejected, because `restartPolicy` is a Pod-level field only',
        ],
        why: 'Setting `restartPolicy: Always` on an entry of `initContainers` makes it a sidecar: it starts before the app containers, in init order, continues to run during the life of the Pod, and is restarted after any exit. The Pod-level policy (`OnFailure` here) applies to `batch` only. The container-level field for this purpose is a stable part of the Pod API.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-choose-pattern',
    3,
    'Ask when the helper must run (before, or alongside) and whether it must live and scale with this one application.',
    [
      {
        key: 'before-or-beside',
        question:
          'A web application must not start before a one-time step has downloaded a set of translation files, which takes about 20 seconds and then ends. The team considers the two fragments below. Which one fits, and why?',
        code: yaml(`# Fragment A
initContainers:
  - name: fetch-translations
    image: registry.example.com/i18n-fetch:1.0
---
# Fragment B
containers:
  - name: fetch-translations
    image: registry.example.com/i18n-fetch:1.0`),
        correct:
          'Fragment A: an init container finishes before the application container is started',
        wrong: [
          'Fragment B: regular containers are started in order, each after the previous one has exited',
          'Fragment B: a regular container that exits is removed from the Pod without a restart',
          'Fragment A: an init container is restarted every time the application container restarts',
        ],
        why: 'A step that must complete before the application starts is exactly what an init container is for. Regular containers are started without waiting for one another, and with the default restart policy a regular container that exits is restarted, so fragment B would run the download again and again. Init containers are not re-run when an app container restarts.',
      },
      {
        key: 'separate-pod',
        difficulty: 4,
        question:
          'An API runs as a Deployment with 6 replicas. It needs a Redis cache whose content must be shared by all replicas, and the cache should keep running while API Pods are replaced during a rollout. A colleague proposes the change below. What is the better design?',
        code: yaml(`# proposed addition to the Pod template of the API Deployment
containers:
  - name: api
    image: registry.example.com/api:7.0
  - name: cache
    image: redis:8`),
        correct:
          'Run Redis in a Pod of its own workload and let the API reach it through a Service',
        wrong: [
          'Keep the proposal: the six `cache` containers replicate their content to each other',
          'Declare `cache` as an init container, so that it is started before each `api` container',
          'Declare `cache` as a sidecar, so that all API Pods connect to the first sidecar started',
        ],
        why: 'Containers in a Pod are created, scaled and replaced together. Six replicas would mean six separate, unshared Redis instances, each discarded when its Pod is replaced. A component with its own lifecycle and its own scaling belongs in its own Pod, managed by its own workload resource. A plain init container must exit before `api` starts, and a sidecar is still one per Pod.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-pods-helper-patterns',
    1,
    'All three patterns add a helper container to the Pod. They differ in the direction of the help.',
    [
      {
        key: 'name-the-pattern',
        question:
          'A team describes the helper containers it runs next to its application containers. Which descriptions are matched with the right pattern name?',
        code: plain(`helper-1: forwards the application's connections to localhost:6379 on to
          whichever external cache cluster is in use in this environment
helper-2: reads the application's proprietary status file and serves it in the
          standard format that the monitoring system expects
helper-3: watches a Git repository and keeps the files that the application
          serves up to date in a shared volume`),
        right: [
          '`helper-1` is an ambassador: it represents an outside service to the application',
          '`helper-2` is an adapter: it converts the output of the application to a common format',
        ],
        wrong: [
          '`helper-1` is an adapter: it converts the output of the application to a common format',
          '`helper-2` is an init container: it runs once before the application starts',
          '`helper-3` is an ambassador: it represents an outside service to the application',
        ],
        why: 'An ambassador is a local proxy for something outside the Pod: the application talks to `localhost` and the ambassador knows where the real service is. An adapter standardizes what the application exposes, such as metrics or logs. `helper-3` extends the application with a supporting task, the general sidecar pattern. None of them runs once and exits, so none is an init container.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-ephemeral-debug',
    2,
    'The running Pod cannot be given a new regular container. What kind of container can be added to it?',
    [
      {
        key: 'no-shell',
        question:
          'The image of this Pod contains only the application binary, and the Pod must not be restarted because the problem is hard to reproduce. Which command lets an engineer look around with shell tools next to the running process?',
        code: plain(`$ kubectl exec -it payments-6c9d8b7f5-t2xqk -- sh
# fails with an error from the container runtime: the image contains no executable named "sh"`),
        correct:
          '`kubectl debug -it payments-6c9d8b7f5-t2xqk --image=busybox:1.37 --target=payments`',
        wrong: [
          '`kubectl run -it payments-6c9d8b7f5-t2xqk --image=busybox:1.37 --attach`',
          '`kubectl edit pod payments-6c9d8b7f5-t2xqk` and add a container with busybox',
          '`kubectl rollout restart pod payments-6c9d8b7f5-t2xqk --image=busybox:1.37`',
        ],
        why: '`kubectl debug` adds an ephemeral container with the given image to the running Pod; `--target` lets it see the processes of the named container where the runtime supports that. The containers of an existing Pod cannot be extended with `kubectl edit`, `kubectl run` creates a different Pod, and a rollout restart replaces Pods and applies to workload resources.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-pods-ephemeral-facts',
    3,
    'An ephemeral container is for inspection, not for running a part of the application.',
    [
      {
        key: 'limits',
        question:
          'An engineer used the command below. Which statements about the container it added are correct?',
        code: plain(
          `$ kubectl debug -it search-api-5d7c9f8b6-m4zpl --image=busybox:1.37 --target=search-api`,
        ),
        right: [
          'It is never restarted automatically when its process exits',
          'It cannot be removed from the Pod again; it disappears when the Pod is deleted',
        ],
        wrong: [
          'It may declare `ports` and a `readinessProbe` like any other container',
          'Adding it restarts the other containers of the Pod once',
          'It is added to the Pod template of the Deployment for all future Pods',
        ],
        why: 'Ephemeral containers are added to a running Pod through a special API, without restarting anything. They have no resource or restart guarantees, may not define ports or probes, and cannot be changed or removed once added. They exist only in that one Pod; the Deployment template is untouched, so replacement Pods do not have them.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-termination',
    3,
    'Deleting a Pod starts a clock. What is sent first, and what happens when the clock runs out?',
    [
      {
        key: 'default-sequence',
        question:
          'The Pod below sets no termination options. The process in its container ignores every signal that can be ignored. What happens after the command is entered?',
        code: plain(`$ kubectl delete pod queue-worker-0`),
        correct:
          'The process receives SIGTERM, and about 30 seconds later it is killed with SIGKILL',
        wrong: [
          'The process is killed with SIGKILL at once, and the Pod is removed immediately',
          'The process receives SIGTERM every 30 seconds until it decides to exit',
          'The delete request is rejected after 30 seconds, and the Pod keeps running',
        ],
        why: 'Deletion is graceful by default: the kubelet has the runtime send the stop signal (SIGTERM unless the image defines another) and waits for the grace period, 30 seconds unless `terminationGracePeriodSeconds` says otherwise. A process that is still alive then receives SIGKILL, which cannot be ignored, and the Pod object is removed.',
      },
      {
        key: 'prestop-budget',
        difficulty: 5,
        question:
          'After SIGTERM this server needs 15 seconds to finish open requests. The team added the `preStop` hook so that load balancers stop sending traffic first. During rollouts some requests are now cut off. What is the cause?',
        code: yaml(`spec:
  terminationGracePeriodSeconds: 30
  containers:
    - name: server
      image: registry.example.com/server:11.2
      lifecycle:
        preStop:
          exec:
            command: ["sleep", "20"]`),
        correct:
          'The hook uses 20 of the 30 seconds, so only about 10 seconds remain between SIGTERM and SIGKILL',
        wrong: [
          'The hook runs after SIGTERM, so the server is already draining for 20 seconds before the sleep ends',
          'The grace period starts when the hook has finished, so the server is killed 50 seconds after deletion',
          'A `preStop` hook replaces SIGTERM, so the server is never told to stop and is killed at 30 seconds',
        ],
        why: 'The grace period covers both the `preStop` hook and the normal shutdown, and its countdown begins before the hook runs. The hook must finish before SIGTERM is sent: 20 seconds of sleep leave roughly 10 seconds, less than the 15 the server needs, so SIGKILL interrupts open requests. Raise `terminationGracePeriodSeconds` to cover hook plus drain time, for example 45.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-pods-termination-facts',
    4,
    'Several things begin when a Pod is marked for deletion. Which of them wait for each other?',
    [
      {
        key: 'deleting-a-serving-pod',
        question:
          'A Pod that serves traffic behind a Service is deleted with the command below. Which statements describe what happens?',
        code: plain(`$ kubectl delete pod web-7d4b9c6f5-qn8vz --grace-period=60`),
        right: [
          'The Pod shows as `Terminating`, and its containers get up to 60 seconds to exit after the stop signal',
          'The Pod stops counting as a replica, so its ReplicaSet creates a replacement without waiting for the exit',
        ],
        wrong: [
          'The containers are killed first, and the 60 seconds are the delay before the Pod object is removed',
          'The Service keeps sending new requests to the Pod as a ready endpoint until the 60 seconds have passed',
          'The option is ignored, because the grace period can only be set in the Pod manifest',
          'The replacement Pod is created only after the old Pod has been removed from the API',
        ],
        why: '`--grace-period` overrides the grace period of the Pod for this deletion. The Pod is marked as terminating, the kubelet sends the stop signal and waits up to 60 seconds before killing what is left. In parallel the control plane stops treating the Pod as a ready endpoint and as a valid replica, so the ReplicaSet starts a replacement right away.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-static',
    3,
    'Look at the name of the Pod: what is appended to it, and who therefore manages it?',
    [
      {
        key: 'mirror-pod-returns',
        question:
          'On a cluster installed with kubeadm, an administrator wants to change a flag of the API server and tries the commands below. The Pod is back within seconds, unchanged. Why, and where is the change made?',
        code: plain(`$ kubectl get pods -n kube-system | grep apiserver
kube-apiserver-cp-1   1/1   Running   0   41d
$ kubectl delete pod kube-apiserver-cp-1 -n kube-system
# kubectl confirms the deletion
$ kubectl get pods -n kube-system | grep apiserver
kube-apiserver-cp-1   1/1   Running   0   6s`),
        correct:
          'It is a static Pod run by the kubelet of `cp-1` from a manifest file on that node; edit that file',
        wrong: [
          'It is owned by a Deployment in `kube-system`; edit that Deployment with `kubectl edit`',
          'It is owned by a DaemonSet for control plane nodes; change the DaemonSet template',
          'It is recreated by the scheduler from its cache; restart the scheduler and delete again',
        ],
        why: 'kubeadm runs the control plane components as static Pods: the kubelet starts them from manifest files in a directory on the node (by default `/etc/kubernetes/manifests`), without any controller. What the API shows is a mirror Pod, named after the Pod with the node name appended. Deleting the mirror does not stop the static Pod; changing the file makes the kubelet recreate it.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-pods-container-port',
    3,
    'Is the `ports` list of a container a firewall, or a description?',
    [
      {
        key: 'port-not-listed',
        question:
          'The server in this container listens on port 8443 on all interfaces. Another Pod in the same cluster connects to the IP address of this Pod on port 8443. No NetworkPolicy exists. What happens?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: vault-ui
  labels:
    app: vault-ui
spec:
  containers:
    - name: ui
      image: registry.example.com/vault-ui:2.0
      ports:
        - name: http
          containerPort: 8080`),
        correct:
          'The connection succeeds: `containerPort` documents a port and does not block the others',
        wrong: [
          'The connection is refused: only ports listed under `ports` are opened on the Pod address',
          'The connection is forwarded to port 8080, the only port the container declares',
          'The connection succeeds only after the Pod is recreated with `hostPort: 8443`',
        ],
        why: 'The `ports` list of a container is informational (and gives ports a name that Services can refer to). Leaving a port out does not prevent it from being reachable: any port a process listens on at `0.0.0.0` inside the Pod is reachable at the Pod IP from inside the cluster. Restricting traffic is the job of NetworkPolicies, not of this field.',
      },
    ],
  ),
];

const workloads: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-workloads-ownership',
    1,
    'Three levels are involved. Which object is in the middle, and whose name does each Pod name begin with?',
    [
      {
        key: 'who-creates-pods',
        question:
          'A Deployment was applied and the cluster shows the objects below. Which object created the three Pods directly?',
        code: plain(`$ kubectl get deployments,replicasets,pods
NAME                    READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/inbox   3/3     3            3           5m

NAME                               DESIRED   CURRENT   READY   AGE
replicaset.apps/inbox-7c9d8f6b54   3         3         3       5m

NAME                         READY   STATUS    RESTARTS   AGE
pod/inbox-7c9d8f6b54-4hk2m   1/1     Running   0          5m
pod/inbox-7c9d8f6b54-p8w6z   1/1     Running   0          5m
pod/inbox-7c9d8f6b54-x2k4p   1/1     Running   0          5m`),
        correct: 'The ReplicaSet `inbox-7c9d8f6b54`, which the Deployment created',
        wrong: [
          'The Deployment `inbox`, which keeps the ReplicaSet only as a record',
          'The kube-scheduler, which creates one Pod for each free node',
          'The kubelet of each node, which reads the Deployment from the API',
        ],
        why: 'A Deployment does not create Pods itself. It creates a ReplicaSet for its current Pod template, and the ReplicaSet controller creates and replaces Pods to keep the desired count. That is why each Pod name starts with the ReplicaSet name. The scheduler only assigns existing Pods to nodes, and a kubelet only runs Pods bound to its node.',
      },
      {
        key: 'template-hash',
        difficulty: 2,
        question:
          'The Pod below belongs to a Deployment named `inbox`. What is the label `pod-template-hash` for?',
        code: plain(`$ kubectl get pod inbox-7c9d8f6b54-x2k4p --show-labels
NAME                     READY   STATUS    RESTARTS   AGE   LABELS
inbox-7c9d8f6b54-x2k4p   1/1     Running   0          5m    app=inbox,pod-template-hash=7c9d8f6b54`),
        correct: 'It ties the Pod to the ReplicaSet of one version of the Pod template',
        wrong: [
          'It is a checksum of the container image that the kubelet verifies',
          'It records the node on which the Pod was scheduled first',
          'It is the revision number that `kubectl rollout undo` refers to',
        ],
        why: "The Deployment controller adds `pod-template-hash` to every ReplicaSet it creates, to the selector of that ReplicaSet and to its Pods. The value is derived from the Pod template, so the ReplicaSets of different template versions never select each other's Pods. It also appears in the names. It has nothing to do with image checksums, nodes or revision numbers.",
      },
      {
        key: 'owner-references',
        difficulty: 3,
        question:
          'The excerpt is from a Pod of the Deployment `inbox`. An engineer runs `kubectl delete deployment inbox` with no other options. What happens to this Pod?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: inbox-7c9d8f6b54-p8w6z
  ownerReferences:
    - apiVersion: apps/v1
      kind: ReplicaSet
      name: inbox-7c9d8f6b54
      controller: true
      blockOwnerDeletion: true`),
        correct:
          'It is deleted too: the ReplicaSet is removed with its owner, and the Pod with the ReplicaSet',
        wrong: [
          'It keeps running without an owner, because its owner is the ReplicaSet and not the Deployment',
          'It keeps running, and the ReplicaSet continues to replace it if it fails',
          'It is deleted, but the ReplicaSet remains and creates a new Pod in its place',
        ],
        why: '`ownerReferences` records that the ReplicaSet owns the Pod; the ReplicaSet in turn is owned by the Deployment. Deleting an owner makes the garbage collector delete its dependents by default, so the deletion cascades from the Deployment to the ReplicaSet to the Pods. Dependents are kept only when the owner is deleted with `--cascade=orphan`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-workloads-selector-labels',
    3,
    'The selector says which Pods the controller counts as its own. What must the template therefore contain?',
    [
      {
        key: 'mismatch',
        question: 'What happens when this manifest is applied to a healthy cluster?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: mailbox
spec:
  replicas: 2
  selector:
    matchLabels:
      app: mailbox
  template:
    metadata:
      labels:
        app: mail-box
    spec:
      containers:
        - name: mailbox
          image: registry.example.com/mailbox:1.6`),
        correct:
          'The API server rejects it, because the selector does not match the template labels',
        wrong: [
          'It is accepted, and the controller creates new Pods forever because it never counts them',
          'It is accepted, and the controller corrects the label of the template to `app: mailbox`',
          'It is accepted, but the two Pods are created without any labels at all',
        ],
        why: 'A Deployment must be able to recognize the Pods it creates, so validation requires that `spec.selector` matches the labels in `spec.template.metadata.labels`. Here `mailbox` and `mail-box` differ, and the object is refused as invalid before anything is created. Nothing is corrected automatically, and in `apps/v1` the selector has no default.',
      },
      {
        key: 'immutable-selector',
        difficulty: 4,
        question:
          'The Deployment `mailbox` has run for months with the selector `app: mailbox`. A developer renames the label in both the selector and the Pod template, as below, and runs `kubectl apply`. What is the result?',
        code: yaml(`spec:
  selector:
    matchLabels:
      app: mail      # was: mailbox
  template:
    metadata:
      labels:
        app: mail    # was: mailbox`),
        correct:
          'The update is rejected: the selector of an `apps/v1` Deployment cannot be changed',
        wrong: [
          'A rolling update replaces the Pods with ones that carry the new label',
          'The existing Pods are relabeled in place, without being restarted',
          'The old Pods keep running unmanaged next to a new set of Pods',
        ],
        why: '`spec.selector` of a Deployment is immutable after creation in `apps/v1`. The API server refuses the change even though selector and template still match each other. Labels in the template can be added or changed as long as the selector still matches; to change the selector itself, create a new Deployment and remove the old one.',
      },
      {
        key: 'adopted-pod',
        difficulty: 5,
        question:
          'The ReplicaSet below runs its 3 Pods. A developer then creates a bare Pod named `debug-copy` with the single label `tier: frontend` and a different image. No other controller selects that label. What happens?',
        code: yaml(`apiVersion: apps/v1
kind: ReplicaSet
metadata:
  name: frontend
spec:
  replicas: 3
  selector:
    matchLabels:
      tier: frontend
  template:
    metadata:
      labels:
        tier: frontend
    spec:
      containers:
        - name: web
          image: registry.example.com/frontend:2.0`),
        correct:
          'The ReplicaSet acquires `debug-copy`, counts 4 Pods and soon terminates it as surplus',
        wrong: [
          'The ReplicaSet ignores `debug-copy`, because it was not created from its template',
          'The ReplicaSet acquires `debug-copy` and replaces its image with `frontend:2.0`',
          'The ReplicaSet acquires `debug-copy` and scales itself to 4 replicas to keep it',
        ],
        why: 'A ReplicaSet identifies its Pods by selector only. A matching Pod that has no controlling owner is acquired, whatever it was created from. The ReplicaSet then has more Pods than `replicas: 3` allows and deletes the excess, here the new Pod. It never rewrites an existing Pod and never changes its own replica count. Give bare Pods labels that no controller selects.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-workloads-scaling',
    2,
    'Scaling changes one number. Does it change the Pod template?',
    [
      {
        key: 'scale-up',
        question:
          'The Deployment `inbox` runs 3 Pods from the ReplicaSet `inbox-7c9d8f6b54`. What does the cluster contain after the command below has taken effect?',
        code: plain(`$ kubectl scale deployment inbox --replicas=5
deployment.apps/inbox scaled`),
        correct: 'The same ReplicaSet with 5 Pods: the 3 existing ones and 2 new ones',
        wrong: [
          'A second ReplicaSet with 5 new Pods, and the first one scaled to 0',
          'The same ReplicaSet with 5 new Pods, after the 3 old ones were replaced',
          'A second ReplicaSet with 2 Pods next to the first one with 3 Pods',
        ],
        why: 'Scaling changes `spec.replicas` only. The Pod template is unchanged, so the Deployment keeps its current ReplicaSet and just raises that ReplicaSet to 5; two Pods are added and the running three are left alone. A new ReplicaSet appears only when the Pod template changes, which is what a rollout is.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-workloads-self-healing',
    3,
    'Separate what the kubelet repairs on its node from what a controller repairs across the cluster.',
    [
      {
        key: 'node-lost',
        question:
          'The Deployment `quotes` has 4 replicas spread over two nodes. There is also a bare Pod `scratch` on `worker-2`. Then `worker-2` loses power for good, and after some minutes its Pods are removed. Which statements describe the outcome?',
        code: plain(`$ kubectl get nodes
NAME       STATUS     ROLES           AGE   VERSION
cp-1       Ready      control-plane   90d   v1.37.1
worker-1   Ready      <none>          90d   v1.37.1
worker-2   NotReady   <none>          90d   v1.37.1`),
        right: [
          'The ReplicaSet of `quotes` creates new Pods, which are scheduled on a node that is `Ready`',
          'The Pod `scratch` is not recreated anywhere, because no controller owns it',
        ],
        wrong: [
          'The Pods of `quotes` from `worker-2` are moved to `worker-1` with their names and IP addresses',
          'The kubelet of `worker-1` notices the failure and restarts the containers of `worker-2` locally',
          'The Deployment lowers `spec.replicas` to 2 until `worker-2` reports `Ready` again',
          'The Pod `scratch` is rescheduled on `worker-1`, because every Pod has `restartPolicy: Always`',
        ],
        why: "Self-healing across nodes comes from controllers. When Pods of the Deployment are gone, the ReplicaSet sees fewer than 4 and creates new Pods, with new names and addresses, for the scheduler to place. A Pod is never moved. `restartPolicy` only makes the kubelet restart containers on the Pod's own node; a bare Pod on a dead node is simply lost.",
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-workloads-restart-policy-rules',
    3,
    'Which restart policies make sense for a process that should run forever, and which for one that should finish?',
    [
      {
        key: 'job-default',
        question:
          'A developer writes the Job below and `kubectl apply` refuses it as invalid. What has to be added?',
        code: yaml(`apiVersion: batch/v1
kind: Job
metadata:
  name: resize-images
spec:
  template:
    spec:
      containers:
        - name: resize
          image: registry.example.com/resize:2.1`),
        correct: 'A `restartPolicy` of `Never` or `OnFailure` in the Pod template',
        wrong: [
          'A `selector` whose labels match the labels of the Pod template',
          'A `replicas` field that says how many Pods the Job starts',
          'A `schedule` that says when the Job is allowed to start',
        ],
        why: 'A Pod template without `restartPolicy` defaults to `Always`, which a Job does not allow: a Job runs Pods that are expected to finish, so only `Never` and `OnFailure` are valid. The Job controller generates its own selector and labels, a Job has `completions` and `parallelism` rather than `replicas`, and `schedule` belongs to a CronJob.',
      },
      {
        key: 'deployment-on-failure',
        question:
          'To stop a crashing container from being restarted forever, a developer adds the marked line to a Deployment and applies it. What is the result?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: resizer-api
spec:
  replicas: 2
  selector:
    matchLabels:
      app: resizer-api
  template:
    metadata:
      labels:
        app: resizer-api
    spec:
      restartPolicy: OnFailure   # added
      containers:
        - name: api
          image: registry.example.com/resizer-api:2.1`),
        correct:
          'The manifest is rejected: a Deployment Pod template allows only `restartPolicy: Always`',
        wrong: [
          'It is accepted, and containers that exit with code 0 are no longer restarted',
          'It is accepted, and a crashed Pod is replaced by a new Pod instead of restarted',
          'It is accepted, but the field is ignored without any message',
        ],
        why: 'A Deployment keeps long-running Pods alive, and its Pod template may only use `restartPolicy: Always`, the default; any other value fails validation. The same holds for the other controllers of long-running Pods, such as DaemonSets. Work that is meant to end, with `Never` or `OnFailure`, is described by a Job.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-workloads-daemonset',
    2,
    'A DaemonSet has no replica count. What determines how many Pods it runs?',
    [
      {
        key: 'one-per-node',
        question:
          'A cluster has 5 worker nodes without taints and one control plane node that carries the usual `NoSchedule` taint. The DaemonSet below is applied. How many Pods does it run, and what happens when a sixth worker joins?',
        code: yaml(`apiVersion: apps/v1
kind: DaemonSet
metadata:
  name: node-logs
spec:
  selector:
    matchLabels:
      app: node-logs
  template:
    metadata:
      labels:
        app: node-logs
    spec:
      containers:
        - name: collector
          image: registry.example.com/log-collector:3.4`),
        correct: '5 Pods, one on each worker; the new worker gets a Pod automatically',
        wrong: [
          '6 Pods, one on every node; the new worker gets a Pod automatically',
          '5 Pods, one on each worker; the new worker gets one after the DaemonSet is scaled',
          '1 Pod, because `replicas` is not set; more are added with `kubectl scale`',
        ],
        why: 'A DaemonSet runs one copy of its Pod on every node that the Pod can be scheduled on, and follows the cluster as nodes come and go; there is no `replicas` field. The template has no toleration for the control plane taint, so that node is skipped: 5 Pods. A sixth worker receives its Pod without anyone scaling anything.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-workloads-daemonset-node-selector',
    3,
    'The DaemonSet controller asks one question per node: could this Pod run here?',
    [
      {
        key: 'labeled-nodes',
        question:
          'The DaemonSet `gpu-metrics` has the Pod template fragment shown below the node list. None of the nodes has a taint. Which statements are correct?',
        code: plain(`$ kubectl get nodes -L accelerator
NAME       STATUS   ROLES    AGE   VERSION   ACCELERATOR
worker-1   Ready    <none>   30d   v1.37.1
worker-2   Ready    <none>   30d   v1.37.1   gpu
worker-3   Ready    <none>   30d   v1.37.1   gpu
worker-4   Ready    <none>   30d   v1.37.1

# Pod template of the DaemonSet gpu-metrics
    spec:
      nodeSelector:
        accelerator: gpu`),
        right: [
          'It runs two Pods, one on `worker-2` and one on `worker-3`',
          'Labeling `worker-4` with `accelerator=gpu` adds a Pod there without any change to the DaemonSet',
        ],
        wrong: [
          'It runs four Pods, because a DaemonSet ignores node selectors',
          'It runs one Pod, on whichever of the two labeled nodes the scheduler prefers',
          'It runs no Pods until `replicas: 2` is added to the DaemonSet',
        ],
        why: 'With a `nodeSelector` in its Pod template, a DaemonSet creates Pods only for the nodes whose labels match, and one for each of them: here the two nodes labeled `accelerator=gpu`. If the label is later added to another node, that node gets a Pod; if it is removed from a node, the Pod there is removed.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-workloads-statefulset',
    2,
    'A StatefulSet gives each Pod an identity. What is the identity made of, and in which order are the Pods handled?',
    [
      {
        key: 'pod-names',
        question:
          'A StatefulSet named `ledger-db` with `replicas: 3` and the default settings is created. What are its Pods called?',
        code: yaml(`apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: ledger-db
spec:
  serviceName: ledger-db
  replicas: 3
  selector:
    matchLabels:
      app: ledger-db
  # template and volumeClaimTemplates omitted`),
        correct: '`ledger-db-0`, `ledger-db-1` and `ledger-db-2`',
        wrong: [
          '`ledger-db-1`, `ledger-db-2` and `ledger-db-3`',
          '`ledger-db-` followed by a random suffix for each Pod',
          '`ledger-db-` followed by a template hash and a random suffix',
        ],
        why: 'A StatefulSet names its Pods after itself plus an ordinal index that starts at 0 by default: `ledger-db-0` to `ledger-db-2`. The names are stable: a replaced Pod gets the same name again. Random suffixes and template hashes are how ReplicaSets and Deployments name their interchangeable Pods.',
      },
      {
        key: 'ordered-start',
        difficulty: 3,
        question:
          'A new StatefulSet with `replicas: 3` and the default Pod management policy has been in the state below for ten minutes. Why are there no Pods `cache-1` and `cache-2`?',
        code: plain(`$ kubectl get pods -l app=cache
NAME      READY   STATUS    RESTARTS   AGE
cache-0   0/1     Running   0          10m`),
        correct:
          'Pods are created one at a time in order, and `cache-1` waits until `cache-0` is Running and Ready',
        wrong: [
          'A StatefulSet starts with one Pod and adds the others when load increases',
          'The scheduler found no nodes for `cache-1` and `cache-2`, so they are hidden as Pending',
          'Each Pod needs its own Service first, and only `cache-0` has one so far',
        ],
        why: 'With the default policy `OrderedReady`, a StatefulSet creates its Pods sequentially from ordinal 0 and does not continue until the previous Pod is Running and Ready. `cache-0` shows `0/1`: it runs but is not Ready, so the others are not even created. Find out why `cache-0` fails its readiness check; Pending Pods would be listed.',
      },
      {
        key: 'replaced-pod-identity',
        difficulty: 4,
        question:
          'The StatefulSet `ledger-db` uses a `volumeClaimTemplates` entry named `data`. The Pod `ledger-db-1` is deleted by mistake. The claims of the namespace are shown. What does the replacement Pod look like?',
        code: plain(`$ kubectl get pvc -o name
persistentvolumeclaim/data-ledger-db-0
persistentvolumeclaim/data-ledger-db-1
persistentvolumeclaim/data-ledger-db-2

$ kubectl delete pod ledger-db-1`),
        correct:
          'It is named `ledger-db-1` again and mounts the existing claim `data-ledger-db-1` with its data',
        wrong: [
          'It is named `ledger-db-3` and gets a new, empty claim `data-ledger-db-3`',
          'It is named `ledger-db-1` again but gets a new, empty claim created from the template',
          'It gets a random name and shares the claim `data-ledger-db-0` with the first Pod',
        ],
        why: 'The identity of a StatefulSet Pod (its ordinal name, its DNS name through the headless Service, and the PersistentVolumeClaim created for it from each claim template) survives the Pod. The controller recreates `ledger-db-1` under the same name, and the Pod mounts the claim that belongs to that ordinal, so the data is still there. Claims are not deleted with a Pod.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-workloads-statefulset-scale-down',
    4,
    'Which Pod leaves first when a StatefulSet shrinks, and what stays behind?',
    [
      {
        key: 'shrink-and-grow',
        question:
          'The StatefulSet `events` has 4 replicas, a claim template named `data`, and no `persistentVolumeClaimRetentionPolicy`. It is scaled as shown. Which statements are correct?',
        code: plain(`$ kubectl scale statefulset events --replicas=2
statefulset.apps/events scaled
# ... a day later ...
$ kubectl scale statefulset events --replicas=4
statefulset.apps/events scaled`),
        right: [
          'The first command removes `events-3` and then `events-2`; `events-0` and `events-1` keep running',
          'After the second command, `events-2` and `events-3` mount their old claims and find their old data',
        ],
        wrong: [
          'The first command removes two Pods chosen at random and renumbers the remaining ones',
          'The first command deletes the claims of the removed Pods together with their volumes',
          'After the second command, the new Pods are named `events-4` and `events-5`',
        ],
        why: 'A StatefulSet scales down in reverse ordinal order, highest first, one Pod at a time. By default the PersistentVolumeClaims of removed Pods are retained, so scaling up again recreates `events-2` and `events-3` with the same names and attaches the retained claims. To free the storage, the claims have to be deleted separately (or a retention policy of `Delete` set).',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-workloads-job-counts',
    3,
    'One field says how many successes are needed, the other how many Pods may run at the same moment.',
    [
      {
        key: 'completions-parallelism',
        question:
          'Every Pod of this Job takes about one minute and succeeds. How does the Job proceed?',
        code: yaml(`apiVersion: batch/v1
kind: Job
metadata:
  name: render-chapters
spec:
  completions: 6
  parallelism: 2
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: render
          image: registry.example.com/render:5.2`),
        correct: 'Two Pods run at a time until six have succeeded, after about three minutes',
        wrong: [
          'Six Pods run at once and the Job is complete when two of them have succeeded',
          'Two Pods are started, and each one runs its container six times in a row',
          'Six Pods run one after another, because `parallelism` only applies to retries',
        ],
        why: '`completions` is the number of Pods that must finish successfully for the Job to be complete; `parallelism` is the maximum number of Pods running at the same time. The controller keeps up to two Pods running and starts a new one whenever one finishes, until six have succeeded: three rounds of about a minute.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-workloads-job-defaults',
    2,
    'What does a Job do when you give it only a Pod template, and what does it leave behind?',
    [
      {
        key: 'single-run',
        question:
          'This Job sets neither `completions` nor `parallelism`. Its container succeeds on the first attempt. Which statements are correct?',
        code: yaml(`apiVersion: batch/v1
kind: Job
metadata:
  name: seed-catalog
spec:
  template:
    spec:
      restartPolicy: OnFailure
      containers:
        - name: seed
          image: registry.example.com/seed-catalog:1.0`),
        right: [
          'The Job runs one Pod and is complete after that Pod has succeeded once',
          'The Job and its Pod remain afterwards, so the logs of the Pod can still be read',
        ],
        wrong: [
          'The Job starts a fresh Pod after the first has succeeded, to keep one Pod running',
          'The Pod is deleted as soon as its container has exited, and only the Job remains',
          'The Job is rejected, because `completions` and `parallelism` are required fields',
        ],
        why: 'Without the two fields a Job runs one Pod and is complete after one success. When a Job completes, it creates no more Pods, but neither the Job nor its Pod is deleted: they stay so that the status and the logs can be read. They are removed when someone deletes the Job, or automatically if `ttlSecondsAfterFinished` is set.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-workloads-job-failure',
    4,
    'Two limits can end a Job early: one counts failures, the other measures time. And the restart policy decides what a "retry" is.',
    [
      {
        key: 'keep-failed-pods',
        question:
          'The container of this Job fails on some inputs, and the team wants to read the logs of each failed attempt afterwards, also after the Job has given up. Which setting of the marked field serves that goal, and why?',
        code: yaml(`apiVersion: batch/v1
kind: Job
metadata:
  name: parse-feeds
spec:
  backoffLimit: 3
  template:
    spec:
      restartPolicy: ???   # Never or OnFailure
      containers:
        - name: parse
          image: registry.example.com/parse-feeds:2.8`),
        correct:
          '`Never`: each failure leaves a failed Pod behind, and a new Pod makes the next attempt',
        wrong: [
          '`OnFailure`: each failure leaves a failed Pod behind, and a new Pod makes the next attempt',
          '`Never`: the failed container is restarted in the same Pod, which keeps all the logs together',
          '`OnFailure`: the Pod is kept after the back-off limit is reached, with the logs of every restart',
        ],
        why: 'With `Never`, a failed container fails the whole Pod, and the Job controller creates a new Pod for the retry; the failed Pods remain and their logs can be read. With `OnFailure`, the kubelet restarts the container inside the same Pod, and when the back-off limit is reached that Pod is terminated, which makes the output of the failed runs hard to get at.',
      },
      {
        key: 'deadline-is-per-job',
        difficulty: 5,
        question:
          'Each Pod of this Job needs about 4 minutes and succeeds. The author chose the deadline "so that no single Pod can run longer than 5 minutes". What is the final state of the Job?',
        code: yaml(`apiVersion: batch/v1
kind: Job
metadata:
  name: reindex-shards
spec:
  completions: 6
  parallelism: 3
  backoffLimit: 2
  activeDeadlineSeconds: 300
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: reindex
          image: registry.example.com/reindex:7.1`),
        correct: 'Failed with `DeadlineExceeded` after 5 minutes, with 3 of 6 completions',
        wrong: [
          'Complete after about 8 minutes, because no Pod ran longer than 5 minutes',
          'Failed after about 8 minutes, because the second round used up the back-off limit',
          'Complete after about 4 minutes, because the deadline cuts the Job to one round',
        ],
        why: 'Six completions at three in parallel take two rounds of 4 minutes, about 8 minutes in all. `spec.activeDeadlineSeconds` of a Job counts from the start of the Job, not per Pod: at 300 seconds the second round is still running, its Pods are terminated, and the Job fails with `DeadlineExceeded` having 3 successes. A per-Pod limit would be `activeDeadlineSeconds` inside the Pod template.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-workloads-job-deadline',
    4,
    'Which of the two limits is about time, and which one is reached first here?',
    [
      {
        key: 'deadline-wins',
        question:
          'The container of this Job hangs without exiting because an external service does not answer. Which statements describe what happens?',
        code: yaml(`apiVersion: batch/v1
kind: Job
metadata:
  name: sync-ledger
spec:
  backoffLimit: 6
  activeDeadlineSeconds: 120
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: sync
          image: registry.example.com/sync-ledger:4.0`),
        right: [
          'After 120 seconds the running Pod is terminated and the Job fails with reason `DeadlineExceeded`',
          'No replacement Pod is created, although none of the six retries has been used',
        ],
        wrong: [
          'After 120 seconds the Pod is replaced, and this repeats until six more Pods have been tried',
          'The Pod runs until someone deletes it, because a hanging container is not a failure',
          'After 120 seconds the Job is suspended and continues when the service answers again',
        ],
        why: '`activeDeadlineSeconds` limits the whole lifetime of the Job, however many Pods it has created. When it is reached, all running Pods are terminated and the Job gets the condition `Failed` with reason `DeadlineExceeded`. The deadline takes precedence over `backoffLimit`: no further Pods are created even though no retry has been used.',
      },
    ],
  ),
  ...selectFamily('k8s-workloads-job-ttl', 3, 'Who deletes a finished Job, and when?', [
    {
      key: 'ttl-after-finished',
      question:
        'This Job is created directly (not by a CronJob) and completes at 14:00. Nobody touches it afterwards. Which statements are correct?',
      code: yaml(`apiVersion: batch/v1
kind: Job
metadata:
  name: export-orders
spec:
  ttlSecondsAfterFinished: 3600
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: export
          image: registry.example.com/export-orders:2.2`),
      right: [
        'At 16:00 neither the Job nor its Pod exists: both were deleted about an hour after it finished',
        'The same cleanup would have happened if the Job had ended as failed instead of complete',
      ],
      wrong: [
        'At 16:00 the Job still exists, but its Pod was deleted an hour after the Job finished',
        'At 15:00 the Job runs a second time, because the field sets the interval between runs',
        'Without the field, the Job and its Pod would have been deleted as soon as the Pod succeeded',
      ],
      why: '`ttlSecondsAfterFinished` makes a finished Job, whether complete or failed, eligible for automatic deletion that many seconds after it finished; the deletion cascades to its Pods. Here that is 15:00. Without the field the Job and its Pod would stay until someone deletes them. Repeating a Job on a timetable is what a CronJob does.',
    },
  ]),
  ...scenarioFamily(
    'k8s-workloads-cron-schedule',
    1,
    'Read the five fields from left to right: minute, hour, day of the month, month, day of the week.',
    [
      {
        key: 'every-quarter-hour',
        question: 'How often does this CronJob start a Job?',
        code: yaml(`apiVersion: batch/v1
kind: CronJob
metadata:
  name: refresh-prices
spec:
  schedule: "*/15 * * * *"
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: refresh
              image: registry.example.com/refresh-prices:1.5`),
        correct: 'Every 15 minutes, at minutes 0, 15, 30 and 45 of every hour',
        wrong: [
          'Once a day, at 15 minutes past midnight',
          'Every 15 hours, at the start of the hour',
          'Once an hour, at 15 minutes past the hour',
        ],
        why: 'The first field is the minute. `*/15` is a step value: every 15th minute starting at 0. The other four fields are `*`, so every hour, every day, every month and every weekday qualify. Fifteen minutes past every hour would be `15 * * * *`, and a quarter past midnight `15 0 * * *`.',
      },
      {
        key: 'weekdays',
        difficulty: 2,
        question:
          'A CronJob has the schedule below and no `timeZone` field. When does it start a Job?',
        code: yaml(`spec:
  schedule: "30 6 * * 1-5"`),
        correct: 'At 06:30 from Monday to Friday, in the time zone of the kube-controller-manager',
        wrong: [
          'At 06:30 on the first five days of each month, in the time zone of the node',
          'At 06:30 from Monday to Friday, in the time zone set in the container image',
          'Every 30 minutes from 06:00 on, from January to May, in UTC',
        ],
        why: 'Minute 30, hour 6, any day of the month, any month, and days of the week 1 to 5, which are Monday to Friday (0 is Sunday). Without `spec.timeZone` the schedule is interpreted in the local time zone of the kube-controller-manager; set `timeZone` (for example `Europe/Vienna`) to be explicit. The time zone of an image or node plays no part.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-workloads-cron-concurrency',
    3,
    'What should happen when the next start time arrives and the previous run is still busy?',
    [
      {
        key: 'never-overlap',
        question:
          'This CronJob starts every 5 minutes, but a run sometimes takes 8 minutes, and two runs at the same time corrupt the output. A running Job must be allowed to finish. Which value belongs in the marked field?',
        code: yaml(`apiVersion: batch/v1
kind: CronJob
metadata:
  name: merge-uploads
spec:
  schedule: "*/5 * * * *"
  concurrencyPolicy: ???
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: Never
          containers:
            - name: merge
              image: registry.example.com/merge-uploads:3.0`),
        correct: '`Forbid`, which skips a run while the previous Job is still running',
        wrong: [
          '`Allow`, which queues a run until the previous Job has finished',
          '`Replace`, which waits for the previous Job and then starts the new one',
          '`Never`, which stops the schedule while a Job is running',
        ],
        why: '`Forbid` does not start a new Job while the previous one of the same CronJob is running; that run is skipped. `Allow`, the default, starts the new Job anyway, so two would overlap. `Replace` cancels the running Job and starts a new one, which violates the requirement. `Never` is not a concurrency policy.',
      },
      {
        key: 'replace-reading',
        difficulty: 4,
        question:
          'A CronJob has `schedule: "*/10 * * * *"` and `concurrencyPolicy: Replace`. Every run needs 14 minutes to finish its work. What does an observer see over an hour?',
        code: yaml(`spec:
  schedule: "*/10 * * * *"
  concurrencyPolicy: Replace
  startingDeadlineSeconds: 60`),
        correct: 'A new Job every 10 minutes, each one cancelled by the next before it finishes',
        wrong: [
          'A new Job every 20 minutes, because every second start is skipped',
          'A new Job every 10 minutes, with two of them running side by side',
          'A new Job every 14 minutes, each one started when the previous finishes',
        ],
        why: 'With `Replace`, when a start time arrives and the previous Job is still running, the CronJob replaces it: the running Job is removed and a new one starts. A run of 14 minutes on a 10-minute schedule is therefore always cut off, and no run ever completes. Skipping every second start is the behavior of `Forbid`, and overlap that of `Allow`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-workloads-cron-fields',
    4,
    'Go through the fields one by one: which control starting, and which control cleaning up?',
    [
      {
        key: 'read-the-spec',
        question: 'Which statements about this CronJob are correct?',
        code: yaml(`apiVersion: batch/v1
kind: CronJob
metadata:
  name: archive-audit
spec:
  schedule: "0 1 * * *"
  suspend: true
  startingDeadlineSeconds: 600
  successfulJobsHistoryLimit: 5
  failedJobsHistoryLimit: 2
  jobTemplate:
    spec:
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: archive
              image: registry.example.com/archive-audit:1.9`),
        right: [
          'While `suspend` is `true`, no new Jobs are started; a Job that is already running continues',
          'The five most recent successful Jobs and the two most recent failed Jobs are kept; older ones are deleted',
        ],
        wrong: [
          'A Job that cannot start at 01:00 may still be started at any time before the next day',
          'Each Job is terminated if it runs for more than 600 seconds',
          'Setting `suspend: true` deletes the Jobs that the CronJob created earlier',
          'The CronJob starts five Jobs in parallel at 01:00 every night',
        ],
        why: '`suspend: true` stops the CronJob from starting Jobs and leaves started ones alone. The two history limits say how many finished Jobs are kept (defaults: 3 successful, 1 failed). `startingDeadlineSeconds: 600` means a run that could not start within 10 minutes of its scheduled time is skipped; it does not limit run time, which would be `activeDeadlineSeconds` in the Job spec.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-workloads-choose',
    2,
    'Ask three things: does the work end, does each instance need its own identity or storage, and is it tied to nodes?',
    [
      {
        key: 'stateless-api',
        question:
          'A team has the requirements below for a new component. Which workload resource fits?',
        code: plain(`component: pricing-api
- HTTP service, keeps no data of its own
- 4 identical instances, any of which can answer any request
- instances may be replaced at any time; new versions are rolled out gradually`),
        correct: 'A Deployment with `replicas: 4`',
        wrong: [
          'A StatefulSet with `replicas: 4`',
          'A DaemonSet with a node selector',
          'A Job with `completions: 4`',
        ],
        why: 'Interchangeable, long-running, stateless instances with gradual updates are the case a Deployment is made for. A StatefulSet adds stable identities and per-Pod storage that this component does not need. A DaemonSet ties the count to the number of nodes, and a Job is for work that runs to completion.',
      },
      {
        key: 'clustered-database',
        difficulty: 3,
        question: 'Which workload resource fits the component described below?',
        code: plain(`component: coord (a three-member consensus store)
- each member has its own disk, which it must get back after a restart
- members find each other by fixed host names: coord-0, coord-1, coord-2
- members must be started and updated one at a time`),
        correct: 'A StatefulSet with a headless Service and a volume claim template',
        wrong: [
          'A Deployment with three replicas and one shared PersistentVolumeClaim',
          'A DaemonSet restricted to three labeled nodes with `hostPath` volumes',
          'Three Jobs, one per member, each with its own PersistentVolumeClaim',
        ],
        why: 'Stable names, a dedicated volume per member that follows the member, and ordered start and update are precisely what a StatefulSet provides: ordinal Pod names, DNS names through its headless Service, and one claim per Pod from `volumeClaimTemplates`. Deployment Pods are interchangeable with random names, a DaemonSet is about nodes, and Jobs are for work that ends.',
      },
      {
        key: 'once-versus-nightly',
        difficulty: 3,
        question:
          'A script recalculates customer statistics. It takes 20 minutes, must be retried if it fails, and has to run every night at 02:00. Which resource should describe it?',
        code: plain(`$ kubectl create job recalc-stats --image=registry.example.com/recalc:1.4 --dry-run=client -o yaml
# prints a Job manifest; the team wonders whether this is the right kind`),
        correct: 'A CronJob with `schedule: "0 2 * * *"` whose Job template runs the script',
        wrong: [
          'A Job with `completions: 365`, so that it runs once on each day of the year',
          'A Deployment with one replica whose container sleeps until 02:00 in a loop',
          'A DaemonSet, so that the script is started on every node at 02:00',
        ],
        why: 'A Job runs a task to completion once, with retries. Running that Job on a timetable is the purpose of a CronJob, which creates a new Job from its `jobTemplate` at each scheduled time. `completions` counts successful Pods of one run and has no notion of days. A Deployment that sleeps wastes a Pod and reimplements scheduling by hand.',
      },
      {
        key: 'per-node-agent',
        difficulty: 5,
        question: 'Which design meets all the requirements below with the least to maintain?',
        code: plain(`component: disk-health agent
- exactly one instance on every node labeled storage=local
- nodes with that label are added and removed weekly by an autoscaler
- the agent reads /dev of its own node, so two on one node are useless
- no instance on any other node`),
        correct: 'A DaemonSet whose Pod template has `nodeSelector: {storage: local}`',
        wrong: [
          'A Deployment with the same node selector, pod anti-affinity, and `replicas` kept equal to the node count',
          'A StatefulSet with one replica per labeled node and a volume claim template for `/dev`',
          'A DaemonSet without a node selector, plus a check in the agent that exits on other nodes',
        ],
        why: 'A DaemonSet with a node selector runs exactly one Pod on each matching node and follows the nodes as they come and go, with nothing to adjust. The Deployment variant can give the same placement, but someone must keep `replicas` in step with the node count every week. A StatefulSet is not tied to nodes, and an agent that exits elsewhere would crash-loop on all other nodes.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-workloads-choose-many',
    2,
    'Match each component to the question it answers: forever or to completion, per node or per count.',
    [
      {
        key: 'platform-inventory',
        question:
          'A platform team lists its components and the resource chosen for each. Which choices are appropriate?',
        code: plain(`a) network plugin agent that must run on every node          -> DaemonSet
b) web frontend with 10 interchangeable replicas              -> StatefulSet
c) one-off data migration before a release                    -> Job
d) hourly cleanup of expired sessions                         -> Deployment
e) message broker with three members, each with its own disk  -> DaemonSet`),
        right: [
          'Choice a, the DaemonSet for the agent on every node',
          'Choice c, the Job for the one-off migration',
        ],
        wrong: [
          'Choice b, the StatefulSet for the web frontend',
          'Choice d, the Deployment for the hourly cleanup',
          'Choice e, the DaemonSet for the message broker',
        ],
        why: 'A per-node agent is a DaemonSet and a task that runs once to completion is a Job. Interchangeable web replicas belong in a Deployment, since they need no stable identity. An hourly task is a CronJob; a Deployment would restart the cleanup the moment it exits. A broker whose members each keep their own disk is a StatefulSet.',
      },
    ],
  ),
];

const rollouts: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-rollouts-trigger',
    1,
    'A rollout starts when one specific part of the Deployment changes. Which part does this command touch?',
    [
      {
        key: 'image-change',
        question:
          'The Deployment `shop` runs 3 Pods from one ReplicaSet. What does the command below cause?',
        code: plain(`$ kubectl set image deployment/shop web=registry.example.com/shop:2.0
deployment.apps/shop image updated`),
        correct:
          'A rollout: a new ReplicaSet is created and takes over from the old one step by step',
        wrong: [
          'An in-place update: the running containers switch to the new image without new Pods',
          'Nothing yet: the new image is used only by Pods created after the next scaling',
          'A restart: the existing Pods are stopped and started again by their ReplicaSet',
        ],
        why: 'The image is part of the Pod template (`spec.template`), and any change to the template triggers a rollout. The Deployment creates a new ReplicaSet for the new template and scales it up while scaling the old one down. Pods are never updated in place: every Pod with the new image is a new Pod.',
      },
      {
        key: 'scale-is-not-a-rollout',
        difficulty: 2,
        question:
          'The first command shows the history of a Deployment. An operator then runs the second command. What does `kubectl rollout history deployment/shop` show afterwards?',
        code: plain(`$ kubectl rollout history deployment/shop
deployment.apps/shop
REVISION  CHANGE-CAUSE
1         <none>
2         <none>

$ kubectl scale deployment/shop --replicas=8
deployment.apps/shop scaled`),
        correct: 'The same two revisions: scaling does not change the Pod template',
        wrong: [
          'Three revisions: every change to the Deployment adds a revision',
          'One revision: scaling discards the history of earlier rollouts',
          'Two revisions, with revision 2 renumbered to revision 3',
        ],
        why: 'A new revision is created if and only if the Pod template changes. `kubectl scale` changes `spec.replicas`, which is outside the template: the current ReplicaSet is simply resized, no rollout happens, and the history is unchanged. This is what allows manual scaling or an autoscaler to work during and between rollouts.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rollouts-trigger-fields',
    3,
    'For each change, ask whether it is inside `spec.template` or outside of it.',
    [
      {
        key: 'which-edits',
        question:
          'Each of the changes listed is applied on its own to the Deployment below. Which of them start a rollout?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: search
  annotations:
    example.com/owner: team-find
spec:
  replicas: 4
  strategy:
    rollingUpdate:
      maxSurge: 1
  selector:
    matchLabels:
      app: search
  template:
    metadata:
      labels:
        app: search
    spec:
      containers:
        - name: search
          image: registry.example.com/search:3.1
          env:
            - name: LOG_LEVEL
              value: info`),
        right: [
          'Changing the value of `LOG_LEVEL` from `info` to `debug`',
          'Adding the label `release: spring` under `template.metadata.labels`',
        ],
        wrong: [
          'Changing `replicas` from 4 to 6',
          'Changing `maxSurge` from 1 to 2',
          'Changing the annotation `example.com/owner` to `team-search`',
        ],
        why: 'Only changes to the Pod template start a rollout. The environment variable and the template labels are inside `spec.template`, so each produces a new ReplicaSet and a new revision. The replica count, the strategy settings and the metadata of the Deployment itself are outside the template: they take effect without replacing any Pod.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-surge-unavailable',
    3,
    'Work out two bounds: desired plus surge is the most Pods that may exist; desired minus unavailable is the fewest that must be available.',
    [
      {
        key: 'absolute-numbers',
        question:
          'During a rolling update of this Deployment, what is the highest number of Pods that may exist and the lowest number that must be available?',
        code: yaml(`spec:
  replicas: 10
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 2
      maxUnavailable: 1`),
        correct: 'At most 12 Pods exist, and at least 9 are available',
        wrong: [
          'At most 11 Pods exist, and at least 8 are available',
          'At most 12 Pods exist, and at least 8 are available',
          'At most 10 Pods exist, and at least 9 are available',
        ],
        why: '`maxSurge` is how many Pods may exist above the desired count: 10 + 2 = 12. `maxUnavailable` is how many of the desired Pods may be unavailable: 10 - 1 = 9 must stay available. The controller adds new Pods and removes old ones in steps that never break either bound.',
      },
      {
        key: 'no-surge',
        question:
          'The nodes of a cluster have room for exactly the 4 Pods of this Deployment and not one more. Which sequence does a rolling update with these settings follow?',
        code: yaml(`spec:
  replicas: 4
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 0
      maxUnavailable: 1`),
        correct: 'One old Pod is removed, one new Pod is started in its place, and so on',
        wrong: [
          'One new Pod is started first, then one old Pod is removed, and so on',
          'All four old Pods are removed, then four new Pods are started',
          'Nothing: with `maxSurge: 0` the rollout cannot begin',
        ],
        why: 'With `maxSurge: 0` the total may never exceed 4, so the controller cannot add before it removes. `maxUnavailable: 1` allows it to take one old Pod away, then create a new one, wait until it is available, and repeat. Capacity is never exceeded, at the price of running one Pod short during the update. Removing everything first is the `Recreate` strategy.',
      },
      {
        key: 'both-zero',
        question: 'What happens when a Deployment with this strategy is applied?',
        code: yaml(`spec:
  replicas: 6
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 0
      maxUnavailable: 0`),
        correct: 'It is rejected: the two values may not both be zero',
        wrong: [
          'It is accepted, and updates replace all six Pods at the same moment',
          'It is accepted, and updates fall back to the default of 25% for both',
          'It is accepted, and updates replace exactly one Pod at a time',
        ],
        why: 'A rolling update needs room to move: either an extra Pod may be created (`maxSurge`) or an existing one may be taken away (`maxUnavailable`). With both at zero no step is possible, so validation refuses the combination. For an update without any loss of capacity, use `maxUnavailable: 0` with a `maxSurge` of at least 1.',
      },
      {
        key: 'default-percentages',
        difficulty: 4,
        question:
          'This Deployment does not set a strategy. What are the bounds during a rolling update?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: gallery
spec:
  replicas: 10
  selector:
    matchLabels:
      app: gallery
  template:
    metadata:
      labels:
        app: gallery
    spec:
      containers:
        - name: gallery
          image: registry.example.com/gallery:4.0`),
        correct: 'At most 13 Pods exist, and at least 8 are available',
        wrong: [
          'At most 12 Pods exist, and at least 8 are available',
          'At most 13 Pods exist, and at least 7 are available',
          'At most 12 Pods exist, and at least 7 are available',
        ],
        why: 'The default strategy is `RollingUpdate` with `maxSurge: 25%` and `maxUnavailable: 25%`. 25% of 10 is 2.5. The surge is rounded up, to 3, so up to 13 Pods may exist. The unavailable count is rounded down, to 2, so at least 8 Pods stay available.',
      },
      {
        key: 'quota-blocks-surge',
        difficulty: 5,
        question:
          'The namespace has a ResourceQuota that allows 3 Pods, all used by this Deployment. A new image is applied, and ten minutes later the state is as shown. The new image is fine. Which change lets the rollout proceed without ever running fewer than 2 available Pods?',
        code: plain(`# strategy of the Deployment
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0

$ kubectl get rs -l app=ticketing
NAME                   DESIRED   CURRENT   READY   AGE
ticketing-5c7d9f8b6d   3         3         3       12d
ticketing-84f6b7c9d5   1         0         0       10m

$ kubectl describe rs ticketing-84f6b7c9d5
...
  Warning  FailedCreate  ...  replicaset-controller  Error creating: pods "ticketing-84f6b7c9d5-" is forbidden: exceeded quota: ...`),
        correct:
          'Set `maxSurge: 0` and `maxUnavailable: 1`, so an old Pod is removed before a new one is created',
        wrong: [
          'Set `maxSurge: 2` and keep `maxUnavailable: 0`, so two new Pods can be created at once',
          'Switch the strategy to `Recreate`, so that the quota is free before new Pods are created',
          'Run `kubectl rollout restart deployment/ticketing`, so that the surge Pod is requested again',
        ],
        why: 'The rollout is stuck from both sides: the surge Pod would be a fourth Pod, which the quota forbids, and `maxUnavailable: 0` forbids removing an old Pod first. With `maxSurge: 0` and `maxUnavailable: 1` the controller removes one old Pod, which frees quota for one new Pod, and never has fewer than 2 available. A larger surge hits the same quota, `Recreate` drops to zero Pods, and a restart changes nothing about the limits.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-recreate',
    1,
    'One strategy overlaps old and new Pods; the other does not. What is the price of not overlapping?',
    [
      {
        key: 'what-recreate-does',
        question: 'How is the Pod template of this Deployment updated when its image changes?',
        code: yaml(`spec:
  replicas: 3
  strategy:
    type: Recreate`),
        correct: 'All old Pods are terminated first; only then are the new Pods created',
        wrong: [
          'All new Pods are created first; only then are the old Pods terminated',
          'Old Pods are replaced by new ones one at a time',
          'The old Pods keep running until each one is deleted by hand',
        ],
        why: 'With `Recreate`, the Deployment scales the old ReplicaSet to zero and waits until those Pods are gone before it creates Pods from the new template. The application is down in between. Replacing Pods gradually is `RollingUpdate`, the default, and waiting for manual deletion is not a Deployment strategy.',
      },
      {
        key: 'when-to-recreate',
        difficulty: 3,
        question:
          'A worker application holds an exclusive lock on a shared work directory, and the vendor states that two versions must never run at the same time, not even briefly. A short interruption during an upgrade is acceptable. Which strategy fits?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: ledger-worker
spec:
  replicas: 2
  strategy:
    type: ???`),
        correct: '`Recreate`, because no Pod of the new version starts until the old Pods are gone',
        wrong: [
          '`RollingUpdate` with `maxSurge: 0`, because the total number of Pods never grows',
          '`RollingUpdate` with `maxUnavailable: 0`, because old Pods stay until new ones are ready',
          '`RollingUpdate` with `minReadySeconds: 60`, because new Pods wait a minute before working',
        ],
        why: 'Every rolling update, whatever its settings, has a period in which old and new Pods run side by side; `maxSurge: 0` only caps the total, it still mixes versions. `Recreate` is the strategy that guarantees the old revision is terminated before the new one is created during an upgrade, and the interruption it causes is acceptable here.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rollouts-old-replicaset',
    2,
    'Each ReplicaSet is one version of the Pod template. Why would one with no Pods still exist?',
    [
      {
        key: 'finished-rollout',
        question: 'Which statements about the Deployment `shop` follow from this output?',
        code: plain(`$ kubectl get rs -l app=shop
NAME              DESIRED   CURRENT   READY   AGE
shop-6b8d7c9f5d   0         0         0       9d
shop-79c5d8b6f4   5         5         5       3m`),
        right: [
          'A rollout has finished: the ReplicaSet of the new Pod template holds all 5 Pods',
          'The ReplicaSet with 0 Pods keeps the previous Pod template, which a rollback would use',
        ],
        wrong: [
          'A rollout is stuck: the old ReplicaSet lost its Pods and must be deleted by hand',
          'The Deployment was scaled from 0 to 5, which created a second ReplicaSet',
          'Two Deployments share the label `app=shop`, and one of them has no replicas',
        ],
        why: 'After a completed rollout the ReplicaSet of the new template holds all desired Pods, and the ReplicaSet of the previous template is scaled to 0 but not deleted. It stores the old Pod template, which is what makes `kubectl rollout undo` possible. Old ReplicaSets are removed only beyond `revisionHistoryLimit`. Scaling never creates a ReplicaSet.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-reading-replicasets',
    4,
    'Each ReplicaSet is one version of the Pod template. Which one is growing, and are its Pods ready?',
    [
      {
        key: 'stuck-on-image',
        question:
          'A Deployment with 4 replicas and the default strategy was updated 15 minutes ago. What is the state of the application, and what caused it?',
        code: plain(`$ kubectl get rs -l app=notes
NAME               DESIRED   CURRENT   READY   AGE
notes-5d6c7b8f9c   3         3         3       20d
notes-66b9c8d7f5   2         2         0       15m

$ kubectl get pods -l app=notes
NAME                     READY   STATUS             RESTARTS   AGE
notes-5d6c7b8f9c-7hx2k   1/1     Running            0          20d
notes-5d6c7b8f9c-m9q4w   1/1     Running            0          20d
notes-5d6c7b8f9c-zt5c8   1/1     Running            0          20d
notes-66b9c8d7f5-4kd7n   0/1     ImagePullBackOff   0          15m
notes-66b9c8d7f5-wv2x9   0/1     ImagePullBackOff   0          15m`),
        correct:
          'Three old Pods still serve; the rollout cannot continue because the new image cannot be pulled',
        wrong: [
          'The application is down; the old Pods were stopped before the new image was checked',
          'Three old Pods still serve; the rollout waits for an operator to approve the last step',
          'The rollout succeeded with reduced capacity; the two new Pods are spare copies',
        ],
        why: 'With 4 replicas and the defaults (25% each), one extra Pod may exist and one may be unavailable: the controller removed one old Pod and created two new ones. Those never become ready, since their image cannot be pulled, so no further old Pod may be removed. The rollout stalls with three old Pods serving. Fix the image, or run `kubectl rollout undo`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-readiness-gate',
    4,
    'The controller removes old Pods only as new Pods become available. What tells it that a new Pod is available?',
    [
      {
        key: 'failing-probe',
        question:
          'Version 3.0 of an application starts but cannot reach its database, so its readiness probe fails. The Deployment has 3 replicas, `maxSurge: 1` and `maxUnavailable: 0`. What do users experience after the image is updated to 3.0?',
        code: plain(`$ kubectl get pods -l app=orders
NAME                      READY   STATUS    RESTARTS   AGE
orders-74d8c9b6f5-2nq8x   1/1     Running   0          6d
orders-74d8c9b6f5-b5t7m   1/1     Running   0          6d
orders-74d8c9b6f5-r9w3k   1/1     Running   0          6d
orders-8595f7c6d4-j6h2p   0/1     Running   0          4m`),
        correct:
          'No change: all three old Pods keep serving, and the one new Pod receives no traffic',
        wrong: [
          'Errors on about a quarter of the requests, which are sent to the new Pod',
          'A full outage, because the old Pods are removed once the new Pod is `Running`',
          'Slower responses, because one old Pod was removed to make room for the new one',
        ],
        why: 'A new Pod counts toward the rollout only when it is Ready. With `maxUnavailable: 0`, no old Pod is removed until a new one is available, and the surge of 1 is already used by the Pod that is `0/1`. So the rollout stops there. A Pod that is not Ready is also not a ready endpoint of a Service, so it gets no requests. `Running` describes the container, not readiness.',
      },
      {
        key: 'no-probe',
        difficulty: 5,
        question:
          'The same broken version 3.0 (it starts, stays up, and answers every request with an error) is rolled out to the Deployment below. What is the result after a few minutes?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: orders
spec:
  replicas: 3
  strategy:
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: orders
  template:
    metadata:
      labels:
        app: orders
    spec:
      containers:
        - name: orders
          image: registry.example.com/orders:3.0
          ports:
            - containerPort: 8080`),
        correct:
          'All three Pods run 3.0 and every request fails: without a readiness probe a started container counts as ready',
        wrong: [
          'One Pod runs 3.0 and two run the old version: `maxUnavailable: 0` stops the rollout at the first error',
          'All three Pods run the old version: the Deployment detected the errors and rolled back by itself',
          'No Pod runs 3.0: the Service refuses to add Pods whose responses are errors',
        ],
        why: 'The rollout is gated by readiness, and a container without a readiness probe is considered ready as soon as it has started. Each new Pod therefore becomes available at once, the controller removes an old Pod, and the broken version replaces the good one completely. `maxUnavailable: 0` protects only if readiness reflects real health. A Deployment never looks at responses and never rolls back on its own.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-min-ready',
    3,
    'Ready and available are not the same word. Which field puts time between them?',
    [
      {
        key: 'wait-before-available',
        question:
          'A new version sometimes passes its readiness probe and then crashes about ten seconds later. The team wants a rollout to stop replacing old Pods in that case. Which effect of the marked field helps?',
        code: yaml(`spec:
  replicas: 6
  minReadySeconds: 30   # added
  strategy:
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0`),
        correct:
          'A new Pod counts as available only after it has been ready for 30 seconds without a crash',
        wrong: [
          'A new Pod is sent no traffic by Services during its first 30 seconds',
          'The readiness probe of a new Pod is first run 30 seconds after it starts',
          'An old Pod is given 30 seconds to shut down before it is killed',
        ],
        why: '`minReadySeconds` is the time a new Pod must stay ready, with no container crashing, before the Deployment treats it as available (the default is 0). A Pod that crashes after ten seconds never becomes available, so with `maxUnavailable: 0` no old Pod is removed. It does not delay probes or Service traffic, and shutdown time is `terminationGracePeriodSeconds`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rollouts-progress-deadline',
    4,
    'The deadline changes what is reported. Does it change what the controller does?',
    [
      {
        key: 'deadline-exceeded',
        question:
          'A rollout has been stuck on Pods that never become ready. The excerpt is from `kubectl describe deployment exports`. Which statements are correct?',
        code: plain(`Replicas:               4 desired | 2 updated | 5 total | 3 available | 2 unavailable
Conditions:
  Type           Status  Reason
  ----           ------  ------
  Available      True    MinimumReplicasAvailable
  Progressing    False   ProgressDeadlineExceeded
OldReplicaSets:  exports-6f7c8d9b5c (3/3 replicas created)
NewReplicaSet:   exports-7b9d5c6f84 (2/2 replicas created)`),
        right: [
          'The rollout made no progress for longer than `progressDeadlineSeconds`, which is 600 by default',
          '`kubectl rollout status deployment/exports` now ends with an error and a non-zero exit code',
        ],
        wrong: [
          'The Deployment controller rolls back to the previous revision once the deadline has passed',
          'The Deployment controller deletes the two Pods of the new ReplicaSet and stops retrying',
          'The three old Pods were stopped when the condition changed to `False`',
        ],
        why: 'When a rollout does not progress within `progressDeadlineSeconds`, the controller sets the condition `Progressing` to `False` with reason `ProgressDeadlineExceeded`, and `kubectl rollout status` reports the failure with a non-zero exit code. That is all: the controller keeps retrying, old Pods keep serving, and nothing is rolled back unless a person or a pipeline runs `kubectl rollout undo`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-undo',
    3,
    'A rollback is itself a rollout: an earlier Pod template becomes the newest revision.',
    [
      {
        key: 'to-revision',
        question:
          'Revision 3 of this Deployment is live and misbehaves, and revision 2 was already known to be bad. Which command returns the Deployment to the Pod template of revision 1?',
        code: plain(`$ kubectl rollout history deployment/shop
deployment.apps/shop
REVISION  CHANGE-CAUSE
1         release 1.8.0
2         release 1.9.0 (bad cache key)
3         release 1.9.1`),
        correct: '`kubectl rollout undo deployment/shop --to-revision=1`',
        wrong: [
          '`kubectl rollout undo deployment/shop`',
          '`kubectl rollout restart deployment/shop --revision=1`',
          '`kubectl rollout history deployment/shop --revision=1`',
        ],
        why: '`kubectl rollout undo` without options goes back to the previous revision, which is the bad revision 2. `--to-revision=1` selects the revision to restore. `rollout restart` replaces the Pods with the current template, and `rollout history --revision=1` only prints the details of that revision.',
      },
      {
        key: 'renumbering',
        difficulty: 4,
        question:
          'The history of a Deployment is shown. The operator runs `kubectl rollout undo deployment/shop` once. What does the history list afterwards?',
        code: plain(`$ kubectl rollout history deployment/shop
deployment.apps/shop
REVISION  CHANGE-CAUSE
1         <none>
2         <none>
3         <none>`),
        correct: 'Revisions 1, 3 and 4: the template of revision 2 is live again as revision 4',
        wrong: [
          'Revisions 1 and 2: revision 3 was removed by the rollback',
          'Revisions 1, 2 and 3: a rollback changes Pods but not the history',
          'Revisions 1, 2, 3 and 4: revision 4 is a copy and revision 2 stays as well',
        ],
        why: 'A rollback is a new rollout of an old template. The Deployment scales up the ReplicaSet that holds the template of revision 2 again and gives it the next revision number, 4. Revision 2 therefore disappears from the list, and revision 3, the one rolled away from, remains. Running `undo` again would return to the template of revision 3.',
      },
      {
        key: 'only-the-template',
        difficulty: 5,
        question:
          'The commands below were run in this order on a Deployment that started with 3 replicas of image `2.4`. What runs after the last command has completed?',
        code: plain(`$ kubectl set image deployment/feed feed=registry.example.com/feed:2.5
deployment.apps/feed image updated
$ kubectl scale deployment/feed --replicas=8
deployment.apps/feed scaled
$ kubectl rollout undo deployment/feed
deployment.apps/feed rolled back`),
        correct: '8 Pods with image `2.4`',
        wrong: ['3 Pods with image `2.4`', '8 Pods with image `2.5`', '3 Pods with image `2.5`'],
        why: 'A rollback restores only the Pod template of the earlier revision. The image is part of the template, so it returns to `2.4`. The replica count is not part of the template and is not stored per revision, so the Deployment keeps the 8 replicas set by `kubectl scale`. The same holds for the strategy settings.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-change-cause',
    2,
    'The column is filled from a piece of metadata on the Deployment at the moment a revision is created.',
    [
      {
        key: 'annotation',
        question:
          'A team wants the `CHANGE-CAUSE` column of `kubectl rollout history` to say why each revision was made. How is the text for the current revision set?',
        code: plain(`$ kubectl rollout history deployment/billing
deployment.apps/billing
REVISION  CHANGE-CAUSE
1         <none>
2         <none>`),
        correct: 'By setting the annotation `kubernetes.io/change-cause` on the Deployment',
        wrong: [
          'By setting the label `change-cause` in the Pod template of the Deployment',
          'By passing `--message` to `kubectl rollout history` when it is displayed',
          'By writing the text into `spec.revisionHistoryLimit` of the Deployment',
        ],
        why: 'The column shows the annotation `kubernetes.io/change-cause` of the Deployment, which is copied to a revision when the revision is created. Set it in the manifest or with `kubectl annotate deployment/billing kubernetes.io/change-cause="..."`. The old `--record` option that filled it automatically is deprecated. `revisionHistoryLimit` is a number of ReplicaSets to keep.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-history-limit',
    3,
    'Where is the template of an old revision stored, and what removes it?',
    [
      {
        key: 'zero-history',
        question:
          'To keep `kubectl get rs` tidy, a team adds the marked line. A week later a bad image is rolled out. What happens when they run `kubectl rollout undo deployment/portal`?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: portal
spec:
  replicas: 3
  revisionHistoryLimit: 0   # added
  selector:
    matchLabels:
      app: portal
  # ...`),
        correct:
          'It fails: no old ReplicaSet is kept, so there is no earlier revision to return to',
        wrong: [
          'It works: the previous template is read from the annotation of the Deployment',
          'It works: with a limit of 0 the Deployment keeps an unlimited history',
          'It works, but it restores the first revision instead of the previous one',
        ],
        why: 'The revision history of a Deployment is its old ReplicaSets, each of which stores one Pod template. `revisionHistoryLimit` is how many of them are kept (10 by default); with 0 they are cleaned up after each rollout, and a rollout can no longer be undone. To go back, the team must apply a manifest with the earlier image.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rollouts-pause-resume',
    3,
    'While a Deployment is paused, changes to the Pod template are recorded but not acted on.',
    [
      {
        key: 'batch-changes',
        question:
          'The commands below are run in order on a Deployment whose history shows revisions 1 and 2. Which statements are correct?',
        code: plain(`$ kubectl rollout pause deployment/api
deployment.apps/api paused
$ kubectl set image deployment/api api=registry.example.com/api:5.0
deployment.apps/api image updated
$ kubectl set env deployment/api CACHE_TTL=120
deployment.apps/api env updated
$ kubectl rollout resume deployment/api
deployment.apps/api resumed`),
        right: [
          'No Pod is replaced until the `resume` command; the existing Pods keep running the old template',
          'After `resume`, one rollout applies both changes, and the history gains one revision, 3',
        ],
        wrong: [
          'Each of the two changes starts its own rollout, so the history gains revisions 3 and 4',
          'While paused, the running Pods are stopped, and they are started again by `resume`',
          'The changes made while paused are discarded, and `resume` continues with revision 2',
        ],
        why: 'Pausing a Deployment stops it from starting rollouts; it does not stop the Pods. Changes to the Pod template accumulate in the spec, and when the Deployment is resumed the controller rolls out the final template once: a single new ReplicaSet and a single new revision. This is how several template changes are combined into one rollout.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-paused-undo',
    4,
    'A rollback is a rollout. What does a paused Deployment not do?',
    [
      {
        key: 'undo-while-paused',
        question:
          'An operator paused a Deployment in the middle of a rollout because the new Pods looked wrong, and now wants the old version back everywhere. The undo command is refused. What is the right sequence?',
        code: plain(`$ kubectl rollout pause deployment/reports
deployment.apps/reports paused
$ kubectl get rs -l app=reports
NAME                 DESIRED   CURRENT   READY   AGE
reports-5f6d7c8b9d   3         3         3       14d
reports-7c8b9d6f5c   2         2         2       3m
$ kubectl rollout undo deployment/reports
# refused: a paused Deployment cannot be rolled back`),
        correct:
          'Run `kubectl rollout resume deployment/reports`, then `kubectl rollout undo deployment/reports`',
        wrong: [
          'Run `kubectl rollout restart deployment/reports`, which returns a paused Deployment to its old ReplicaSet',
          'Delete the ReplicaSet `reports-7c8b9d6f5c`; the paused Deployment then scales the old one back to 4',
          'Run `kubectl rollout undo deployment/reports --force`, which rolls back without resuming',
        ],
        why: 'A paused Deployment does not roll out anything, and a rollback is a rollout, so it cannot be rolled back until it is resumed. Resume it and undo right away: the controller then scales the old ReplicaSet up and the new one down. A restart rolls the current (new) template again, and deleting a ReplicaSet does not change which template the Deployment wants.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rollouts-restart',
    2,
    'Nothing in the manifest changed, yet the Pods must be replaced. Which command asks for exactly that?',
    [
      {
        key: 'fresh-pods',
        question:
          'The Pods of a Deployment read a configuration file once at startup, and the file content has changed. The operator runs the command below. Which statements are correct?',
        code: plain(`$ kubectl rollout restart deployment/pricing
deployment.apps/pricing restarted`),
        right: [
          'All Pods are replaced by new Pods with the same image, following the update strategy of the Deployment',
          'The replacement is a rollout, so it creates a new ReplicaSet and a new revision in the history',
        ],
        wrong: [
          'The containers are restarted inside the existing Pods, which keep their names',
          'All Pods are deleted at the same moment, whatever the strategy says',
          'The Deployment is rolled back to the previous revision and then forward again',
        ],
        why: '`kubectl rollout restart` triggers a new rollout of the same specification: kubectl marks the Pod template with the time of the restart, the template has thereby changed, and the Deployment replaces its Pods gradually under `maxSurge` and `maxUnavailable`, as for any rollout. The image is unchanged. Pods are replaced, not restarted in place.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-set-image',
    1,
    'The argument has the form name=image. Whose name is it?',
    [
      {
        key: 'container-name',
        question:
          'Which command changes the image of the application container in this Deployment to `registry.example.com/cart:7.2`?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: cart
spec:
  selector:
    matchLabels:
      app: cart-app
  template:
    metadata:
      labels:
        app: cart-app
    spec:
      containers:
        - name: server
          image: registry.example.com/cart:7.1`),
        correct: '`kubectl set image deployment/cart server=registry.example.com/cart:7.2`',
        wrong: [
          '`kubectl set image deployment/cart cart=registry.example.com/cart:7.2`',
          '`kubectl set image deployment/cart cart-app=registry.example.com/cart:7.2`',
          '`kubectl set image deployment/cart image=registry.example.com/cart:7.2`',
        ],
        why: '`kubectl set image` takes the resource and then pairs of container name and image. The container in the Pod template is called `server`; `cart` is the name of the Deployment and `cart-app` the value of a label. With a name that matches no container, kubectl reports an error and changes nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-rollout-status',
    2,
    'One rollout subcommand waits and reports; the others change something or list the past.',
    [
      {
        key: 'wait-in-pipeline',
        question:
          'A deployment pipeline applies a manifest and must then wait until the new Pods have replaced the old ones, and fail the build if that does not happen. Which command belongs in the marked place?',
        code: plain(`$ kubectl apply -f inventory.yaml
deployment.apps/inventory configured
$ ???
Waiting for deployment "inventory" rollout to finish: 1 out of 3 new replicas have been updated...
Waiting for deployment "inventory" rollout to finish: 2 out of 3 new replicas have been updated...
deployment "inventory" successfully rolled out`),
        correct: '`kubectl rollout status deployment/inventory`',
        wrong: [
          '`kubectl rollout history deployment/inventory`',
          '`kubectl rollout resume deployment/inventory`',
          '`kubectl get deployment inventory -o wide`',
        ],
        why: '`kubectl rollout status` watches the rollout until it is done and returns exit code 0 on success; if the Deployment exceeds its progress deadline it ends with a non-zero code, which fails the pipeline. `rollout history` lists revisions, `rollout resume` continues a paused Deployment, and `kubectl get` prints the current state once and returns.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-blue-green',
    3,
    'Two complete versions run side by side. Which single field decides who gets the traffic?',
    [
      {
        key: 'switch-selector',
        question:
          'Two Deployments run the same application: `shop-blue` (Pods labeled `app: shop`, `version: blue`) and `shop-green` (`app: shop`, `version: green`), each with 5 ready Pods. The Service is shown. How is all traffic moved to green in one step?',
        code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: shop
spec:
  selector:
    app: shop
    version: blue
  ports:
    - port: 80
      targetPort: 8080`),
        correct:
          'Change the Service selector to `version: green`; the Deployments stay as they are',
        wrong: [
          'Change the image of `shop-blue` to the green image with `kubectl set image`',
          'Scale `shop-blue` to 0 replicas and wait for the Service to find the green Pods',
          'Delete the Service and create a second one named `shop-green`',
        ],
        why: 'In a blue/green release both versions run fully, and the Service selector decides which Pods receive traffic. Changing `version: blue` to `version: green` switches every new connection at once, and changing it back is the rollback. Scaling blue down would not help: the selector would still match only blue Pods. A changed image would be an ordinary rolling update.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rollouts-blue-green-facts',
    4,
    'Compare what runs with what the Service selects, before and after the switch.',
    [
      {
        key: 'costs-and-rollback',
        question:
          'A team releases with the blue/green setup below: the Service `shop` first selects `version: blue`, then is switched to `version: green`. Which statements are correct?',
        code: plain(`$ kubectl get deployments -L version
NAME         READY   UP-TO-DATE   AVAILABLE   AGE   VERSION
shop-blue    6/6     6            6           30d   blue
shop-green   6/6     6            6           20m   green`),
        right: [
          'During the release the cluster must have capacity for both versions at full size, 12 Pods here',
          'As long as `shop-blue` keeps running, switching the selector back restores the old version at once',
        ],
        wrong: [
          'After the switch about half of the requests still reach blue until its Pods are deleted',
          'The switch replaces the blue Pods with green Pods one at a time under `maxSurge`',
          '`kubectl rollout undo deployment/shop-green` moves the traffic back to the blue Pods',
        ],
        why: "Blue/green trades resources for a clean switch: both versions run at full size, and the Service selector alone decides who serves. After the switch only green Pods are selected, so no request goes to blue, and switching back is immediate while blue still runs. No Pod is replaced by the switch, and undoing the green Deployment would change green's own template, not the Service.",
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rollouts-canary',
    3,
    'The Service spreads traffic over all ready Pods that match its selector. Count the Pods of each version.',
    [
      {
        key: 'traffic-share',
        question:
          'The Service `checkout` has the selector `app: checkout` only. Roughly what share of requests reaches version 2.0?',
        code: plain(`$ kubectl get deployments -L app,track
NAME               READY   UP-TO-DATE   AVAILABLE   AGE   APP        TRACK
checkout-stable    9/9     9            9           40d   checkout   stable
checkout-canary    1/1     1            1           5m    checkout   canary

# checkout-stable runs image checkout:1.9, checkout-canary runs checkout:2.0
# Pods carry the labels shown: app=checkout and track=stable or track=canary`),
        correct: 'About 10%, because 1 of the 10 Pods that the Service selects runs 2.0',
        wrong: [
          'About 50%, because the Service divides traffic equally between the two Deployments',
          'None, because a Service sends traffic only to the Deployment with the most Pods',
          'All of it, because the newest Deployment takes over the Service',
        ],
        why: 'A Service knows nothing about Deployments. It selects Pods by label, here every Pod with `app: checkout`, and spreads connections over the ready ones. Nine stable Pods and one canary Pod give the canary roughly a tenth of the traffic. The share is controlled by the replica ratio of the two Deployments.',
      },
      {
        key: 'adjust-ratio',
        difficulty: 4,
        question:
          'The canary below looks healthy. The team wants about a quarter of the traffic on the new version next, while keeping the total number of Pods at 8. Which commands do that?',
        code: plain(`$ kubectl get deployments -l app=search
NAME            READY   UP-TO-DATE   AVAILABLE   AGE
search-stable   7/7     7            7           60d
search-canary   1/1     1            1           1h

# the Service "search" selects app=search; both Pod templates carry that label`),
        correct:
          '`kubectl scale deployment/search-canary --replicas=2` and `kubectl scale deployment/search-stable --replicas=6`',
        wrong: [
          '`kubectl scale deployment/search-canary --replicas=4` and `kubectl scale deployment/search-stable --replicas=4`',
          '`kubectl set image deployment/search-stable` with the new image and `maxSurge: 25%`',
          '`kubectl rollout pause deployment/search-stable` and `kubectl scale deployment/search-canary --replicas=8`',
        ],
        why: 'With one Service over both Deployments, the traffic share follows the Pod counts. Two canary Pods out of eight is 25%, so the canary goes to 2 and stable to 6. Four and four would be half the traffic. Changing the image of the stable Deployment ends the canary and starts a full rolling update, and 8 canary Pods next to 7 stable ones is neither a quarter nor 8 Pods.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rollouts-canary-labels',
    5,
    'Three selectors are involved: one per Deployment and one on the Service. Which labels must each one see?',
    [
      {
        key: 'selectors',
        question:
          'A team sets up a canary with the two Deployment fragments and the Service fragment below. Which statements about this setup are correct?',
        code: yaml(`# Deployment web-stable (replicas: 5)
  selector:
    matchLabels: { app: web, track: stable }
  template:
    metadata:
      labels: { app: web, track: stable }
---
# Deployment web-canary (replicas: 1)
  selector:
    matchLabels: { app: web, track: canary }
  template:
    metadata:
      labels: { app: web, track: canary }
---
# Service web
  selector:
    app: web`),
        right: [
          "The `track` label keeps the two Deployments from counting each other's Pods as their own",
          'Adding `track: stable` to the Service selector would end the canary: no request would reach the new version',
        ],
        wrong: [
          'The Service must list both `track` values in its selector, or it selects no Pods at all',
          'Both Deployments could use the selector `app: web` alone without any effect on each other',
          'The canary receives half of the traffic, because the Service has two Deployments behind it',
          'Promoting the canary requires deleting the Service and creating it again',
        ],
        why: 'Each Deployment needs a selector of its own, so the Pods of the two must differ in a label, here `track`; controllers with overlapping selectors would interfere with each other. The Service uses only the shared label and therefore selects all six Pods, giving the canary about one request in six. Narrowing the Service selector to `track: stable` would exclude the canary Pod.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const coreQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'k8s-architecture': architecture,
  'k8s-pods': pods,
  'k8s-workloads': workloads,
  'k8s-rollouts': rollouts,
};
