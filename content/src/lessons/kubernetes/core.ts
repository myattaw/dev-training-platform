import type { LessonSource } from '@pracstack/content-model';
import { doc, text, yaml } from '../helpers';

const VERSIONS = 'Kubernetes v1.37 and kubectl v1.37 (CKA and CKAD curricula as of December 2026)';

const architectureLesson: LessonSource = {
  skillId: 'k8s-architecture',
  version: 1,
  versions: VERSIONS,
  summary:
    'How a Kubernetes cluster is put together, how every change goes through one API as an object with a desired state, and how to use kubectl to create, find, read and change those objects in the right cluster and namespace.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'With Docker you tell one machine what to do: run this container, stop that one. Kubernetes manages many machines, called nodes, as one cluster, and you work differently: you describe what should exist ("three copies of this web server"), and the cluster makes it so and keeps it so. The description is the desired state. Programs called controllers compare it with the actual state again and again and act on any difference. This loop is called reconciliation, and it is why a crashed process or a failed machine is repaired without anyone typing a command.',
    },
    {
      kind: 'paragraph',
      text: 'A cluster has two parts. The control plane makes decisions for the whole cluster. The nodes run your containers. Everything is tied together by the API server: every component, and every user, reads and writes objects through it and through nothing else.',
    },
    {
      kind: 'list',
      items: [
        '`kube-apiserver`: the front door. It authenticates and validates every request and is the only component that talks to the data store.',
        '`etcd`: a consistent key-value store that holds every object of the cluster. Lose it without a backup and the cluster has forgotten everything.',
        '`kube-scheduler`: watches for Pods that have no node yet and chooses a suitable node for each.',
        '`kube-controller-manager`: runs the built-in controllers (for Deployments, ReplicaSets, Jobs, nodes and many more) as one process.',
        '`cloud-controller-manager`: runs the controllers that call a cloud provider, for example to create a load balancer. A cluster on your laptop has none.',
        '`kubelet`: the agent on every node. It watches for Pods assigned to its node and makes sure their containers run.',
        '`kube-proxy`: on each node, maintains the network rules that make Services work (some network plugins take over this role).',
        'Container runtime: the software that actually pulls images and runs containers, such as containerd or CRI-O.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  user([kubectl])
  subgraph cp [Control plane]
    api[kube-apiserver]
    etcd[(etcd)]
    sched[kube-scheduler]
    cm[kube-controller-manager]
  end
  subgraph node [Each node]
    kubelet[kubelet]
    proxy[kube-proxy]
    rt[container runtime]
  end
  user -->|HTTPS| api
  api --> etcd
  sched --> api
  cm --> api
  kubelet --> api
  proxy --> api
  kubelet --> rt`,
      caption:
        'kubectl sends requests to the kube-apiserver. The API server is the only component connected to etcd. The scheduler and the controller manager in the control plane, and the kubelet and kube-proxy on every node, all read and write through the API server. On the node, the kubelet instructs the container runtime to start and stop containers.',
    },
    {
      kind: 'paragraph',
      text: 'Everything you create is an API object, usually written as a YAML manifest with four top-level parts. `apiVersion` and `kind` name the type. `metadata` identifies the object: a name, usually a namespace, and optional labels and annotations. `spec` is the desired state, which you write. `status` is the observed state, which the cluster writes; you never put it in a manifest. Kinds are grouped into API groups: the core group is written as a bare `v1` (Pod, Service, ConfigMap, Namespace, Node), and every other group as group, slash, version, such as `apps/v1` (Deployment, StatefulSet, DaemonSet) or `batch/v1` (Job, CronJob).',
    },
    {
      kind: 'paragraph',
      text: 'kubectl is the command-line client of the API. It can work imperatively, where each command is an instruction (`kubectl create`, `kubectl run`, `kubectl scale`), or declaratively, where you keep manifests in files and run `kubectl apply -f`, which creates what is missing and updates what differs. Imperative commands are quick for experiments and in an exam; files that are applied are what teams keep in version control. The two meet in a useful trick: add `--dry-run=client -o yaml` to an imperative command and kubectl prints the manifest it would have sent, without sending it.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Nothing in this lesson replaces typing the commands. Create a local cluster with kind or minikube (or any cluster of your own) and run every command shown here: list the Pods in `kube-system`, create a namespace, apply a manifest, break it and read the error. The CKA and CKAD exams are solved at a command line, and speed with kubectl only comes from use.',
    },
  ],
  concepts: [
    {
      term: 'Desired state and controllers',
      text: 'A controller is a loop that watches some kind of object through the API and works to make reality match its `spec`. The ReplicaSet controller creates or deletes Pods until the count is right; the scheduler gives Pods a node; the kubelet starts containers. No component gives orders to another: each one reacts to what it sees in the API. That is why one broken component stops only its own step while everything else continues.',
    },
    {
      term: 'spec and status',
      text: 'When you read an object with `kubectl get <type> <name> -o yaml`, you see both halves. A gap between them is normal for a moment after any change: `spec` says five replicas while `status` reports three ready. It becomes a problem only when the gap does not close, and then `kubectl describe` and its `Events` section usually say why.',
    },
    {
      term: 'Namespaces',
      text: "A namespace is a scope for names inside one cluster: two teams can each have a Deployment called `api` in their own namespace. A new cluster has `default`, `kube-system` (the cluster's own components), `kube-public` and `kube-node-lease`. Most kinds are namespaced. Some are cluster-scoped and exist once for the whole cluster, among them Node, PersistentVolume, StorageClass and Namespace itself. `kubectl api-resources` prints every resource type with its short name, API version, kind and whether it is namespaced.",
    },
    {
      term: 'Labels and selectors',
      text: 'Labels are short key-value pairs in `metadata.labels` that identify and group objects: `app: bookshelf`, `env: test`. A selector is a query over labels. Equality-based selectors use `=`, `==` and `!=`; set-based ones use `in`, `notin` and a bare key for "has this label". Requirements separated by commas must all hold; there is no OR. Note that `!=` and `notin` also match objects that lack the key. Selectors are how a Service finds its Pods and how a Deployment recognizes its own, so labels are functional, not decoration.',
      code: text(`$ kubectl get pods -l app=bookshelf,env=test
$ kubectl get pods -l 'env in (test,dev)'
$ kubectl get pods -l '!env'              # Pods without an env label
$ kubectl get pods --show-labels`),
    },
    {
      term: 'Annotations',
      text: 'Annotations are also key-value metadata, but for information that does not identify anything: a link to the build, a contact, a description, or settings that a tool or controller reads. Values can be long and structured. You cannot select by annotation. Rule of thumb: if you will ever want to filter by it, make it a label; otherwise an annotation.',
    },
    {
      term: 'Reading with kubectl',
      text: '`kubectl get` lists objects as a table. `-o wide` adds columns (for Pods, the IP address and the node), `-o yaml` prints the complete object, and `-o jsonpath=...` prints just the fields you name. `-n <namespace>` chooses a namespace and `-A` means all namespaces. `kubectl describe` gives a readable summary with recent events, which is the first place to look when something does not start. `kubectl explain` is different: it reads no object at all and prints the documentation of a type or field, for example `kubectl explain pod.spec.containers`.',
    },
    {
      term: 'Changing and removing',
      text: '`kubectl apply -f file.yaml` is the declarative way to change an object: edit the file, apply again. `kubectl edit <type> <name>` opens the live object in an editor and saves your change directly, which is handy and leaves no trace in your files. `kubectl delete` removes objects by name, by file (`-f`) or by label (`-l`). Deleting a Deployment also deletes the Pods it manages; deleting one of its Pods just makes the controller create a replacement.',
    },
    {
      term: 'kubeconfig and contexts',
      text: 'kubectl finds clusters through a kubeconfig file, by default `~/.kube/config` (the `KUBECONFIG` variable or `--kubeconfig` point elsewhere). It lists clusters (an API server address and its certificate authority), users (credentials) and contexts. A context is a name for a combination of one cluster, one user and optionally a namespace. `current-context` says which one kubectl uses. A context without a namespace uses `default`.',
    },
  ],
  examples: [
    {
      title: 'Reading a manifest field by field',
      goal: 'Understand what each part of a small Deployment manifest tells the cluster.',
      code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: bookshelf
  namespace: library
  labels:
    app: bookshelf
  annotations:
    example.org/docs: "https://wiki.example.org/bookshelf"
spec:
  replicas: 2
  selector:
    matchLabels:
      app: bookshelf
  template:
    metadata:
      labels:
        app: bookshelf
    spec:
      containers:
        - name: web
          image: nginx:1.29`),
      steps: [
        '`apiVersion: apps/v1` and `kind: Deployment` select the schema. With a bare `v1` here the API server would look for Deployment in the core group and find nothing.',
        '`metadata` names the object `bookshelf` in the namespace `library`. The label can be used to find it; the annotation is a note for humans.',
        '`spec` is the desired state: two Pods built from the template. The `selector` says which Pods count as belonging to this Deployment, so the template must carry the same label.',
        'There is no `status` in the file. After `kubectl apply`, `kubectl get deployment bookshelf -n library -o yaml` shows the `status` that the controllers wrote.',
      ],
    },
    {
      title: 'From an imperative command to a manifest',
      goal: 'Let kubectl write the first version of a manifest, then manage the object declaratively.',
      code: text(`$ kubectl create namespace library
namespace/library created
$ kubectl create deployment bookshelf --image=nginx:1.29 --replicas=2 \\
    -n library --dry-run=client -o yaml > bookshelf.yaml
$ kubectl apply -f bookshelf.yaml
deployment.apps/bookshelf created
$ kubectl apply -f bookshelf.yaml
deployment.apps/bookshelf unchanged
# edit the file: replicas: 3
$ kubectl apply -f bookshelf.yaml
deployment.apps/bookshelf configured`),
      steps: [
        'The second command creates nothing in the cluster. `--dry-run=client` stops before the request is sent, and `-o yaml` prints the object, which the shell writes to a file.',
        'The first `apply` finds no such Deployment and creates it. The second finds no difference and reports `unchanged`. Running apply twice is harmless, unlike `kubectl create -f`, which fails when the object already exists.',
        'After the edit, apply sends only the difference and reports `configured`. The file remains the description of what should exist.',
        '`kubectl run tmp --image=busybox:1.37 --dry-run=client -o yaml` works the same way, but `kubectl run` generates a single Pod, not a Deployment.',
      ],
    },
    {
      title: 'Finding out what is where',
      goal: 'Inspect a cluster you have never seen: its nodes, its system components and one Pod in detail.',
      code: text(`$ kubectl get nodes -o wide
$ kubectl get pods -n kube-system
$ kubectl get pods -A -l app=bookshelf -o wide
$ kubectl describe pod <pod-name> -n library
$ kubectl get pod <pod-name> -n library -o jsonpath='{.status.podIP}'
$ kubectl explain deployment.spec.replicas
$ kubectl api-resources --api-group=batch`),
      steps: [
        'Nodes are cluster-scoped, so the first command needs no namespace. The wide output adds addresses, the OS image and the container runtime of each node.',
        'On a cluster built with kubeadm, `kube-system` shows the control plane itself running as Pods: the API server, etcd, the scheduler and the controller manager, next to kube-proxy and the DNS server.',
        '`-A` searches every namespace and `-l` filters by label. The `NODE` column of the wide output shows where each Pod was scheduled.',
        '`describe` ends with the events of the Pod: scheduled, image pulled, container started, or the reason why not.',
        'JSONPath prints one value, which is what a script needs. `explain` and `api-resources` describe types, not objects: use them when you have forgotten a field name or an `apiVersion`.',
      ],
    },
    {
      title: 'Two clusters, one terminal',
      goal: 'Switch between clusters and namespaces without sending a command to the wrong place.',
      code: text(`$ kubectl config get-contexts
CURRENT   NAME         CLUSTER      AUTHINFO     NAMESPACE
*         kind-play    kind-play    kind-play
          office-qa    office       qa-user      library
$ kubectl config use-context office-qa
Switched to context "office-qa".
$ kubectl config set-context --current --namespace=archive
Context "office-qa" modified.
$ kubectl config current-context
office-qa
$ kubectl --context kind-play get pods`),
      steps: [
        'The star marks the current context. `kind-play` has no namespace, so commands there use `default`.',
        '`use-context` changes `current-context` in the kubeconfig file. Every later command, in every terminal that uses this file, now goes to the cluster `office` as `qa-user`.',
        '`set-context --current --namespace=archive` stores a new default namespace in the context `office-qa`. Nothing is sent to the cluster, and the namespace is not created.',
        'The last command uses `--context` for a single command. The current context stays `office-qa`, so the next plain command goes there again. Check `current-context` before anything destructive.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Looking in the wrong namespace',
      text: 'An empty list from `kubectl get pods` rarely means that nothing runs. kubectl looked in the namespace of the current context and nowhere else. Name the namespace with `-n`, search all of them with `-A`, or set the namespace of your context once. The same trap exists for creating: a manifest without `metadata.namespace` lands in whatever namespace your context points at.',
    },
    {
      title: 'Treating a live edit as permanent',
      text: 'A change made with `kubectl edit` or `kubectl scale` exists only in the cluster. If the object is managed from a file, the next `kubectl apply -f` sets every field that the file declares back to the value in the file. Fields that the file does not mention are left alone, which is why a manifest for an autoscaled workload leaves out `replicas`. Make the change in the file, or accept that it is temporary.',
    },
    {
      title: 'Writing the wrong apiVersion',
      text: 'Each kind lives in exactly one API group, and a manifest with the wrong one is refused. Pods, Services, ConfigMaps and Secrets are `v1`; Deployments, ReplicaSets, StatefulSets and DaemonSets are `apps/v1`; Jobs and CronJobs are `batch/v1`. When unsure, ask the cluster instead of guessing.',
      wrong: yaml(`apiVersion: v1
kind: StatefulSet`),
      right: yaml(`# kubectl api-resources | grep -i statefulset   shows apps/v1
apiVersion: apps/v1
kind: StatefulSet`),
    },
    {
      title: 'Thinking the scheduler or kubectl starts containers',
      text: 'kubectl only talks to the API server. The scheduler only writes a node name into a Pod. The kubelet on that node is the component that has containers started, through the container runtime. Keeping these roles apart tells you where to look: a Pod without a node is a scheduling matter, a Pod with a node whose containers do not start is a matter for that node.',
    },
    {
      title: 'Using labels and annotations interchangeably',
      text: 'A selector never sees annotations, so a Service cannot find Pods by one, and `kubectl get -l` cannot filter by one. In the other direction, label values are limited to 63 characters of a restricted alphabet, so a URL or a sentence does not fit in a label. Identifying data goes in labels, descriptive data in annotations.',
    },
  ],
  docs: [
    doc('Kubernetes components', 'https://kubernetes.io/docs/concepts/overview/components/'),
    doc(
      'Objects in Kubernetes',
      'https://kubernetes.io/docs/concepts/overview/working-with-objects/',
    ),
    doc(
      'Namespaces',
      'https://kubernetes.io/docs/concepts/overview/working-with-objects/namespaces/',
    ),
    doc(
      'Labels and selectors',
      'https://kubernetes.io/docs/concepts/overview/working-with-objects/labels/',
    ),
    doc(
      'Kubernetes object management',
      'https://kubernetes.io/docs/concepts/overview/working-with-objects/object-management/',
    ),
    doc(
      'Organizing cluster access using kubeconfig files',
      'https://kubernetes.io/docs/concepts/configuration/organize-cluster-access-kubeconfig/',
    ),
    doc('kubectl quick reference', 'https://kubernetes.io/docs/reference/kubectl/quick-reference/'),
  ],
};

