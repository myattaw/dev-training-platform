import type { LessonSource } from '@pracstack/content-model';
import { doc, text, yaml } from '../helpers';

const VERSIONS = 'Kubernetes v1.37 and kubectl v1.37';

const configurationLesson: LessonSource = {
  skillId: 'k8s-configuration',
  version: 1,
  versions: VERSIONS,
  summary:
    'How ConfigMaps and Secrets keep configuration out of images, the three ways a Pod consumes them, which of those ways notice a change, and what a Secret really protects.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A container image should be the same in every environment. What differs between test and production (a database host, a log level, a password) is configuration, and it should reach the container from outside. With plain Docker you would pass `-e` options or bind-mount a file. In Kubernetes the configuration is itself an object in the API: a ConfigMap for ordinary settings, a Secret for confidential ones. Both are maps from keys to values, both live in a namespace, and a Pod can only use the ones in its own namespace.',
    },
    {
      kind: 'paragraph',
      text: 'A ConfigMap has two maps. `data` holds UTF-8 strings; because every value is a string, a number or a boolean must be quoted in YAML. `binaryData` holds base64-encoded bytes for content that is not text. A key may contain letters, digits, `-`, `_` and `.`, and one object can hold at most 1 MiB. You can write the manifest by hand, or let kubectl build it: `kubectl create configmap <name>` with `--from-literal=key=value` for single values, `--from-file=path` to store a whole file under a key named after the file (or `--from-file=key=path` to choose the key, or a directory to take every file in it), and `--from-env-file=path` to turn each `KEY=value` line of a file into its own key.',
    },
    {
      kind: 'paragraph',
      text: 'A Pod consumes a ConfigMap in three ways. First, one key into one environment variable, with `env[].valueFrom.configMapKeyRef`. Second, every key as an environment variable, with `envFrom[].configMapRef`, optionally with a `prefix` in front of each name. Third, as a volume: each key becomes a file in the mount directory, with the value as content. The `items` list of the volume selects keys and gives each a relative path, and a `volumeMounts[].subPath` mounts one key as a single file into a directory that already has other content.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  cm[("ConfigMap site-settings")]
  subgraph pod [Pod]
    env["Environment variable: read once, at container start"]
    vol["Volume at /etc/site: refreshed by the kubelet"]
    sub["Single file through subPath: never refreshed"]
  end
  cm -->|configMapKeyRef or envFrom| env
  cm -->|volume| vol
  cm -->|volume with subPath| sub`,
      caption:
        'One ConfigMap reaches a Pod in three ways. As an environment variable it is read once when the container starts. As a volume mounted at a directory, the files are refreshed by the kubelet some time after the ConfigMap changes. As a single file mounted with subPath, the content is never refreshed while the Pod lives.',
    },
    {
      kind: 'paragraph',
      text: 'That difference decides what happens when you change a ConfigMap. The kubelet notices the change and rewrites the files of a mounted volume after a delay (its sync period plus a cache delay, usually a minute or two in total). Environment variables belong to a process that is already running and are never rewritten, and a `subPath` mount is not updated either. Kubernetes restarts nothing for you: an application that reads a mounted file once at startup still has the old value in memory. For a Deployment the usual way to pick up a change is `kubectl rollout restart deployment/<name>`, which replaces the Pods one after another.',
    },
    {
      kind: 'paragraph',
      text: 'A Secret has the same shape and is consumed in the same three ways (`secretKeyRef`, `secretRef`, a `secret` volume). Two things differ. Its values under `data` must be base64-encoded in the manifest, and it has a `type` that tells consumers which keys to expect. The convenience field `stringData` accepts plain text, which the API server encodes into `data` for you; if a key appears in both, `stringData` wins. Whatever the form in the manifest, the container always receives the decoded value.',
    },
    {
      kind: 'list',
      items: [
        '`Opaque`: the default type, arbitrary keys. Created by `kubectl create secret generic`.',
        '`kubernetes.io/tls`: a certificate and its private key under the fixed keys `tls.crt` and `tls.key`. Created by `kubectl create secret tls --cert=... --key=...`.',
        '`kubernetes.io/dockerconfigjson`: registry credentials under the key `.dockerconfigjson`. Created by `kubectl create secret docker-registry`, and used through `imagePullSecrets`.',
        '`kubernetes.io/service-account-token`: a long-lived token for a ServiceAccount. A legacy mechanism; Pods normally get short-lived tokens that Kubernetes mounts and rotates by itself.',
      ],
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Base64 is an encoding, not encryption: `base64 --decode` turns it back without any key. By default Secrets are stored unencrypted in etcd, and anyone whose RBAC permissions allow reading Secrets in a namespace, or creating Pods there, can obtain their values.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Run the commands of this lesson on a cluster of your own: kind, minikube or any disposable cluster will do. Create a ConfigMap, mount it and also read it as a variable in a `busybox` Pod, change it, and watch which of the two follows. Reading about the delay is not a substitute for waiting through it once.',
    },
  ],
  concepts: [
    {
      term: 'ConfigMap',
      text: 'A namespaced object that holds non-confidential configuration as key-value pairs in `data` (text) and `binaryData` (base64-encoded bytes). It exists independently of any Pod, so the same image can run with different ConfigMaps, and several Pods can share one. `kubectl describe configmap <name>` and `kubectl get configmap <name> -o yaml` show its content.',
    },
    {
      term: 'Creating from literals, files and env files',
      text: '`--from-literal=mode=fast` adds one key. `--from-file=redis.conf` adds one key called `redis.conf` holding the entire file, which is exactly what you want for a volume. `--from-env-file=app.env` reads the file line by line: each `KEY=value` line becomes a key, lines starting with `#` and blank lines are skipped, and quotation marks are not interpreted (they become part of the value). Add `--dry-run=client -o yaml` to print the manifest instead of creating the object.',
    },
    {
      term: 'Environment variables: `configMapKeyRef` and `envFrom`',
      text: 'With `valueFrom.configMapKeyRef` you choose the variable name and point at one key. With `envFrom` every key becomes a variable named after the key; keys that are not usable as variable names are skipped and reported in an event. When a name is defined both by `envFrom` and by `env`, the entry in `env` is used. Variables are fixed for the life of the container.',
    },
    {
      term: 'Volumes, `items` and `subPath`',
      text: 'A `configMap` volume turns keys into files. Mounting it at a directory replaces what the image had in that directory, so mount it at a path of its own. `items` projects only the listed keys, each under the `path` you give. `subPath` on the volume mount places one key as one file inside an existing directory without covering the rest, at the price of never seeing later changes.',
    },
    {
      term: '`optional` and missing references',
      text: 'By default a reference is required. If the ConfigMap or Secret that an environment variable refers to does not exist, or lacks the named key, the kubelet cannot create the container and the Pod shows the status `CreateContainerConfigError`; it keeps retrying and recovers once the object exists. With `optional: true` on the reference, the container starts anyway: the variable is simply absent, and an optional volume is empty.',
    },
    {
      term: '`immutable: true`',
      text: 'Both ConfigMaps and Secrets can be marked immutable. After that the data cannot be changed and the mark cannot be removed; to change anything you delete the object and create it again, usually under a new name that the workload then refers to. It protects against accidental edits, and because nothing can change, the kubelet stops watching the object, which helps clusters with very many of them.',
    },
    {
      term: 'Secret volumes',
      text: 'A `secret` volume shows each key as a file with the decoded value. The kubelet keeps the data in a tmpfs, a memory-backed file system, so it is not written to the disk of the node, and deletes its copy when the Pod goes away. Files get the mode 0644 unless `defaultMode` (or a `mode` per item) says otherwise; 0400 makes them readable by the owner only. A Secret is sent only to nodes that run a Pod which uses it.',
    },
    {
      term: '`imagePullSecrets`',
      text: 'The kubelet pulls an image before any container exists, so registry credentials cannot come from a variable or a mounted file. The Pod spec lists them in `imagePullSecrets`, by the name of a Secret of type `kubernetes.io/dockerconfigjson` in the same namespace. A ServiceAccount can carry the same list, and Pods that use the ServiceAccount inherit it.',
    },
    {
      term: 'What protects a Secret',
      text: 'Three separate measures. Encryption at rest, configured on the API server by an administrator, makes etcd and its backups unreadable without the key. RBAC decides who may `get`, `list` or `watch` Secrets through the API. And since a Pod may consume any Secret of its namespace, the permission to create Pods (or Deployments) in a namespace must be treated as access to its Secrets. Kubernetes itself adds only modest care: tmpfs on the node, and delivery only where needed.',
    },
  ],
  examples: [
    {
      title: 'A ConfigMap from a file, consumed both ways',
      goal: 'Give a web server its configuration file as a mounted file and its log level as an environment variable.',
      code: yaml(`# kubectl create configmap site-settings --from-file=site.conf --from-literal=log-level=warn
apiVersion: v1
kind: Pod
metadata:
  name: site
spec:
  containers:
    - name: web
      image: nginx:1.29
      env:
        - name: LOG_LEVEL
          valueFrom:
            configMapKeyRef:
              name: site-settings
              key: log-level
      volumeMounts:
        - name: settings
          mountPath: /etc/site
          readOnly: true
  volumes:
    - name: settings
      configMap:
        name: site-settings
        items:
          - key: site.conf
            path: site.conf`),
      steps: [
        'The command in the comment creates a ConfigMap with two keys: `site.conf`, holding the whole file, and `log-level`, holding `warn`.',
        'The container reads `LOG_LEVEL=warn` from its environment. The variable name is chosen here; the key is `log-level`.',
        'The volume lists one item, so `/etc/site` contains only `site.conf`. Without `items` it would also contain a file named `log-level`.',
        'Edit the ConfigMap later and `/etc/site/site.conf` changes within a minute or two, while `LOG_LEVEL` keeps its value until the Pod is replaced.',
      ],
    },
    {
      title: 'A Secret written with `stringData`',
      goal: 'Create database credentials without encoding them by hand, and see what is stored.',
      code: text(`$ cat warehouse-db.yaml
apiVersion: v1
kind: Secret
metadata:
  name: warehouse-db
type: Opaque
stringData:
  username: stock
  password: correct-horse

$ kubectl apply -f warehouse-db.yaml
secret/warehouse-db created

$ kubectl get secret warehouse-db -o jsonpath='{.data.username}'
c3RvY2s=

$ kubectl get secret warehouse-db -o jsonpath='{.data.username}' | base64 --decode
stock`),
      steps: [
        'The manifest uses `stringData`, so the values are written as plain text.',
        'The stored object has them under `data`, base64-encoded: `c3RvY2s=` is the encoding of `stock`.',
        'Decoding needs no key. Whoever may read the Secret object may read the password.',
        'Keep such a manifest out of version control, or create the Secret with `kubectl create secret generic warehouse-db --from-literal=...` and never write the file at all.',
      ],
    },
    {
      title: 'Reading a failed start',
      goal: 'Find out why a Pod does not start although its image is fine.',
      code: text(`$ kubectl get pod stock-sync-0
NAME           READY   STATUS                       RESTARTS   AGE
stock-sync-0   0/1     CreateContainerConfigError   0          70s

$ kubectl describe pod stock-sync-0      # Events, abridged
  Normal   Scheduled  70s               default-scheduler  Successfully assigned inventory/stock-sync-0 to worker-1
  Warning  Failed     5s (x7 over 68s)  kubelet            Error: secret "warehouse-db" not found

$ kubectl get secret warehouse-db -n inventory
# fails: no Secret with that name in the namespace inventory`),
      steps: [
        'The Pod was scheduled, so placement is not the problem, and the restart count is 0: no container ever ran.',
        'The status says the kubelet could not put the container configuration together, and the event names the missing object.',
        'The Secret was created in another namespace. A Pod can only refer to Secrets and ConfigMaps of its own namespace.',
        'Create the Secret in `inventory`. The kubelet retries on its own, and the container starts without any change to the Pod.',
      ],
    },
    {
      title: 'Pulling from a private registry',
      goal: 'Let the kubelet authenticate to a registry when it pulls the image of a Pod.',
      code: yaml(`# kubectl create secret docker-registry depot-pull \\
#   --docker-server=depot.example.com --docker-username=puller --docker-password=<password>
apiVersion: v1
kind: Pod
metadata:
  name: stock-api
spec:
  imagePullSecrets:
    - name: depot-pull
  containers:
    - name: api
      image: depot.example.com/inventory/stock-api:2.0`),
      steps: [
        'The command creates a Secret of type `kubernetes.io/dockerconfigjson` with the single key `.dockerconfigjson`.',
        '`imagePullSecrets` sits at Pod level, next to `containers`, because pulling happens before a container exists.',
        'The Secret must be in the namespace of the Pod. Otherwise the pull is attempted without credentials and the Pod ends in `ImagePullBackOff`.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting a changed ConfigMap to reach running containers',
      text: 'Editing a ConfigMap changes an object in the API and nothing else. Variables stay as they were, `subPath` files stay as they were, and even refreshed volume files help only if the application reads them again. Decide per workload: restart it with `kubectl rollout restart`, or mount a directory and make the application reload.',
    },
    {
      title: 'Treating base64 as protection',
      text: 'A value under `data` looks scrambled, which tempts people to commit Secret manifests to a repository or paste them into a chat. It is the plain value in another alphabet. Real protection is encryption at rest for etcd, tight RBAC on Secrets and on Pod creation, and keeping manifests with real values out of version control.',
    },
    {
      title: 'Mounting a volume over a directory the image needs',
      text: 'A ConfigMap mounted at `/etc/nginx` leaves only the keys of the ConfigMap visible there; the files that came with the image are covered. Mount at a new directory and point the application at it, or use `subPath` for a single file if you can live without updates.',
    },
    {
      title: 'Unquoted numbers and booleans in `data`',
      text: 'Values in `data` are strings. YAML reads `retries: 3` as a number and `debug: true` as a boolean, and the object is then not what the API expects. Write `retries: "3"` and `debug: "true"`. `kubectl create configmap --from-literal` avoids the question, since it always produces strings.',
    },
    {
      title: 'Looking for the object in the wrong namespace',
      text: 'References by name have no namespace part. A ConfigMap in `shared` cannot be used by a Pod in `shop`, however the name is written, and the same holds for Secrets and for `imagePullSecrets`. Each namespace needs its own copy.',
    },
  ],
  docs: [
    doc('ConfigMaps', 'https://kubernetes.io/docs/concepts/configuration/configmap/'),
    doc('Secrets', 'https://kubernetes.io/docs/concepts/configuration/secret/'),
    doc(
      'Configure a Pod to use a ConfigMap',
      'https://kubernetes.io/docs/tasks/configure-pod-container/configure-pod-configmap/',
    ),
    doc(
      'Managing Secrets using kubectl',
      'https://kubernetes.io/docs/tasks/configmap-secret/managing-secret-using-kubectl/',
    ),
    doc(
      'Distribute credentials securely using Secrets',
      'https://kubernetes.io/docs/tasks/inject-data-application/distribute-credentials-secure/',
    ),
    doc(
      'Encrypting confidential data at rest',
      'https://kubernetes.io/docs/tasks/administer-cluster/encrypt-data/',
    ),
  ],
};

