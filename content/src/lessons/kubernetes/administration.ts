import type { LessonSource } from '@pracstack/content-model';
import { doc, text, yaml } from '../helpers';

/*
 * Lessons for "Cluster administration and troubleshooting": the cluster
 * lifecycle with kubeadm, Helm, Kustomize and the extension points, and
 * troubleshooting. Commands and output are shown as text; nothing is run by
 * the build. Names and values differ from the question bank on purpose.
 */

const VERSIONS =
  'Kubernetes v1.37 (kubeadm, kubectl, etcdctl and etcdutl) and Helm 4, as of December 2026';

export const administrationLessons: readonly LessonSource[] = [
  {
    skillId: 'k8s-cluster-lifecycle',
    version: 1,
    versions: VERSIONS,
    summary:
      'How a cluster is built with kubeadm, made highly available, upgraded one minor version at a time, taken apart node by node for maintenance, and backed up, so that you can read each step and know what it leaves behind.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A Kubernetes cluster is a set of machines, called nodes. Control plane nodes run the API server, the scheduler, the controller manager and etcd, the database that holds every object. Worker nodes run your Pods. On every node runs the kubelet, the agent that starts containers through a container runtime. kubeadm is the official tool that turns prepared machines into such a cluster. It does not create machines and it does not install the runtime or the Pod network; it sets up certificates, configuration and the control plane, and it joins further nodes.',
      },
      {
        kind: 'paragraph',
        text: 'Preparing a machine comes first, and it is the same for every node. Install a container runtime such as containerd. The kubelet and the runtime must use the same cgroup driver, the mechanism that enforces resource limits: on a distribution with systemd, and always with cgroup v2, that is the `systemd` driver, which for containerd means `SystemdCgroup = true` in `/etc/containerd/config.toml`. Enable IPv4 forwarding with the sysctl `net.ipv4.ip_forward = 1`; whether more kernel modules or sysctls are needed depends on the network plugin you choose (older guides load `overlay` and `br_netfilter` for this reason). Deal with swap: by default the kubelet refuses to start when swap is on, so either switch it off (`swapoff -a` and remove it from `/etc/fstab`) or tell the kubelet to tolerate it with `failSwapOn: false`.',
      },
      {
        kind: 'list',
        items: [
          'Every node needs a unique hostname, MAC address and `product_uuid`, and full network connectivity to the others.',
          'Control plane ports: 6443 (API server, used by everything), 2379-2380 (etcd, used by the API server and etcd), 10250 (kubelet), 10259 (scheduler) and 10257 (controller manager).',
          'Worker ports: 10250 (kubelet, reached by the control plane), 10256 (kube-proxy) and 30000-32767 (NodePort Services).',
          'Packages: `kubelet`, `kubeadm` and `kubectl` come from pkgs.k8s.io, where each minor version has its own repository, and are put on hold so that an ordinary system update never changes them.',
        ],
      },
      {
        kind: 'paragraph',
        text: '`kubeadm init` on the first machine creates the cluster. It runs preflight checks, generates a certificate authority (CA) and certificates under `/etc/kubernetes/pki`, writes kubeconfig files to `/etc/kubernetes` (among them `admin.conf` for you and `kubelet.conf` for the kubelet), and writes static Pod manifests for etcd, the API server, the controller manager and the scheduler to `/etc/kubernetes/manifests`. A static Pod is a Pod that the kubelet runs straight from a file, which is how a control plane can start before any API exists. Finally kubeadm creates a bootstrap token, deploys CoreDNS and kube-proxy, and prints a `kubeadm join` command. Two flags matter early: `--pod-network-cidr` gives the address range for Pods when the network plugin wants one, and `--control-plane-endpoint` gives the stable name under which all nodes reach the control plane.',
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'After `kubeadm init` the node is `NotReady` and CoreDNS is `Pending`. That is expected: kubeadm installs no Pod network. Apply a CNI network add-on of your choice, and only then join the other nodes.',
      },
      {
        kind: 'paragraph',
        text: 'A worker joins with `kubeadm join <endpoint> --token <token> --discovery-token-ca-cert-hash sha256:<hash>`. The token authenticates the new node to the cluster and expires after 24 hours by default; the hash lets the new node verify that it is talking to the real control plane. When the printed command is gone or too old, `kubeadm token create --print-join-command` on a control plane node prints a fresh one.',
      },
      {
        kind: 'paragraph',
        text: 'One control plane node is a single point of failure. A highly available control plane has three or more of them behind a load balancer that forwards TCP 6443 to the healthy API servers; the address of that load balancer is the `--control-plane-endpoint`. In the stacked topology, the kubeadm default, each control plane node also runs an etcd member. In the external topology etcd runs on machines of its own, which doubles the machine count but separates the two failures. etcd accepts a change only when a majority of its members, the quorum, agrees: 3 members tolerate the loss of 1, 5 tolerate 2, and 4 still tolerate only 1, which is why member counts are odd.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TB
  W["Workers and kubectl"] --> LB["Load balancer :6443"]
  LB --> A1["cp-a: API server"]
  LB --> A2["cp-b: API server"]
  LB --> A3["cp-c: API server"]
  A1 --> E1["etcd member on cp-a"]
  A2 --> E2["etcd member on cp-b"]
  A3 --> E3["etcd member on cp-c"]
  E1 <--> E2
  E2 <--> E3
  E1 <--> E3`,
        caption:
          'A stacked highly available control plane: clients reach three API servers through one load balancer, each API server uses the etcd member on its own node, and the three etcd members replicate among themselves.',
      },
      {
        kind: 'paragraph',
        text: 'Upgrades follow the version skew policy. Components may differ only within limits: API servers in one cluster by at most one minor version, the controller manager and scheduler not newer than the API server, the kubelet not newer than the API server and at most three minor versions older, kubectl within one minor version either way. From this follows the order. Upgrade one minor version at a time, never skipping one. Control plane first: on the first control plane node upgrade the `kubeadm` package, run `kubeadm upgrade plan` and `kubeadm upgrade apply v1.37.x`; on the other control plane nodes run `kubeadm upgrade node`. On each node then drain it, upgrade the `kubelet` and `kubectl` packages, restart the kubelet and uncordon. Workers come last, one or a few at a time.',
      },
      {
        kind: 'paragraph',
        text: 'Taking a node out of service is done through the API. `kubectl cordon` marks the node unschedulable, so no new Pods arrive, and leaves running Pods alone. `kubectl drain` cordons the node and then evicts its Pods so that their controllers recreate them elsewhere. `kubectl uncordon` makes it schedulable again. Evictions respect PodDisruptionBudgets, the objects with which an application owner states how many Pods must stay available, so a drain can wait, sometimes forever, for a budget that allows no disruption.',
      },
      {
        kind: 'paragraph',
        text: 'Finally, protect the state. Everything you create through the API lives in etcd, so an etcd snapshot is the backup of the cluster state: `etcdctl snapshot save`, with the endpoint and the etcd certificates. Restoring is done with `etcdutl snapshot restore` into a new data directory, after which etcd is pointed at that directory. The certificates kubeadm issues are valid for one year (the CAs for ten); `kubeadm certs check-expiration` lists them, `kubeadm certs renew all` renews them, and every control plane upgrade with kubeadm renews them as a side effect.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Do this yourself. Create three or four virtual machines and build a cluster with kubeadm, add a node, drain it, upgrade the cluster by one minor version, take an etcd snapshot and restore it. kind and minikube are fine for most of Kubernetes, but they hide exactly these steps. Reading a procedure is not a substitute for carrying it out.',
      },
    ],
    concepts: [
      {
        term: 'Container runtime and cgroup driver',
        text: 'The kubelet starts containers through a runtime that speaks the Container Runtime Interface, such as containerd or CRI-O. Both sides must use the same cgroup driver. With systemd as the init system the driver is `systemd`; a mismatch or the `cgroupfs` driver next to systemd leads to an unstable node. Current kubelets ask the runtime which driver it uses, so the runtime configuration is the place to set it.',
      },
      {
        term: 'Static Pods and `/etc/kubernetes`',
        text: 'kubeadm keeps its files in `/etc/kubernetes`: `manifests/` with the static Pod manifests of the control plane, `pki/` with CAs, certificates and keys (the etcd ones under `pki/etcd`, and the `sa` key pair that signs ServiceAccount tokens), and kubeconfig files such as `admin.conf`. The kubelet watches `manifests/` and recreates a Pod when its file changes. The kubelet itself is a systemd service with its configuration in `/var/lib/kubelet/config.yaml`.',
      },
      {
        term: 'Bootstrap token and CA hash',
        text: 'A bootstrap token is a short-lived credential that lets a new machine ask for its own certificate. `kubeadm token list` shows the valid ones and `kubeadm token create` makes a new one. The `--discovery-token-ca-cert-hash` value is a hash of the public key of the cluster CA; the joining node compares it with what the API server presents.',
      },
      {
        term: 'Control plane endpoint, `--upload-certs` and `--control-plane`',
        text: 'For a highly available cluster, initialize the first node with `--control-plane-endpoint` set to the load balancer and with `--upload-certs`, which stores the shared certificates encrypted in a Secret for two hours and prints a certificate key. Further control plane nodes join with `--control-plane --certificate-key <key>`. kubeadm cannot convert a cluster that was created without a control plane endpoint, so set one from the start, even for a single node.',
      },
      {
        term: 'Quorum',
        text: 'The number of etcd members that must agree: more than half of all members, counting the failed ones. Without a quorum etcd accepts no writes, the API server cannot change anything, and the cluster freezes in its current state while running containers continue. Spread members over failure domains so that no single failure takes out a majority.',
      },
      {
        term: 'Drain flags',
        text: 'A plain drain stops rather than destroy something silently. `--ignore-daemonsets` lets it pass over DaemonSet Pods, which stay on the node. `--delete-emptydir-data` accepts that Pods with `emptyDir` volumes lose that data. `--force` accepts that Pods without a controller are deleted and not recreated. None of them overrides a PodDisruptionBudget.',
      },
      {
        term: '`etcdctl` and `etcdutl`',
        text: '`etcdctl` is the network client: it talks to a running member and takes snapshots. `etcdutl` works on files: it checks a snapshot (`snapshot status`) and restores one into a data directory (`snapshot restore`). Restoring with `etcdctl` is the older, deprecated form.',
      },
    ],
    examples: [
      {
        title: 'From two prepared machines to a cluster',
        goal: 'Create a control plane that can later become highly available, install a Pod network and join one worker.',
        code: text(`cp-a$ sudo kubeadm init \\
        --control-plane-endpoint "api.lab.example:6443" \\
        --pod-network-cidr 10.200.0.0/16 --upload-certs
...
Your Kubernetes control-plane has initialized successfully!

cp-a$ mkdir -p $HOME/.kube
cp-a$ sudo cp -i /etc/kubernetes/admin.conf $HOME/.kube/config
cp-a$ sudo chown $(id -u):$(id -g) $HOME/.kube/config

cp-a$ kubectl apply -f pod-network.yaml        # the manifest of the CNI add-on you chose
cp-a$ kubectl get nodes
NAME   STATUS   ROLES           AGE   VERSION
cp-a   Ready    control-plane   3m    v1.37.1

node-1$ sudo kubeadm join api.lab.example:6443 --token e4t8zc.q1m6x0v9b3k7d2ya \\
        --discovery-token-ca-cert-hash sha256:91d4...a06e`),
        steps: [
          'The endpoint is a DNS name that today resolves to `cp-a` and can later point to a load balancer. That one flag keeps the road to more control plane nodes open.',
          'The Pod CIDR is chosen so that it overlaps neither the node network nor the Service range, and it is the range the network add-on is configured with.',
          'The three commands after the success message give your user a kubeconfig. Until then kubectl has no idea where the API server is.',
          'Only after the network add-on is applied does the node become `Ready` and CoreDNS start. Then the worker joins with the token and the CA hash that `kubeadm init` printed.',
        ],
      },
      {
        title: 'Maintenance on one worker',
        goal: 'Empty a worker for a kernel update without breaking the applications on it, and return it to service.',
        code: text(`$ kubectl drain node-2 --ignore-daemonsets --delete-emptydir-data
node/node-2 cordoned
evicting pod demo/notes-64f9c8d7b5-hv2xk
evicting pod demo/thumbs-7b8c9d6f4-9s5tw
pod/thumbs-7b8c9d6f4-9s5tw evicted
pod/notes-64f9c8d7b5-hv2xk evicted
node/node-2 drained

$ kubectl get nodes node-2
NAME     STATUS                     ROLES    AGE   VERSION
node-2   Ready,SchedulingDisabled   <none>   61d   v1.37.1

(update and reboot the machine)

$ kubectl uncordon node-2
node/node-2 uncordoned`),
        steps: [
          'The drain cordons first, so the Pods it evicts cannot come straight back to this node.',
          'Both flags are deliberate: the node runs DaemonSet Pods, which stay, and `thumbs` keeps a scratch cache in an `emptyDir`, which may be lost.',
          'Each Pod is evicted, not simply deleted. Had `notes` a PodDisruptionBudget with no disruption left, the drain would retry until another replica became available.',
          'The node is still `Ready` while drained: the kubelet runs, only scheduling is off. After the reboot nothing new lands on it until `kubectl uncordon`.',
        ],
      },
      {
        title: 'Upgrading a small cluster by one minor version',
        goal: 'Move a cluster with one control plane node and one worker from v1.36 to v1.37 in the supported order.',
        code: text(`# control plane node (package repository already switched to v1.37)
cp-a$ sudo apt-mark unhold kubeadm && sudo apt-get update && \\
      sudo apt-get install -y kubeadm='1.37.1-*' && sudo apt-mark hold kubeadm
cp-a$ sudo kubeadm upgrade plan
cp-a$ sudo kubeadm upgrade apply v1.37.1
cp-a$ kubectl drain cp-a --ignore-daemonsets
cp-a$ sudo apt-mark unhold kubelet kubectl && \\
      sudo apt-get install -y kubelet='1.37.1-*' kubectl='1.37.1-*' && sudo apt-mark hold kubelet kubectl
cp-a$ sudo systemctl daemon-reload && sudo systemctl restart kubelet
cp-a$ kubectl uncordon cp-a

# worker (kubeadm package upgraded the same way first)
node-1$ sudo kubeadm upgrade node
cp-a$   kubectl drain node-1 --ignore-daemonsets
node-1$ (upgrade the kubelet package, then) sudo systemctl daemon-reload && sudo systemctl restart kubelet
cp-a$   kubectl uncordon node-1`),
        steps: [
          'kubeadm is upgraded before anything else, because the new kubeadm is the tool that knows how to produce the new control plane.',
          '`upgrade plan` checks that the cluster can be upgraded and to what; `upgrade apply` replaces the static Pods of the control plane and renews the certificates on this node.',
          'The `VERSION` column of `kubectl get nodes` is the kubelet version, so it changes only after the kubelet package is replaced and the service restarted.',
          'A worker runs `kubeadm upgrade node`, which updates its local kubelet configuration, and is drained before its kubelet changes minor version.',
        ],
      },
      {
        title: 'Backing up and restoring etcd on a kubeadm node',
        goal: 'Save the cluster state to a file, and bring a single control plane node back to that state.',
        code: text(`cp-a$ sudo ETCDCTL_API=3 etcdctl --endpoints=https://127.0.0.1:2379 \\
        --cacert=/etc/kubernetes/pki/etcd/ca.crt \\
        --cert=/etc/kubernetes/pki/etcd/healthcheck-client.crt \\
        --key=/etc/kubernetes/pki/etcd/healthcheck-client.key \\
        snapshot save /srv/backup/state-0412.db
cp-a$ sudo etcdutl --write-out=table snapshot status /srv/backup/state-0412.db

# restore: stop the API server first (move its manifest out of the manifests directory)
cp-a$ sudo etcdutl --data-dir /var/lib/etcd-from-0412 snapshot restore /srv/backup/state-0412.db
cp-a$ sudo vi /etc/kubernetes/manifests/etcd.yaml
        # volumes: the hostPath of "etcd-data" becomes /var/lib/etcd-from-0412
(move the API server manifest back; the kubelet restarts both Pods)`),
        steps: [
          'etcd demands TLS with a client certificate signed by its own CA. The paths are the ones in the etcd static Pod manifest; any client certificate of the etcd CA will do.',
          'The snapshot contains the objects of the cluster. It does not contain volume data, images or the files under `/etc/kubernetes`, which need backups of their own.',
          'The restore writes a new data directory and contacts no server. It must not run while API servers use etcd.',
          'On a kubeadm node etcd sees its data through a `hostPath` volume, so changing the host path in the manifest is what switches it to the restored directory. Also record the new directory in the `kubeadm-config` ConfigMap, or the next upgrade writes the old path again.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Upgrading by installing all the newest packages',
        text: 'Running a general package upgrade on a node replaces the kubelet without a drain and without the control plane being ready for it, and may jump more than one minor version. That is why the packages are held. Follow the order: kubeadm, control plane, then kubelet per node, one minor version per round.',
      },
      {
        title: 'Believing that `--force` gets a drain past everything',
        text: '`--force` only concerns Pods that no controller will recreate, and using it means losing them. A drain that waits on a PodDisruptionBudget is doing its job. Add a replica, fix the unhealthy Pods that use up the budget, or talk to the owner of the budget.',
      },
      {
        title: 'Running an even number of control plane nodes',
        text: 'Two etcd members are worse than one: the quorum of two is two, so either failure stops the cluster. Four tolerate one failure, like three. Use three or five, and place them so that one failed zone or rack does not hold a majority.',
      },
      {
        title: 'Treating the snapshot as the whole backup, or never testing a restore',
        text: 'A snapshot that was never restored is a hope, not a backup. Practice the restore on a test cluster, and keep copies of `/etc/kubernetes/pki` and of application data as well. Remember that a restore returns the cluster to the moment of the snapshot: objects created later are gone.',
      },
    ],
    docs: [
      doc(
        'Installing kubeadm',
        'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/',
      ),
      doc(
        'Container runtimes',
        'https://kubernetes.io/docs/setup/production-environment/container-runtimes/',
      ),
      doc(
        'Creating a cluster with kubeadm',
        'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/',
      ),
      doc(
        'Creating highly available clusters with kubeadm',
        'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/high-availability/',
      ),
      doc(
        'Upgrading kubeadm clusters',
        'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-upgrade/',
      ),
      doc('Version skew policy', 'https://kubernetes.io/releases/version-skew-policy/'),
      doc(
        'Safely drain a node',
        'https://kubernetes.io/docs/tasks/administer-cluster/safely-drain-node/',
      ),
      doc(
        'Operating etcd clusters for Kubernetes',
        'https://kubernetes.io/docs/tasks/administer-cluster/configure-upgrade-etcd/',
      ),
      doc(
        'Certificate management with kubeadm',
        'https://kubernetes.io/docs/tasks/administer-cluster/kubeadm/kubeadm-certs/',
      ),
      doc(
        'Ports and protocols',
        'https://kubernetes.io/docs/reference/networking/ports-and-protocols/',
      ),
    ],
  },
  {
    skillId: 'k8s-packaging-extensions',
    version: 1,
    versions: VERSIONS,
    summary:
      'Two ways to install and adapt software on a cluster, Helm charts and Kustomize overlays, and the ways Kubernetes itself is extended: custom resources with operators, and the plugin interfaces for runtimes, networking and storage.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A real application is a dozen manifests that differ a little per environment: another image tag, more replicas, another host name. Copying and editing YAML does not scale. Two tools solve this in different ways. Helm treats the application as a package with parameters. Kustomize keeps plain manifests and describes changes to them. Both end the same way: manifests are sent to the API server.',
      },
      {
        kind: 'paragraph',
        text: 'Helm has three nouns. A chart is the package: a directory with `Chart.yaml` (name, chart `version`, `appVersion` of the software inside), `values.yaml` (the default settings) and `templates/` (manifests with placeholders). A repository is where charts are published; an OCI registry, the same kind of registry that stores images, can hold charts too. A release is one installation of a chart in a cluster, with a name and a namespace. Helm 4 is the current major version; it runs entirely on your machine with your kubeconfig, and stores each release as Secrets in the namespace of the release.',
      },
      {
        kind: 'list',
        items: [
          '`helm repo add <name> <url>` registers a repository; `helm repo update` refreshes the local copy of its index; `helm search repo <word>` searches that copy.',
          '`helm install <release> <chart>` installs. `-n` picks the namespace, `--create-namespace` creates it, `--version` pins the chart version (otherwise the latest stable one is used).',
          '`helm upgrade <release> <chart>` changes a release to a new chart version or new values; with `--install` it installs when the release does not exist yet.',
          '`helm rollback <release> [revision]` returns to an earlier revision; `helm history <release>` lists revisions; `helm list` lists releases; `helm uninstall <release>` removes one.',
          '`helm template` renders a chart locally; `helm show values <chart>` prints its defaults; `helm get values|manifest <release>` shows what a release was given and what it produced.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Values are the parameters of a chart. Their precedence, from weakest to strongest: the `values.yaml` of the chart, then each file given with `-f` (a later file beats an earlier one), then `--set` on the command line. They are merged key by key, so you only state what differs. Each install, upgrade and rollback creates a new revision of the release. On an upgrade, `--reuse-values` starts from the values of the previous revision, `--reset-values` starts from the chart defaults, and `--reset-then-reuse-values` takes the defaults of the new chart and puts the previous overrides on top. The dependable habit is simpler than any of these: keep your overrides in a file and pass that file on every upgrade.',
      },
      {
        kind: 'paragraph',
        text: 'Kustomize needs no templates. A directory holds ordinary manifests and a `kustomization.yaml` that lists them under `resources` and states transformations: `namespace`, `namePrefix` and `nameSuffix`, `labels`, `images` (replace an image name, tag or digest), `replicas`, `patches`, and generators that create ConfigMaps and Secrets. `kubectl kustomize <dir>` prints the result and `kubectl apply -k <dir>` applies it; the source files are never changed. A base is such a directory meant for reuse, and an overlay is another directory whose `resources` point at the base and which adds the differences of one environment.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'In current Kustomize use `labels` (a list of entries with `pairs`) where older files use `commonLabels`, `patches` where they use `patchesStrategicMerge` or `patchesJson6902`, and `resources` where they use `bases`. The old fields are deprecated; you will still meet them. The important difference: `commonLabels` also rewrites selectors, `labels` does not unless you ask for it.',
      },
      {
        kind: 'paragraph',
        text: 'Kubernetes can also learn new kinds of objects. A CustomResourceDefinition (CRD) tells the API server about a new type: its group, its versions, whether it is namespaced, its names and a schema for validation. From then on objects of that type, custom resources, are stored, listed, validated and protected by RBAC like built-in ones. But a CRD is only data. An operator is a CRD together with a controller, a program running in the cluster that watches those objects and does the work: you declare a database, a certificate or a backup, and the controller makes it real and keeps it so.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart LR
  U["You: kubectl apply a Report object"] --> API["API server (type known through the CRD)"]
  API --> ETCD["etcd stores the object"]
  API -- "watch" --> C["Operator controller (a Deployment)"]
  C -- "creates and updates" --> R["Jobs, Pods, Secrets, external systems"]
  C -- "writes status" --> API`,
        caption:
          'How an operator works: the CRD lets the API server accept and store the custom object, the controller of the operator watches such objects, creates what they describe, and reports back in their status.',
      },
      {
        kind: 'paragraph',
        text: 'The last kind of extension sits below the API, on the nodes, as three plugin interfaces. The Container Runtime Interface (CRI) is how the kubelet tells a runtime such as containerd to pull images and run containers; `crictl` is a command-line client for it. The Container Network Interface (CNI) is how the runtime asks a network plugin to connect a new Pod and give it an address. The Container Storage Interface (CSI) is how Kubernetes asks a storage driver to create, attach and mount volumes; a driver appears as a CSIDriver object, and a StorageClass names it in its `provisioner` field. Knowing which interface does which job tells you where a failure belongs.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Try all of this on a cluster of your own, for example with kind or minikube: install a public chart, change a value, roll back; build a base and two overlays and read the output of `kubectl kustomize`; apply a small CRD and create an object of it. None of it can be run in the browser here.',
      },
    ],
    concepts: [
      {
        term: 'Chart, repository, release',
        text: 'The chart is the package, the repository or OCI registry is the shelf, the release is an installed copy. A chart in a repository is addressed as `<repo>/<chart>` after `helm repo add`; a chart in a registry is addressed directly as `oci://<registry>/<path>/<chart>` with `--version`, with no repository entry at all.',
      },
      {
        term: 'Values and their precedence',
        text: 'Chart defaults, then `-f` files from left to right, then `--set`. `helm show values` prints the defaults of a chart, which is where you learn what can be set. `helm get values <release>` prints only what the user supplied, and `--all` adds the computed result.',
      },
      {
        term: 'Revisions, rollback and uninstall',
        text: 'A release has a history of numbered revisions. A rollback does not delete anything: it creates a new revision with the content of the old one. `helm uninstall` removes the objects and the history, unless `--keep-history` is given. `--rollback-on-failure` (called `--atomic` in Helm 3) makes an upgrade wait for readiness and return to the previous revision when it fails.',
      },
      {
        term: 'Strategic merge patch and JSON 6902 patch',
        text: 'A strategic merge patch is a partial manifest: it carries `apiVersion`, `kind` and `metadata.name` to find its object, and its fields are merged in; lists such as `containers` are merged by the `name` of each entry. A JSON 6902 patch is a list of operations (`add`, `replace`, `remove`) on paths and must be given a `target`. Both go under `patches`.',
      },
      {
        term: 'Generators and the hash suffix',
        text: '`configMapGenerator` and `secretGenerator` build objects from literals or files and append a hash of the content to the name, rewriting references to match. Changed content means a new name, a changed Pod template and therefore a rollout, which a ConfigMap edited in place would not cause.',
      },
      {
        term: 'CustomResourceDefinition',
        text: 'Cluster-scoped object of the API `apiextensions.k8s.io/v1`, named `<plural>.<group>`. `spec.names.kind` is the kind of the new objects, `spec.versions` lists served versions with a schema, `spec.scope` is `Namespaced` or `Cluster`. A custom resource then uses `apiVersion: <group>/<version>`. Deleting a CRD deletes every object of its type.',
      },
      {
        term: 'Operator',
        text: 'CRD plus controller plus the RBAC rules the controller needs. Installing one, by manifests, a Helm chart or a kustomization, gives you new kinds; creating a custom resource is how you use it. Without the running controller, a custom resource does nothing.',
      },
      {
        term: 'CRI, CNI and CSI',
        text: 'CRI: kubelet to container runtime; when it fails, no container starts on that node. CNI: runtime to network plugin; when it fails, nodes are not ready or Pod sandboxes cannot be created. CSI: Kubernetes to storage driver; when it fails, claims stay pending or volumes do not attach or mount.',
      },
    ],
    examples: [
      {
        title: 'Installing, changing and rolling back a release',
        goal: 'Install a chart with a values file, change one setting, and return to the first state when the change turns out wrong.',
        code: text(`$ helm repo add demo https://charts.demo.example
$ helm repo update
$ helm search repo demo/site
NAME        CHART VERSION   APP VERSION   DESCRIPTION
demo/site   1.8.0           3.2.0         A small publishing site

$ cat blog-values.yaml
replicaCount: 2
ingress:
  host: blog.lab.example

$ helm install blog demo/site -n web --create-namespace --version 1.8.0 -f blog-values.yaml
$ helm upgrade blog demo/site -n web --version 1.8.0 -f blog-values.yaml --set image.tag=3.2.1
$ helm history blog -n web
REVISION   UPDATED                    STATUS       CHART        APP VERSION   DESCRIPTION
1          Tue Dec  1 08:30:10 2026   superseded   site-1.8.0   3.2.0         Install complete
2          Tue Dec  1 09:12:45 2026   deployed     site-1.8.0   3.2.0         Upgrade complete

$ helm rollback blog 1 -n web
Rollback was a success! Happy Helming!`),
        steps: [
          'The repository is added once and its index refreshed; the search then shows which chart version is the newest stable one.',
          'The install names the release `blog`, pins the chart version and passes the overrides as a file, so the command can be repeated exactly.',
          'The upgrade passes the same file again and adds one value on the command line. `--set` wins over the file, and the file wins over the chart defaults.',
          'The history shows two revisions. The rollback to 1 adds a third revision that has the content of the first; revision 2 remains in the history.',
        ],
      },
      {
        title: 'One base, two environments',
        goal: 'Deploy the same application to a test and a live namespace with different names, sizes and images, without copying manifests.',
        code: yaml(`# notes/base/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - deployment.yaml      # Deployment "notes", container image "notes-api"
  - service.yaml         # Service "notes"
labels:
  - pairs:
      app.kubernetes.io/part-of: notes

# notes/overlays/live/kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
resources:
  - ../../base
namespace: notes-live
nameSuffix: -live
images:
  - name: notes-api
    newName: registry.lab.example/notes-api
    newTag: "4.1.0"
replicas:
  - name: notes
    count: 4
patches:
  - path: more-memory.yaml`),
        steps: [
          'The base lists the plain manifests and adds one label to the metadata of each object. With `labels`, selectors stay as they are.',
          'The overlay refers to the base as a resource. Everything else in it is a difference: a namespace, a suffix for every name, a full image reference and a replica count.',
          '`more-memory.yaml` is a strategic merge patch: a fragment of a Deployment named `notes` with only the memory limit of the container it names.',
          '`kubectl kustomize notes/overlays/live` prints a Deployment `notes-live` and a Service `notes-live` in `notes-live`; `kubectl apply -k` with the same path applies them. The base files are untouched, so the test overlay builds from the same source.',
        ],
      },
      {
        title: 'A generated ConfigMap that triggers a rollout',
        goal: 'Keep configuration in the repository as key-value pairs and have every change roll out by itself.',
        code: text(`$ cat kustomization.yaml
resources:
  - deployment.yaml
configMapGenerator:
  - name: notes-settings
    literals:
      - PAGE_SIZE=25

$ kubectl kustomize . | grep -n 'notes-settings'
4:  name: notes-settings-(hash of the content)
27:              name: notes-settings-(the same hash)`),
        steps: [
          'The generator creates a ConfigMap whose name ends in a hash of its data. The exact characters do not matter; what matters is that they change when the data changes.',
          'Line 27 is inside the Deployment: Kustomize rewrote the reference in the Pod template to the generated name.',
          'Change `PAGE_SIZE` and apply again: a ConfigMap with another name appears, the Pod template points to it, and the Deployment replaces its Pods.',
          'The earlier ConfigMap is left behind, because applying does not remove objects that are no longer in the input. Clean up old ones from time to time.',
        ],
      },
      {
        title: 'A custom resource and the operator behind it',
        goal: 'Read a CRD, write an object of the new type, and check that something will act on it.',
        code: yaml(`# excerpt of the definition, installed with the operator
apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: reports.batch.lab.example
spec:
  group: batch.lab.example
  scope: Namespaced
  names:
    plural: reports
    singular: report
    kind: Report
    shortNames: [rpt]
  versions:
    - name: v1
      served: true
      storage: true
---
# an object of the new type
apiVersion: batch.lab.example/v1
kind: Report
metadata:
  name: weekly-sales
  namespace: web
spec:
  cron: "0 6 * * 1"
  format: pdf`),
        steps: [
          'The name of the definition is the plural name and the group. Group and version together form the `apiVersion` of the objects, and `names.kind` is their `kind`.',
          '`scope: Namespaced` means a `Report` lives in a namespace, here `web`. `kubectl get reports -n web`, `kubectl get rpt -n web` and `kubectl describe report weekly-sales -n web` all work.',
          'Check that the definition exists with `kubectl get crd reports.batch.lab.example` before applying the object; without it, kubectl reports that it knows no such kind.',
          'Check the other half too: `kubectl get pods` in the namespace of the operator. If its controller is not running, `weekly-sales` is stored and nothing ever produces a report.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Changing a release with kubectl',
        text: 'Editing an object that Helm installed works until the next `helm upgrade`, which puts back what the chart renders. A release is changed through its values. If a setting you need is not a value of the chart, that is a reason to patch the rendered output in a controlled way, not to edit the live object.',
      },
      {
        title: 'Relying on values remembered by the cluster',
        text: 'Upgrades that depend on `--reuse-values` work until a new chart version adds a default that the old values do not contain, or until someone passes `--reset-values` and silently loses every override. Keep overrides in a file in version control and pass it on every install and upgrade.',
      },
      {
        title: 'A patch with the wrong name',
        text: 'A strategic merge patch finds its object by kind and name, and finds list entries such as containers by their name. A typo in the object name makes the build fail; a typo in a container name silently adds a second, incomplete container. Always read the output of `kubectl kustomize` before applying.',
      },
      {
        title: 'Expecting a CRD to do something',
        text: 'Applying a definition makes the API server accept objects of a new kind. It runs no code. If objects are accepted and nothing happens, look for the controller: is the operator installed, is its Pod running, what does its log say about your object?',
      },
      {
        title: 'Removing a CRD to clean up',
        text: 'Deleting a CustomResourceDefinition deletes all custom resources of that type in the whole cluster, and an operator may then delete what it had created for them. Helm for this reason installs the CRDs in the `crds/` directory of a chart once and never upgrades or deletes them. Uninstall operators by their own instructions.',
      },
    ],
    docs: [
      doc('Using Helm', 'https://helm.sh/docs/intro/using_helm/'),
      doc('Helm 4 overview', 'https://helm.sh/docs/overview/'),
      doc('helm upgrade', 'https://helm.sh/docs/helm/helm_upgrade/'),
      doc('Charts', 'https://helm.sh/docs/topics/charts/'),
      doc('Use OCI-based registries', 'https://helm.sh/docs/topics/registries/'),
      doc(
        'Declarative management of Kubernetes objects using Kustomize',
        'https://kubernetes.io/docs/tasks/manage-kubernetes-objects/kustomization/',
      ),
      doc(
        'Extend the Kubernetes API with CustomResourceDefinitions',
        'https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/',
      ),
      doc('Operator pattern', 'https://kubernetes.io/docs/concepts/extend-kubernetes/operator/'),
      doc(
        'Network plugins',
        'https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/',
      ),
      doc(
        'Container Runtime Interface (CRI)',
        'https://kubernetes.io/docs/concepts/containers/cri/',
      ),
      doc('Storage classes', 'https://kubernetes.io/docs/concepts/storage/storage-classes/'),
    ],
  },
  {
    skillId: 'k8s-troubleshooting',
    version: 1,
    versions: VERSIONS,
    summary:
      'A method for finding out why a cluster does not work: decide which layer the symptom belongs to, read what that layer reports about itself, and only then change something.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A cluster is a stack of layers, and each failure belongs to one of them: the machine and its kubelet, the container runtime, the Pod network, the control plane, the system add-ons such as DNS and kube-proxy, and finally your own Services and Pods. Troubleshooting is the discipline of finding the layer before touching anything. The order that works: what exactly is the symptom, and for whom; what does the affected object say (`describe`, events); what does the responsible component say (logs); what changed recently. Restarting things first destroys the evidence.',
      },
      {
        kind: 'diagram',
        mermaid: `flowchart TD
  S["Symptom"] --> Q1{"Does kubectl get an answer?"}
  Q1 -- "no" --> CP["Control plane node: crictl ps -a, container logs, kubelet journal, static Pod manifests"]
  Q1 -- "yes" --> Q2{"Are all nodes Ready?"}
  Q2 -- "no" --> N["describe node, then on the node: kubelet, runtime, CNI"]
  Q2 -- "yes" --> Q3{"Are the Pods in kube-system healthy?"}
  Q3 -- "no" --> SYS["Scheduler, controller manager, CoreDNS, kube-proxy: logs"]
  Q3 -- "yes" --> APP["Application path: Pod, endpoints, Service port, DNS name, NetworkPolicy"]`,
        caption:
          'A route from a symptom to a layer: first whether the API answers, then whether the nodes are ready, then whether the system Pods are healthy, and only then the path of the application itself.',
      },
      {
        kind: 'paragraph',
        text: 'Nodes first. `kubectl get nodes` shows `Ready` or `NotReady`, and `kubectl describe node` shows why, in the conditions: `Ready`, `MemoryPressure`, `DiskPressure`, `PIDPressure` and `NetworkUnavailable`. Conditions are reported by the kubelet. If their status is `Unknown` with the message that the kubelet stopped posting status, the control plane has lost contact: the kubelet is down or the machine is gone. If `Ready` is `False`, the kubelet is alive and its message says what it lacks, often a network plugin that is not ready because no CNI plugin is installed on that node. A pressure condition that is `True` means the node runs short of memory, disk or process ids; the kubelet then evicts Pods to protect the node, which you see as Pods with the status `Evicted`.',
      },
      {
        kind: 'paragraph',
        text: 'On the node itself the kubelet is a systemd service: `systemctl status kubelet` tells whether it runs and `journalctl -u kubelet` why not. Common causes are a wrong path or value in `/var/lib/kubelet/config.yaml`, wrong or expired credentials in `/etc/kubernetes/kubelet.conf`, swap that returned after a reboot, or a container runtime that is not running (`systemctl status containerd`). `crictl ps -a` lists containers straight from the runtime and `crictl logs <id>` reads their output, with no API server involved.',
      },
      {
        kind: 'paragraph',
        text: 'On a kubeadm cluster the control plane components are static Pods, run by the kubelet of the control plane node from the files in `/etc/kubernetes/manifests`. To change or repair one you edit its file, and the kubelet recreates the Pod; the Pod you see with kubectl is only a mirror. Each component has a recognizable way of being absent. Without the API server, kubectl gets "connection refused". Without the scheduler, new Pods stay `Pending` with no node and no events. Without the controller manager, objects are accepted but nothing follows: a Deployment creates no Pods, a scaled ReplicaSet does not grow. Without etcd, the API server itself fails.',
      },
      {
        kind: 'list',
        items: [
          '`kubectl cluster-info`: the address of the API server you are talking to.',
          "`kubectl get --raw='/readyz?verbose'`: the health checks of the API server itself, including its connection to etcd. The old `kubectl get componentstatuses` is deprecated.",
          '`kubectl get pods -n kube-system`: the system Pods, among them CoreDNS, kube-proxy and the static Pods of the control plane.',
          '`kubectl get events -A --sort-by=.metadata.creationTimestamp`: what happened, in order.',
          '`kubectl top nodes` and `kubectl top pods`: current CPU and memory use. They need the metrics-server add-on; without it they report that the Metrics API is not available.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Logs have a fixed path. A container writes to standard output and standard error; the runtime stores those streams in files on the node, in one directory per Pod under `/var/log/pods` (with links under `/var/log/containers`); `kubectl logs` asks the kubelet for them. Useful forms: `--previous` for the container instance before the current one, `-c <name>` for one container of several, `-f` to follow, `--tail` and `--since` to limit. The kubelet rotates these files, by default at 10 MiB with 5 files per container, and `kubectl logs` shows only the newest file. The logs disappear with the Pod, so anything you need later must be shipped off the node by a log collector.',
      },
      {
        kind: 'paragraph',
        text: 'For a Service that does not answer, walk the path of a request. Does the name resolve? Test from a Pod with `nslookup <service>.<namespace>`, and when even `kubernetes.default` fails, look at CoreDNS in `kube-system`. Does the Service have endpoints? `kubectl get endpointslices -l kubernetes.io/service-name=<name>`: none means that the selector matches no ready Pod. Does the `targetPort` equal the port the container listens on? Is a NetworkPolicy dropping the traffic, which shows as a timeout for some clients only? Is kube-proxy, which programs the Service rules on every node, running on the node of the client? For a NodePort, is the node port reachable through the firewall, on a node that will forward it?',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Break a practice cluster on purpose, one thing at a time: stop the kubelet on a worker, misspell a flag in a static Pod manifest, scale CoreDNS to zero, change a Service selector. Then find it again with the commands of this lesson. A kubeadm cluster on virtual machines shows the most; kind works for the Service and DNS cases. Nothing here can be run in the browser.',
      },
    ],
    concepts: [
      {
        term: 'Node conditions',
        text: '`Ready` is `True`, `False` (the kubelet reports a problem) or `Unknown` (no report within the grace period of the node controller). The pressure conditions and `NetworkUnavailable` are `True` when there is a problem. Conditions lead to taints: a node that is not ready or unreachable is tainted, and ordinary Pods are evicted from it after five minutes by default, while DaemonSet Pods stay.',
      },
      {
        term: 'Kubelet and container runtime',
        text: 'Two host services on every node. The kubelet needs its configuration, its kubeconfig and client certificate, and the socket of the runtime. Their logs are in the systemd journal: `journalctl -u kubelet`, `journalctl -u containerd`. When they are down, kubectl can tell you only that the node is silent.',
      },
      {
        term: 'Static Pod and mirror Pod',
        text: 'A static Pod is defined by a file on a node and managed by the kubelet there; its name ends in the node name. The mirror Pod is its read-only reflection in the API. Deleting the mirror changes nothing. A broken manifest shows in one of two ways: a container that keeps exiting (read `crictl logs`), or no container at all because the kubelet could not read the file (read the kubelet journal).',
      },
      {
        term: 'Events',
        text: 'Short records attached to objects by the components that act on them: the scheduler (`FailedScheduling`), the kubelet (pulling, starting, killing, `FailedCreatePodSandBox`), controllers. The `From` column names the author, which already narrows the layer. Events are kept only for a limited time, so read them early.',
      },
      {
        term: 'Node-pressure eviction',
        text: 'When memory, disk or process ids of a node fall below thresholds, the kubelet ends Pods to recover. The Pod gets the phase `Failed` and the reason `Evicted`, and its controller creates a replacement. This is different from a container killed for exceeding its own memory limit (`OOMKilled`), and it does not consult PodDisruptionBudgets.',
      },
      {
        term: 'Endpoints of a Service',
        text: 'The EndpointSlices of a Service list the addresses and target ports of the ready Pods its selector matches. They are the fastest check for three different mistakes: a selector that matches nothing, Pods that are not ready, and a target port that is not the one the application uses.',
      },
      {
        term: 'Cluster DNS',
        text: 'CoreDNS runs as a Deployment in `kube-system` behind the Service `kube-dns`; its Pods have the label `k8s-app=kube-dns`. Each Pod gets that Service address and the cluster search domains in `/etc/resolv.conf`, unless its `dnsPolicy` says otherwise: a Pod on the host network needs `ClusterFirstWithHostNet` to use the cluster DNS.',
      },
      {
        term: 'kube-proxy and the Pod network',
        text: 'Two different jobs that are easy to confuse. The CNI plugin gives Pods addresses and carries packets between Pods, also across nodes. kube-proxy, a DaemonSet, turns Service addresses and node ports into Pod addresses on each node. A Pod address that is unreachable is a Pod network problem; a Service address that fails while the Pod address works is a kube-proxy or Service definition problem.',
      },
    ],
    examples: [
      {
        title: 'A worker that went quiet',
        goal: 'Find out why a node is NotReady, starting from kubectl and ending on the machine.',
        code: text(`$ kubectl get nodes
NAME     STATUS     ROLES           AGE   VERSION
cp-a     Ready      control-plane   61d   v1.37.1
node-1   Ready      <none>          61d   v1.37.1
node-3   NotReady   <none>          61d   v1.37.1

$ kubectl describe node node-3 | grep -A 3 'Type  '
  Type     Status    Reason              Message
  Ready    Unknown   NodeStatusUnknown   Kubelet stopped posting node status.

node-3$ systemctl is-active kubelet containerd
activating
inactive
node-3$ sudo journalctl -u kubelet --no-pager | tail -n 1
... dial unix /run/containerd/containerd.sock: connect: no such file or directory ...
node-3$ sudo systemctl enable --now containerd`),
        steps: [
          '`Unknown` with this message says that the control plane hears nothing from the kubelet. kubectl has no more to offer; the next step is on the node.',
          'The kubelet is in a restart loop (`activating`), and the runtime is not running at all.',
          'The journal confirms the chain: the kubelet exits because the socket of the runtime does not exist.',
          'Starting containerd, and enabling it for the next boot, is the whole fix. The kubelet is restarted by systemd, connects, and the node reports `Ready` again within a minute.',
        ],
      },
      {
        title: 'The API server does not come back after an edit',
        goal: 'Repair a control plane when kubectl cannot be used at all.',
        code: text(`$ kubectl get nodes
The connection to the server 172.16.0.5:6443 was refused - did you specify the right host or port?

cp-a$ sudo crictl ps -a --name kube-apiserver
CONTAINER       IMAGE           CREATED          STATE    NAME             ATTEMPT   POD ID
b07e4d9a2c6f1   5c8e2a0f7d913   15 seconds ago   Exited   kube-apiserver   9         c2a94e1f6b0d7

cp-a$ sudo crictl logs b07e4d9a2c6f1 2>&1 | tail -n 2
... open /etc/kubernetes/pki/apiserver.cert: no such file or directory
cp-a$ sudo grep -n 'apiserver.cert' /etc/kubernetes/manifests/kube-apiserver.yaml
41:    - --tls-cert-file=/etc/kubernetes/pki/apiserver.cert
cp-a$ sudo sed -i 's#apiserver.cert#apiserver.crt#' /etc/kubernetes/manifests/kube-apiserver.yaml`),
        steps: [
          'A refused connection means nothing listens on the API port. The place to look is the control plane node, with the tools of the runtime.',
          'There is a container, it has exited, and the attempt counter shows the kubelet trying again and again. So the manifest is readable and the program itself gives up.',
          'Its last lines name a file that does not exist; the manifest shows the misspelled path.',
          'Correcting the file is all: the kubelet notices the change and starts a new Pod. Had there been no container at all, the kubelet journal would have been the place to read, because then the manifest itself could not be turned into a Pod.',
        ],
      },
      {
        title: 'A Service without an answer',
        goal: 'Follow a request from a name to a container port and find the step that fails.',
        code: text(`$ kubectl run probe -n demo --rm -it --image=busybox:1.36 --restart=Never -- sh
/ # nslookup api.demo
Name:      api.demo.svc.cluster.local
Address:   10.103.7.44
/ # wget -qO- -T 5 http://api.demo:8000/healthz
wget: download timed out

$ kubectl get endpointslices -n demo -l kubernetes.io/service-name=api
(no endpoints are listed)
$ kubectl get service api -n demo -o jsonpath='{.spec.selector}'
{"app":"api","tier":"backend"}
$ kubectl get pods -n demo -l app=api --show-labels
NAME                   READY   STATUS    RESTARTS   AGE   LABELS
api-85c7d9f6b4-jn2rd   1/1     Running   0          5h    app=api,pod-template-hash=85c7d9f6b4`),
        steps: [
          'The name resolves, so DNS works and the Service exists. The failure is behind the Service address.',
          'A Service with no endpoints forwards to nothing. Either no Pod matches the selector or none is ready.',
          'The Pod is ready, so compare labels: the selector also demands `tier=backend`, which the Pod does not have. A selector matches only Pods that carry every one of its labels.',
          'Add the label to the Pod template or remove it from the selector, then check the EndpointSlice again before testing. Had endpoints been present, the next suspects would be the target port and a NetworkPolicy.',
        ],
      },
      {
        title: 'Pods that wait without a reason',
        goal: 'Tell a scheduler that says no from a scheduler that is not there.',
        code: text(`$ kubectl get pods -n demo
NAME                     READY   STATUS    RESTARTS   AGE
mailer-5f7b8c6d9-2kqvz   0/1     Pending   0          14m

$ kubectl get events -n demo --sort-by=.metadata.creationTimestamp | tail -n 2
14m   Normal   SuccessfulCreate    replicaset/mailer-5f7b8c6d9   Created pod: mailer-5f7b8c6d9-2kqvz
14m   Normal   ScalingReplicaSet   deployment/mailer             Scaled up replica set mailer-5f7b8c6d9 from 0 to 1

$ kubectl get pods -n kube-system | grep scheduler
kube-scheduler-cp-a   0/1   Error   31   61d
$ kubectl logs -n kube-system kube-scheduler-cp-a --tail=1
... unable to load ... /etc/kubernetes/scheduler.conf ...`),
        steps: [
          'The controllers did their part: the events show the ReplicaSet and the Pod being created. So the controller manager works.',
          'What is missing is any event from the scheduler. A scheduler that cannot place a Pod says so with `FailedScheduling`; silence means it is not running.',
          'The scheduler Pod is failing, and its log points at its kubeconfig file. The API server is up, so kubectl can still read that log.',
          'The repair is on the control plane node, in the file the log names or in the static Pod manifest that refers to it. Once the scheduler runs, the waiting Pods are placed without further action.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Restarting before reading',
        text: 'Deleting a Pod, restarting a service or rebooting a node often makes the symptom go away for a while and always removes evidence: events age out, the previous container log is replaced, a crash loop is reset. Read `describe`, events and logs first, and save what you find.',
      },
      {
        title: 'Using kubectl against a dead API server',
        text: 'Every kubectl command, `logs` and `exec` included, goes through the API server. When it is down, work on the control plane node with `crictl ps -a`, `crictl logs`, the files under `/var/log/pods` and `journalctl -u kubelet`.',
      },
      {
        title: 'Reading `Pending` as one problem',
        text: '`Pending` with a `FailedScheduling` event is a decision of the scheduler and names its reason: resources, taints, affinity, an unbound volume claim. `Pending` without any event is a missing scheduler. `ContainerCreating` is a third thing: the Pod has a node, and the kubelet waits for an image, a volume or the Pod network.',
      },
      {
        title: 'Blaming DNS for everything, or never',
        text: 'Test names and addresses separately. If a Service works by cluster IP and not by name, it is DNS; if neither works, it is not. And test DNS with a name that must exist, `kubernetes.default`, from a Pod in the namespace that has the problem, because a NetworkPolicy there may be what blocks the lookups.',
      },
      {
        title: 'Expecting `kubectl logs` to be an archive',
        text: 'It shows two streams of one container instance, from the newest log file on the node. Application files inside the container, rotated files and the logs of deleted Pods are not there. Log to standard output, and collect logs centrally if you need history.',
      },
    ],
    docs: [
      doc('Troubleshooting clusters', 'https://kubernetes.io/docs/tasks/debug/debug-cluster/'),
      doc('Node status', 'https://kubernetes.io/docs/reference/node/node-status/'),
      doc(
        'Debugging Kubernetes nodes with crictl',
        'https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/',
      ),
      doc(
        'Create static Pods',
        'https://kubernetes.io/docs/tasks/configure-pod-container/static-pod/',
      ),
      doc(
        'Kubernetes API health endpoints',
        'https://kubernetes.io/docs/reference/using-api/health-checks/',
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
        'Node-pressure eviction',
        'https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/',
      ),
      doc(
        'Debug Services',
        'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/',
      ),
      doc(
        'Debugging DNS resolution',
        'https://kubernetes.io/docs/tasks/administer-cluster/dns-debugging-resolution/',
      ),
      doc(
        'Troubleshooting kubeadm',
        'https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/troubleshooting-kubeadm/',
      ),
    ],
  },
];