const podsLesson: LessonSource = {
  skillId: 'k8s-pods',
  version: 1,
  versions: VERSIONS,
  summary:
    'What a Pod is and why it, not the container, is the unit Kubernetes schedules; how its containers share a network and volumes; how a Pod starts, restarts and stops; and when a helper belongs in an init container, a sidecar or a Pod of its own.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Kubernetes does not run containers directly. It runs Pods. A Pod is a group of one or more containers that are always placed on the same node, started together and removed together. Most Pods have one container. A Pod has several when a main process needs a close helper: something that prepares files before it starts, forwards its logs, or proxies its connections.',
    },
    {
      kind: 'paragraph',
      text: 'The containers of a Pod share two things that separate Docker containers do not. First, the network: a Pod has one IP address and one set of ports, and its containers reach each other on `localhost`. Two containers in a Pod therefore cannot both listen on the same port. Second, volumes: a volume is declared once for the Pod and can be mounted into any of its containers, each at its own path. Their root file systems stay separate; only what is on a shared volume is visible to both.',
    },
    {
      kind: 'paragraph',
      text: 'A Pod is disposable. It is never moved or repaired: when its node fails or it is deleted, it is gone, and if a controller such as a Deployment owns it, a new Pod with a new name and a new IP address takes its place. That is why you will rarely create bare Pods outside of experiments, and why anything worth keeping lives outside the container file system.',
    },
    {
      kind: 'paragraph',
      text: 'The life of a Pod is summarized by its phase. `Pending`: accepted by the cluster, but not all containers are set up yet; the Pod may be waiting for a node or pulling images. `Running`: bound to a node with at least one container running, starting or restarting. `Succeeded`: all containers ended with success and will not be restarted. `Failed`: all containers ended and at least one failed. `Unknown`: the state cannot be obtained, typically because the node is unreachable. Each container has a state of its own: `Waiting`, `Running` or `Terminated`, with a reason. What `kubectl get pods` prints in the `STATUS` column is a mixture, and often a container reason such as `ImagePullBackOff` or `CrashLoopBackOff` rather than the phase.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  a[Init container 1 runs to completion] --> b[Sidecar starts and keeps running]
  b --> c[Init container 2 runs to completion]
  c --> d[App containers start]
  d --> e{App containers exit?}
  e -->|restart policy says restart| d
  e -->|no restart| f[Sidecar is stopped last, Pod is Succeeded or Failed]`,
      caption:
        'Startup order of a Pod. Entries of initContainers run in the order listed. A regular init container must run to completion before the next entry starts. A sidecar, an init container with restartPolicy Always, only has to start, and then keeps running. After the last init container, the app containers start. When an app container exits, the restart policy decides whether it is restarted. When the app containers have finished for good, the sidecars are stopped and the Pod ends as Succeeded or Failed.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Try each of these on a cluster of your own (kind and minikube both work): create a Pod with a wrong image tag and watch the status, give one a command that exits and watch the restart count, add an init container that sleeps. Run `kubectl get pods -w` in a second terminal while you do. The statuses only become familiar by seeing them change.',
    },
  ],
  concepts: [
    {
      term: 'restartPolicy',
      text: 'The Pod-level field `restartPolicy` tells the kubelet what to do when a container exits: `Always` (the default) restarts it after any exit, `OnFailure` only after a non-zero exit code, `Never` not at all. Restarts happen in place: same Pod, same node, with a delay that doubles from 10 seconds up to a cap of 5 minutes. While the kubelet waits, the container is `Waiting` with reason `CrashLoopBackOff`. A program that finishes its work and exits cleanly will also loop under `Always`, which is the sign that it should be a Job.',
    },
    {
      term: 'command and args',
      text: '`command` in a container spec replaces the `ENTRYPOINT` of the image, and `args` replaces its `CMD`. Set only `args` and the entrypoint of the image runs with your arguments. Neither is run through a shell, so pipes and `$VAR` do nothing unless you start a shell yourself (`command: ["sh", "-c", "..."]`). Kubernetes does expand `$(NAME)` for variables defined under `env` of the same container. When you override the command, set the arguments too, so that you do not depend on the defaults of the image.',
    },
    {
      term: 'env, ports and imagePullPolicy',
      text: '`env` sets environment variables as name and value pairs. `ports` documents which ports a container listens on and can give them names; it does not open or close anything. `imagePullPolicy` says when the kubelet contacts the registry: `Always`, `IfNotPresent` (only if the node lacks the image) or `Never`. If you omit it, the default depends on the image reference: `Always` for the tag `latest` or no tag, `IfNotPresent` for any other tag or a digest. Reusing a tag for new content therefore leaves nodes running stale copies; use a new tag for each build.',
    },
    {
      term: 'Init containers',
      text: 'Containers listed under `initContainers` run before the app containers, one at a time, in order, and each must finish successfully before the next begins. They suit work that must be done first and then ends: waiting for a dependency, fetching files into a shared volume, running a migration. If one fails, the kubelet retries it (unless the Pod has `restartPolicy: Never`, in which case the Pod fails). While they run, `kubectl get pods` shows a status such as `Init:0/2`.',
    },
    {
      term: 'Sidecar containers',
      text: "A sidecar is a helper that runs for the whole life of the Pod next to the main container. In current Kubernetes it is written as an entry of `initContainers` with its own `restartPolicy: Always`. That one field changes two things: the kubelet only waits for it to start, not to finish, before continuing, and it is restarted whenever it exits. Sidecars start before the app containers and are stopped after them, and a sidecar does not stop a Job's Pod from completing. Older manifests list helpers as ordinary second containers, which gives no ordering.",
    },
    {
      term: 'Ambassador and adapter',
      text: 'Two named uses of a helper container. An ambassador is a local proxy to the outside: the application connects to `localhost`, and the ambassador knows where the real database or service is and how to reach it. An adapter works in the other direction: it takes what the application produces (logs, metrics in its own format) and presents it in the form the rest of the platform expects. Both are deployed like any sidecar.',
    },
    {
      term: 'Ephemeral containers',
      text: 'You cannot add a regular container to a running Pod. For debugging, `kubectl debug -it <pod> --image=busybox:1.37 --target=<container>` adds an ephemeral container: a temporary container that shares the Pod, is never restarted, has no ports or probes, and cannot be removed again. It is the way to get a shell next to a process whose image has no shell.',
    },
    {
      term: 'Termination',
      text: 'Deleting a Pod is graceful. The Pod is marked as terminating and removed from the ready endpoints of Services. If a container has a `preStop` hook, it runs first; then the container receives SIGTERM. Whatever is still running when the grace period ends (`terminationGracePeriodSeconds`, 30 seconds by default) is killed with SIGKILL. The grace period covers the hook and the shutdown together. Applications should handle SIGTERM by finishing their work and exiting.',
    },
    {
      term: 'Static Pods',
      text: 'A static Pod is run by the kubelet of one node directly from a manifest file in a directory on that node (with kubeadm, `/etc/kubernetes/manifests`), without any controller. The kubelet creates a read-only mirror Pod in the API so that you can see it; its name ends with the node name. kubeadm runs the control plane this way. To change or remove a static Pod you edit or remove the file; deleting the mirror Pod with kubectl has no lasting effect.',
    },
  ],
  examples: [
    {
      title: 'Two containers, one shared directory',
      goal: 'Run a web server and a helper that produces the page it serves, and see what they share.',
      code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: clock-page
spec:
  volumes:
    - name: html
      emptyDir: {}
  containers:
    - name: writer
      image: busybox:1.37
      command: ["sh", "-c", "while true; do date > /data/index.html; sleep 5; done"]
      volumeMounts:
        - name: html
          mountPath: /data
    - name: nginx
      image: nginx:1.29
      ports:
        - containerPort: 80
      volumeMounts:
        - name: html
          mountPath: /usr/share/nginx/html`),
      steps: [
        'The volume `html` is declared once, at Pod level. `emptyDir` is an empty directory that exists as long as the Pod does.',
        'Each container mounts it at a different path. What `writer` puts in `/data` is what nginx finds in its document root.',
        '`kubectl exec clock-page -c writer -- wget -qO- localhost:80` prints the page: the `writer` container reaches nginx on `localhost`, because both share the network namespace of the Pod.',
        'The command of `writer` uses a shell on purpose: the loop and the redirection are shell features, and `command` is not run through a shell by itself.',
        '`kubectl get pod clock-page -o wide` shows a single IP address for the Pod and `2/2` under `READY`.',
      ],
    },
    {
      title: 'Init container, sidecar and application in one Pod',
      goal: 'Wait for a dependency, then run an application with a log forwarder that lives exactly as long as it does.',
      code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: atlas
spec:
  volumes:
    - name: logs
      emptyDir: {}
  initContainers:
    - name: wait-for-store
      image: busybox:1.37
      command: ["sh", "-c", "until nslookup atlas-store; do sleep 2; done"]
    - name: log-forwarder
      image: registry.example.org/forwarder:2.1
      restartPolicy: Always
      volumeMounts:
        - name: logs
          mountPath: /logs
  containers:
    - name: atlas
      image: registry.example.org/atlas:1.0
      volumeMounts:
        - name: logs
          mountPath: /var/log/atlas`),
      steps: [
        '`wait-for-store` is a regular init container. It loops until the name `atlas-store` resolves and then exits with success. Until then the Pod shows `Init:0/2` and nothing else starts.',
        '`log-forwarder` has `restartPolicy: Always`, which makes it a sidecar. The kubelet starts it and moves on as soon as it is running.',
        'Only then does `atlas` start. The forwarder is already there, so even the first log lines are picked up.',
        'When the Pod is deleted, `atlas` is stopped first and the sidecar afterwards, so the last lines are still forwarded.',
        'If the same Pod template were used in a Job, the forwarder would not keep the Job from completing once `atlas` has exited.',
      ],
    },
    {
      title: 'Reading a Pod that does not come up',
      goal: 'Tell an image problem from a crashing application using the container state.',
      code: text(`$ kubectl describe pod weather-api
...
Containers:
  weather:
    Image:          registry.example.org/weather:0.9
    State:          Waiting
      Reason:       CrashLoopBackOff
    Last State:     Terminated
      Reason:       Error
      Exit Code:    2
    Ready:          False
    Restart Count:  4
$ kubectl logs weather-api --previous`),
      steps: [
        'The container is `Waiting`, but `Last State` shows that it ran and ended with exit code 2. The image was pulled and started; the application itself exits.',
        '`Restart Count: 4` and the reason `CrashLoopBackOff` mean the kubelet keeps restarting it and is currently waiting out the back-off delay.',
        'The phase of this Pod is still `Running`. The phase does not say that the application works.',
        '`kubectl logs --previous` prints the output of the last terminated container, which usually contains the actual error.',
        'With `ImagePullBackOff` instead, there would be no `Last State` and a restart count of 0: the container never started, and the place to look is the image name, the tag and the registry credentials.',
      ],
    },
    {
      title: 'Giving a server time to finish',
      goal: 'Shut a Pod down without cutting off requests that are in progress.',
      code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: uploads
spec:
  terminationGracePeriodSeconds: 60
  containers:
    - name: uploads
      image: registry.example.org/uploads:3.3
      lifecycle:
        preStop:
          exec:
            command: ["sleep", "5"]`),
      steps: [
        '`kubectl delete pod uploads` marks the Pod as terminating. From this moment the 60 seconds count.',
        'The `preStop` hook runs first. A short sleep gives the rest of the cluster a moment to stop sending new requests to this Pod.',
        'After the hook, the container receives SIGTERM and has the remaining 55 seconds to finish open uploads and exit.',
        'If it is still running at 60 seconds, it is killed. Size the grace period for the hook plus the longest shutdown you expect.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Putting everything into one Pod',
      text: 'Coming from Compose, it is tempting to put the application, its database and its cache into one Pod as three containers. They would then share one node, one lifecycle and one replica count: scaling the application to five would create five databases. Containers belong in the same Pod only when they must live and die together and share `localhost` or files. Everything else gets its own Pod, managed by its own workload resource, and is reached through a Service.',
    },
    {
      title: 'Reading `Running` as "working"',
      text: 'The phase `Running` says that the Pod is bound to a node and a container is running, starting or being restarted. A Pod whose container crashes every few seconds is in the phase `Running`. Look at the `READY` column, the restart count and the container state from `kubectl describe pod` before deciding that a Pod is healthy.',
    },
    {
      title: 'Using a regular init container for a helper that must keep running',
      text: 'An init container without `restartPolicy: Always` has to exit before the Pod continues. A proxy or log forwarder placed there never exits, so the application never starts and the Pod stays in `Init:0/1` forever.',
      wrong: yaml(`initContainers:
  - name: proxy
    image: registry.example.org/proxy:1.4`),
      right: yaml(`initContainers:
  - name: proxy
    image: registry.example.org/proxy:1.4
    restartPolicy: Always`),
    },
    {
      title: 'Expecting shell behavior from `command`',
      text: 'A manifest line such as `command: ["echo $HOSTNAME > /tmp/name"]` does not do what the same text does in a terminal: there is no shell to expand the variable or to interpret the redirection, and the whole string is taken as the name of a program. Either run a shell explicitly with `sh -c`, or use the `$(NAME)` form for variables that are defined in `env`.',
    },
    {
      title: 'Reusing an image tag',
      text: 'If a new build is pushed under a tag that nodes have already pulled, Pods with `imagePullPolicy: IfNotPresent` (the default for such a tag) keep starting from the cached image, and different nodes may run different content under one name. Give every build its own tag or deploy by digest. Relying on `latest` has the opposite problem: you cannot tell which version a Pod runs.',
    },
  ],
  docs: [
    doc('Pods', 'https://kubernetes.io/docs/concepts/workloads/pods/'),
    doc('Pod lifecycle', 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/'),
    doc('Init containers', 'https://kubernetes.io/docs/concepts/workloads/pods/init-containers/'),
    doc(
      'Sidecar containers',
      'https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/',
    ),
    doc(
      'Ephemeral containers',
      'https://kubernetes.io/docs/concepts/workloads/pods/ephemeral-containers/',
    ),
    doc(
      'Termination of Pods',
      'https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/',
    ),
    doc('Static Pods', 'https://kubernetes.io/docs/concepts/workloads/pods/static-pods/'),
    doc(
      'Define a command and arguments for a container',
      'https://kubernetes.io/docs/tasks/inject-data-application/define-command-argument-container/',
    ),
    doc('Images', 'https://kubernetes.io/docs/concepts/containers/images/'),
  ],
};