const resourcesLesson: LessonSource = {
  skillId: 'k8s-resources-scheduling',
  version: 1,
  versions: VERSIONS,
  summary:
    'How requests and limits reserve and cap CPU and memory, how the scheduler chooses a node and how you steer it, and how a HorizontalPodAutoscaler changes the number of replicas.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'With `docker run` on one machine, a container takes whatever CPU and memory the machine has. A cluster has many machines and many tenants, so Kubernetes needs two numbers per container and resource. A request is what the container is promised: the scheduler reserves it on a node. A limit is the most the container may use: the kubelet and the kernel enforce it while the container runs. Both are written under `resources` of a container, for `cpu` and for `memory`.',
    },
    {
      kind: 'paragraph',
      text: 'CPU is counted in cores: `1` is one core, `500m` is half a core (m for millicpu, a thousandth). Memory is counted in bytes with suffixes: `Mi` and `Gi` are the binary units (mebibytes, gibibytes), `M` and `G` the decimal ones. Mind the case: `128m` of memory is a fraction of a byte, not 128 megabytes. The two resources behave differently at the limit. CPU can be withheld, so a container at its CPU limit is throttled: it runs slower and is never killed for it. Memory cannot be taken back, so a container that goes over its memory limit is killed by the kernel. You see that as `OOMKilled` with exit code 137 in `kubectl describe pod`, and the kubelet restarts the container.',
    },
    {
      kind: 'paragraph',
      text: 'From requests and limits Kubernetes derives a quality-of-service class for each Pod. `Guaranteed`: every container has CPU and memory requests equal to its limits. `BestEffort`: no container has any CPU or memory request or limit. `Burstable`: everything in between. The class matters when a node runs out of memory or disk: the kubelet evicts Pods that use more than they requested first, so BestEffort Pods, which requested nothing, are the first to go and Guaranteed Pods the last.',
    },
    {
      kind: 'paragraph',
      text: 'Scheduling is the act of choosing a node for a new Pod. The scheduler works in two steps. Filtering removes every node that cannot run the Pod: not enough unreserved CPU or memory for its requests, a label the Pod requires is missing, a taint the Pod does not tolerate. Scoring ranks the nodes that remain, and the Pod is bound to the best one. If filtering leaves no node, the Pod stays `Pending` and the scheduler records a `FailedScheduling` event that counts the nodes by reason, for example three nodes of which one is tainted and two lack memory. It retries whenever the cluster changes.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  pod([New Pod without a node]) --> filter{"Filter: which nodes can run it?"}
  filter -->|no node| pending["Pod stays Pending with a FailedScheduling event"]
  filter -->|one or more nodes| score["Score the remaining nodes"]
  score --> bind["Bind the Pod to the best node"]
  bind --> kubelet["The kubelet on that node starts the containers"]
  pending -->|"cluster changes, or lower-priority Pods are preempted"| filter`,
      caption:
        'The scheduler takes a new Pod that has no node and filters the nodes down to those that can run it. If none remains, the Pod stays Pending with a FailedScheduling event and is tried again when the cluster changes or after lower-priority Pods are preempted. Otherwise the remaining nodes are scored, the Pod is bound to the best one, and the kubelet there starts the containers.',
    },
    {
      kind: 'paragraph',
      text: 'An important detail: the scheduler adds up requests, not measured usage. A node whose Pods have requested 90% of its allocatable CPU is full for scheduling purposes even if `kubectl top nodes` shows it idle. The reverse also holds: limits may add up to more than the node has.',
    },
    {
      kind: 'list',
      items: [
        '`nodeName`: names the node directly and bypasses the scheduler altogether. For special cases only.',
        '`nodeSelector`: a map of labels that the node must carry. The simplest hard requirement.',
        'Node affinity: the same idea with operators (`In`, `NotIn`, `Exists`, `DoesNotExist`, `Gt`, `Lt`), as a required rule or as a weighted preference.',
        'Pod affinity and anti-affinity: place a Pod in the same topology domain as certain other Pods, or away from them.',
        'Taints and tolerations: a taint on a node repels Pods; a toleration on a Pod permits it to ignore a matching taint.',
        'Topology spread constraints: keep the Pods of a workload evenly distributed over zones or nodes.',
        'Priority: a PriorityClass gives Pods a rank; the scheduler may evict lower-ranked Pods to place a higher-ranked one (preemption).',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Autoscaling closes the loop. A HorizontalPodAutoscaler (HPA, API version `autoscaling/v2`) watches a metric, usually average CPU utilization, and changes the replica count of a Deployment or StatefulSet between `minReplicas` and `maxReplicas`. Utilization means usage as a percentage of the request, so the containers must have CPU requests, and the usage figures come from the metrics-server add-on, which is not installed by default. The controller computes the desired count as the current count times the current value divided by the target, rounded up. A VerticalPodAutoscaler instead adjusts the requests of Pods; it is a separate add-on with its own custom resource, not part of core Kubernetes.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Practice on a cluster of your own (kind and minikube can both create several nodes). Give a Pod a memory limit that is too small and watch it get killed, request more CPU than any node has and read the event, taint a node and see who stays. None of this can be learned from text alone.',
    },
  ],
  concepts: [
    {
      term: 'Requests and limits',
      text: 'The request is a reservation used for placement and as a guaranteed minimum. The limit is a ceiling enforced at run time. A container may use more than its request, up to its limit, when the node has spare capacity. If you set only a limit, the request defaults to the same value. If you set only a request, the container has no ceiling for that resource unless a LimitRange supplies one.',
    },
    {
      term: 'QoS classes and eviction',
      text: "`kubectl get pod <name> -o jsonpath='{.status.qosClass}'` shows the class. It is a property of the whole Pod: one container without resources is enough to make an otherwise exact Pod `Burstable`. Under node pressure the kubelet ranks Pods by whether usage exceeds requests, then by priority, then by how far usage is above the request.",
    },
    {
      term: 'LimitRange',
      text: 'A namespaced policy applied when a Pod is admitted. Per container it can supply a default limit (`default`), a default request (`defaultRequest`), and bounds (`min`, `max`). A Pod outside the bounds is refused with a 403 Forbidden error. It never touches Pods that already exist, and it never rewrites values a manifest states explicitly.',
    },
    {
      term: 'ResourceQuota',
      text: 'A namespaced budget for the sum over all Pods: `requests.cpu`, `requests.memory`, `limits.cpu`, `limits.memory`, and counts such as `pods`. A Pod that would push a total over its hard value is refused at creation. Once a quota covers a compute resource, every new Pod must state that value, or it is refused too; a LimitRange with defaults in the same namespace takes care of manifests that leave it out. `kubectl describe quota` shows used against hard.',
    },
    {
      term: 'Node selectors and node affinity',
      text: '`nodeSelector` lists labels that must all match. Node affinity has two forms with long names: `requiredDuringSchedulingIgnoredDuringExecution` is a hard filter, `preferredDuringSchedulingIgnoredDuringExecution` a preference with a `weight` from 1 to 100. Inside `nodeSelectorTerms`, the terms are alternatives and the expressions within a term must all hold. The second half of both names says that a Pod already running is not moved when node labels change later.',
    },
    {
      term: 'Taints and tolerations',
      text: 'A taint is `key=value:effect` on a node. `NoSchedule` keeps new Pods away, `PreferNoSchedule` asks the scheduler to avoid the node if it can, and `NoExecute` also evicts Pods that already run there. A toleration matches by key, effect and (with `operator: Equal`) value; `operator: Exists` matches any value. With `tolerationSeconds`, a Pod survives a `NoExecute` taint for that long. kubeadm taints control plane nodes with `node-role.kubernetes.io/control-plane:NoSchedule`, which is why ordinary Pods do not land there. A toleration permits; it does not attract.',
    },
    {
      term: 'Pod anti-affinity and topology spread',
      text: 'Both spread replicas, with different strictness. Required pod anti-affinity with `topologyKey: kubernetes.io/hostname` allows at most one matching Pod per node, so extra replicas wait when nodes run out. A topology spread constraint sets `maxSkew`, the largest allowed difference in matching Pods between any two domains of `topologyKey`, and `whenUnsatisfiable` chooses between `DoNotSchedule` and `ScheduleAnyway`.',
    },
    {
      term: 'PriorityClass and preemption',
      text: 'A PriorityClass (`scheduling.k8s.io/v1`) maps a name to an integer `value`; Pods refer to it with `priorityClassName`, and Pods without one have priority zero unless a class is marked `globalDefault`. A pending Pod with higher priority can cause lower-priority Pods to be evicted from a node to make room. `preemptionPolicy: Never` keeps the place in the queue without evicting anyone.',
    },
    {
      term: 'HorizontalPodAutoscaler',
      text: 'Created from a manifest or with `kubectl autoscale deployment <name> --min=2 --max=6 --cpu=75%` (older kubectl versions used `--cpu-percent`). The controller evaluates every 15 seconds, ignores deviations of up to 10% from the target, scales up promptly, and scales down only after the lower value has held for a stabilization window of five minutes. `kubectl get hpa` shows current against target.',
    },
    {
      term: 'Vertical scaling and in-place resize',
      text: 'A VerticalPodAutoscaler (group `autoscaling.k8s.io`, installed separately) recommends or applies better requests. Independent of it, the CPU and memory of a running container can be changed without recreating the Pod: `kubectl patch pod <name> --subresource resize --patch ...`. By default the container is not restarted for such a change; `resizePolicy` can demand a restart per resource.',
    },
  ],
  examples: [
    {
      title: 'Reading requests, limits and the QoS class',
      goal: 'Predict how a Pod is placed, capped and classified from its manifest.',
      code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: tile-server
spec:
  containers:
    - name: tiles
      image: registry.example.com/maps/tiles:1.9
      resources:
        requests:
          cpu: 300m
          memory: 200Mi
        limits:
          cpu: "1"
          memory: 400Mi`),
      steps: [
        'The scheduler looks for a node with 300m of CPU and 200Mi of memory not yet requested by other Pods.',
        'At run time the container may use up to one core; beyond that it is throttled.',
        'If it uses more than 400Mi of memory, the kernel kills it, and `kubectl describe pod` shows the last state `OOMKilled` with exit code 137.',
        'Requests and limits differ, so the Pod is `Burstable`. Setting both to the same values would make it `Guaranteed`.',
      ],
    },
    {
      title: 'A Pod that stays Pending',
      goal: 'Work from a scheduling event to the cause.',
      code: text(`$ kubectl get pod geocoder-0
NAME         READY   STATUS    RESTARTS   AGE
geocoder-0   0/1     Pending   0          3m

$ kubectl describe pod geocoder-0        # Events, abridged; wording varies by version
  Warning  FailedScheduling  3m  default-scheduler  0/4 nodes are available:
    1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: },
    3 node(s) didn't match Pod's node affinity/selector.

$ kubectl get pod geocoder-0 -o jsonpath='{.spec.nodeSelector}'
{"storage":"nvme"}

$ kubectl get nodes -l storage=nvme
No resources found`),
      steps: [
        'The message accounts for all four nodes: the control plane node is tainted, and the three workers fail the node selector.',
        'The Pod demands the label `storage=nvme`, and the last command shows that no node has it.',
        'Resources are not the issue here, so changing requests would not help.',
        'Label a suitable node with `kubectl label nodes worker-2 storage=nvme`. The scheduler retries and places the Pod; nothing has to be recreated.',
      ],
    },
    {
      title: 'Reserving nodes with a taint and a label',
      goal: 'Keep ordinary Pods off two nodes and make one workload run only there.',
      code: yaml(`# kubectl taint nodes maps-1 maps-2 workload=maps:NoSchedule
# kubectl label nodes maps-1 maps-2 workload=maps
apiVersion: apps/v1
kind: Deployment
metadata:
  name: tile-render
spec:
  replicas: 2
  selector:
    matchLabels:
      app: tile-render
  template:
    metadata:
      labels:
        app: tile-render
    spec:
      nodeSelector:
        workload: maps
      tolerations:
        - key: workload
          operator: Equal
          value: maps
          effect: NoSchedule
      containers:
        - name: render
          image: registry.example.com/maps/render:3.3`),
      steps: [
        'The taint keeps every Pod without a matching toleration off the two nodes; Pods already running there are not disturbed by `NoSchedule`.',
        'The toleration lets these Pods ignore the taint. By itself it would still allow them on any other node.',
        'The node selector is what confines them to the two labeled nodes. Taint plus label, toleration plus selector: both halves are needed.',
        'Remove the taint again with a trailing minus: `kubectl taint nodes maps-1 workload=maps:NoSchedule-`.',
      ],
    },
    {
      title: 'Autoscaling on CPU',
      goal: 'Create an autoscaler and work out what it will do.',
      code: text(`$ kubectl autoscale deployment tile-server --min=3 --max=12 --cpu=50%
horizontalpodautoscaler.autoscaling/tile-server autoscaled

$ kubectl get hpa tile-server
NAME          REFERENCE                TARGETS        MINPODS   MAXPODS   REPLICAS   AGE
tile-server   Deployment/tile-server   cpu: 80%/50%   3         12        5          6m`),
      steps: [
        'Each Pod requests 300m of CPU, so 80% utilization means the Pods use 240m on average.',
        'Desired replicas: 5 times 80 divided by 50 is 8, already a whole number, and within 3 to 12.',
        'The ratio 1.6 is far outside the 10% tolerance, so the controller scales the Deployment to 8.',
        'Had the containers no CPU request, or were metrics-server missing, the target column would show no current value and nothing would be scaled.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Judging free capacity by `kubectl top`',
      text: 'Usage and reservation are different things. A node can be nearly idle and still refuse a Pod because the requests of its Pods already add up to its allocatable capacity. Look at the Allocated resources section of `kubectl describe node`, and size requests close to real needs so that capacity is not locked away.',
    },
    {
      title: 'Expecting a CPU limit to kill, or a memory limit to slow down',
      text: 'It is the other way around. Too little CPU shows as latency with a restart count of zero. Too little memory shows as restarts with `OOMKilled`. Raising the wrong limit fixes nothing.',
    },
    {
      title: 'Using a toleration to send Pods to a node',
      text: 'A toleration only removes an obstacle. Pods that tolerate the taint of a GPU pool are still free to run on every untainted node. To direct Pods, add a node selector or required node affinity; to keep others out, add the taint.',
    },
    {
      title: 'Hard spreading rules with too few domains',
      text: 'Required anti-affinity per node, or a spread constraint with `DoNotSchedule`, leaves replicas `Pending` as soon as there are more replicas than usable nodes or a zone is full. Prefer the soft forms unless one Pod per node is truly a requirement, and remember that tainted nodes do not count as places to put a Pod.',
    },
    {
      title: 'An autoscaler with nothing to measure',
      text: 'An HPA on CPU utilization does nothing if the containers have no CPU request, because a percentage of nothing is undefined, and nothing if metrics-server is not installed. Check `kubectl describe hpa` for its conditions and events when the replica count never moves.',
    },
  ],
  docs: [
    doc(
      'Resource management for Pods and containers',
      'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/',
    ),
    doc(
      'Pod Quality of Service classes',
      'https://kubernetes.io/docs/concepts/workloads/pods/pod-qos/',
    ),
    doc('Limit ranges', 'https://kubernetes.io/docs/concepts/policy/limit-range/'),
    doc('Resource quotas', 'https://kubernetes.io/docs/concepts/policy/resource-quotas/'),
    doc(
      'Assigning Pods to nodes',
      'https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/',
    ),
    doc(
      'Taints and tolerations',
      'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/',
    ),
    doc(
      'Pod topology spread constraints',
      'https://kubernetes.io/docs/concepts/scheduling-eviction/topology-spread-constraints/',
    ),
    doc(
      'Pod priority and preemption',
      'https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/',
    ),
    doc(
      'Horizontal Pod autoscaling',
      'https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/',
    ),
    doc(
      'Vertical Pod autoscaling',
      'https://kubernetes.io/docs/concepts/workloads/autoscaling/vertical-pod-autoscale/',
    ),
    doc(
      'Resize CPU and memory resources assigned to containers',
      'https://kubernetes.io/docs/tasks/configure-pod-container/resize-container-resources/',
    ),
  ],
};