const workloadsLesson: LessonSource = {
  skillId: 'k8s-workloads',
  version: 1,
  versions: VERSIONS,
  summary:
    'The resources that create and look after Pods for you (Deployment, ReplicaSet, DaemonSet, StatefulSet, Job and CronJob), what each one guarantees, and how to pick the one that matches what an application needs.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A Pod on its own is fragile: when its node dies, the Pod is gone and nothing brings it back. In practice you hand the job of creating Pods to a workload resource. You give it a Pod template and a rule ("keep three of these", "one on every node", "run this until it has succeeded once"), and its controller creates, replaces and removes Pods to keep the rule true. This is what makes applications self-healing: you declared a count or a condition, and a control loop restores it after every failure.',
    },
    {
      kind: 'paragraph',
      text: 'Two layers of repair work together. On a node, the kubelet restarts a container that exits, according to the restart policy of the Pod; the Pod stays where it is. Across the cluster, the controller of the workload resource replaces Pods that have disappeared, for example because their node failed, with new Pods that the scheduler places on healthy nodes. A replacement is always a new Pod with a new name and a new IP address, never the old one moved.',
    },
    {
      kind: 'list',
      items: [
        'Deployment: a number of interchangeable, long-running Pods, with controlled updates. The default choice for stateless services.',
        'ReplicaSet: keeps a number of identical Pods running. You normally do not create one yourself; a Deployment does.',
        'DaemonSet: one Pod on every node (or on every node that matches a selector). For node-level agents such as log collectors and network plugins.',
        'StatefulSet: Pods with a stable identity each: a fixed name, a stable DNS name and their own persistent storage. For databases and clustered systems.',
        'Job: runs Pods until a given number have finished successfully, then stops. For work that ends.',
        'CronJob: creates a Job on a schedule.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'A Deployment works through a ReplicaSet. For each version of its Pod template the Deployment creates one ReplicaSet, and the ReplicaSet creates the Pods. Ownership is recorded in each object under `metadata.ownerReferences`: the Pod names its ReplicaSet, the ReplicaSet its Deployment. Deleting an owner deletes what it owns. The names show the chain: a Deployment `notes` has a ReplicaSet `notes-<hash>` and Pods `notes-<hash>-<random>`, where the hash is derived from the Pod template and is also set as the label `pod-template-hash`.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  dep[Deployment notes, replicas 3]
  rs[ReplicaSet notes-58c6d7f9b4]
  p1[Pod notes-58c6d7f9b4-aaaaa]
  p2[Pod notes-58c6d7f9b4-bbbbb]
  p3[Pod notes-58c6d7f9b4-ccccc]
  dep -->|owns and scales| rs
  rs -->|creates and replaces| p1
  rs --> p2
  rs --> p3`,
      caption:
        'A Deployment named notes with three replicas owns one ReplicaSet, named after the Deployment plus a hash of the Pod template. The ReplicaSet creates and replaces three Pods, each named after the ReplicaSet plus a random suffix.',
    },
    {
      kind: 'paragraph',
      text: 'A controller recognizes its Pods by labels. The `selector` of a Deployment, ReplicaSet, DaemonSet or StatefulSet must match the labels in its own Pod template, or the API server rejects the manifest; and for a Deployment the selector cannot be changed after creation. Because selection is by label only, never give unrelated Pods labels that some controller selects: a ReplicaSet will adopt a matching Pod that has no owner and count it as one of its own.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Run these on a cluster of your own (kind, minikube or similar) as you read. Create a Deployment, delete one of its Pods and watch a new one appear; create a Job that fails and count its Pods; create a CronJob that runs every minute and list the Jobs it leaves behind. Reading the manifests here prepares you, but only practice makes it stick.',
    },
  ],
  concepts: [
    {
      term: 'Scaling a Deployment',
      text: '`spec.replicas` is the number of Pods wanted (1 if omitted). Change it in the manifest and apply, or run `kubectl scale deployment <name> --replicas=N`. Scaling resizes the current ReplicaSet: Pods are added or removed, the existing ones are not touched, and no new ReplicaSet is created. A Deployment only allows `restartPolicy: Always` in its template, since its Pods are meant to run until replaced.',
    },
    {
      term: 'DaemonSet',
      text: 'A DaemonSet has no `replicas`. Its controller makes sure that every eligible node runs exactly one copy of the Pod, adds a Pod when a node joins and removes it when the node leaves. "Eligible" is decided by the Pod template: a `nodeSelector` or node affinity narrows the set, and nodes with a taint that the Pod does not tolerate are skipped, which is why a plain DaemonSet usually does not run on control plane nodes.',
    },
    {
      term: 'StatefulSet',
      text: 'A StatefulSet names its Pods `<name>-0`, `<name>-1` and so on, and a Pod that is replaced gets the same name back. By default it creates them one at a time in order, waiting for each to be Running and Ready, and removes them in reverse order. `serviceName` refers to a headless Service (one with `clusterIP: None`) that you create, which gives every Pod a DNS name of the form `<pod>.<service>`. `volumeClaimTemplates` creates one PersistentVolumeClaim per Pod; the claim belongs to the ordinal, stays when the Pod is replaced, and by default is kept even when the StatefulSet is scaled down or deleted.',
    },
    {
      term: 'Job',
      text: 'A Job creates Pods and counts the ones that end successfully. `completions` is how many successes are needed (1 by default) and `parallelism` how many Pods may run at once (1 by default). The Pod template must use `restartPolicy: Never` or `OnFailure`. With `Never`, a failed container fails the Pod and the Job starts a new Pod; with `OnFailure`, the kubelet restarts the container inside the same Pod. Failures count toward `backoffLimit` (6 by default); when it is reached the Job is marked failed. A finished Job and its Pods are kept so that you can read logs and status.',
    },
    {
      term: 'Limits on a Job: time and cleanup',
      text: '`activeDeadlineSeconds` in the Job spec limits the whole run, from the start of the Job, across all its Pods. When it expires, running Pods are terminated and the Job fails with reason `DeadlineExceeded`, even if retries remain. `ttlSecondsAfterFinished` deletes the Job and its Pods automatically that many seconds after it finished, successfully or not; without it, cleaning up Jobs you created directly is up to you.',
    },
    {
      term: 'CronJob schedule',
      text: 'A CronJob holds a `schedule` in cron syntax and a `jobTemplate`. The five schedule fields are minute, hour, day of the month, month and day of the week (0 is Sunday). `*` means every value, `a-b` a range, `a,b` a list and `*/n` every n-th value. `0 3 * * *` is 03:00 every day; `*/10 * * * *` every ten minutes; `0 8 * * 1` Mondays at 08:00. The schedule is read in the time zone of the kube-controller-manager unless `spec.timeZone` names one.',
    },
    {
      term: 'CronJob behavior fields',
      text: '`concurrencyPolicy` decides what happens when a run is due while the previous one is still going: `Allow` (default) starts it anyway, `Forbid` skips the new run, `Replace` cancels the running Job and starts the new one. `startingDeadlineSeconds` is how late a run may start; a run that misses that window is skipped. `suspend: true` stops new runs without touching running ones. `successfulJobsHistoryLimit` (3 by default) and `failedJobsHistoryLimit` (1 by default) say how many finished Jobs are kept.',
    },
  ],
  examples: [
    {
      title: 'A Deployment that heals itself',
      goal: 'See the chain from Deployment to Pods and watch the controller restore the count.',
      code: text(`$ kubectl create deployment notes --image=nginx:1.29 --replicas=3
deployment.apps/notes created
$ kubectl get replicasets,pods -l app=notes
NAME                               DESIRED   CURRENT   READY   AGE
replicaset.apps/notes-58c6d7f9b4   3         3         3       20s

NAME                         READY   STATUS    RESTARTS   AGE
pod/notes-58c6d7f9b4-6wq2t   1/1     Running   0          20s
pod/notes-58c6d7f9b4-jd8xk   1/1     Running   0          20s
pod/notes-58c6d7f9b4-vn4hc   1/1     Running   0          20s
$ kubectl delete pod notes-58c6d7f9b4-jd8xk
$ kubectl get pods -l app=notes
# three Pods again: the two survivors and one with a new suffix and a low AGE`),
      steps: [
        '`kubectl create deployment` labels the Pods `app=notes` and uses the same label as the selector.',
        'One ReplicaSet exists, named after the Deployment plus the template hash. Its `DESIRED` column is the replica count of the Deployment.',
        'Deleting a Pod leaves two where three are wanted. The ReplicaSet controller creates a third at once; it does not wait for the old one to finish shutting down.',
        'The new Pod has a different name and IP address. Nothing that talks to these Pods should depend on either; that is what Services are for.',
        '`kubectl delete deployment notes` would remove the ReplicaSet and all Pods with it, following the owner references.',
      ],
    },
    {
      title: 'A StatefulSet and its headless Service',
      goal: 'Give each replica of a data store a fixed name and a volume of its own.',
      code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: vault-store
spec:
  clusterIP: None
  selector:
    app: vault-store
  ports:
    - port: 6379
---
apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: vault-store
spec:
  serviceName: vault-store
  replicas: 3
  selector:
    matchLabels:
      app: vault-store
  template:
    metadata:
      labels:
        app: vault-store
    spec:
      containers:
        - name: redis
          image: redis:8
          volumeMounts:
            - name: disk
              mountPath: /data
  volumeClaimTemplates:
    - metadata:
        name: disk
      spec:
        accessModes: ["ReadWriteOnce"]
        resources:
          requests:
            storage: 1Gi`),
      steps: [
        'The Service has `clusterIP: None`, which makes it headless: it gives no single virtual address, but DNS records for the individual Pods.',
        'The StatefulSet creates `vault-store-0`, waits until it is Running and Ready, then `vault-store-1`, then `vault-store-2`.',
        'Each Pod gets its own claim from the template: `disk-vault-store-0`, `disk-vault-store-1`, `disk-vault-store-2`.',
        'Inside the namespace, a client can address one member as `vault-store-1.vault-store`.',
        'Delete `vault-store-1` and the controller recreates a Pod with that same name, which mounts `disk-vault-store-1` again. Scale down to 2 and `vault-store-2` is removed, but its claim remains.',
      ],
    },
    {
      title: 'A parallel Job with a retry limit',
      goal: 'Process eight work items, three at a time, and stop trying after a few failures.',
      code: yaml(`apiVersion: batch/v1
kind: Job
metadata:
  name: thumbnails
spec:
  completions: 8
  parallelism: 3
  backoffLimit: 4
  activeDeadlineSeconds: 1800
  ttlSecondsAfterFinished: 86400
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: worker
          image: registry.example.org/thumbnails:1.7`),
      steps: [
        'The Job keeps up to three Pods running and starts another whenever one ends, until eight Pods have succeeded.',
        '`restartPolicy: Never` means a failing container fails its Pod. The Job replaces it with a new Pod, after a growing delay, and the failed Pod stays for inspection.',
        'Once the failures exceed what `backoffLimit: 4` allows, the Job is marked failed and remaining Pods are stopped.',
        'Independently, if the whole Job is still active after 30 minutes, it is ended with `DeadlineExceeded`.',
        'One day after finishing, in either state, the Job and its Pods are deleted automatically.',
      ],
    },
    {
      title: 'A CronJob that must not overlap',
      goal: 'Run a backup every night and never have two backups running together.',
      code: yaml(`apiVersion: batch/v1
kind: CronJob
metadata:
  name: nightly-backup
spec:
  schedule: "45 23 * * *"
  timeZone: "Etc/UTC"
  concurrencyPolicy: Forbid
  startingDeadlineSeconds: 900
  successfulJobsHistoryLimit: 7
  failedJobsHistoryLimit: 3
  jobTemplate:
    spec:
      backoffLimit: 2
      template:
        spec:
          restartPolicy: OnFailure
          containers:
            - name: backup
              image: registry.example.org/backup:4.2`),
      steps: [
        'The schedule reads minute 45, hour 23, every day: 23:45, in UTC because `timeZone` says so.',
        'At each scheduled time the CronJob creates a Job from `jobTemplate`; the Job creates the Pod. Three levels, like a Deployment.',
        '`Forbid` skips a run if the previous backup is still going, so two never write at once.',
        'If a run cannot start within 15 minutes of 23:45, for example because the control plane was down, it is skipped rather than started late.',
        'The last seven successful Jobs and the last three failed ones are kept for their logs; older ones are removed.',
        'To stop the backups for a maintenance window, set `suspend: true`; set it back to `false` afterwards.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'A selector that does not match the template',
      text: 'The selector and the template labels are written in two places, and a typo in one of them makes the manifest invalid: the API server refuses a Deployment whose selector does not match its own template. Keep the labels simple and identical, and remember that the selector of an existing Deployment cannot be edited later.',
      wrong: yaml(`selector:
  matchLabels:
    app: notes
template:
  metadata:
    labels:
      app: note`),
      right: yaml(`selector:
  matchLabels:
    app: notes
template:
  metadata:
    labels:
      app: notes`),
    },
    {
      title: 'Running a finite task as a Deployment',
      text: 'A script that does its work and exits looks broken in a Deployment: the container is restarted after every exit, successful or not, and the Pod sits in `CrashLoopBackOff`. A Deployment is for processes that should never end. Work that ends is a Job; work that ends and recurs is a CronJob.',
    },
    {
      title: 'Using a Deployment for members that need their own storage',
      text: 'Give a Deployment with three replicas one PersistentVolumeClaim and all three Pods try to share that single volume, with random names that change on every replacement. A clustered database needs each member to keep its own data and its own name. That is the StatefulSet: one claim per Pod through `volumeClaimTemplates`, and ordinal names.',
    },
    {
      title: 'Mixing up the two deadlines',
      text: '`activeDeadlineSeconds` limits how long a Job may run in total. `startingDeadlineSeconds` belongs to a CronJob and limits how late a run may start. Neither one limits a single Pod of a Job; for that, the Pod template has an `activeDeadlineSeconds` of its own. Setting the Job-level field to the expected duration of one Pod ends a multi-Pod Job early.',
    },
    {
      title: 'Forgetting that finished Jobs stay',
      text: 'Jobs created directly are not cleaned up when they finish. After a few weeks a namespace can hold hundreds of completed Jobs and Pods. Set `ttlSecondsAfterFinished` on Jobs you create yourself; Jobs created by a CronJob are trimmed by its history limits.',
    },
  ],
  docs: [
    doc('Workloads', 'https://kubernetes.io/docs/concepts/workloads/'),
    doc('Deployments', 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/'),
    doc('ReplicaSet', 'https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/'),
    doc('DaemonSet', 'https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/'),
    doc('StatefulSets', 'https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/'),
    doc('Jobs', 'https://kubernetes.io/docs/concepts/workloads/controllers/job/'),
    doc('CronJob', 'https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/'),
    doc(
      'Owners and dependents',
      'https://kubernetes.io/docs/concepts/overview/working-with-objects/owners-dependents/',
    ),
  ],
};

const rolloutsLesson: LessonSource = {
  skillId: 'k8s-rollouts',
  version: 1,
  versions: VERSIONS,
  summary:
    'How a Deployment replaces the Pods of one version with the Pods of the next, how to tune, watch, pause and undo that process, and how to build blue/green and canary releases from Deployments, labels and Services.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Releasing a new version of an application means replacing running Pods with different ones without, ideally, anyone noticing. A Deployment automates this. Whenever its Pod template (`spec.template`) changes, for example a new image, a changed environment variable or a new label, the Deployment starts a rollout: it creates a new ReplicaSet for the new template and shifts Pods from the old ReplicaSet to the new one. Changes outside the template, such as the replica count, do not start a rollout.',
    },
    {
      kind: 'paragraph',
      text: 'The default strategy is `RollingUpdate`. The Deployment scales the new ReplicaSet up and the old one down in steps, within two limits. `maxSurge` is how many Pods may exist above the desired count. `maxUnavailable` is how many of the desired Pods may be unavailable. Both accept a number or a percentage of the replicas and both default to 25%; a percentage of surge is rounded up, a percentage of unavailable is rounded down. They cannot both be zero. With 8 replicas, `maxSurge: 2` and `maxUnavailable: 1`, there are never more than 10 Pods and never fewer than 7 available ones.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  s0["Start: old 4, new 0"] --> s1["Surge: old 4, new 1"]
  s1 --> s2["New Pod ready: old 3, new 1"]
  s2 --> s3["old 3, new 2"]
  s3 --> s4["old 2, new 2"]
  s4 --> s5["... old 0, new 4"]
  s5 --> s6["Done: old ReplicaSet kept at 0"]`,
      caption:
        'A rolling update of four replicas with maxSurge 1 and maxUnavailable 0. The Deployment first adds one Pod of the new version, for five in total. When that Pod is ready, it removes one old Pod. It repeats the two steps until four new Pods run and no old ones remain. The old ReplicaSet stays in the cluster with zero Pods so that the rollout can be undone.',
    },
    {
      kind: 'paragraph',
      text: 'What keeps a rolling update safe is readiness. An old Pod is removed only when that keeps enough Pods available, and a new Pod counts as available only once it is Ready (and has stayed ready for `minReadySeconds`, if set). If the new Pods never become ready, because the image cannot be pulled or the readiness probe fails, the rollout stops part-way with the old Pods still serving. After `progressDeadlineSeconds` (600 by default) without progress the Deployment reports the condition `Progressing=False` with reason `ProgressDeadlineExceeded`. It does not roll back by itself; that decision is yours.',
    },
    {
      kind: 'paragraph',
      text: 'The other built-in strategy is `Recreate`: all old Pods are terminated, and only then are the new ones created. It causes downtime, and it is the right choice when two versions must not run side by side. Beyond these two, release patterns are built from primitives. In a blue/green release, two complete Deployments run and a Service selector is switched from one to the other. In a canary release, a small Deployment of the new version runs next to the stable one behind the same Service, so that it receives a small share of the traffic.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Do this on a cluster of your own (kind, minikube or similar): create a Deployment with four replicas, run `kubectl get rs -w` in one terminal and change the image in another. Then set an image tag that does not exist and watch the rollout stop. Seeing the two ReplicaSets trade Pods makes the numbers in this lesson obvious.',
    },
  ],
  concepts: [
    {
      term: 'Revisions and history',
      text: 'Each rollout creates a revision, and the revision is stored as a ReplicaSet: after a rollout the old ReplicaSet is kept with zero Pods. `kubectl rollout history deployment/<name>` lists the revisions, and `--revision=N` shows the Pod template of one. `revisionHistoryLimit` (10 by default) is how many old ReplicaSets are kept; set it to 0 and you can no longer roll back. The `CHANGE-CAUSE` column shows the annotation `kubernetes.io/change-cause` that the Deployment had when the revision was created.',
    },
    {
      term: 'Rolling back',
      text: '`kubectl rollout undo deployment/<name>` rolls out the previous revision again; `--to-revision=N` picks a specific one. A rollback is an ordinary rollout of an old template: the old ReplicaSet is scaled up again, and it gets a new, higher revision number while its former number leaves the list. Only the Pod template is restored. The replica count and the strategy settings stay as they are now.',
    },
    {
      term: 'Watching a rollout',
      text: '`kubectl rollout status deployment/<name>` follows a rollout until it completes and prints progress lines; it exits with an error if the progress deadline is exceeded, which makes it the natural gate in a pipeline. `kubectl get rs` shows the old and new ReplicaSets with their Pod counts, and `kubectl describe deployment` shows the conditions and which ReplicaSet is the new one.',
    },
    {
      term: 'Triggering: set image, apply, restart',
      text: 'Any change to the Pod template starts a rollout, however it is made: `kubectl apply` with an edited file, `kubectl edit`, or `kubectl set image deployment/<name> <container>=<image>`, where the name before the equals sign is the container name. `kubectl rollout restart deployment/<name>` starts a rollout without any change of your own: all Pods are replaced by fresh ones, gradually, according to the strategy. It is the way to make Pods re-read configuration that they load only at startup.',
    },
    {
      term: 'Pause and resume',
      text: '`kubectl rollout pause deployment/<name>` stops the Deployment from acting on template changes; running Pods are unaffected. You can then make several changes, and `kubectl rollout resume` rolls them out together as one revision. Pausing in the middle of a rollout freezes it where it is. A paused Deployment cannot be rolled back until it is resumed.',
    },
    {
      term: 'minReadySeconds and progressDeadlineSeconds',
      text: '`minReadySeconds` (0 by default) is how long a new Pod must be ready, without a container crashing, before it counts as available. It slows a rollout down on purpose so that a version that fails shortly after starting is caught before more old Pods are removed. `progressDeadlineSeconds` is how long the Deployment waits for progress before reporting the rollout as failed in its status; it must be larger than `minReadySeconds`.',
    },
    {
      term: 'Blue/green',
      text: 'Run the current version ("blue") and the new version ("green") as two Deployments whose Pods share an application label and differ in a version label. The Service selects on both labels. After testing green, change the version in the Service selector: all new connections go to green at once, and changing it back is an instant rollback. The cost is running two full sets of Pods during the release.',
    },
    {
      term: 'Canary',
      text: 'Run a stable Deployment and a small canary Deployment with the new version. Their Pods share one label, which the Service selects, and differ in another (often `track: stable` and `track: canary`), which each Deployment uses in its own selector. Because a Service spreads traffic over all ready Pods it selects, the share that reaches the canary is roughly its share of the Pods: 1 canary Pod next to 9 stable ones gets about a tenth. To promote, update the stable Deployment to the new version and remove the canary.',
    },
  ],
  examples: [
    {
      title: 'Working out the Pod counts',
      goal: 'Predict the limits of a rolling update before running it.',
      code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: atlas-web
spec:
  replicas: 8
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 25%
      maxUnavailable: 0
  selector:
    matchLabels:
      app: atlas-web
  template:
    metadata:
      labels:
        app: atlas-web
    spec:
      containers:
        - name: web
          image: registry.example.org/atlas-web:1.4`),
      steps: [
        '`maxSurge: 25%` of 8 is exactly 2, so up to 10 Pods may exist during the update.',
        '`maxUnavailable: 0` means all 8 desired Pods must stay available: an old Pod is removed only after a new one has become available.',
        'The rollout therefore starts by adding 2 new Pods, waits for them to be ready, removes 2 old ones, and repeats.',
        'With 6 replicas instead, 25% would be 1.5: rounded up to 2 for the surge. As `maxUnavailable` it would be rounded down to 1.',
        'This setting needs spare capacity for 2 extra Pods. On a cluster without room, use `maxSurge: 0` with `maxUnavailable: 1` and accept one Pod less during the update.',
      ],
    },
    {
      title: 'A release, a look at history, and a rollback',
      goal: 'Update an image, read the history, and return to the previous version when it misbehaves.',
      code: text(`$ kubectl set image deployment/atlas-web web=registry.example.org/atlas-web:1.5
deployment.apps/atlas-web image updated
$ kubectl rollout status deployment/atlas-web
Waiting for deployment "atlas-web" rollout to finish: 4 out of 8 new replicas have been updated...
deployment "atlas-web" successfully rolled out
$ kubectl rollout history deployment/atlas-web
deployment.apps/atlas-web
REVISION  CHANGE-CAUSE
1         <none>
2         <none>
$ kubectl rollout undo deployment/atlas-web
deployment.apps/atlas-web rolled back
$ kubectl rollout history deployment/atlas-web
deployment.apps/atlas-web
REVISION  CHANGE-CAUSE
2         <none>
3         <none>`),
      steps: [
        '`web` in the first command is the name of the container. The changed image changes the Pod template, so a rollout starts.',
        '`rollout status` blocks until the rollout is complete; a script can rely on its exit code.',
        '`rollout undo` rolls the template of revision 1 out again. It becomes revision 3, and number 1 disappears from the history, because it is the same ReplicaSet under a new number.',
        '`CHANGE-CAUSE` is empty because the Deployment has no `kubernetes.io/change-cause` annotation. Set one before each release and the column explains itself.',
      ],
    },
    {
      title: 'A rollout that stops by itself',
      goal: 'Recognize a stuck rollout and see that the old version keeps serving.',
      code: text(`$ kubectl set image deployment/atlas-web web=registry.example.org/atlas-web:1.6-typo
deployment.apps/atlas-web image updated
$ kubectl get rs -l app=atlas-web
NAME                   DESIRED   CURRENT   READY   AGE
atlas-web-6d5f8c7b9d   8         8         8       2d
atlas-web-7f9b6c5d8c   2         2         0       90s
$ kubectl rollout status deployment/atlas-web
Waiting for deployment "atlas-web" rollout to finish: 2 out of 8 new replicas have been updated...
# ... after the progress deadline: an error that the deployment exceeded its progress deadline
$ kubectl rollout undo deployment/atlas-web
deployment.apps/atlas-web rolled back`),
      steps: [
        'With a surge of 2 and nothing allowed to be unavailable, the Deployment created 2 new Pods and then had to wait.',
        'The new Pods show 0 ready: their image does not exist. No old Pod may be removed, so all 8 old Pods still serve.',
        '`kubectl describe pod` on a new Pod would show the image pull failure in its events.',
        'After ten minutes the Deployment marks the rollout as failed in its status, and `rollout status` returns an error. Nothing else changes.',
        'The undo scales the new ReplicaSet back to 0. Fixing the tag and applying again would work just as well.',
      ],
    },
    {
      title: 'Blue/green and canary with one Service',
      goal: 'See how labels and one selector implement both release patterns.',
      code: yaml(`apiVersion: v1
kind: Service
metadata:
  name: atlas
spec:
  selector:
    app: atlas
    color: blue        # blue/green: change to green to switch
  ports:
    - port: 80
      targetPort: 8080
---
# Pod labels of the two Deployments
#   atlas-blue:   app: atlas, color: blue    (6 replicas, version 1.5)
#   atlas-green:  app: atlas, color: green   (6 replicas, version 1.6)
#
# Canary variant: the Service selects only  app: atlas
#   atlas-stable: app: atlas, track: stable  (9 replicas, version 1.5)
#   atlas-canary: app: atlas, track: canary  (1 replica,  version 1.6)`),
      steps: [
        'Blue/green: the Service selects `app: atlas` and `color: blue`, so only the blue Pods get traffic while green is started and tested.',
        'Editing the selector to `color: green` and applying switches all traffic in one step. Blue keeps running, so switching back takes seconds. When green has proven itself, blue is deleted.',
        'Canary: the Service selects only the shared label, so it sees 10 Pods, one of which is the canary. About one request in ten reaches version 1.6.',
        "Each Deployment selects on `track` as well, so the two never claim each other's Pods.",
        'To give the canary more traffic, scale it up and the stable Deployment down. To finish, set the stable image to 1.6 and delete the canary.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting scaling to appear in the history',
      text: 'Only Pod template changes create revisions. Scaling, changing the strategy or editing the annotations of the Deployment do not, and for the same reason an undo does not bring back an earlier replica count. If a "rollback" should also restore the size, change the replicas yourself.',
    },
    {
      title: 'Rolling out without a readiness probe',
      text: 'The safety of a rolling update rests on the word "ready". A container without a readiness probe is ready as soon as it has started, so a version that starts and then fails every request is rolled out to all Pods without a pause. Define a readiness probe that reflects whether the application can serve, and consider `minReadySeconds` for failures that show up a little later.',
    },
    {
      title: 'Assuming a failed rollout rolls back automatically',
      text: 'When the progress deadline passes, the Deployment only reports it: the condition `Progressing` becomes `False` and `kubectl rollout status` fails. The half-finished state remains, with old Pods serving and new Pods failing, until someone runs `kubectl rollout undo` or fixes the template. Pipelines should check the exit code of `rollout status` and act on it.',
    },
    {
      title: 'Choosing `maxSurge` and `maxUnavailable` that cannot work in the cluster',
      text: '`maxUnavailable: 0` needs room for the surge Pods. If the nodes are full or a ResourceQuota is exhausted, the extra Pod cannot be created and no old Pod may be removed, so the rollout hangs with everything healthy. Either provide the spare capacity or allow one Pod to be unavailable.',
      wrong: yaml(`# namespace quota: exactly as many Pods as replicas
rollingUpdate:
  maxSurge: 1
  maxUnavailable: 0`),
      right: yaml(`rollingUpdate:
  maxSurge: 0
  maxUnavailable: 1`),
    },
    {
      title: 'Giving canary and stable the same selector',
      text: 'If both Deployments select just the shared application label, each one matches the Pods of the other as well as its own, and their controllers interfere with each other. Every Deployment needs a selector that matches only its own Pods; the shared label is for the Service. The reverse error is to put the distinguishing label into the Service selector, which silently removes the canary from the traffic.',
    },
  ],
  docs: [
    doc('Deployments', 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/'),
    doc('Managing workloads', 'https://kubernetes.io/docs/concepts/workloads/management/'),
    doc(
      'kubectl rollout',
      'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/',
    ),
    doc(
      'kubectl rollout undo',
      'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_rollout/kubectl_rollout_undo/',
    ),
    doc(
      'kubectl set image',
      'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_set/kubectl_set_image/',
    ),
    doc('Pod lifecycle', 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/'),
  ],
};

export const coreLessons: readonly LessonSource[] = [
  architectureLesson,
  podsLesson,
  workloadsLesson,
  rolloutsLesson,
];