const observabilityLesson: LessonSource = {
  skillId: 'k8s-observability',
  version: 1,
  versions: VERSIONS,
  summary:
    'How probes tell Kubernetes whether a container has started, is alive and can take traffic, and how to find out what is wrong with a Pod from its status, events and logs, with kubectl exec, debug and port-forward, including manifests that use a removed API version.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Kubernetes restarts a container when its main process exits. That covers crashes, but not a process that is still running and no longer does its job: a deadlocked server, or one that needs a minute before it can answer. Kubernetes cannot know this unless the application tells it. Probes are the way to ask: checks that the kubelet performs on a container again and again, with a consequence attached to failure.',
    },
    {
      kind: 'list',
      items: [
        'Liveness probe: is the process still working? After enough consecutive failures the kubelet kills the container and starts it again.',
        'Readiness probe: can the container take requests right now? While it fails, the Pod is taken out of the endpoints of its Services; the container keeps running and is not restarted.',
        'Startup probe: has the application finished starting? Until it succeeds once, the other two probes are not run. If it never succeeds within its budget, the container is restarted.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  start([Container started]) --> startup{"Startup probe succeeded?"}
  startup -->|"not within failureThreshold attempts"| restart["The kubelet restarts the container"]
  startup -->|"yes, or no startup probe"| both["Liveness and readiness probes run periodically"]
  both --> live{"Liveness probe failing?"}
  live -->|yes| restart
  both --> ready{"Readiness probe failing?"}
  ready -->|yes| removed["Pod removed from Service endpoints, container keeps running"]
  ready -->|no| traffic["Pod receives traffic"]`,
      caption:
        'After a container starts, the startup probe (if there is one) must succeed before anything else is checked; if it does not succeed within its allowed attempts, the kubelet restarts the container. Afterwards the liveness and readiness probes run periodically. A failing liveness probe leads to a restart. A failing readiness probe removes the Pod from Service endpoints while the container keeps running, and a passing one lets the Pod receive traffic.',
    },
    {
      kind: 'paragraph',
      text: 'Every probe has one handler. `httpGet` sends a request and passes on a status from 200 to 399. `tcpSocket` passes if the port accepts a connection. `exec` runs a command inside the container and passes on exit code 0. `grpc` calls the standard gRPC health service. Five numbers set the rhythm, each with a default: `initialDelaySeconds` (0) is the wait before the first attempt, `periodSeconds` (10) the interval, `timeoutSeconds` (1) the time one attempt may take, `failureThreshold` (3) the consecutive failures that count as failed, and `successThreshold` (1) the consecutive successes that count as recovered. So a liveness probe with default numbers restarts a hung container roughly half a minute after it stops answering, and a startup probe gives an application `failureThreshold` times `periodSeconds` to come up.',
    },
    {
      kind: 'paragraph',
      text: 'When something is wrong, work from the outside in. `kubectl get pods` gives a status per Pod. `kubectl describe pod` adds the state of each container (with the reason and exit code of its last termination) and, at the bottom, the events that the scheduler and the kubelet recorded. `kubectl logs` shows what the application itself printed. The status tells you which of these has the answer.',
    },
    {
      kind: 'list',
      items: [
        '`Pending`: no node yet. The scheduler says why in a `FailedScheduling` event. No logs exist.',
        '`ErrImagePull` and `ImagePullBackOff`: the image could not be pulled (wrong name or tag, missing credentials); the kubelet retries with growing pauses. The events name the image and the error. No logs exist.',
        '`CreateContainerConfigError`: a ConfigMap or Secret that the container refers to is missing. The event names it. No logs exist.',
        '`CrashLoopBackOff`: the container starts and exits repeatedly, and the kubelet waits longer before each restart (10 seconds, doubling, up to five minutes). Read the last state in `kubectl describe pod` and the logs of the previous run.',
        '`Running` with `READY 0/1`: the container runs but its readiness probe fails. Events show the probe failures; logs usually show why.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Exit codes narrow it down further. Code 0 means the process ended normally, which is still a problem for a container that is supposed to run forever. Code 1 (or another small number) is an error the application reported; the logs have the details. Code 137 is 128 plus 9: the process was killed with the KILL signal, and with the reason `OOMKilled` that means it exceeded its memory limit. Code 143 is 128 plus 15, the TERM signal of a normal shutdown request.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Break things on purpose on a cluster of your own (kind or minikube): misspell an image tag, refer to a Secret that does not exist, point a liveness probe at a wrong port. Then run the commands of this lesson and read what each one shows. Recognizing these pictures quickly comes only from having produced them yourself.',
    },
  ],
  concepts: [
    {
      term: 'Liveness, readiness and startup probes',
      text: 'Three questions with three consequences: restart, removal from traffic, and holding the other probes back. A container without a probe is treated as passing. Use readiness for anything temporary (warming up, an unreachable dependency), liveness only for states that a restart really repairs, and a startup probe for slow starters instead of a long `initialDelaySeconds`. `successThreshold` above 1 is allowed for readiness probes only.',
      code: yaml(`startupProbe:
  httpGet:
    path: /started
    port: 9000
  periodSeconds: 3
  failureThreshold: 40
livenessProbe:
  httpGet:
    path: /alive
    port: 9000
readinessProbe:
  httpGet:
    path: /can-serve
    port: 9000
  periodSeconds: 5`),
    },
    {
      term: 'Container logs',
      text: 'The runtime captures what a container writes to standard output and standard error; nothing else is a log as far as Kubernetes is concerned. `kubectl logs <pod>` prints it. Useful options: `-c <container>` in a Pod with several containers, `--all-containers`, `--previous` (`-p`) for the run before the last restart, `-f` to follow, `--tail=<n>` and `--since=<duration>` to limit, and `-l <selector>` to read several Pods at once. Logs live on the node and disappear with the Pod.',
    },
    {
      term: 'Events',
      text: 'Short records that components write about an object: scheduled, pulling, started, unhealthy, killing, back-off. `kubectl describe` shows those of one object; `kubectl events` (or `kubectl get events`) lists those of a namespace, and `kubectl events --for pod/<name>` filters. Events are kept only for a limited time, so look soon after the problem.',
    },
    {
      term: '`kubectl top` and metrics-server',
      text: '`kubectl top pods` and `kubectl top nodes` show current CPU and memory use; `--containers` splits a Pod by container, and `--sort-by=memory` orders the list. The figures come from the Metrics API, which is served by the metrics-server add-on. Without it the command reports that the Metrics API is not available.',
    },
    {
      term: '`kubectl exec` and `kubectl port-forward`',
      text: '`kubectl exec <pod> -c <container> -- <command>` runs a command in a running container; with `-it` it is interactive. It needs the program to exist in the image. `kubectl port-forward <pod> <local>:<remote>` listens on your machine (on `localhost` unless `--address` is given) and tunnels to a port of the Pod for as long as the command runs, which lets you call an application that has no Service.',
    },
    {
      term: '`kubectl debug`',
      text: 'Three tools in one. `kubectl debug -it <pod> --image=busybox --target=<container>` adds an ephemeral container to a running Pod: a temporary container with its own image that shares the Pod and, through `--target`, sees the processes of the named container. With `--copy-to=<name>` it creates a modified copy of the Pod instead, for example with another command or image, which helps when the original crashes at once. With `node/<name>` it starts a Pod on that node with the node file system at `/host`.',
    },
    {
      term: 'API versions, deprecation and removal',
      text: 'Every manifest names an API version. Stable (GA) versions such as `apps/v1` may be deprecated but are not removed within Kubernetes 1.x. Beta versions are replaced over time: after deprecation they keep working for a few releases, with a warning on every request, and then stop being served. A manifest that still names such a version fails with `no matches for kind`. `kubectl api-resources`, `kubectl api-versions` and `kubectl explain <kind>` show what the cluster serves; `kubectl convert`, a separately installed plugin, rewrites old manifests.',
    },
  ],
  examples: [
    {
      title: 'How long until a hung container is restarted?',
      goal: 'Work out the timing of a liveness probe from its fields.',
      code: yaml(`livenessProbe:
  exec:
    command: ["pg_isready", "-q"]
  initialDelaySeconds: 20
  periodSeconds: 15
  timeoutSeconds: 5
  failureThreshold: 4`),
      steps: [
        'The first attempt happens 20 seconds after the container started; from then on, every 15 seconds.',
        'An attempt fails if the command exits with a code other than 0, or takes longer than 5 seconds.',
        'Four failures in a row are needed. If the database hangs just after a good check, the failures come 15, 30, 45 and 60 seconds later.',
        'So the restart is triggered about a minute after the last success. One slow answer in between resets nothing by itself: only a success resets the count.',
      ],
    },
    {
      title: 'From CrashLoopBackOff to the cause',
      goal: 'Use status, last state and previous logs together.',
      code: text(`$ kubectl get pod mapper-7f6b5c4d9-2xk8r
NAME                     READY   STATUS             RESTARTS      AGE
mapper-7f6b5c4d9-2xk8r   0/1     CrashLoopBackOff   4 (25s ago)   3m

$ kubectl describe pod mapper-7f6b5c4d9-2xk8r     # abridged
    Last State:     Terminated
      Reason:       Error
      Exit Code:    1
  Warning  BackOff  20s (x9 over 2m)  kubelet  Back-off restarting failed container mapper in pod mapper-7f6b5c4d9-2xk8r

$ kubectl logs mapper-7f6b5c4d9-2xk8r --previous
loading tiles from /data/tiles
fatal: open /data/tiles/index.json: no such file or directory`),
      steps: [
        'The status says the container keeps exiting; it does not say why.',
        'The last state shows an ordinary application error (exit code 1), not a kill by the kernel, so memory is not the suspect.',
        '`--previous` prints the output of the run that just ended: a file is missing under `/data/tiles`.',
        'The cause is a volume or path problem in the Pod spec. Fix the workload; deleting the Pod alone would reproduce the same crash.',
      ],
    },
    {
      title: 'Looking inside an image without a shell',
      goal: 'Inspect a running container whose image has no debugging tools, without restarting it.',
      code: text(`$ kubectl exec -it geo-api-0 -- sh
# fails: no shell in the image

$ kubectl debug -it geo-api-0 --image=busybox:1.37 --target=geo-api
# a prompt opens in a new, temporary container of the same Pod
/ # ps
# lists the processes of the geo-api container as well
/ # wget -qO- http://localhost:9000/can-serve
# prints the response of the application`),
      steps: [
        '`kubectl exec` can only start programs that exist in the image, and this image has none besides the application.',
        '`kubectl debug` adds an ephemeral container with its own image. The Pod and its application container are not restarted.',
        'Containers of a Pod share the network, so `localhost` reaches the application. `--target` additionally shares the process view of that container.',
        'An ephemeral container cannot be removed and is not restarted; it goes away with the Pod.',
      ],
    },
    {
      title: 'A manifest from an old tutorial',
      goal: 'Recognize a removed API version and find the one to use.',
      code: text(`$ kubectl apply -f autoscaler.yaml
error: resource mapping not found for name: "tiles" namespace: "" from "autoscaler.yaml": no matches for kind "HorizontalPodAutoscaler" in version "autoscaling/v2beta2"
ensure CRDs are installed first

$ kubectl api-resources --api-group=autoscaling
NAME                       SHORTNAMES   APIVERSION       NAMESPACED   KIND
horizontalpodautoscalers   hpa          autoscaling/v2   true         HorizontalPodAutoscaler

$ kubectl explain hpa.spec.metrics
# describes the fields of the served version`),
      steps: [
        'The error is about the pair of kind and version: the cluster has no `HorizontalPodAutoscaler` in `autoscaling/v2beta2`.',
        '`kubectl api-resources` shows that the kind is served, as `autoscaling/v2`. The beta version was removed after its replacement became stable.',
        'Change `apiVersion` in the file and compare the fields with `kubectl explain`, since field names can differ between versions.',
        'For many files, the `kubectl convert` plugin does the rewriting: `kubectl convert -f autoscaler.yaml --output-version autoscaling/v2`.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Putting dependency checks into the liveness probe',
      text: 'If the liveness endpoint fails whenever a database or another service is down, an outage of that dependency restarts every replica over and over, and the application comes back slower than the dependency did. Checks of dependencies belong in the readiness probe, which only pauses traffic.',
    },
    {
      title: 'Reading `kubectl logs` for a Pod that never started',
      text: 'For `Pending`, `ImagePullBackOff` and `CreateContainerConfigError` there is no log, because no process has run. The explanation is in the events at the end of `kubectl describe pod`. Reach for logs when a container has run: `Running`, `CrashLoopBackOff`, `Error`, `Completed`.',
    },
    {
      title: 'Forgetting `--previous` after a restart',
      text: 'After a restart, plain `kubectl logs` shows the new run, which often contains only a few harmless startup lines. The lines that explain the crash are in the previous run.',
    },
    {
      title: 'Logging to a file inside the container',
      text: 'An application that writes to `/var/log/...` produces nothing for `kubectl logs`, and its log vanishes with the container. Log to standard output and standard error, or add a sidecar that prints the file.',
    },
    {
      title: 'Treating a deprecation warning as harmless',
      text: 'A warning that an API version is deprecated means the request still worked and will stop working in the release the warning names. Migrate manifests, charts and clients before upgrading the cluster, not after the first failed deployment.',
    },
  ],
  docs: [
    doc(
      'Liveness, readiness and startup probes',
      'https://kubernetes.io/docs/concepts/workloads/pods/probes/',
    ),
    doc(
      'Configure liveness, readiness and startup probes',
      'https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/',
    ),
    doc('Debug Pods', 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-pods/'),
    doc(
      'Debug running Pods',
      'https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/',
    ),
    doc(
      'Logging architecture',
      'https://kubernetes.io/docs/concepts/cluster-administration/logging/',
    ),
    doc(
      'Resource metrics pipeline',
      'https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/',
    ),
    doc(
      'Kubernetes deprecation policy',
      'https://kubernetes.io/docs/reference/using-api/deprecation-policy/',
    ),
    doc(
      'Deprecated API migration guide',
      'https://kubernetes.io/docs/reference/using-api/deprecation-guide/',
    ),
  ],
};

export const configLessons: readonly LessonSource[] = [
  configurationLesson,
  resourcesLesson,
  observabilityLesson,
];
