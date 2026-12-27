import type { QuestionSource } from '@pracstack/content-model';
import { plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Kubernetes, "Cluster administration and troubleshooting": installing and
 * upgrading a cluster with kubeadm, Helm, Kustomize and the extension points,
 * and diagnosing nodes, control plane components and networking. Nothing is
 * run: every question reads a command, a manifest, output or a log shown as
 * text. Names, addresses, tokens and hashes are invented. Checked against the
 * Kubernetes v1.37 and Helm 4 documentation.
 */

const lifecycle: readonly QuestionSource[] = [
  // ------------------------------------------------------- Preparing a node
  ...scenarioFamily(
    'k8s-cluster-lifecycle-node-prep',
    2,
    'Read what the component itself reports, then ask which setting on the node it objects to.',
    [
      {
        key: 'swap',
        question:
          'A freshly installed machine is meant to become a node. The kubelet uses its default configuration and keeps restarting. Which change gets the kubelet past this error?',
        code: plain(`$ sudo journalctl -u kubelet --no-pager | tail -n 1
... "command failed" err="failed to run Kubelet: running with swap on is not supported, please disable swap or set --fail-swap-on flag to false"

$ swapon --show
NAME      TYPE SIZE USED PRIO
/swap.img file   4G   0B   -2`),
        correct:
          'Run `swapoff -a` and remove the swap entry from `/etc/fstab`, or set `failSwapOn: false` in the kubelet configuration',
        wrong: [
          'Set `vm.swappiness = 0` in `/etc/sysctl.d/k8s.conf` and run `sysctl --system`, which is how the kubelet expects swap to be disabled',
          'Set `swapBehavior: NoSwap` in the kubelet configuration, which lets the kubelet start while swap stays enabled on the node',
          'Add 4G of memory to the machine, because the kubelet refuses to start when the swap file is as large as the free memory',
        ],
        why: 'By default the kubelet fails to start when it detects swap. Either swap is switched off, now with `swapoff -a` and permanently by removing it from `/etc/fstab`, or the kubelet is told to tolerate it with `failSwapOn: false`. A swappiness of 0 leaves swap enabled. `NoSwap` is already the default `swapBehavior`: it only decides whether workloads may use swap once the kubelet tolerates it.',
      },
      {
        key: 'cgroup-driver',
        difficulty: 3,
        question:
          'This node will be initialized with kubeadm. Which change follows the Kubernetes guidance for the cgroup driver on a node like this one?',
        code: plain(`$ ps -p 1 -o comm=
systemd
$ stat -fc %T /sys/fs/cgroup
cgroup2fs

# /etc/containerd/config.toml (containerd 2.x)
[plugins.'io.containerd.cri.v1.runtime'.containerd.runtimes.runc.options]
  SystemdCgroup = false`),
        correct:
          'Set `SystemdCgroup = true` and restart containerd, so that the runtime and the kubelet both use the `systemd` driver',
        wrong: [
          'Keep the file and set `cgroupDriver: cgroupfs` for the kubelet, which is the recommended pair on a host that runs systemd',
          'Add `cri` to `disabled_plugins` in the same file, so that the kubelet manages control groups without the runtime',
          'Keep the file: the kubelet translates between the two drivers, so the runtime setting has no effect on a node',
        ],
        why: 'The kubelet and the container runtime must use the same cgroup driver. Where systemd is the init system, and always with cgroup v2, that driver should be `systemd`, because `cgroupfs` would put a second cgroup manager next to systemd. For containerd with runc that is `SystemdCgroup = true` followed by a restart. Disabling the `cri` plugin would cut the kubelet off from containerd altogether.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-cluster-lifecycle-packages',
    1,
    'Each package repository on pkgs.k8s.io belongs to one minor version, and the three packages are upgraded by a procedure, not by the nightly update.',
    [
      {
        key: 'hold',
        question:
          'These commands install the Kubernetes packages on a Debian-based node. What is the purpose of the last command?',
        code: plain(`$ sudo apt-get update
$ sudo apt-get install -y kubelet kubeadm kubectl
$ sudo apt-mark hold kubelet kubeadm kubectl`),
        correct:
          'It excludes the three packages from automatic upgrades, so their version changes only when an administrator upgrades the cluster',
        wrong: [
          'It starts the three programs as system services and keeps them running across reboots of the node',
          'It pins the three packages to the newest patch release, which apt then installs as soon as it is published',
          'It downloads the three packages into the apt cache and postpones the installation until `kubeadm init` runs',
        ],
        why: 'A held package is skipped by `apt-get upgrade` and by unattended upgrades. That matters because the kubelet and kubeadm must be upgraded in a fixed order during a cluster upgrade, where the hold is lifted on purpose with `apt-mark unhold`. Holding starts nothing; the kubelet service is enabled with `systemctl enable --now kubelet`.',
      },
      {
        key: 'minor-repo',
        difficulty: 3,
        question:
          'A cluster runs v1.36 and is to be upgraded to v1.37. On the first control plane node the administrator cannot find a v1.37 package. What has to change first?',
        code: plain(`$ cat /etc/apt/sources.list.d/kubernetes.list
deb [signed-by=/etc/apt/keyrings/kubernetes-apt-keyring.gpg] https://pkgs.k8s.io/core:/stable:/v1.36/deb/ /

$ sudo apt-get update && apt-cache madison kubeadm | head -n 2
   kubeadm | 1.36.4-1.1 | https://pkgs.k8s.io/core:/stable:/v1.36/deb  Packages
   kubeadm | 1.36.3-1.1 | https://pkgs.k8s.io/core:/stable:/v1.36/deb  Packages`),
        correct:
          'The repository line must point to `v1.37`: each minor version has its own package repository',
        wrong: [
          'The hold must be lifted with `apt-mark unhold kubeadm`: held packages hide newer versions from `apt-cache`',
          'Nothing on the node: v1.37 packages appear in the `v1.36` repository once v1.36 reaches its end of life',
          'The keyring must be deleted: one signing key is valid for a single minor version of the packages',
        ],
        why: 'The community repositories on pkgs.k8s.io are split by minor version, and the minor version is part of the URL. A node that points at `v1.36` only ever sees 1.36 patch releases, so an upgrade starts by changing the repository to the target minor version and running `apt-get update`. A hold stops installation, not listing.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-cluster-lifecycle-ports',
    3,
    'For each listener, ask who its clients are: every node, only the API server, or only the component itself.',
    [
      {
        key: 'who-needs-what',
        question:
          'A firewall between the control plane node and the worker nodes is being written. The listing shows the listeners on the control plane node, all on their default ports. Which statements are right?',
        code: plain(`cp-1$ sudo ss -tlnp | grep -E 'kube|etcd'
LISTEN  *:6443         users:(("kube-apiserver"))
LISTEN  10.0.0.11:2379 users:(("etcd"))
LISTEN  10.0.0.11:2380 users:(("etcd"))
LISTEN  *:10250        users:(("kubelet"))
LISTEN  127.0.0.1:10259 users:(("kube-scheduler"))
LISTEN  127.0.0.1:10257 users:(("kube-controller-manager"))`),
        right: [
          'Workers must be able to reach TCP 6443 on this node, because every component talks to the API server',
          'The control plane must be able to reach TCP 10250 on each worker, where the kubelet API listens',
        ],
        wrong: [
          'Workers must be able to reach TCP 2379 on this node, because the kubelet reads its Pods from etcd',
          'Workers must be able to reach TCP 10259 on this node, because the kubelet asks the scheduler for Pods',
          'Workers must be able to reach TCP 2380 on this node, because joining nodes become etcd peers',
        ],
        why: 'Only the API server is used by everything, on 6443. etcd (2379 for clients, 2380 for peers) is used by the API server and by other etcd members, never by a kubelet. The scheduler and controller manager ports serve only the components themselves. In the other direction the API server connects to the kubelet on 10250, for example for `kubectl logs` and `kubectl exec`.',
      },
    ],
  ),

  // ------------------------------------------------------------ kubeadm init
  ...scenarioFamily(
    'k8s-cluster-lifecycle-init',
    1,
    'kubeadm writes files; ask which program reads each of them afterward.',
    [
      {
        key: 'manifests',
        question:
          '`kubeadm init` has finished on a new control plane node. What are the files in this directory, and which program acts on them?',
        code: plain(`cp-1$ ls /etc/kubernetes/manifests
etcd.yaml  kube-apiserver.yaml  kube-controller-manager.yaml  kube-scheduler.yaml`),
        correct:
          'Static Pod manifests: the kubelet on this node runs the control plane components from them',
        wrong: [
          'Deployment manifests: the API server applies them to itself each time it starts on this node',
          'Templates: kubeadm copies them to every worker node that joins the cluster later on',
          'Backups: kubeadm keeps them to restore the control plane after a failed upgrade',
        ],
        why: 'kubeadm runs the control plane as static Pods. It writes one manifest per component into `/etc/kubernetes/manifests`, and the kubelet, which watches that directory, starts the containers without needing an API server first. That is how a cluster can bootstrap itself. Workers get no such files, and upgrade backups are kept elsewhere, under `/etc/kubernetes/tmp`.',
      },
      {
        key: 'kubeconfig',
        difficulty: 2,
        question:
          'Right after a successful `kubeadm init`, an ordinary user on the control plane node runs kubectl and gets this error. What is missing?',
        code: plain(`cp-1$ kubectl get nodes
The connection to the server localhost:8080 was refused - did you specify the right host or port?`),
        correct:
          'A kubeconfig for the user: copy `/etc/kubernetes/admin.conf` to `$HOME/.kube/config` and make the user its owner',
        wrong: [
          'A running API server: start it with `systemctl start kube-apiserver`, since kubeadm leaves that service disabled',
          'A Pod network add-on: until one is installed the API server refuses every connection from kubectl',
          'A bootstrap token: create one with `kubeadm token create` and pass it to kubectl with `--token`',
        ],
        why: 'Without a kubeconfig, kubectl falls back to `localhost:8080`, where nothing listens. `kubeadm init` writes the administrator kubeconfig to `/etc/kubernetes/admin.conf` and prints the commands that copy it to `$HOME/.kube/config`. The API server is a static Pod, not a systemd service, and it answers before any network add-on exists. Bootstrap tokens are for joining nodes.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-cluster-lifecycle-init-result',
    2,
    'Separate what kubeadm sets up itself from what it only tells you to do next.',
    [
      {
        key: 'done-already',
        question:
          '`kubeadm init` ends with the output below on a machine that already had a container runtime. Which things has it done at this point?',
        code: plain(`Your Kubernetes control-plane has initialized successfully!

To start using your cluster, you need to run the following as a regular user:

  mkdir -p $HOME/.kube
  sudo cp -i /etc/kubernetes/admin.conf $HOME/.kube/config
  sudo chown $(id -u):$(id -g) $HOME/.kube/config

You should now deploy a Pod network to the cluster.
...
kubeadm join 10.0.0.11:6443 --token p7w2ke.0v9d3mzq5t1xy8ha \\
        --discovery-token-ca-cert-hash sha256:3b1f...c7d2`),
        right: [
          'Generated a certificate authority and the component certificates under `/etc/kubernetes/pki`',
          'Created a bootstrap token that other machines can use to join the cluster',
        ],
        wrong: [
          'Installed a Pod network add-on, so that Pods on different nodes can reach each other',
          'Copied the administrator kubeconfig into the home directory of the current user',
          'Removed the taint from this node, so that ordinary workloads are scheduled on it',
        ],
        why: 'kubeadm creates the certificates, the kubeconfig files in `/etc/kubernetes`, the static Pod manifests and a bootstrap token, and it deploys CoreDNS and kube-proxy. It does not choose a Pod network: that add-on is installed by the administrator, as the output says. Copying `admin.conf` is also left to the user, and the control plane node keeps its `NoSchedule` taint.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-cluster-lifecycle-cni',
    2,
    'One piece is deliberately not installed by kubeadm. Ask which objects wait for it.',
    [
      {
        key: 'before-network',
        question:
          'A control plane node was initialized a minute ago and nothing else was installed. Which observations are expected until a Pod network add-on is applied?',
        code: plain(`cp-1$ kubectl get nodes
cp-1$ kubectl get pods -n kube-system`),
        right: [
          'The node `cp-1` is listed with the status `NotReady`',
          'The CoreDNS Pods are listed with the status `Pending`',
        ],
        wrong: [
          'The `kube-apiserver-cp-1` Pod is listed with the status `Pending`',
          'The `etcd-cp-1` Pod is listed with the status `CrashLoopBackOff`',
          'The `kube-scheduler-cp-1` Pod is missing from the list entirely',
        ],
        why: 'Until a CNI plugin is installed the kubelet reports that the network is not ready, so the node is `NotReady` and CoreDNS, which needs a Pod network, stays `Pending`. That is by design, because kubeadm leaves the choice of plugin to you. The static control plane Pods use the host network and run regardless, which is why kubectl works at all.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-cluster-lifecycle-endpoint',
    4,
    'One flag names the address of this node; another names the address that every node will use for the control plane.',
    [
      {
        key: 'future-ha',
        question:
          'A team creates its first cluster with this command. In a few months it wants to add two more control plane nodes behind a load balancer. What is wrong with the command for that plan?',
        code: plain(`cp-1$ sudo kubeadm init \\
        --apiserver-advertise-address=10.0.0.11 \\
        --pod-network-cidr=10.244.0.0/16`),
        correct:
          'It sets no `--control-plane-endpoint`, and kubeadm cannot turn a cluster created without one into a highly available cluster',
        wrong: [
          'It omits `--upload-certs`, and the control plane certificates can only ever be shared at the moment the cluster is created',
          'It sets `--apiserver-advertise-address`, which fixes the cluster to a single API server for as long as it exists',
          'It sets `--pod-network-cidr` before the load balancer exists, and the load balancer has to hand out the Pod addresses',
        ],
        why: '`--control-plane-endpoint` is the shared address, ideally a DNS name, that kubelets and kubeconfig files use for the control plane; later it can point to a load balancer. Without it everything is tied to the address of the first node, and kubeadm does not support converting such a cluster. The certificates can be uploaded again at any time with `kubeadm init phase upload-certs --upload-certs`.',
      },
    ],
  ),

  // ------------------------------------------------------------------ Joining
  ...scenarioFamily(
    'k8s-cluster-lifecycle-join',
    3,
    'A join needs two kinds of credentials, and they do not live equally long.',
    [
      {
        key: 'expired-token',
        question:
          'A cluster was created three days ago. A new worker is joined with the command that `kubeadm init` printed at the time, and the join fails. What is the usual fix?',
        code: plain(`worker-3$ sudo kubeadm join 10.0.0.11:6443 --token p7w2ke.0v9d3mzq5t1xy8ha \\
        --discovery-token-ca-cert-hash sha256:3b1f...c7d2
[preflight] Running pre-flight checks
(the join then fails: the token is not accepted)

cp-1$ sudo kubeadm token list
(no tokens are listed)`),
        correct:
          'Run `sudo kubeadm token create --print-join-command` on `cp-1` and use the command it prints',
        wrong: [
          'Run `sudo kubeadm init` on `cp-1` once more, which prints a join command with a fresh token',
          'Run `sudo kubeadm reset` on `worker-3` and repeat the same join command afterward',
          'Run `sudo kubeadm certs renew all` on `cp-1`, which makes the old token valid again',
        ],
        why: 'A bootstrap token created by `kubeadm init` expires after 24 hours by default, which is why the list is empty. `kubeadm token create --print-join-command` makes a new token and prints the complete join command, including the CA hash. Running `kubeadm init` again would try to create a second cluster. Certificates have nothing to do with bootstrap tokens.',
      },
      {
        key: 'certificate-key',
        difficulty: 4,
        question:
          'The first control plane node was initialized with `--upload-certs` five hours ago. A second control plane node now runs the printed command and fails while fetching the shared certificates. The bootstrap token is still listed as valid. What should be done?',
        code: plain(`cp-2$ sudo kubeadm join k8s-api.corp.example:6443 --token p7w2ke.0v9d3mzq5t1xy8ha \\
        --discovery-token-ca-cert-hash sha256:3b1f...c7d2 \\
        --control-plane --certificate-key 9a41...e0b7`),
        correct:
          'Run `sudo kubeadm init phase upload-certs --upload-certs` on `cp-1` and join with the new certificate key',
        wrong: [
          'Run `sudo kubeadm token create` on `cp-1`, because the certificate key is derived from the bootstrap token',
          'Run `sudo kubeadm certs renew all` on `cp-1`, because the control plane certificates expire after two hours',
          'Remove `--control-plane` from the command, join as a worker, and label the node as a control plane node',
        ],
        why: 'With `--upload-certs` the shared control plane certificates are stored encrypted in the `kubeadm-certs` Secret, which is deleted after two hours together with its key. The upload phase can be repeated on an existing control plane node and prints a new key. The token lives 24 hours and is independent of that key. A node that joined as a worker runs no control plane components, whatever its labels say.',
      },
    ],
  ),

  // ------------------------------------------------------- High availability
  ...selectFamily(
    'k8s-cluster-lifecycle-ha-topology',
    3,
    'Look at where the etcd members run, and what else runs on the same machines.',
    [
      {
        key: 'stacked',
        question:
          'A highly available cluster built with kubeadm shows these etcd Pods. Which statements about its topology are right?',
        code: plain(`$ kubectl get pods -n kube-system -o wide | grep etcd
etcd-cp-1   1/1   Running   0   91d   10.0.0.11   cp-1
etcd-cp-2   1/1   Running   0   91d   10.0.0.12   cp-2
etcd-cp-3   1/1   Running   0   91d   10.0.0.13   cp-3`),
        right: [
          'It is the stacked topology, which kubeadm sets up by default on control plane nodes',
          'Losing one of these machines removes an API server and an etcd member at the same time',
        ],
        wrong: [
          'It is the external etcd topology, which needs six machines for the control plane',
          'Every API server reaches the three etcd members through the load balancer on port 6443',
          'Worker nodes connect to these etcd members directly to read the Pods assigned to them',
        ],
        why: 'etcd runs as a static Pod on each control plane node: that is the stacked topology and the kubeadm default. It needs fewer machines than external etcd, at the price that one failed machine costs both an API server and an etcd member. In a stacked cluster each API server talks to its local etcd member, and the load balancer fronts only the API servers. Nodes never talk to etcd.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-cluster-lifecycle-quorum',
    2,
    'etcd accepts a change only when more than half of all members agree. Work out that number first.',
    [
      {
        key: 'three-members',
        question:
          'The etcd cluster of a control plane has these members. How many of them can be lost at the same time while the cluster still accepts changes?',
        code: plain(`$ etcdctl member list -w table   (endpoint and certificate options omitted)
+------------------+---------+------+------------------------+
|        ID        | STATUS  | NAME |       PEER ADDRS       |
+------------------+---------+------+------------------------+
| 2c7d1e09a4b3f611 | started | cp-1 | https://10.0.0.11:2380 |
| 7e02b9c4d15a83f0 | started | cp-2 | https://10.0.0.12:2380 |
| c91a44e7b2d05f38 | started | cp-3 | https://10.0.0.13:2380 |
+------------------+---------+------+------------------------+`),
        correct: 'One: two of the three members still form a majority',
        wrong: [
          'Two: a single member is enough as long as it is the leader',
          'None: every member must confirm a change before it counts',
          'Two: the surviving member serves changes in a degraded mode',
        ],
        why: 'etcd needs a quorum, a majority of all members, to commit a change. With three members the majority is two, so one member may fail. With two members gone the last one cannot form a majority and stops accepting writes, leader or not. This is also why even member counts add nothing: four members still tolerate only one failure.',
      },
      {
        key: 'two-zones',
        difficulty: 5,
        question:
          'A stacked control plane is spread over two zones as shown, behind one load balancer. Zone A loses power completely. What happens to the cluster?',
        code: plain(`NODE       ROLE            ZONE
cp-1       control-plane   zone-a
cp-2       control-plane   zone-a
cp-3       control-plane   zone-b
worker-1   worker          zone-a
worker-2   worker          zone-b
worker-3   worker          zone-b`),
        correct:
          'etcd on `cp-3` has no quorum, so the API accepts no changes; Pods already running on `worker-2` and `worker-3` keep running',
        wrong: [
          'etcd on `cp-3` becomes the leader, so the API on `cp-3` keeps accepting changes; only the capacity of zone A is lost',
          'etcd on `cp-3` has no quorum, so the kubelets on `worker-2` and `worker-3` stop the Pods that are running there',
          'etcd on `cp-3` keeps serving changes, but no Pods are scheduled because the scheduler leader ran in zone A',
        ],
        why: 'Three etcd members need two for a quorum, and zone A held two of them. The member on `cp-3` is healthy but alone, so nothing can be written: no new Pods, no rescheduling. The kubelets do not stop containers just because the control plane is unavailable, so existing workloads continue. Three control plane nodes survive the loss of a zone only when they are in three zones.',
      },
    ],
  ),

  // ------------------------------------------------------------------ Upgrades
  ...scenarioFamily(
    'k8s-cluster-lifecycle-upgrade',
    3,
    'The control plane goes first, one node at a time, and only one of its nodes decides the new version for the cluster.',
    [
      {
        key: 'order',
        question:
          'This kubeadm cluster is to be upgraded to v1.37. In which order is the upgrade carried out?',
        code: plain(`$ kubectl get nodes
NAME       STATUS   ROLES           AGE    VERSION
cp-1       Ready    control-plane   201d   v1.36.4
cp-2       Ready    control-plane   201d   v1.36.4
cp-3       Ready    control-plane   201d   v1.36.4
worker-1   Ready    <none>          200d   v1.36.4
worker-2   Ready    <none>          200d   v1.36.4`),
        correct:
          '`kubeadm upgrade apply` on one control plane node, `kubeadm upgrade node` on the other two, then the workers one at a time',
        wrong: [
          '`kubeadm upgrade node` on the workers one at a time, then `kubeadm upgrade apply` on each of the control plane nodes',
          '`kubeadm upgrade apply` on all three control plane nodes at the same moment, then all workers together',
          'New kubelet packages on all five nodes first, then a single `kubeadm upgrade apply` on one control plane node',
        ],
        why: 'A kubelet must never be newer than the API server, so the control plane is upgraded before the workers. The first control plane node runs `kubeadm upgrade plan` and `kubeadm upgrade apply`, the others run `kubeadm upgrade node`, one node at a time. Each node then gets its new kubelet and kubectl packages. Workers follow, drained one by one so that capacity remains.',
      },
      {
        key: 'kubelet-version',
        difficulty: 4,
        question:
          'After a successful `kubeadm upgrade apply`, the node list still shows the old version for the node. Why, and what comes next on this node?',
        code: plain(`cp-1$ sudo kubeadm upgrade apply v1.37.2
...
[upgrade/successful] SUCCESS! Your cluster was upgraded to "v1.37.2". Enjoy!

cp-1$ kubectl get nodes
NAME   STATUS   ROLES           AGE    VERSION
cp-1   Ready    control-plane   201d   v1.36.4`),
        correct:
          '`VERSION` is the kubelet version: drain the node, upgrade the `kubelet` and `kubectl` packages, restart the kubelet and uncordon',
        wrong: [
          '`VERSION` is the API server version, cached by kubectl: delete `$HOME/.kube/cache` and run the command once more',
          '`VERSION` changes only for the whole cluster: it stays at the old value until the last worker has been upgraded',
          '`VERSION` shows that the upgrade was rolled back: run `kubeadm upgrade apply --force` to repeat the upgrade',
        ],
        why: '`kubeadm upgrade apply` replaces the static Pods of the control plane, but the kubelet is a package on the host and kubeadm does not touch it. The column shows the version each kubelet reports. The remaining steps are the drain, the new `kubelet` and `kubectl` packages, `systemctl daemon-reload` and `systemctl restart kubelet`, and `kubectl uncordon`.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-cluster-lifecycle-skew',
    3,
    'A kubelet may lag behind the API server by a limited number of minor versions, and may never be ahead of any API server it can reach.',
    [
      {
        key: 'kubelet-range',
        question:
          'The control plane of a cluster has been upgraded to v1.37, one minor version at a time, while some workers were left behind. Which kubelets are outside the supported version skew?',
        code: plain(`$ kubectl get nodes
NAME       STATUS   ROLES           VERSION
cp-1       Ready    control-plane   v1.37.2
worker-a   Ready    <none>          v1.37.2
worker-b   Ready    <none>          v1.35.9
worker-c   Ready    <none>          v1.34.12
worker-d   Ready    <none>          v1.33.10`),
        correct: 'Only `worker-d`',
        wrong: [
          '`worker-c` and `worker-d`',
          '`worker-b`, `worker-c` and `worker-d`',
          'No worker: all four kubelets are supported',
        ],
        why: 'A kubelet may be up to three minor versions older than the API server and never newer. With the API server at v1.37, kubelets at v1.36, v1.35 and v1.34 are supported; v1.33 is four behind. Such a node must be upgraded, which for a kubelet is also done one minor version at a time with a drain.',
      },
      {
        key: 'mixed-control-plane',
        difficulty: 5,
        question:
          'An upgrade from v1.36 to v1.37 is half done: two of three API servers are upgraded and all three are behind one load balancer. To save time, an engineer wants to start upgrading the kubelets on the workers to v1.37.2 now. Is that supported?',
        code: plain(`COMPONENT             NODE   VERSION
kube-apiserver        cp-1   v1.37.2
kube-apiserver        cp-2   v1.37.2
kube-apiserver        cp-3   v1.36.4   (not upgraded yet)
kubelet (5 workers)          v1.36.4`),
        correct:
          'No: a kubelet must not be newer than any API server it may reach, and the load balancer can send it to `cp-3`',
        wrong: [
          'Yes: a kubelet may differ from the API server by up to three minor versions, in either direction',
          'Yes: two upgraded API servers are the majority, and the skew policy looks at the majority version',
          'No: the kubelets on the control plane nodes must reach v1.37.2 before any API server is upgraded',
        ],
        why: 'The skew policy allows a kubelet to be older than the API server but not newer. While API servers of two versions are in service, the allowed kubelet versions are narrowed to what the oldest one permits, so v1.37 kubelets have to wait until `cp-3` is upgraded. This is the reason for the fixed order: all API servers first, then the kubelets.',
      },
    ],
  ),

  // ------------------------------------------------------- Cordon and drain
  ...scenarioFamily(
    'k8s-cluster-lifecycle-cordon',
    1,
    'One command only changes where new Pods may go.',
    [
      {
        key: 'running-pods',
        question:
          'An administrator runs the first command on a worker that hosts twelve application Pods. What happens to those Pods?',
        code: plain(`$ kubectl cordon worker-2
node/worker-2 cordoned
$ kubectl get nodes worker-2
NAME       STATUS                     ROLES    AGE    VERSION
worker-2   Ready,SchedulingDisabled   <none>   200d   v1.37.2`),
        correct: 'They keep running there; only new Pods are no longer scheduled to `worker-2`',
        wrong: [
          'They are evicted one by one, and their controllers recreate them on other nodes',
          'They keep running, but they are removed from the endpoints of their Services',
          'They are stopped and start again on the same node after `kubectl uncordon`',
        ],
        why: '`kubectl cordon` marks the node unschedulable, which the status shows as `SchedulingDisabled`. It affects the scheduler only: existing Pods are not touched and keep serving traffic. Removing them is the job of `kubectl drain`, which cordons the node first and then evicts the Pods.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-cluster-lifecycle-drain-flags',
    2,
    'A drain refuses to continue where it would destroy something silently. Each flag accepts one such loss.',
    [
      {
        key: 'daemonsets',
        question:
          'A drain stops as shown. After the administrator repeats it with the flag that makes the drain continue, what has happened to the two Pods named in the error?',
        code: plain(`$ kubectl drain worker-2
node/worker-2 cordoned
(the command stops with an error: it cannot delete the DaemonSet-managed Pods
 kube-system/kube-proxy-7xk2p and kube-system/net-agent-m4q8z)`),
        correct: 'They are still running on `worker-2`: the drain skips them',
        wrong: [
          'They were evicted, and the DaemonSets recreated them on other nodes',
          'They were deleted and come back after `kubectl uncordon worker-2`',
          'They were moved to the control plane nodes for the maintenance',
        ],
        why: 'With `--ignore-daemonsets` the drain leaves DaemonSet Pods alone. Evicting them would be pointless: a DaemonSet runs one Pod per node, and its controller ignores the unschedulable mark and would put the Pod straight back. These Pods are node-local services such as networking and stay as long as the node is in the cluster.',
      },
      {
        key: 'emptydir',
        difficulty: 3,
        question:
          'A drain refuses to evict a Pod of a Deployment because the Pod uses an `emptyDir` volume. What does the administrator accept by adding `--delete-emptydir-data`?',
        code: plain(`$ kubectl drain worker-2 --ignore-daemonsets
(the command stops with an error: it cannot delete Pods with local storage,
 and names reports/render-cache-6c9f7d5b8-tq4wz)`),
        correct:
          'The contents of the volume are lost: the replacement Pod starts with an empty directory on another node',
        wrong: [
          'The contents of the volume are copied to the node on which the replacement Pod is scheduled',
          'The Pod is skipped and keeps running on the drained node together with the DaemonSet Pods',
          'The volume is converted into a PersistentVolumeClaim, so that the data survives the eviction',
        ],
        why: 'An `emptyDir` lives on the node and exists only as long as its Pod. Evicting the Pod deletes the data, and the drain wants that confirmed. The flag is the confirmation; nothing is copied or converted. For a cache that is fine. Data that must survive belongs in a PersistentVolume.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-cluster-lifecycle-drain-pdb',
    4,
    'Compare the number of Pods the budget demands with the number that exists.',
    [
      {
        key: 'zero-allowed',
        question:
          'A drain repeats the last two lines without end. Which action lets the drain finish without the application ever dropping below its budget?',
        code: plain(`$ kubectl get pdb -n shop
NAME       MIN AVAILABLE   MAX UNAVAILABLE   ALLOWED DISRUPTIONS   AGE
cart-pdb   2               N/A               0                     40d
$ kubectl get deployment cart -n shop
NAME   READY   UP-TO-DATE   AVAILABLE   AGE
cart   2/2     2            2           40d

$ kubectl drain worker-1 --ignore-daemonsets
evicting pod shop/cart-5d8f7c9b6-k2lmn
error when evicting pods/"cart-5d8f7c9b6-k2lmn" -n "shop" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.`),
        correct:
          'Scale `cart` to three replicas, so that one Pod can be evicted while two remain available',
        wrong: [
          'Repeat the drain with `--force`, which makes it skip the check of PodDisruptionBudgets',
          'Repeat the drain with `--delete-emptydir-data`, which evicts Pods that hold a budget',
          'Run `kubectl uncordon worker-1` and drain again, so that the budget is recalculated',
        ],
        why: 'The budget requires two available Pods and there are exactly two, so no voluntary disruption is allowed and every eviction is refused. A third replica, which lands on another node because `worker-1` is cordoned, raises the allowed disruptions to one. `--force` is about Pods without a controller and does not bypass budgets. Draining uses evictions precisely so that budgets are honored.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-cluster-lifecycle-drain-result',
    3,
    'A drain acts through the API on the Node object and on Pods. Ask what it never touches.',
    [
      {
        key: 'after-drain',
        question: 'This drain has completed. Which statements describe the node now?',
        code: plain(`$ kubectl drain worker-4 --ignore-daemonsets
node/worker-4 cordoned
...
node/worker-4 drained`),
        right: [
          'It stays unschedulable until someone runs `kubectl uncordon worker-4`',
          'Its Pods were removed through evictions, which respect PodDisruptionBudgets',
        ],
        wrong: [
          'Its Node object was deleted, so it has to join the cluster again afterward',
          'Its kubelet was stopped, so that the kubelet package can be upgraded safely',
          'Its DaemonSet Pods were rescheduled to the other workers of the cluster',
        ],
        why: '`kubectl drain` cordons the node and evicts its Pods, waiting for them to terminate gracefully. It changes nothing on the machine: the kubelet keeps running and the Node object stays. After the maintenance the node takes new Pods again only once it is uncordoned. DaemonSet Pods are skipped, not moved.',
      },
    ],
  ),

  // ----------------------------------------------------------------- etcd
  ...scenarioFamily(
    'k8s-cluster-lifecycle-etcd-backup',
    2,
    'etcd is its own TLS server with its own certificate authority; a snapshot is taken from a live member over that connection.',
    [
      {
        key: 'contents',
        question:
          'A nightly job on a control plane node saves an etcd snapshot. What does the file `etcd-snap.db` protect against losing?',
        code: plain(`cp-1$ sudo ETCDCTL_API=3 etcdctl --endpoints=https://127.0.0.1:2379 \\
        (certificate options omitted) snapshot save /var/backups/etcd-snap.db`),
        correct:
          'The state of the cluster as stored through the API: Deployments, Services, ConfigMaps, Secrets and all other objects',
        wrong: [
          'The data that applications wrote to their PersistentVolumes, which etcd replicates between the nodes',
          'The container images that were pulled to the nodes, so that a rebuilt cluster starts without a registry',
          'The certificates and keys under `/etc/kubernetes/pki`, which etcd keeps for the control plane nodes',
        ],
        why: 'etcd is the database behind the API server: every object you can read with kubectl is stored there, and a snapshot is a copy of that database. Volume contents live in the storage system, images in registries and on node disks, and the control plane certificates are files on the control plane nodes. Each of those needs a backup of its own.',
      },
      {
        key: 'save-command',
        difficulty: 3,
        question:
          'The etcd static Pod on a control plane node runs with these flags. With `P=/etc/kubernetes/pki` set in the shell, which command saves a snapshot on this node?',
        code: yaml(`# /etc/kubernetes/manifests/etcd.yaml (excerpt)
    - --cert-file=/etc/kubernetes/pki/etcd/server.crt
    - --key-file=/etc/kubernetes/pki/etcd/server.key
    - --trusted-ca-file=/etc/kubernetes/pki/etcd/ca.crt
    - --client-cert-auth=true
    - --listen-client-urls=https://127.0.0.1:2379,https://10.0.0.11:2379`),
        correct:
          '`etcdctl --endpoints=https://127.0.0.1:2379 --cacert=$P/etcd/ca.crt --cert=$P/etcd/server.crt --key=$P/etcd/server.key snapshot save snap.db`',
        wrong: [
          '`etcdctl --endpoints=https://127.0.0.1:6443 --cacert=$P/etcd/ca.crt --cert=$P/etcd/server.crt --key=$P/etcd/server.key snapshot save snap.db`',
          '`etcdctl --endpoints=https://127.0.0.1:2379 --cacert=$P/ca.crt --cert=$P/apiserver.crt --key=$P/apiserver.key snapshot save snap.db`',
          '`etcdctl --endpoints=http://127.0.0.1:2379 snapshot save snap.db`',
        ],
        why: 'The member listens for clients on port 2379 with TLS and demands a client certificate signed by the etcd CA, so `etcdctl` needs the endpoint, `--cacert`, `--cert` and `--key` from the `etcd` directory. Port 6443 is the API server. The cluster CA in `pki/ca.crt` is a different authority from `pki/etcd/ca.crt`, and a plain HTTP request without a certificate is refused.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-cluster-lifecycle-etcd-restore',
    4,
    'The restore tool works on files, not on a running member. Ask what that means for the directory and for the API servers.',
    [
      {
        key: 'precautions',
        question:
          'A control plane with a single etcd member is restored from a snapshot with this command. Which statements about the restore are right?',
        code: plain(
          `cp-1$ sudo etcdutl --data-dir /var/lib/etcd-restored snapshot restore /var/backups/etcd-snap.db`,
        ),
        right: [
          'The command creates `/var/lib/etcd-restored`, and etcd must then be started with that directory',
          'The API server should be stopped for the restore and started again afterward',
        ],
        wrong: [
          'The command connects to the running member on port 2379 and replaces its data in place',
          'The command merges the snapshot with the objects that were created after it was taken',
          '`etcdctl snapshot restore` is the current tool, and `etcdutl` is its deprecated predecessor',
        ],
        why: '`etcdutl` works directly on data files: it writes a new data directory from the snapshot and talks to no server. etcd then has to be pointed at that directory. API servers must not run against etcd while it is being restored. The result is the state at snapshot time, with nothing merged. Restoring with `etcdctl` is the deprecated form; `etcdutl` replaced it.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-cluster-lifecycle-etcd-datadir',
    5,
    'A container sees a host directory only through a volume. Find the line that names the host side.',
    [
      {
        key: 'host-path',
        question:
          'On a kubeadm control plane node a snapshot was restored into the host directory `/var/lib/etcd-restored`. The etcd manifest still reads as below. Which change makes etcd serve the restored data?',
        code: yaml(`# /etc/kubernetes/manifests/etcd.yaml (excerpt)
spec:
  containers:
  - command:
    - etcd
    - --data-dir=/var/lib/etcd
    volumeMounts:
    - mountPath: /var/lib/etcd
      name: etcd-data
  volumes:
  - hostPath:
      path: /var/lib/etcd
      type: DirectoryOrCreate
    name: etcd-data`),
        correct:
          'Set `hostPath.path` of the `etcd-data` volume to `/var/lib/etcd-restored`; the kubelet then recreates the etcd Pod from the file',
        wrong: [
          'Set only `--data-dir` to `/var/lib/etcd-restored`; the kubelet then mounts that host directory into the container by itself',
          'Edit nothing and run `kubectl apply -f` on this file, because static Pods take their volumes from the API server',
          'Edit nothing and copy the snapshot file over `/var/lib/etcd/member/snap/db` while the etcd container is running',
        ],
        why: 'Inside the container etcd reads `/var/lib/etcd`, and the `hostPath` volume decides which host directory that is. Pointing the volume at the restored directory is enough, and because the kubelet watches the manifest directory it replaces the Pod. Changing only `--data-dir` names a path in the container that no volume backs, so etcd would start empty. A static Pod is not managed with `kubectl apply`, and a snapshot is not a data directory.',
      },
    ],
  ),

  // ------------------------------------------------------------ Certificates
  ...scenarioFamily(
    'k8s-cluster-lifecycle-certs',
    3,
    'Renewing writes new files on one node. Ask which processes still hold the old ones in memory, and on which nodes.',
    [
      {
        key: 'renew',
        question:
          'A kubeadm cluster with three control plane nodes has not been upgraded for almost a year. What has to be done before these certificates expire?',
        code: plain(`cp-1$ sudo kubeadm certs check-expiration
CERTIFICATE                EXPIRES                  RESIDUAL TIME   CERTIFICATE AUTHORITY   EXTERNALLY MANAGED
admin.conf                 Jan 05, 2027 08:12 UTC   9d                                      no
apiserver                  Jan 05, 2027 08:12 UTC   9d              ca                      no
apiserver-etcd-client      Jan 05, 2027 08:12 UTC   9d              etcd-ca                 no
...
CERTIFICATE AUTHORITY   EXPIRES                  RESIDUAL TIME   EXTERNALLY MANAGED
ca                      Jan 03, 2036 08:12 UTC   9y              no`),
        correct:
          'Run `kubeadm certs renew all` on each control plane node, then restart the control plane static Pods there',
        wrong: [
          'Run `kubeadm certs renew all` on one control plane node; the other two fetch the new files from it',
          'Restart the kubelet on each control plane node, which issues these certificates again at startup',
          'Run `kubeadm init phase certs all` on each node, which replaces certificates that already exist',
        ],
        why: 'Certificates issued by kubeadm are valid for one year. `kubeadm certs renew all` renews them with the CA on that node, so it is run on every control plane node, and the components must be restarted because not all of them reload certificate files. kubeadm also renews them during every control plane upgrade, which is why regularly upgraded clusters never get here. The kubelet rotates only its own certificate.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-cluster-lifecycle-pki',
    4,
    'Three authorities sign different things, and one key pair is not a certificate at all.',
    [
      {
        key: 'layout',
        question:
          'A kubeadm control plane node has these files. Which statements about them are right?',
        code: plain(`cp-1$ sudo ls /etc/kubernetes/pki
apiserver.crt              apiserver-kubelet-client.crt  etcd                    sa.key
apiserver.key              apiserver-kubelet-client.key  front-proxy-ca.crt      sa.pub
apiserver-etcd-client.crt  ca.crt                        front-proxy-ca.key
apiserver-etcd-client.key  ca.key                        front-proxy-client.crt  (...)`),
        right: [
          '`ca.key` is the private key of the cluster certificate authority: whoever has it can issue trusted certificates',
          '`sa.key` and `sa.pub` are the key pair used to sign and to verify ServiceAccount tokens',
        ],
        wrong: [
          '`apiserver-etcd-client.crt` is signed by `ca.crt`, the same authority that signed `apiserver.crt`',
          '`ca.crt` is valid for one year and is replaced whenever `kubeadm certs renew all` is run',
          '`etcd` is the directory in which etcd stores the data that a snapshot is taken from',
        ],
        why: 'kubeadm creates a cluster CA (`ca.crt`, `ca.key`), a separate etcd CA under `pki/etcd` and a front proxy CA. The certificate with which the API server logs in to etcd is signed by the etcd CA. CA certificates are valid for ten years and are not rotated by `kubeadm certs renew`. The `sa` files are a plain key pair for ServiceAccount tokens. etcd data lives in `/var/lib/etcd`.',
      },
    ],
  ),
];

const packaging: readonly QuestionSource[] = [
  // --------------------------------------------------------------------- Helm
  ...scenarioFamily(
    'k8s-packaging-extensions-helm-concepts',
    1,
    'Helm has three nouns: the package, the place packages come from, and an installed instance of a package.',
    [
      {
        key: 'release',
        question: 'What does the single line of this output describe?',
        code: plain(`$ helm list -n store
NAME   NAMESPACE   REVISION   UPDATED                                   STATUS     CHART           APP VERSION
shop   store       3          2026-12-14 10:02:11.482915 +0000 UTC      deployed   webshop-2.4.1   5.0.2`),
        correct:
          'A release named `shop`: one installed instance of the chart `webshop`, now at its third revision',
        wrong: [
          'A chart named `shop` at version 3, which is stored in a chart repository named `store`',
          'A repository named `shop`, which offers three versions of the chart named `webshop`',
          'A Deployment named `shop` with three replicas, which the chart `webshop` created',
        ],
        why: 'A chart is the package, a repository or OCI registry is where charts are published, and a release is one installation of a chart in a cluster, with a name and a namespace. The same chart can be installed many times as different releases. Every install, upgrade and rollback adds a revision to the release, which is the number shown here.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-helm-install',
    2,
    'Read the command as: release name, then chart, then flags. Which flag speaks about the chart, and which about the cluster?',
    [
      {
        key: 'create-namespace',
        question:
          'The chart `webshop` from the repository `acme` is to be installed as the release `shop`. The first attempt fails. Which command installs it into `store`?',
        code: plain(`$ helm install shop acme/webshop -n store
(the command fails: the namespace "store" does not exist)`),
        correct: '`helm install shop acme/webshop -n store --create-namespace`',
        wrong: [
          '`helm install shop acme/webshop --set namespace=store`',
          '`helm install store/shop acme/webshop`',
          '`helm install shop acme/webshop -n store --generate-name`',
        ],
        why: '`-n` chooses the namespace of the release, and Helm creates that namespace only when `--create-namespace` is given. `--set namespace=store` merely sets a chart value with that name, which most charts do not even read. A release name contains no namespace, and `--generate-name` replaces the name argument instead of creating anything.',
      },
      {
        key: 'latest-stable',
        difficulty: 3,
        question:
          'The repository offers the chart versions listed below. Which chart version does the last command install?',
        code: plain(`$ helm search repo acme/webshop --versions --devel
NAME           CHART VERSION   APP VERSION   DESCRIPTION
acme/webshop   3.0.0-rc.1      6.0.0         Storefront and cart services
acme/webshop   2.4.1           5.0.2         Storefront and cart services
acme/webshop   2.3.0           5.0.0         Storefront and cart services

$ helm install shop acme/webshop -n store`),
        correct: '`2.4.1`, the latest stable version',
        wrong: [
          '`3.0.0-rc.1`, the highest version in the repository',
          '`2.3.0`, the oldest version that is still offered',
          'None: without `--version` the command is refused',
        ],
        why: 'Without `--version`, Helm installs the latest stable version of the chart. Pre-releases such as a release candidate are considered only with `--devel`, which is why the search needed that flag to list one. In a pipeline, pin the chart with `--version 2.4.1`, so that a new publication does not change what is deployed.',
      },
      {
        key: 'oci',
        difficulty: 3,
        question:
          'A chart is published in an OCI registry, as the pull below shows. Which command installs that version as the release `shop`?',
        code: plain(`$ helm pull oci://registry.acme.example/charts/webshop --version 2.4.1
Pulled: registry.acme.example/charts/webshop:2.4.1
Digest: sha256:7c1e...04ab`),
        correct: '`helm install shop oci://registry.acme.example/charts/webshop --version 2.4.1`',
        wrong: [
          '`helm install shop registry.acme.example/charts/webshop --version 2.4.1`',
          '`helm install shop oci://registry.acme.example/charts --version 2.4.1`',
          '`helm install shop oci://registry.acme.example/charts/webshop --set version=2.4.1`',
        ],
        why: 'A chart in an OCI registry is addressed directly with an `oci://` reference that ends in the chart name, and the version is chosen with `--version`. No `helm repo add` is involved. Without the scheme Helm looks for a repository alias, without the chart name the reference is incomplete, and `--set version=...` only sets a value inside the chart.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-helm-values',
    2,
    'Order the sources from weakest to strongest: what the chart ships, what a file says, what the command line says.',
    [
      {
        key: 'set-wins',
        question:
          'A chart is installed with the files and the command below. How many replicas does the release ask for?',
        code: plain(`# webshop/values.yaml (shipped with the chart)
replicaCount: 1
image:
  tag: "5.0.2"

# prod.yaml
replicaCount: 3

$ helm install shop ./webshop -f prod.yaml --set replicaCount=5`),
        correct: '5: a value given with `--set` overrides the same key from a values file',
        wrong: [
          '3: a values file given with `-f` overrides the command line',
          '1: the `values.yaml` of the chart cannot be overridden for this key',
          '8: numeric values from several sources are added up',
        ],
        why: 'The `values.yaml` in the chart holds the defaults. A file passed with `-f` overrides them key by key, and `--set` is merged on top with the highest precedence. Keys that nobody overrides, such as `image.tag` here, keep the default from the chart. With several `-f` files the rightmost one wins.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-helm-upgrade',
    3,
    'Ask where each value of the new revision comes from: the previous revision, the defaults of the chart, or this command line.',
    [
      {
        key: 'upgrade-install',
        difficulty: 2,
        question:
          'A deployment pipeline runs this one command on every commit. What does it do on the very first run, when no release named `shop` exists in `store`?',
        code: plain(
          `$ helm upgrade --install shop acme/webshop -n store --create-namespace -f prod.yaml`,
        ),
        correct: 'It installs the chart as a new release, exactly as `helm install` would',
        wrong: [
          'It fails, because an upgrade needs an existing release to compare with',
          'It only renders the manifests and prints them, without creating anything',
          'It adds the repository `acme` first and stops, so that the next run can install',
        ],
        why: 'With `--install` (short `-i`), `helm upgrade` runs an install when no release of that name exists and an upgrade otherwise. That makes one command safe to repeat, which is why pipelines use it. `--create-namespace` applies to that install. Rendering only is the job of `helm template`.',
      },
      {
        key: 'reuse-values',
        question:
          'A release was installed with the first command. Later the second command is run with the same chart version. Which values does the new revision use?',
        code: plain(`$ helm install shop acme/webshop -n store --set replicaCount=4 --set image.tag=5.0.1
...
$ helm upgrade shop acme/webshop -n store --reuse-values --set image.tag=5.0.2`),
        correct: '`replicaCount` 4 and `image.tag` 5.0.2',
        wrong: [
          '`replicaCount` 4 and `image.tag` 5.0.1',
          'The chart default for `replicaCount`, and `image.tag` 5.0.2',
          'The chart defaults for both `replicaCount` and `image.tag`',
        ],
        why: '`--reuse-values` starts from the values of the last revision and merges the overrides of this command on top, with priority for the new ones. So the replica count from the install survives and the tag is replaced..',
      },
      {
        key: 'reset-values',
        difficulty: 4,
        question:
          'The chart default for `replicaCount` is 1. A release that ran with four replicas has only one after this upgrade. Why?',
        code: plain(`$ helm get values shop -n store
USER-SUPPLIED VALUES:
image:
  tag: 5.0.1
replicaCount: 4

$ helm upgrade shop acme/webshop -n store --reset-values --set image.tag=5.0.2`),
        correct:
          '`--reset-values` discards the earlier overrides: the revision is built from the chart defaults plus this command line',
        wrong: [
          '`--reset-values` restores the values of revision 1, and the release was first installed with a single replica',
          '`--set` replaces the whole set of user-supplied values, whichever of the other value flags are given',
          '`helm upgrade` always scales a Deployment down to one replica first and then scales up in the background',
        ],
        why: 'With `--reset-values` Helm forgets what earlier revisions were given and starts from the values built into the chart; only `image.tag` is supplied now, so `replicaCount` falls back to 1. To keep earlier overrides, pass the same values file on every upgrade, which is the reproducible habit, or use `--reuse-values`.',
      },
      {
        key: 'reset-then-reuse',
        difficulty: 5,
        question:
          'Chart version 3.0.0 adds a new key `probes.path` with a default in its `values.yaml`, and its templates use it. The release has run with the overrides below. An upgrade with `--reuse-values` fails to render because `probes.path` is empty. Which command keeps the overrides and takes the new defaults?',
        code: plain(`$ helm get values shop -n store
USER-SUPPLIED VALUES:
replicaCount: 4
resources:
  limits:
    memory: 512Mi`),
        correct:
          '`helm upgrade shop acme/webshop -n store --version 3.0.0 --reset-then-reuse-values`',
        wrong: [
          '`helm upgrade shop acme/webshop -n store --version 3.0.0 --reset-values`',
          '`helm upgrade shop acme/webshop -n store --version 3.0.0 --reuse-values --force-replace`',
          '`helm rollback shop -n store` followed by `helm upgrade shop acme/webshop -n store --reuse-values`',
        ],
        why: '`--reuse-values` carries the values of the last revision forward and does not go back to the values built into the new chart, so a default that did not exist before is missing. `--reset-then-reuse-values` first resets to the defaults of the new chart and then applies the overrides of the last release. `--reset-values` alone would drop the replica count and the memory limit. `--force-replace` is about how objects are updated, not about values.',
      },
      {
        key: 'rollback-on-failure',
        difficulty: 4,
        question:
          'The image tag in this upgrade does not exist, so the new Pods never become ready. In which state is the release when the command returns?',
        code: plain(`$ helm upgrade shop acme/webshop -n store -f prod.yaml \\
        --set image.tag=5.0.9 --rollback-on-failure --timeout 2m`),
        correct:
          'The command fails after about two minutes, and Helm has rolled the release back to the last successful revision',
        wrong: [
          'The command fails after about two minutes, and the failed revision stays in place until someone rolls it back',
          'The command fails after about two minutes, and Helm has uninstalled the release together with its history',
          'The command keeps waiting, because this flag switches the timeout off until every Pod is ready',
        ],
        why: '`--rollback-on-failure` makes Helm wait for the resources to become ready, up to `--timeout`, and roll back to the previous successful release when that fails. In Helm 3 the flag was called `--atomic`, a name Helm 4 still accepts with a deprecation warning. Without it the failed revision would remain. Removing everything is what the flag does for `helm install`, not for an upgrade.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-packaging-extensions-helm-rollback',
    3,
    'Helm never rewrites history. Ask what a rollback adds, and what it changes in the cluster.',
    [
      {
        key: 'new-revision',
        question:
          'A release has the history below. Then `helm rollback shop 1 -n store` succeeds. Which statements are right afterward?',
        code: plain(`$ helm history shop -n store
REVISION   UPDATED                    STATUS       CHART           APP VERSION   DESCRIPTION
1          Mon Dec  7 09:10:44 2026   superseded   webshop-2.3.0   5.0.0         Install complete
2          Thu Dec 10 14:31:02 2026   superseded   webshop-2.4.1   5.0.2         Upgrade complete
3          Mon Dec 14 10:02:11 2026   deployed     webshop-2.4.1   5.0.2         Upgrade complete`),
        right: [
          'The history has a revision 4, which is the deployed one',
          'The objects in the cluster are those of chart `webshop-2.3.0` with the values of revision 1',
        ],
        wrong: [
          'Revisions 2 and 3 have been removed from the history',
          'Revision 1 is marked `deployed` again and no revision was added',
          'Only the values were restored; the chart stays `webshop-2.4.1`',
        ],
        why: 'A rollback is itself a new revision: Helm applies the chart and values that revision 1 recorded and stores the result as revision 4, with a description that names the target. Earlier revisions stay in the history as `superseded`, so you can still move forward again. Called without a revision number, `helm rollback` goes back to the previous release.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-helm-uninstall',
    2,
    'Ask what Helm keeps about a release once it is gone, and which flag changes that.',
    [
      {
        key: 'history-gone',
        question:
          'A release is removed by mistake. An hour later the team tries to bring it back with a rollback, which fails as shown. Why?',
        code: plain(`$ helm uninstall shop -n store
release "shop" uninstalled
...
$ helm rollback shop 3 -n store
(the command fails: no release named "shop" is found)`),
        correct:
          '`helm uninstall` removes the release history together with the objects, unless `--keep-history` is given',
        wrong: [
          '`helm uninstall` keeps the history for one hour only, and the rollback came a few minutes too late',
          '`helm rollback` can restore an uninstalled release only when the namespace is given with `--namespace`',
          '`helm uninstall` moves the history to the `default` namespace, where the rollback has to be run',
        ],
        why: 'Uninstalling deletes the resources of the release and its release records, which frees the name for reuse. Only with `--keep-history` does a record remain, visible with `helm list --uninstalled`. Here the way back is a new `helm install` with the same chart version and values, which is one more reason to keep values in files under version control.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-packaging-extensions-helm-inspect',
    3,
    'Two of these commands look at a chart, two at a release. Sort them first.',
    [
      {
        key: 'four-commands',
        question: 'Which statements about these four commands are right?',
        code: plain(`$ helm template shop acme/webshop -f prod.yaml
$ helm show values acme/webshop
$ helm get manifest shop -n store
$ helm get values shop -n store`),
        right: [
          '`helm template` renders the manifests locally and creates nothing in the cluster',
          '`helm get manifest` prints the manifests that the release `shop` installed',
        ],
        wrong: [
          '`helm show values` prints the values that the release `shop` was installed with',
          '`helm get values` prints the default values of the chart, without any overrides',
          '`helm template` needs an existing release named `shop` to compare the output with',
        ],
        why: '`helm template` and `helm show values` work on a chart: the first renders it with the given values without contacting a release, the second prints the `values.yaml` of the chart, its defaults. The `helm get` commands read a release from the cluster: `manifest` is what was generated for it, and `values` are the overrides that the user supplied, or everything with `--all`.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-packaging-extensions-helm-chart',
    2,
    'Each file of a chart has one job: describe the package, hold the defaults, or be rendered.',
    [
      {
        key: 'structure',
        question: 'A chart has the layout and metadata below. Which statements are right?',
        code: plain(`webshop/
  Chart.yaml
  values.yaml
  templates/
    deployment.yaml
    service.yaml
    NOTES.txt

# Chart.yaml
apiVersion: v2
name: webshop
version: 2.4.1
appVersion: "5.0.2"`),
        right: [
          '`values.yaml` holds the defaults that `-f` and `--set` override at install time',
          '`version` is the version of the chart, and `appVersion` that of the application it deploys',
        ],
        wrong: [
          'The files in `templates/` are sent to the cluster unchanged, without being rendered',
          '`apiVersion: v2` means that the chart can only be installed with Helm 2',
          '`appVersion` is the Kubernetes version that the chart requires in the cluster',
        ],
        why: 'Helm renders every file in `templates/` with the values and sends the result to Kubernetes. The defaults for those values are in `values.yaml`. `Chart.yaml` describes the package: `version` changes whenever the chart changes, while `appVersion` only tells you which application version it deploys. `apiVersion: v2` is the chart format introduced with Helm 3 and still used by Helm 4.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-helm-repo',
    2,
    'Ask where `helm search repo` gets its list from at the moment you type it.',
    [
      {
        key: 'stale-index',
        question:
          'The publisher released chart version 2.5.0 an hour ago, but this workstation still shows the older one. What is missing?',
        code: plain(`$ helm repo add acme https://charts.acme.example      (run three weeks ago)
"acme" has been added to your repositories

$ helm search repo acme/webshop
NAME           CHART VERSION   APP VERSION   DESCRIPTION
acme/webshop   2.4.1           5.0.2         Storefront and cart services`),
        correct:
          '`helm repo update`, because the search reads a local copy of the repository index',
        wrong: [
          '`helm repo add acme` once more, because a repository entry expires after two weeks',
          '`helm search hub webshop`, because `helm search repo` never lists the newest version',
          '`helm upgrade shop acme/webshop`, because the index is refreshed by the next upgrade',
        ],
        why: '`helm repo add` stores the name and URL of a repository and downloads its index once. `helm search repo` and `helm install acme/...` then work from that cached index, so a new chart version is invisible until `helm repo update` fetches the index again. `helm search hub` searches the Artifact Hub, a different catalog.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-helm-crds',
    4,
    'Helm treats one directory of a chart with special caution, because what it contains is shared by the whole cluster.',
    [
      {
        key: 'not-upgraded',
        question:
          'Version 2.0.0 of a chart ships a changed CustomResourceDefinition in its `crds/` directory. After the upgrade below, the definition in the cluster is still the old one. Why?',
        code: plain(`backup-operator/
  Chart.yaml
  crds/
    backups.ops.acme.example.yaml
  templates/
    deployment.yaml

$ helm upgrade backup-operator acme/backup-operator -n backup-system --version 2.0.0
Release "backup-operator" has been upgraded. Happy Helming!`),
        correct:
          'Helm creates the definitions in `crds/` only when a chart is installed; it does not change or delete them on upgrade',
        wrong: [
          'Helm applies the definitions in `crds/` only after every Pod of the new revision has become ready',
          'Helm renders the files in `crds/` as templates, and the changed definition rendered to an empty document',
          'Helm upgrades the definitions in `crds/` only when the upgrade is run with the `--reset-values` flag',
        ],
        why: 'A CRD is cluster-wide, and deleting one deletes every object of its type, so Helm is deliberately careful: files in `crds/` are created at install time if they are absent, and are never upgraded, rolled back or removed by Helm. They are also plain YAML that is not templated. A changed definition has to be applied by an administrator, for example with `kubectl apply`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Kustomize
  ...scenarioFamily(
    'k8s-packaging-extensions-kustomize-commands',
    1,
    'One of the two commands talks to the cluster.',
    [
      {
        key: 'build-only',
        question:
          'A directory contains a `kustomization.yaml`. What does the first of these two commands do?',
        code: plain(`$ kubectl kustomize overlays/prod
$ kubectl apply -k overlays/prod`),
        correct:
          'It prints the manifests that the kustomization produces and changes nothing in the cluster',
        wrong: [
          'It creates the objects in the cluster and prints the name of each one that was created',
          'It rewrites the YAML files in `overlays/prod` with the customized result of the build',
          'It checks the kustomization against the cluster and prints only the objects that differ',
        ],
        why: '`kubectl kustomize <dir>` builds the kustomization and writes the resulting YAML to standard output, which makes it the way to review what would be applied. `kubectl apply -k <dir>` builds the same output and applies it. Neither modifies the source files: Kustomize leaves the original manifests untouched. Comparing with the cluster is `kubectl diff -k`.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-packaging-extensions-kustomize-transform',
    2,
    'These fields are applied to everything listed under `resources`, in the output only.',
    [
      {
        key: 'prefix-namespace',
        question:
          'The two files contain a Deployment and a Service that are both named `cart`. Which statements about the output of `kubectl kustomize .` are right?',
        code: yaml(`# kustomization.yaml
apiVersion: kustomize.config.k8s.io/v1beta1
kind: Kustomization
namespace: store
namePrefix: prod-
resources:
  - deployment.yaml
  - service.yaml`),
        right: [
          'The Deployment is named `prod-cart`',
          'Both objects have `metadata.namespace: store`',
        ],
        wrong: [
          'The Service keeps the name `cart`, because a prefix applies to workloads only',
          'A Namespace object named `store` is added to the output',
          'The files `deployment.yaml` and `service.yaml` are rewritten on disk',
        ],
        why: '`namePrefix` is put in front of the name of every resource, the Service included, and `namespace` sets the namespace of every namespaced resource. Kustomize does not invent objects: the namespace itself must exist or be listed as a resource. The input files are never modified; the changes exist only in the built output.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-kustomize-images',
    2,
    'The entry matches containers by the image name they use now.',
    [
      {
        key: 'new-tag',
        question:
          'The Deployment in `deployment.yaml` has the two containers shown. Which images does the built Deployment use?',
        code: yaml(`# deployment.yaml (excerpt)
      containers:
        - name: web
          image: nginx:1.25
        - name: sync
          image: busybox:1.36

# kustomization.yaml
resources:
  - deployment.yaml
images:
  - name: nginx
    newTag: "1.27.3"`),
        correct: '`nginx:1.27.3` and `busybox:1.36`',
        wrong: [
          '`nginx:1.27.3` and `busybox:1.27.3`',
          '`nginx:1.25` and `busybox:1.36`',
          '`nginx:1.25-1.27.3` and `busybox:1.36`',
        ],
        why: 'An `images` entry selects containers whose image name is `nginx`, whatever tag they have, and replaces the tag with `newTag`; `newName` would replace the name and `digest` would pin a digest. Other images are not touched. This is how an overlay or a pipeline sets the version to deploy without a patch.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-kustomize-labels',
    3,
    'A label can be added in three places of a workload: on the object, in its selector, and on the Pods it creates.',
    [
      {
        key: 'labels-default',
        question:
          'A kustomization contains only what is shown, and `deployment.yaml` holds a Deployment. Where does the label `team: checkout` appear in the built Deployment?',
        code: yaml(`# kustomization.yaml
resources:
  - deployment.yaml
labels:
  - pairs:
      team: checkout`),
        correct: 'In `metadata.labels` of the Deployment only',
        wrong: [
          'In `metadata.labels`, in `spec.selector` and in the Pod template',
          'In `metadata.labels` and in the Pod template, but not in `spec.selector`',
          'In the Pod template only, so that the Pods carry it',
        ],
        why: 'The `labels` field adds its pairs to the metadata of each resource. Selectors and Pod templates are left alone unless the entry sets `includeSelectors: true` (metadata, selectors and templates) or `includeTemplates: true` (metadata and templates). That default is the difference from the older `commonLabels`, which always changes selectors too.',
      },
      {
        key: 'common-labels',
        difficulty: 4,
        question:
          'The Deployment `cart` has been running for months, applied from this kustomization. Then the last two lines are added, and `kubectl apply -k .` is refused for the Deployment because `spec.selector` is immutable. What explains the error, and what is the current way to add the label?',
        code: yaml(`# kustomization.yaml
resources:
  - deployment.yaml
  - service.yaml
commonLabels:
  team: checkout`),
        correct:
          '`commonLabels` also adds the label to selectors; a `labels` entry with `pairs` adds it without changing them',
        wrong: [
          '`commonLabels` was removed from Kustomize; renaming the field to `labels` with the same map is all it takes',
          '`commonLabels` may only be used on new objects; the Deployment has to be deleted and created again',
          '`commonLabels` needs keys with a domain prefix; `acme.example/team` would have been accepted',
        ],
        why: '`commonLabels` writes the label into metadata, selectors and Pod templates. The selector of an existing Deployment cannot be changed, so the API server rejects the update. `commonLabels` is deprecated in Kustomize 5 in favor of `labels`, whose entries have the form `pairs:` plus optional switches and which leaves selectors alone by default. Deleting the Deployment would work, at the price of an outage.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-kustomize-patches',
    3,
    'One kind of patch looks like a partial manifest and finds its object by itself. The other is a list of operations and has to be told.',
    [
      {
        key: 'json6902-target',
        question:
          'The build of this kustomization fails, because Kustomize cannot tell which object the patch is for. What is missing?',
        code: yaml(`# replicas.yaml
- op: replace
  path: /spec/replicas
  value: 5

# kustomization.yaml
resources:
  - deployment.yaml
  - service.yaml
patches:
  - path: replicas.yaml`),
        correct:
          'A `target` next to `path` that selects the Deployment, for example by `kind` and `name`',
        wrong: [
          'An entry for `replicas.yaml` under `resources`, so that the patch is loaded as an object',
          'The operation `add` in place of `replace`, because `replace` works on lists only',
          'A leading `apiVersion` and `kind` in `replicas.yaml`, which every JSON patch must carry',
        ],
        why: 'A JSON 6902 patch is a list of operations on paths and says nothing about the object, so the `patches` entry must name a `target` (group, version, kind, name, or selectors). A strategic merge patch is different: it is a partial manifest whose `apiVersion`, `kind` and `metadata.name` identify the object. A patch file is never listed under `resources`.',
      },
      {
        key: 'merge-by-name',
        difficulty: 5,
        question:
          'The base Deployment `cart` has one container, named `api`. An overlay adds the strategic merge patch below to raise its memory limit. What does the build produce?',
        code: yaml(`# deployment.yaml (excerpt)
      containers:
        - name: api
          image: registry.acme.example/cart:5.0.2

# memory.yaml, listed under patches
apiVersion: apps/v1
kind: Deployment
metadata:
  name: cart
spec:
  template:
    spec:
      containers:
        - name: app
          resources:
            limits:
              memory: 512Mi`),
        correct:
          'A Deployment with two containers: `api` as before, and a container `app` that has a memory limit but no image',
        wrong: [
          'A Deployment with one container, `api`, which now has the memory limit: a single container is matched by position',
          'A Deployment with one container, `app`, which has the memory limit: a list in a patch replaces the list in the base',
          'No Deployment: the build stops with an error, because the patch names a container that the base does not have',
        ],
        why: 'In a strategic merge patch the `containers` list is merged by the `name` of each entry. An entry whose name matches is merged into that container; an entry with an unknown name is added as a new container. The build therefore succeeds, and the API server later rejects the Deployment because `app` has no image. The patch must say `name: api`.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-kustomize-generators',
    3,
    'The generated name is not the name you wrote. Ask what the extra part is computed from, and who else must know it.',
    [
      {
        key: 'hash-suffix',
        question:
          'The Deployment in `deployment.yaml` reads its environment from a ConfigMap by the name `cart-config`. What does the build produce?',
        code: yaml(`# deployment.yaml (excerpt)
          envFrom:
            - configMapRef:
                name: cart-config

# kustomization.yaml
resources:
  - deployment.yaml
configMapGenerator:
  - name: cart-config
    literals:
      - LOG_LEVEL=info`),
        correct:
          'A ConfigMap named `cart-config-` plus a hash of its content, and a Deployment whose reference is rewritten to that name',
        wrong: [
          'A ConfigMap named `cart-config-` plus a hash of its content, and a Deployment that still refers to `cart-config`',
          'A ConfigMap named exactly `cart-config`, and a Deployment with an annotation that holds a hash of the content',
          'A Deployment whose container has `LOG_LEVEL` as a plain `env` entry, and no ConfigMap object at all',
        ],
        why: '`configMapGenerator` and `secretGenerator` create the object from literals, files or env files and append a suffix that is a hash of the content. Kustomize also updates the references to that name in the resources it builds, so the Deployment points at the generated ConfigMap. The suffix can be switched off with `generatorOptions.disableNameSuffixHash`.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-packaging-extensions-kustomize-generator-change',
    4,
    'Follow the chain: content, name, reference, Pod template.',
    [
      {
        key: 'new-content',
        question:
          'This kustomization was applied last week together with a Deployment that references `cart-config`. Today the literal is changed to `LOG_LEVEL=debug` and `kubectl apply -k .` is run again, without any pruning option. Which statements are right?',
        code: yaml(`# kustomization.yaml
resources:
  - deployment.yaml
configMapGenerator:
  - name: cart-config
    literals:
      - LOG_LEVEL=info`),
        right: [
          'A ConfigMap with a different name is created, because the suffix is computed from the content',
          'The Deployment rolls out new Pods, because its Pod template now refers to the new name',
        ],
        wrong: [
          'The ConfigMap from last week is updated in place and keeps its name',
          'The ConfigMap from last week is deleted by the same command',
          'The running Pods read the new value without being replaced',
        ],
        why: 'New content gives a new hash and therefore a new ConfigMap name. The reference in the Pod template changes with it, and a changed Pod template is what triggers a rollout: this is the point of the suffix, since editing a ConfigMap in place restarts nothing. `kubectl apply` does not delete objects that vanished from the input, so the old ConfigMap stays until someone removes it.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-packaging-extensions-kustomize-overlays',
    3,
    'An overlay lists a base as a resource and describes only the differences.',
    [
      {
        key: 'prod-overlay',
        question:
          'The Deployment `cart` in the base has `replicas: 2`. Which statements describe what `kubectl apply -k overlays/prod` does?',
        code: yaml(`# base/kustomization.yaml
resources:
  - deployment.yaml
  - service.yaml

# overlays/prod/kustomization.yaml
resources:
  - ../../base
namespace: store-prod
replicas:
  - name: cart
    count: 6`),
        right: [
          'It applies a Deployment `cart` with six replicas in the namespace `store-prod`',
          'It leaves the files in `base` as they are, so another overlay still starts from two replicas',
        ],
        wrong: [
          'It applies the base first with two replicas and then scales the Deployment with a second request',
          'It fails, because `resources` may list files but not a directory with a kustomization',
          'It applies only the Deployment, because the overlay does not mention the Service',
        ],
        why: 'A base is a directory with its own kustomization; an overlay refers to it under `resources` and adds changes, here a namespace and a replica count. Kustomize builds one result in memory and applies that, so the Deployment is created with six replicas directly, and the Service of the base comes along. The base knows nothing about its overlays and is not modified.',
      },
    ],
  ),

  // ------------------------------------------------- CRDs and operators
  ...scenarioFamily(
    'k8s-packaging-extensions-crd',
    2,
    'A definition names a group, a version and a kind. An object of the new type is addressed with exactly those.',
    [
      {
        key: 'header',
        question:
          'This definition has been applied to a cluster. How does a manifest for an object of the new type begin?',
        code: yaml(`apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: backups.ops.acme.example
spec:
  group: ops.acme.example
  scope: Namespaced
  names:
    plural: backups
    singular: backup
    kind: Backup
    shortNames:
      - bkp
  versions:
    - name: v1
      served: true
      storage: true
      schema:
        openAPIV3Schema:
          type: object
          properties:
            spec:
              type: object
              properties:
                schedule:
                  type: string
                retainDays:
                  type: integer`),
        correct: '`apiVersion: ops.acme.example/v1` and `kind: Backup`',
        wrong: [
          '`apiVersion: apiextensions.k8s.io/v1` and `kind: Backup`',
          '`apiVersion: ops.acme.example/v1` and `kind: CustomResource`',
          '`apiVersion: v1` and `kind: backups.ops.acme.example`',
        ],
        why: 'A custom resource is addressed like a built-in one: `apiVersion` is the group and a served version from the definition, `kind` is `spec.names.kind`. `apiextensions.k8s.io/v1` is the API of the definition itself, not of the objects it defines. The name of a CRD is always the plural name, a dot and the group.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-packaging-extensions-crd-behavior',
    3,
    'After the definition exists, the API server treats the new type like its own: it stores, lists and validates. Ask what it does not do.',
    [
      {
        key: 'like-builtin',
        question:
          'This definition has been applied and nothing else was installed. Which statements are right?',
        code: yaml(`apiVersion: apiextensions.k8s.io/v1
kind: CustomResourceDefinition
metadata:
  name: backups.ops.acme.example
spec:
  group: ops.acme.example
  scope: Namespaced
  names:
    plural: backups
    singular: backup
    kind: Backup
    shortNames:
      - bkp
  versions:
    - name: v1
      served: true
      storage: true
      schema:
        openAPIV3Schema:
          type: object
          properties:
            spec:
              type: object
              properties:
                retainDays:
                  type: integer`),
        right: [
          '`kubectl get bkp -n store` lists the objects of this type in the namespace `store`',
          'An object whose `spec.retainDays` is the text `ten` is rejected by the API server',
        ],
        wrong: [
          'Objects of this type are cluster-wide and cannot be placed in a namespace',
          'Applying the definition starts a controller that carries out the backups',
          'Objects of this type are kept outside etcd and need a kubectl plugin to be read',
        ],
        why: 'A CRD adds a REST resource to the API server. Its objects are stored in etcd, listed with `kubectl get` by plural, singular or short name, subject to RBAC, and validated against the OpenAPI schema of the version. `scope: Namespaced` makes them namespaced. What a CRD does not bring is behavior: nothing reacts to a `Backup` until a controller for it runs.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-packaging-extensions-operator',
    3,
    'An operator is two things. Check that both are present before blaming the object you created.',
    [
      {
        key: 'no-controller',
        question:
          'A `Backup` object was created two hours ago for an operator that should start a Job for it. No Job has appeared. What is the most likely cause, given this output?',
        code: plain(`$ kubectl get backups -n store
NAME      AGE
nightly   2h

$ kubectl get deployment -n backup-system
NAME              READY   UP-TO-DATE   AVAILABLE   AGE
backup-operator   0/0     0            0           30d

$ kubectl get events -n store
No resources found in store namespace.`),
        correct:
          'No controller is running: the Deployment of the operator has zero replicas, so nothing acts on the object',
        wrong: [
          'The definition is missing: without its CRD the object is stored but ignored by the API server',
          'The object is too new: custom resources are handed to their operator once every 24 hours',
          'The kube-controller-manager is down: it is the component that creates Jobs for custom resources',
        ],
        why: 'An operator is a CRD plus a controller, usually a Deployment, that watches the custom resources and makes the cluster match them. The object could be created and listed, so the CRD exists; with the controller scaled to zero the object is only data in etcd. The built-in controller manager knows nothing about custom types. Once the operator runs again it also picks up objects created in the meantime.',
      },
      {
        key: 'delete-crd',
        difficulty: 4,
        question:
          'To "reinstall the operator cleanly", an engineer runs this command in a cluster where forty `Backup` objects exist in several namespaces. What is the consequence?',
        code: plain(`$ kubectl delete crd backups.ops.acme.example
customresourcedefinition.apiextensions.k8s.io "backups.ops.acme.example" deleted`),
        correct: 'All forty `Backup` objects are deleted with the definition, in every namespace',
        wrong: [
          'The forty objects stay in etcd and are served again when the definition is recreated',
          'The command is refused for as long as objects of the type exist in any namespace',
          'Only the objects in the current namespace are deleted; the others become read-only',
        ],
        why: 'The objects of a custom type exist only through their definition. Deleting the CRD removes the API resource and all of its objects across all namespaces. That is why Helm never deletes CRDs on its own, and why a CRD is removed only after the custom resources have been exported or are known to be disposable.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-packaging-extensions-operator-parts',
    4,
    'Give each listed object one job: teach the API a type, run code, or grant permissions.',
    [
      {
        key: 'installed',
        question:
          'An operator was installed from its vendor manifests. Which statements about the objects it brought are right?',
        code: plain(`$ kubectl get crd | grep acme
backups.ops.acme.example        2026-12-01T09:14:02Z

$ kubectl get deployment -n backup-system
NAME              READY   UP-TO-DATE   AVAILABLE   AGE
backup-operator   1/1     1            1           26d

$ kubectl get clusterrolebinding | grep backup
backup-operator   ClusterRole/backup-operator   26d`),
        right: [
          'The Deployment runs the controller that watches `Backup` objects and acts on them',
          'The CRD only makes the API server accept the new type; by itself it performs no backup',
        ],
        wrong: [
          'The controller needs no permissions, because custom resources are not subject to RBAC',
          'The Pod of the operator takes over the work of the kube-controller-manager in `backup-system`',
          '`Backup` objects that existed before the controller started are ignored by it for good',
        ],
        why: 'Installing an operator means installing a CRD, a controller and the ServiceAccount and RBAC rules the controller needs to read its custom resources and to create the objects it manages. The controller reconciles: it compares every `Backup`, old or new, with the cluster and acts on the difference. It runs beside the built-in controllers and replaces none of them.',
      },
    ],
  ),

  // ------------------------------------------------------ CNI, CSI and CRI
  ...scenarioFamily(
    'k8s-packaging-extensions-interfaces',
    1,
    'Three interfaces, three jobs: running containers, connecting Pods, providing volumes. Decide which job the evidence is about.',
    [
      {
        key: 'cri',
        question:
          'The kubelet on a node is started with the endpoint shown, and `crictl` talks to the same socket. Which interface is spoken on it?',
        code: plain(`worker-1$ ps -o args= -C kubelet | tr ' ' '\\n' | grep runtime
--container-runtime-endpoint=unix:///run/containerd/containerd.sock

worker-1$ sudo crictl ps
CONTAINER       IMAGE           CREATED       STATE     NAME   ATTEMPT   POD ID
4be1c2a9f07d3   9d3e8a7c15b20   2 hours ago   Running   api    0         a7c31e5b9d402`),
        correct:
          'The Container Runtime Interface (CRI), between the kubelet and the container runtime',
        wrong: [
          'The Container Network Interface (CNI), between the kubelet and the network plugin',
          'The Container Storage Interface (CSI), between the kubelet and a storage driver',
          'The Kubernetes API, between the kubelet and the API server of the cluster',
        ],
        why: 'The kubelet does not start containers itself. It asks a container runtime such as containerd or CRI-O to pull images and to create sandboxes and containers, over gRPC on a local socket: that protocol is the CRI. `crictl` is a command-line client for the same interface, which makes it the tool for looking at containers on a node when kubectl is of no help.',
      },
      {
        key: 'csi-provisioner',
        difficulty: 3,
        question:
          'A PersistentVolumeClaim that uses this StorageClass stays `Pending`, and its events say that it is waiting for a volume to be created by an external provisioner. What is the cause?',
        code: plain(`$ kubectl get storageclass fast -o yaml | grep -E 'name:|provisioner:'
  name: fast
provisioner: block.csi.acme.example

$ kubectl get csidrivers
No resources found`),
        correct:
          'No CSI driver named `block.csi.acme.example` is installed, so nothing provisions the volume',
        wrong: [
          'No CNI plugin is installed, so the storage system cannot be reached over the Pod network',
          'No container runtime with CRI support is installed, so the kubelet cannot create the volume',
          'No StorageClass exists in the namespace of the claim, since a StorageClass is namespaced',
        ],
        why: 'The `provisioner` of a StorageClass is the name of the driver that creates volumes for it. With CSI that driver is extra software in the cluster, which registers itself as a CSIDriver object and runs a controller that answers such claims. If it is absent, the claim waits. Networking and the container runtime are other interfaces, and a StorageClass is cluster-scoped.',
      },
      {
        key: 'cni-sandbox',
        difficulty: 5,
        question:
          'New Pods on `worker-2` stay in `ContainerCreating`, while Pods on the other nodes start normally. The image is already present on `worker-2`. Which component should be examined, and what calls it?',
        code: plain(`$ kubectl describe pod cart-5d8f7c9b6-x8r2v -n store | tail -n 4
Events:
  Type     Reason                  Age   From     Message
  Warning  FailedCreatePodSandBox  12s   kubelet  Failed to create pod sandbox: ... failed to setup network for sandbox ...:
           plugin type="acmenet" failed (add): ...`),
        correct:
          'The CNI plugin on `worker-2`: the container runtime calls it when it sets up the sandbox of a Pod',
        wrong: [
          'The CNI plugin on the control plane: the scheduler calls it when it binds a Pod to `worker-2`',
          'The kube-proxy Pod on `worker-2`: the kubelet calls it to hand the new Pod its IP address',
          'The CSI driver on `worker-2`: the kubelet calls it to attach the network volume of the Pod',
        ],
        why: 'A Pod sandbox is the shared network namespace of the Pod. While creating it, the container runtime on the node invokes the CNI plugin configured there to add an interface and an address, and the event shows that call failing. It is local to the node, which fits a problem on one node only. kube-proxy implements Services and assigns no Pod addresses; CSI is about volumes.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-packaging-extensions-interface-failures',
    4,
    'For each symptom, name the job that is not being done, then the interface that owns that job.',
    [
      {
        key: 'symptom-to-interface',
        question:
          'A cluster uses the components below. Which pairs of a symptom and the interface to suspect first are right?',
        code: plain(`$ kubectl get nodes -o wide      (some columns omitted)
NAME       STATUS   VERSION   CONTAINER-RUNTIME
worker-1   Ready    v1.37.2   containerd://2.1.4

$ kubectl get csidrivers
NAME                     ATTACHREQUIRED   PODINFOONMOUNT   ...
block.csi.acme.example   true             false            ...

worker-1$ ls /etc/cni/net.d
10-acmenet.conflist`),
        right: [
          'A node is `NotReady` and reports that the network plugin is not initialized: CNI',
          'Pods stay in `ContainerCreating` with events about a volume that cannot be attached: CSI',
        ],
        wrong: [
          'A PersistentVolumeClaim stays `Pending` because no volume is provisioned for it: CRI',
          'The kubelet cannot connect to the containerd socket and starts no containers: CNI',
          'A new Pod gets no IP address because its sandbox network cannot be set up: CSI',
        ],
        why: 'CNI plugins give Pods their network: a missing or broken plugin shows up as a node that is not ready or as sandboxes that cannot be created. CSI drivers provision, attach and mount volumes: their failures show up on claims and as attach or mount events. The CRI connects the kubelet to the container runtime: when that link is down, no container starts on the node at all.',
      },
    ],
  ),
];

const troubleshooting: readonly QuestionSource[] = [
  // ------------------------------------------------------------------ Method
  ...scenarioFamily(
    'k8s-troubleshooting-method',
    1,
    'Before changing anything, ask the object that looks wrong to describe itself.',
    [
      {
        key: 'next-command',
        question:
          'A routine check of a cluster gives this output. Which command is the sensible next step toward the cause?',
        code: plain(`$ kubectl get nodes
NAME       STATUS     ROLES           AGE   VERSION
cp-1       Ready      control-plane   90d   v1.37.2
worker-1   Ready      <none>          90d   v1.37.2
worker-2   NotReady   <none>          90d   v1.37.2`),
        correct: '`kubectl describe node worker-2`, to read its conditions and recent events',
        wrong: [
          '`kubectl delete node worker-2`, so that the node registers again from scratch',
          '`kubectl logs worker-2`, to read the log of the node from the API server',
          '`kubectl drain worker-2 --force`, so that its Pods move before anything else',
        ],
        why: 'Troubleshooting goes from the symptom to the layer that causes it, and reading comes before acting. `kubectl describe node` shows the conditions the kubelet last reported, with reasons and messages, and the events of the node. `kubectl logs` works on Pods, not on nodes. Deleting or draining the node destroys evidence and fixes nothing.',
      },
    ],
  ),

  // ------------------------------------------------------------------- Nodes
  ...selectFamily(
    'k8s-troubleshooting-node-unknown',
    2,
    'Conditions are reported by the kubelet. Ask what it means when their status is no longer a report at all.',
    [
      {
        key: 'stopped-posting',
        question:
          'The node `worker-2` is `NotReady`, and its description contains the conditions below. Which statements are right?',
        code: plain(`$ kubectl describe node worker-2      (excerpt)
Conditions:
  Type             Status    Reason              Message
  ----             ------    ------              -------
  MemoryPressure   Unknown   NodeStatusUnknown   Kubelet stopped posting node status.
  DiskPressure     Unknown   NodeStatusUnknown   Kubelet stopped posting node status.
  PIDPressure      Unknown   NodeStatusUnknown   Kubelet stopped posting node status.
  Ready            Unknown   NodeStatusUnknown   Kubelet stopped posting node status.`),
        right: [
          'The kubelet on `worker-2` no longer reports: it is not running, or the node cannot reach the API server',
          'The investigation continues on the node itself, starting with `systemctl status kubelet`',
        ],
        wrong: [
          'The node is out of memory and disk space, because both pressure conditions have left `False`',
          'The API server is down, because it is the component that writes these conditions for every node',
          'The CNI plugin is missing on the node, because that is what the reason `NodeStatusUnknown` stands for',
        ],
        why: '`Unknown` means that the control plane has not heard from the kubelet for longer than its grace period; it says nothing about memory or disk. Either the kubelet is stopped or crashing, or the machine is down or cut off. The API server clearly works, since it answered this command. So the next evidence is on the node: the state of the kubelet service and its journal.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-troubleshooting-node-network',
    3,
    'Here the kubelet does report. Read the message of the one condition that is not as it should be.',
    [
      {
        key: 'cni-not-ready',
        question:
          'A worker joined the cluster ten minutes ago and stays `NotReady`. What does its description point to?',
        code: plain(`$ kubectl describe node worker-5      (excerpt)
Conditions:
  Type             Status   Reason                       Message
  ----             ------   ------                       -------
  MemoryPressure   False    KubeletHasSufficientMemory   kubelet has sufficient memory available
  DiskPressure     False    KubeletHasNoDiskPressure     kubelet has no disk pressure
  PIDPressure      False    KubeletHasSufficientPID      kubelet has sufficient PID available
  Ready            False    KubeletNotReady              container runtime network not ready: NetworkReady=false
                                                         reason:NetworkPluginNotReady message:Network plugin returns error:
                                                         cni plugin not initialized`),
        correct:
          'The Pod network: the CNI plugin is not set up on this node, so check the Pod of the network add-on that should run there',
        wrong: [
          'The kubelet: it has stopped, so the service must be started again with `systemctl start kubelet` on the node',
          'The container runtime: containerd is not running, so the kubelet cannot reach it over the CRI socket',
          'The kube-proxy: it has not written its forwarding rules yet, which keeps a node `NotReady` until it does',
        ],
        why: 'The kubelet is alive, since it reports fresh conditions, and the runtime answers, since the message quotes its status. What is missing is a working CNI configuration on the node, normally written by the DaemonSet Pod of the network add-on. If that Pod is absent, pending or crashing on this node, the node stays `NotReady`. kube-proxy has no influence on the `Ready` condition.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-troubleshooting-node-pressure',
    3,
    'A pressure condition is the kubelet saying that a resource of the node itself is running out. Ask what the kubelet and the scheduler do about it.',
    [
      {
        key: 'disk-pressure',
        question: 'A node shows the condition and the taint below. Which statements are right?',
        code: plain(`$ kubectl describe node worker-3      (excerpt)
Taints:             node.kubernetes.io/disk-pressure:NoSchedule
Conditions:
  Type             Status   Reason                       Message
  ----             ------   ------                       -------
  MemoryPressure   False    KubeletHasSufficientMemory   kubelet has sufficient memory available
  DiskPressure     True     KubeletHasDiskPressure       kubelet has disk pressure
  Ready            True     KubeletReady                 kubelet is posting ready status`),
        right: [
          'The kubelet may evict Pods from this node to reclaim disk space',
          'New Pods are not scheduled to this node unless they tolerate the taint',
        ],
        wrong: [
          'The node is `NotReady`, because any pressure condition sets `Ready` to `False`',
          'The PersistentVolumes used by Pods on this node are full',
          'The kubelet deletes container logs in `/var/log/pods` to end the pressure',
        ],
        why: '`DiskPressure` concerns the local file systems of the node, where images, writable container layers, `emptyDir` volumes and logs live. When free space falls below the eviction thresholds, the kubelet removes unused images and then evicts Pods, and the node is tainted so that the scheduler avoids it. The node is still `Ready`. Remote volumes are not part of this, and the remedy is to free or add node disk.',
      },
    ],
  ),

  // ----------------------------------------------------------------- Kubelet
  ...scenarioFamily(
    'k8s-troubleshooting-kubelet',
    2,
    'The kubelet is a systemd service with a journal and two files: its configuration and its credentials for the API server.',
    [
      {
        key: 'inactive',
        question:
          'A worker is `NotReady` since it was rebooted for a kernel update. Which command brings it back and keeps it from happening at the next reboot?',
        code: plain(`worker-2$ systemctl status kubelet --no-pager
● kubelet.service - kubelet: The Kubernetes Node Agent
     Loaded: loaded (/usr/lib/systemd/system/kubelet.service; disabled; preset: enabled)
     Active: inactive (dead)`),
        correct: '`sudo systemctl enable --now kubelet`',
        wrong: [
          '`sudo systemctl restart containerd`',
          '`kubectl uncordon worker-2`',
          '`sudo kubeadm upgrade node`',
        ],
        why: 'The unit is `disabled`, so systemd did not start the kubelet at boot, and `inactive (dead)` confirms that it is not running. `enable --now` starts it and registers it for the next boot. Without a kubelet nothing reports the node status. Restarting the runtime does not start the kubelet, and uncordoning only changes scheduling.',
      },
      {
        key: 'client-ca-path',
        difficulty: 4,
        question:
          'After a change by a colleague, the kubelet on a worker restarts every few seconds. Given this evidence, what is the fix?',
        code: plain(`worker-2$ sudo journalctl -u kubelet --no-pager | tail -n 1
... "command failed" err="failed to run Kubelet: unable to load client CA file /etc/kubernetes/pki/CA.crt: open /etc/kubernetes/pki/CA.crt: no such file or directory"

worker-2$ ls /etc/kubernetes/pki
ca.crt

worker-2$ sudo grep -rn 'CA.crt' /var/lib/kubelet/config.yaml /etc/kubernetes/kubelet.conf
/var/lib/kubelet/config.yaml:8:    clientCAFile: /etc/kubernetes/pki/CA.crt`),
        correct:
          'Correct the path to `ca.crt` in `/var/lib/kubelet/config.yaml` and restart the kubelet',
        wrong: [
          'Correct the path in `/etc/kubernetes/kubelet.conf`, the file that holds the kubelet settings, and restart the kubelet',
          'Run `kubeadm certs renew all` on the worker, which recreates a certificate authority file that has gone missing',
          'Correct the path in `/etc/kubernetes/manifests/kubelet.yaml` and wait for the static Pod of the kubelet to restart',
        ],
        why: 'The journal names the file the kubelet cannot open, the listing shows the real file name, and the search shows where the wrong path is written: the kubelet configuration file `/var/lib/kubelet/config.yaml`. `kubelet.conf` is the kubeconfig with which the kubelet logs in to the API server. The kubelet is a host service, not a static Pod, and the CA file itself is intact.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-troubleshooting-runtime',
    3,
    'The kubelet starts nothing by itself. Follow the socket it complains about.',
    [
      {
        key: 'containerd-down',
        question:
          'A worker is `NotReady`, and the kubelet keeps exiting with the message below. What has to be done on the node?',
        code: plain(`worker-4$ sudo journalctl -u kubelet --no-pager | tail -n 1
... "command failed" err="failed to run Kubelet: validate service connection: validate CRI v1 runtime API for endpoint \\"unix:///run/containerd/containerd.sock\\": rpc error: code = Unavailable desc = connection error: desc = \\"transport: Error while dialing: dial unix /run/containerd/containerd.sock: connect: no such file or directory\\""

worker-4$ systemctl is-active containerd
inactive`),
        correct:
          'Start the container runtime with `sudo systemctl enable --now containerd`; the kubelet then finds its socket',
        wrong: [
          'Install a Pod network add-on, because the socket is created by the CNI plugin of the node',
          'Run `sudo kubeadm reset` and join the node again, because its registration has been lost',
          'Edit `/etc/kubernetes/manifests`, because containerd runs as a static Pod of the kubelet',
        ],
        why: 'The kubelet talks to the container runtime over the CRI socket and refuses to run without it. The socket does not exist because containerd is not running, which `systemctl is-active` confirms. Once containerd is up, the kubelet, which systemd restarts automatically, connects and the node reports again. containerd is a host service: it is what runs static Pods, not one of them.',
      },
    ],
  ),

  // ------------------------------------------------------------- Static Pods
  ...selectFamily(
    'k8s-troubleshooting-static-pods',
    3,
    'Look at the owner of the Pod. Ask where its definition is stored: in the API, or in a file on one machine.',
    [
      {
        key: 'mirror',
        question:
          'On a kubeadm cluster a flag of the scheduler has to be changed. Which statements about this Pod are right?',
        code: plain(`$ kubectl get pod kube-scheduler-cp-1 -n kube-system -o yaml | grep -A 5 ownerReferences
  ownerReferences:
  - apiVersion: v1
    controller: true
    kind: Node
    name: cp-1
    uid: 0d6c0a3e-91c7-4b0e-8a57-2f6f1c0b7e11`),
        right: [
          'Editing `/etc/kubernetes/manifests/kube-scheduler.yaml` on `cp-1` makes the kubelet recreate the Pod with the change',
          '`kubectl delete pod kube-scheduler-cp-1 -n kube-system` removes only a mirror object, which the kubelet creates again',
        ],
        wrong: [
          '`kubectl edit pod kube-scheduler-cp-1 -n kube-system` is the way to change its flags permanently',
          '`kubectl rollout restart` on the Deployment `kube-scheduler` in `kube-system` restarts it',
          'Its manifest is stored in etcd, so the change has to wait until etcd is healthy',
        ],
        why: 'The control plane components of a kubeadm cluster are static Pods: the kubelet of the node runs them from files in `/etc/kubernetes/manifests` and watches that directory. What kubectl shows is a mirror Pod, owned by the Node, that only makes the static Pod visible. Deleting or editing the mirror does not change the real Pod. There is no Deployment behind it.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-troubleshooting-apiserver',
    4,
    'When kubectl cannot connect, the evidence is on the control plane node: is there a container, and what did it say last?',
    [
      {
        key: 'unknown-flag',
        question:
          'kubectl reports that the connection to `10.0.0.11:6443` was refused. An hour ago a colleague edited the API server manifest. On the control plane node you see the output below. What is the fix?',
        code: plain(`cp-1$ sudo crictl ps -a | grep kube-apiserver
3f9a1c7e5b2d0   6b1d0a9e4c7f2   20 seconds ago   Exited   kube-apiserver   14   91e0c5a7d3b18

cp-1$ sudo crictl logs 3f9a1c7e5b2d0 2>&1 | tail -n 1
Error: unknown flag: --authorization-modes`),
        correct:
          'Correct the flag in `/etc/kubernetes/manifests/kube-apiserver.yaml`; the kubelet restarts the Pod by itself',
        wrong: [
          'Correct the flag with `kubectl edit pod kube-apiserver-cp-1 -n kube-system` and delete the Pod',
          'Correct the flag in `/etc/kubernetes/admin.conf` and run `sudo systemctl restart kube-apiserver`',
          'Remove the container with `crictl rm`, so that the kubelet starts it without the faulty flag',
        ],
        why: 'The container exits at once because the program rejects a misspelled flag (the real one is `--authorization-mode`), and the attempt counter shows the kubelet retrying. The flags come from the static Pod manifest, so that file is where the fix goes, and the kubelet picks up the change. kubectl cannot be used while the API server is down. A removed container is recreated from the same manifest.',
      },
      {
        key: 'no-container',
        difficulty: 5,
        question:
          'kubectl reports that the connection to the API server was refused. Ten minutes ago the manifest `/etc/kubernetes/manifests/kube-apiserver.yaml` was edited by hand. Given this output, where is the reason to be found?',
        code: plain(`cp-1$ sudo crictl ps -a | grep -E 'kube-apiserver|etcd|kube-scheduler'
8c2e7f1a0b9d4   a3f5e1c7b9d02   3 weeks ago   Running   etcd             0   5d1b7c9e3a0f6
e41b9d3c7a205   c7e9a1b3d5f04   9 minutes ago Running   kube-scheduler   3   2f8a6c0e4b1d7
(no line for kube-apiserver, neither running nor exited)`),
        correct:
          'In the kubelet journal (`journalctl -u kubelet`): the kubelet could not turn the file into a Pod, so no container was ever created',
        wrong: [
          'In `crictl logs` of the API server container: its last lines name the flag or the certificate it could not accept',
          'In `kubectl logs kube-apiserver-cp-1 -n kube-system --previous`: the previous attempt recorded why it exited',
          'In the etcd log: etcd removes the API server container when the manifest no longer matches the stored Pod',
        ],
        why: 'With a wrong flag there would be an exited container and its log. Here there is no container at all, which means the failure is one step earlier: the kubelet reads the manifests, and a file that is not valid YAML or not a valid Pod is rejected by the kubelet, which says so in its own journal. kubectl needs the API server, and etcd has no part in starting static Pods.',
      },
      {
        key: 'etcd-first',
        difficulty: 4,
        question:
          'After a disk incident on the only control plane node, kubectl gets no connection. Three control plane containers restart again and again. Which component has to be repaired first?',
        code: plain(`cp-1$ sudo crictl ps -a | grep -E 'etcd|kube-'
1a7c3e9b5d0f2   ...   40 seconds ago   Exited    kube-apiserver            22   ...
7d0b2f4a6c8e1   ...   2 minutes ago    Exited    etcd                      19   ...
c5e7a9b1d3f06   ...   1 minute ago     Exited    kube-controller-manager   11   ...
9f1b3d5a7c2e4   ...   1 minute ago     Running   kube-scheduler            11   ...

cp-1$ sudo tail -n 1 /var/log/pods/kube-system_kube-apiserver-cp-1_*/kube-apiserver/22.log
... connection error ... dial tcp 127.0.0.1:2379: connect: connection refused`),
        correct: 'etcd: the API server exits because it cannot reach its data store on port 2379',
        wrong: [
          'The API server: the controller manager and the scheduler restart because they depend on it',
          'The controller manager: it is the component that restarts failed control plane containers',
          'The kubelet: it stopped etcd and the API server because their restart counts were too high',
        ],
        why: 'Follow the dependencies downward. The controller manager and the scheduler need the API server, and the API server needs etcd: its log shows the refused connection to 2379, the etcd client port, and the etcd container is itself exiting. Repairing etcd comes first, starting with `crictl logs` of the etcd container. The kubelet restarts static Pods; it never gives up on them.',
      },
    ],
  ),

  // ---------------------------------------------- Scheduler and controllers
  ...scenarioFamily(
    'k8s-troubleshooting-scheduler',
    3,
    'A Pod that waits for a node has either been looked at and refused, or not been looked at. The events tell which.',
    [
      {
        key: 'no-events',
        question:
          'New Pods in every namespace stay `Pending`. What does the evidence below point to?',
        code: plain(`$ kubectl describe pod report-7c5d9f8b6-q2wzn -n store      (excerpt)
Status:   Pending
Node:     <none>
Events:   <none>

$ kubectl get pods -n kube-system | grep -E 'scheduler|controller'
kube-controller-manager-cp-1   1/1   Running            2    90d
kube-scheduler-cp-1            0/1   CrashLoopBackOff   17   90d`),
        correct:
          'The scheduler is not running: nobody assigns the Pods to nodes, which is why there is not even an event',
        wrong: [
          'The nodes are full: the scheduler found no node with enough free CPU and memory for the Pods',
          'The kubelets are failing: they have received the Pods and cannot start the containers',
          'The controller manager is failing: it is the component that binds each new Pod to a node',
        ],
        why: 'A Pod is `Pending` with no node until the scheduler binds it. When the scheduler tries and fails it records a `FailedScheduling` event with the reason. No node and no event at all means that no scheduler is working, and the crashing scheduler Pod confirms it. The kubelet only acts on Pods that already have a node. Read the scheduler log next.',
      },
      {
        key: 'failed-scheduling',
        question: 'One Pod of a new Deployment stays `Pending`. What does this event say?',
        code: plain(`$ kubectl describe pod import-6d8b7c9f5-r4k8s -n store      (excerpt)
Status:   Pending
Node:     <none>
Events:
  Type     Reason            Age   From               Message
  ----     ------            ----  ----               -------
  Warning  FailedScheduling  45s   default-scheduler  0/3 nodes are available: 3 Insufficient memory. ...`),
        correct:
          'The scheduler works and found no node with enough unreserved memory for the request of the Pod',
        wrong: [
          'The scheduler is down, and the API server wrote the event in its place after a timeout',
          'The kubelets of all three nodes are down, so the scheduler has nowhere to send the Pod',
          'The image of the Pod is too large for the memory of the nodes and cannot be pulled',
        ],
        why: 'The event comes from `default-scheduler`, so the scheduler is running and has examined all three nodes. `Insufficient memory` compares the memory request of the Pod with what is still unreserved on each node; actual usage and image size play no part. The remedy is a smaller request, fewer other reservations, or more capacity.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-troubleshooting-controllers',
    3,
    'Changing a number in an object is not the same as something acting on it. Which component turns a Deployment into Pods?',
    [
      {
        key: 'scale-ignored',
        question:
          'A Deployment was scaled from two to five replicas several minutes ago. What explains the output below?',
        code: plain(`$ kubectl scale deployment cart -n store --replicas=5
deployment.apps/cart scaled

$ kubectl get deployment,replicaset -n store
NAME                   READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/cart   2/5     2            2           40d
NAME                              DESIRED   CURRENT   READY   AGE
replicaset.apps/cart-5d8f7c9b6    2         2         2       40d

$ kubectl get pods -n kube-system | grep -E 'scheduler|controller'
kube-controller-manager-cp-1   0/1   CrashLoopBackOff   23   90d
kube-scheduler-cp-1            1/1   Running            2    90d`),
        correct:
          'The controller manager is not running, so nothing passes the new replica count on to the ReplicaSet and creates Pods',
        wrong: [
          'The scheduler is overloaded, so the three new Pods exist and wait in a queue that kubectl does not show',
          'The API server rejected the change, so the Deployment still asks for two replicas in its specification',
          'The kubelets are not reporting, so the three new Pods are running and are counted as not ready',
        ],
        why: 'The API server stored the change: the Deployment asks for five. Turning that into reality is the work of the Deployment and ReplicaSet controllers inside the kube-controller-manager, which is crashing. The ReplicaSet still wants two, so no new Pod objects exist and there is nothing for the scheduler or a kubelet to do. Read the log of the controller manager container.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-troubleshooting-readyz',
    3,
    'The API server can report on its own checks. An answer, even a bad one, already tells you something.',
    [
      {
        key: 'etcd-failed',
        question:
          'Requests to a cluster are slow or fail. What does this output say, and where does the search continue?',
        code: plain(`$ kubectl get --raw='/readyz?verbose'
[+]ping ok
[+]log ok
[-]etcd failed: reason withheld
[+]poststarthook/start-apiextensions-informers ok
...
readyz check failed`),
        correct:
          'The API server answers but cannot use etcd: examine the etcd Pod and its log on the control plane node',
        wrong: [
          'The API server is not running: start it again by restarting the kubelet on the control plane node',
          'The kubeconfig is wrong: the failed check means that kubectl was sent to another cluster',
          'The scheduler is not ready: this endpoint sums up the health of all control plane components',
        ],
        why: '`/readyz` is served by the API server and lists its own checks; `verbose` shows each one. An answer proves that the API server is up and that kubectl reaches it, and the failed line says that its connection to etcd is the problem. The endpoint says nothing about the scheduler or the controller manager. The old `kubectl get componentstatuses` is deprecated since v1.19 and should not be relied on.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-troubleshooting-api-down',
    3,
    'Sort every tool and every component by one question: does it need the API server at this moment?',
    [
      {
        key: 'what-still-works',
        question:
          'The API server of a cluster with a single control plane node is down, as the error shows. Which statements are right while that lasts?',
        code: plain(`$ kubectl get pods -A
The connection to the server 10.0.0.11:6443 was refused - did you specify the right host or port?`),
        right: [
          '`sudo crictl ps -a` on `cp-1` still lists the containers of the node, because it talks to the container runtime',
          'Pods that are already running on the workers keep running',
        ],
        wrong: [
          '`kubectl logs -n kube-system kube-apiserver-cp-1` still works, because logs are read by the kubelet',
          'Pods lost with a failing worker are recreated on other nodes in the meantime',
          'Services stop forwarding at once, because kube-proxy removes its rules without the API server',
        ],
        why: 'kubectl sends every request, including `logs`, to the API server, so it is useless now. On the node, `crictl` and the files under `/var/log/pods` need only the runtime and the disk. Kubelets keep their containers running, and the forwarding rules already programmed stay in place. What stops is every change: scheduling, replacing Pods, updating endpoints.',
      },
    ],
  ),

  // ------------------------------------------------------------ System Pods
  ...selectFamily(
    'k8s-troubleshooting-kube-proxy',
    3,
    'Ask what kube-proxy writes on each node, and what happens to things that were written before it stopped.',
    [
      {
        key: 'crashloop',
        question:
          'After an edit of the `kube-proxy` ConfigMap and a restart of the DaemonSet, the Pods look like this. Which statements are right?',
        code: plain(`$ kubectl get pods -n kube-system -l k8s-app=kube-proxy
NAME               READY   STATUS             RESTARTS   AGE
kube-proxy-4hx9d   0/1     CrashLoopBackOff   6          7m
kube-proxy-j2m7q   0/1     CrashLoopBackOff   6          7m
kube-proxy-w8c5t   0/1     CrashLoopBackOff   6          7m`),
        right: [
          '`kubectl logs -n kube-system kube-proxy-4hx9d --previous` shows what the container reported before it exited',
          'Services created from now on get no forwarding rules on the nodes, so their cluster IPs do not answer',
        ],
        wrong: [
          'Pods lose their IP addresses, because kube-proxy assigns the Pod network on each node',
          'Service names stop resolving, because kube-proxy is the DNS server of the cluster',
          'The nodes turn `NotReady`, because kube-proxy reports the node status to the API server',
        ],
        why: 'kube-proxy watches Services and EndpointSlices and programs the rules on each node that send traffic for a cluster IP or a node port to a Pod. While it is down nothing new is programmed: new Services and changed endpoints do not work. Pod addresses come from the CNI plugin, DNS from CoreDNS and the node status from the kubelet. The log of the failed container is the first thing to read.',
      },
    ],
  ),

  // ----------------------------------------------------------------- Metrics
  ...scenarioFamily(
    'k8s-troubleshooting-metrics',
    1,
    'These numbers are measurements delivered by an add-on, not settings from a manifest.',
    [
      {
        key: 'top-reading',
        question: 'What do the numbers in the last column of this output show?',
        code: plain(`$ kubectl top pods -n store --sort-by=memory
NAME                      CPU(cores)   MEMORY(bytes)
search-6b9c8d7f5-m2x4p    212m         1460Mi
cart-5d8f7c9b6-k2lmn      35m          310Mi
web-7f6d5c4b3-z9q1r       8m           96Mi`),
        correct: 'The memory each Pod is using at the moment, as measured on its node',
        wrong: [
          'The memory request of each Pod, as written in its manifest',
          'The memory limit of each Pod, above which its containers are killed',
          'The highest memory use of each Pod since it was started',
        ],
        why: '`kubectl top` shows current usage from the Metrics API: CPU in millicores and memory in bytes, for nodes or Pods, and `--sort-by` orders the list by `cpu` or `memory`. Requests and limits are configuration and are read with `kubectl describe`. Comparing the two is how you find a Pod that is close to its limit.',
      },
      {
        key: 'metrics-api',
        difficulty: 2,
        question:
          'On a new kubeadm cluster this command fails, although all nodes are `Ready`. What is missing?',
        code: plain(`$ kubectl top nodes
error: Metrics API not available`),
        correct: 'An add-on that serves the Metrics API, normally the metrics-server',
        wrong: [
          'Permission: only the `kubernetes-admin` user may read node metrics',
          'A flag: the command needs `--containers` to collect its data',
          'Time: the kubelets publish their first metrics a day after joining',
        ],
        why: '`kubectl top` reads the Metrics API, which is not part of the API server itself. It is served by an add-on, normally the metrics-server, which collects resource usage from the kubelets. kubeadm does not install it. Until it runs, `kubectl top` and autoscaling on CPU or memory have no data, while everything else works.',
      },
    ],
  ),

  // -------------------------------------------------------------------- Logs
  ...scenarioFamily(
    'k8s-troubleshooting-logs',
    2,
    'A Pod can have several containers, and a container can have had earlier lives. Say which one you want.',
    [
      {
        key: 'previous',
        question:
          'A Pod restarts over and over. The log of the current container is of no help. Which command shows what the container printed before it last died?',
        code: plain(`$ kubectl get pod cart-5d8f7c9b6-k2lmn -n store
NAME                   READY   STATUS             RESTARTS      AGE
cart-5d8f7c9b6-k2lmn   0/1     CrashLoopBackOff   6 (40s ago)   8m

$ kubectl logs cart-5d8f7c9b6-k2lmn -n store
(no output)`),
        correct: '`kubectl logs cart-5d8f7c9b6-k2lmn -n store --previous`',
        wrong: [
          '`kubectl logs cart-5d8f7c9b6-k2lmn -n store --since=8m`',
          '`kubectl logs cart-5d8f7c9b6-k2lmn -n store --all-containers`',
          '`kubectl logs cart-5d8f7c9b6-k2lmn -n store --timestamps`',
        ],
        why: 'Without options, `kubectl logs` reads the current instance of the container, which here has not started or printed nothing yet. `--previous` (short `-p`) reads the instance before it, the one that crashed. `--since` and `--timestamps` filter and decorate the same current log, and `--all-containers` adds other containers of the Pod, not earlier instances.',
      },
      {
        key: 'container',
        question:
          'A Pod has two containers. The command below prints the log of only one of them. Which command prints the log of the other?',
        code: plain(`$ kubectl logs cart-0 -n store | head -n 3
Defaulted container "api" out of: api, log-shipper
2026-12-14T10:02:11Z listening on :8080
2026-12-14T10:02:12Z connected to db`),
        correct: '`kubectl logs cart-0 -n store -c log-shipper`',
        wrong: [
          '`kubectl logs cart-0/log-shipper -n store`',
          '`kubectl logs log-shipper -n store`',
          '`kubectl logs cart-0 -n store --previous`',
        ],
        why: 'Each container of a Pod has its own log. When none is named, kubectl picks a default and says so in the first line. `-c` (or `--container`) selects one, and `--all-containers` prints all of them. The Pod name stays the argument; a container is not a resource that could be addressed on its own.',
      },
      {
        key: 'rotation',
        difficulty: 4,
        question:
          'An application wrote about 40 MiB of log lines to standard output in the last hour. The kubelet uses its default settings. Why does `kubectl logs` begin only twenty minutes ago?',
        code: plain(`$ kubectl get pod ingest-0 -n store
NAME       READY   STATUS    RESTARTS   AGE
ingest-0   1/1     Running   0          3d

$ date -u +%H:%M
11:20
$ kubectl logs ingest-0 -n store | head -n 1
2026-12-14T11:00:03Z batch 88121 accepted`),
        correct:
          'The kubelet rotates the log file at 10 MiB, and `kubectl logs` returns only the newest file',
        wrong: [
          'The container was restarted twenty minutes ago, and a new container starts with an empty log',
          'The API server cuts every log response to the last twenty minutes to protect its memory',
          'The lines older than twenty minutes were moved into etcd, where `kubectl logs` does not look',
        ],
        why: 'The runtime writes the output of a container to a file on the node, and the kubelet rotates it when it reaches `containerLogMaxSize` (10Mi by default), keeping at most `containerLogMaxFiles` files (5 by default). `kubectl logs` reads the latest file only. The restart count is zero, so the container is the same. Logs that must be kept need a log collector that ships them off the node.',
      },
    ],
  ),

  ...selectFamily(
    'k8s-troubleshooting-log-streams',
    3,
    'Kubernetes captures two streams of each container and nothing else. Ask where they end up.',
    [
      {
        key: 'file-in-container',
        question:
          'An application writes its log to a file inside its container, as shown. `kubectl logs` prints nothing for it. Which statements are right?',
        code: plain(`$ kubectl exec search-6b9c8d7f5-m2x4p -n store -- tail -n 1 /var/log/app/search.log
2026-12-14T10:41:09Z query took 812 ms

$ kubectl logs search-6b9c8d7f5-m2x4p -n store
(no output)`),
        right: [
          '`kubectl logs` shows only what a container writes to standard output and standard error',
          'On the node, those two streams are kept as files under `/var/log/pods`',
        ],
        wrong: [
          '`kubectl logs` shows every file that a container writes below its own `/var/log`',
          '`kubectl logs --previous` shows the files that were written inside the container',
          'The streams of all containers are stored in etcd and removed after one hour',
        ],
        why: 'The container runtime captures standard output and standard error of each container and writes them to log files on the node, in a directory per Pod under `/var/log/pods`; the kubelet serves `kubectl logs` from there. A file inside the container is invisible to this mechanism. Either the application logs to standard output, or a sidecar container streams the file to its own standard output.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Services
  ...scenarioFamily(
    'k8s-troubleshooting-service',
    2,
    'A Service is a selector and two port numbers. Check that the selector finds Pods, then that the port is the one they listen on.',
    [
      {
        key: 'selector',
        question:
          'Requests to the Service `cart` in `store` fail, although its Pods are running and ready. Given this output, what is wrong?',
        code: plain(`$ kubectl get service cart -n store -o wide
NAME   TYPE        CLUSTER-IP     EXTERNAL-IP   PORT(S)   AGE   SELECTOR
cart   ClusterIP   10.96.40.12    <none>        80/TCP    3d    app=cart

$ kubectl get pods -n store --show-labels
NAME                   READY   STATUS    RESTARTS   AGE   LABELS
cart-5d8f7c9b6-k2lmn   1/1     Running   0          3d    app=cart-api,pod-template-hash=5d8f7c9b6
cart-5d8f7c9b6-p7n3v   1/1     Running   0          3d    app=cart-api,pod-template-hash=5d8f7c9b6

$ kubectl get endpointslices -n store -l kubernetes.io/service-name=cart
(the EndpointSlice of the Service lists no endpoints)`),
        correct:
          'The selector `app=cart` matches no Pod, because the Pods are labeled `app=cart-api`',
        wrong: [
          'The Service type `ClusterIP` cannot be used for Pods that belong to a Deployment',
          'The Service port 80 is below 1024, which Pods without root rights cannot serve',
          'The label `pod-template-hash` is missing from the selector of the Service',
        ],
        why: 'A Service sends traffic to the ready Pods that its selector matches, and the EndpointSlices list them. No endpoints with healthy Pods means that the selector and the Pod labels disagree, here `app=cart` against `app=cart-api`. Fix one of the two. The port of a Service is independent of the port in the container, and the hash label is not needed in a selector.',
      },
      {
        key: 'target-port',
        difficulty: 3,
        question:
          'A Service has endpoints, yet connections to it are refused, while a request straight to a Pod succeeds. What has to change?',
        code: plain(`$ kubectl get endpointslices -n store -l kubernetes.io/service-name=web
NAME        ADDRESSTYPE   PORTS   ENDPOINTS                 AGE
web-x7k2m   IPv4          8080    10.244.1.7,10.244.2.9     2d

$ kubectl exec tester -n store -- curl -s -o /dev/null -w '%{http_code}\\n' http://10.244.1.7:80/
200
$ kubectl exec tester -n store -- curl -s http://web.store/
curl: (7) Failed to connect to web.store port 80: Connection refused`),
        correct:
          'The `targetPort` of the Service must be 80, the port on which the containers listen',
        wrong: [
          'The `port` of the Service must be 8080, the port that the endpoints show',
          'The selector of the Service must change, because it matches the wrong Pods',
          'The readiness probe of the Pods must change, because they are not ready',
        ],
        why: 'The name resolves and the Service has endpoints, so DNS and the selector are fine. The endpoints carry port 8080, which is the `targetPort` of the Service, but the application answers on port 80 of the Pod. Traffic is forwarded to a port where nothing listens, and the Pod refuses it. `port` is what clients use and may stay 80. Pods that were not ready would not be endpoints.',
      },
    ],
  ),

  // --------------------------------------------------------------------- DNS
  ...selectFamily(
    'k8s-troubleshooting-dns',
    3,
    'Start with a name that must always resolve, then look at the Pods that answer the questions.',
    [
      {
        key: 'coredns-down',
        question:
          'Applications in all namespaces report that they cannot resolve Service names. Given this output, which statements are right?',
        code: plain(`$ kubectl exec -i -t dnsutils -- nslookup kubernetes.default
(the lookup fails: no answer from the name server 10.96.0.10)

$ kubectl get pods -n kube-system -l k8s-app=kube-dns
NAME                       READY   STATUS             RESTARTS   AGE
coredns-7c65d6cfc9-8xk4t   0/1     CrashLoopBackOff   9          21m
coredns-7c65d6cfc9-tm2wq   0/1     CrashLoopBackOff   9          21m`),
        right: [
          'The cluster DNS is down for everyone, while connections to IP addresses are not affected',
          '`kubectl logs -n kube-system -l k8s-app=kube-dns` is the place to read why CoreDNS exits',
        ],
        wrong: [
          'The test is wrong: `kubernetes.default` exists only in the `kube-system` namespace',
          'The Pods were found by mistake: the label `k8s-app=kube-dns` belongs to an older DNS server',
          'The applications are at fault: each Pod has to list the CoreDNS Pod addresses itself',
        ],
        why: 'Every cluster has the Service `kubernetes` in `default`, so `kubernetes.default` must resolve from any Pod; if it does not, DNS itself is broken. The CoreDNS Pods carry the label `k8s-app=kube-dns` for historical reasons and sit behind the Service `kube-dns`, whose address Pods get in `/etc/resolv.conf`. With both Pods crashing nothing answers, and their log tells why.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-troubleshooting-dns-config',
    4,
    'Look at where the Pod sends its questions before blaming the server that should answer them.',
    [
      {
        key: 'host-network',
        question:
          'One Pod cannot resolve Service names, while every other Pod can. Given its resolver file and this part of its specification, which change fixes it?',
        code: plain(`$ kubectl exec node-agent-x2c9k -n ops -- cat /etc/resolv.conf
nameserver 192.168.10.1
search corp.example

$ kubectl get pod node-agent-x2c9k -n ops -o yaml | grep -E 'hostNetwork|dnsPolicy'
  dnsPolicy: ClusterFirst
  hostNetwork: true`),
        correct: 'Set `dnsPolicy: ClusterFirstWithHostNet` in the Pod template',
        wrong: [
          'Set `dnsPolicy: Default` in the Pod template',
          'Restart the CoreDNS Deployment in `kube-system`',
          'Add the Pod address to the `kube-dns` Service',
        ],
        why: 'The file names the resolver of the node and has no cluster search domains, so the questions never reach the cluster DNS. For a Pod on the host network, `ClusterFirst` falls back to the behavior of `Default`, which is to inherit the DNS settings of the node. `ClusterFirstWithHostNet` is the policy that gives such a Pod the cluster DNS. CoreDNS is healthy, as the other Pods show.',
      },
      {
        key: 'egress-policy',
        difficulty: 5,
        question:
          'Since the policy below was applied, Pods in `store` cannot resolve any name: lookups time out. Connections from them to the database Pods by IP address on port 5432 still work, and DNS works in all other namespaces. Which change restores name resolution in `store`?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: restrict-egress
  namespace: store
spec:
  podSelector: {}
  policyTypes:
    - Egress
  egress:
    - to:
        - podSelector:
            matchLabels:
              app: db
      ports:
        - protocol: TCP
          port: 5432`),
        correct:
          'Add an egress rule that allows UDP and TCP port 53 to the cluster DNS Pods in `kube-system`',
        wrong: [
          'Add an ingress rule to this policy that allows UDP and TCP port 53 from the Pods in `kube-system`',
          'Restart the CoreDNS Pods, so that they learn about the policy and answer the namespace again',
          'Set `dnsPolicy: Default` on the Pods in `store`, so that lookups are no longer subject to the policy',
        ],
        why: 'The policy selects every Pod in `store` and allows outgoing traffic only to the database Pods. A DNS lookup is outgoing traffic from the Pod to CoreDNS on port 53, which is no longer allowed, so it times out. The missing rule is an egress rule; replies to an allowed connection need no ingress rule. CoreDNS is not at fault, and the node resolver would not know Service names.',
      },
    ],
  ),

  // --------------------------------------------------------- Network policy
  ...scenarioFamily(
    'k8s-troubleshooting-network-policy',
    4,
    'A timeout instead of a refusal, and success from some clients only, suggests that packets are being dropped on purpose.',
    [
      {
        key: 'same-namespace-only',
        question:
          'A Pod in the namespace `store` calls `http://ledger.payments/` and gets a timeout. The same request from a Pod in `payments` succeeds, and the Service has ready endpoints. This is the only NetworkPolicy in `payments`. What explains it?',
        code: yaml(`apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-internal
  namespace: payments
spec:
  podSelector: {}
  policyTypes:
    - Ingress
  ingress:
    - from:
        - podSelector: {}`),
        correct:
          'The policy admits traffic only from Pods of `payments` itself; a `namespaceSelector` for `store` is needed',
        wrong: [
          'The policy admits no traffic at all, because an empty `podSelector` under `from` matches nothing',
          'The policy is not the cause, because a NetworkPolicy only applies to traffic that leaves a namespace',
          'The policy is not the cause, because a Service address is exempt from every NetworkPolicy',
        ],
        why: 'The policy selects all Pods in `payments` and allows ingress from Pods matched by an empty `podSelector`, which without a `namespaceSelector` means all Pods of the same namespace. Callers from `store` are dropped without an answer, hence the timeout. Policies are enforced on the Pods behind a Service, so going through the Service changes nothing. An entry with a `namespaceSelector` for `store` opens the path.',
      },
    ],
  ),

  // ---------------------------------------------------------------- NodePort
  ...scenarioFamily(
    'k8s-troubleshooting-nodeport',
    2,
    'Three ports are involved: the one on every node, the one of the Service, and the one of the container. Which address goes with which?',
    [
      {
        key: 'which-address',
        question:
          'A workstation outside the cluster can reach the nodes on their own addresses, for example `192.168.10.21`. Which URL reaches this Service from that workstation?',
        code: plain(`$ kubectl get service web -n store
NAME   TYPE       CLUSTER-IP      EXTERNAL-IP   PORT(S)        AGE
web    NodePort   10.96.14.201    <none>        80:31080/TCP   2d`),
        correct: '`http://192.168.10.21:31080/`',
        wrong: [
          '`http://192.168.10.21:80/`',
          '`http://10.96.14.201:80/`',
          '`http://10.96.14.201:31080/`',
        ],
        why: 'In `80:31080/TCP` the first number is the port of the Service on its cluster IP and the second is the node port, opened on every node. From outside, the address of any node with the node port is the way in. The cluster IP is a virtual address that exists only inside the cluster, and nothing listens on port 80 of the node.',
      },
      {
        key: 'traffic-policy-local',
        difficulty: 4,
        question:
          'A NodePort Service answers on one node and times out on the other. Both nodes are `Ready` and no firewall is involved. What explains the difference?',
        code: plain(`$ kubectl get service web -n store -o yaml | grep -E 'externalTrafficPolicy|nodePort'
  externalTrafficPolicy: Local
  - nodePort: 31080

$ kubectl get pods -n store -l app=web -o wide
NAME                  READY   STATUS    IP           NODE
web-7f6d5c4b3-z9q1r   1/1     Running   10.244.1.7   worker-1

$ curl -s -o /dev/null -w '%{http_code}\\n' http://192.168.10.21:31080/      (worker-1)
200
$ curl -s -m 5 http://192.168.10.22:31080/                                   (worker-2)
curl: (28) Connection timed out after 5001 milliseconds`),
        correct:
          'With `externalTrafficPolicy: Local` a node forwards only to Pods of its own, and `worker-2` has none',
        wrong: [
          'With `externalTrafficPolicy: Local` the node port is opened only on the node that was created first',
          'The kube-proxy on `worker-2` is down, which is the only reason a node port can time out',
          'The Pod network between `worker-2` and `worker-1` is broken, so forwarded packets are lost',
        ],
        why: 'The default policy `Cluster` lets every node forward node port traffic to any ready Pod. `Local` keeps the traffic on the node that received it, which preserves the client address, and a node without a local ready endpoint drops it. That is designed behavior. Run a Pod on each node that receives traffic, send traffic only to nodes with Pods, or return to `Cluster`.',
      },
    ],
  ),

  // ---------------------------------------------------------------- Eviction
  ...selectFamily(
    'k8s-troubleshooting-eviction',
    4,
    'Find out who ended the Pod: the kernel, the kubelet, an administrator or the scheduler. The reason field names it.',
    [
      {
        key: 'evicted',
        question: 'A Deployment in `store` shows the Pods below. Which statements are right?',
        code: plain(`$ kubectl get pods -n store -l app=render
NAME                      READY   STATUS    RESTARTS   AGE
render-6c9f7d5b8-b4h7n    0/1     Evicted   0          35m
render-6c9f7d5b8-tq4wz    1/1     Running   0          12m

$ kubectl describe pod render-6c9f7d5b8-b4h7n -n store      (excerpt)
Status:   Failed
Reason:   Evicted
Message:  The node was low on resource: ephemeral-storage. ...`),
        right: [
          'The kubelet of the node ended the Pod to reclaim local disk space, and the Deployment created a replacement',
          'The evicted Pod stays in the list as a failed object until someone or something deletes it',
        ],
        wrong: [
          'A container of the Pod exceeded its memory limit and was killed by the kernel',
          'An administrator drained the node, which is why a PodDisruptionBudget was consulted',
          'The scheduler removed the Pod to make room for a Pod with a higher priority',
        ],
        why: 'This is a node-pressure eviction: the kubelet saw the node run short of a resource, set the Pod to `Failed` with the reason `Evicted`, and stopped it. The ReplicaSet then created a new Pod, which the scheduler placed. The failed object is kept as a record. A memory kill would show `OOMKilled` and a restart; a drain uses the eviction API, and the kubelet under pressure ignores PodDisruptionBudgets.',
      },
    ],
  ),

  // -------------------------------------------------------------- Tools
  ...scenarioFamily(
    'k8s-troubleshooting-tools',
    2,
    'Read what the command promises to show, and what it leaves out.',
    [
      {
        key: 'events-sorted',
        question:
          'During an incident an engineer lists the events of a namespace with the command below. What does the flag add?',
        code: plain(`$ kubectl get events -n store --sort-by=.metadata.creationTimestamp`),
        correct: 'The events are listed in the order in which they were created, the newest last',
        wrong: [
          'Only events of the type `Warning` are listed, without the normal ones',
          'The events of all namespaces are listed, not only those of `store`',
          'The command keeps running and prints each new event as it happens',
        ],
        why: 'Without a sort key, `kubectl get events` returns events in no useful order, which makes a sequence hard to read. Sorting by the creation timestamp turns the list into a timeline: scheduling, pulling, starting, failing. Filtering by type is `--field-selector type=Warning`, all namespaces is `-A`, and following is `--watch`.',
      },
      {
        key: 'cluster-info',
        difficulty: 1,
        question: 'What does this output confirm about the cluster?',
        code: plain(`$ kubectl cluster-info
Kubernetes control plane is running at https://10.0.0.11:6443
CoreDNS is running at https://10.0.0.11:6443/api/v1/namespaces/kube-system/services/kube-dns:dns/proxy`),
        correct:
          'kubectl reaches an API server at this address; the health of nodes and workloads is not checked',
        wrong: [
          'Every node of the cluster is `Ready`, and every Pod in `kube-system` is running',
          'The scheduler and the controller manager both passed their health checks',
          'Name resolution works from every Pod, because CoreDNS is listed as running',
        ],
        why: '`kubectl cluster-info` prints the address of the control plane that the current kubeconfig points to and the addresses of cluster services such as the DNS Service. It proves that the API server answered and little more. Node health comes from `kubectl get nodes`, component health from the Pods in `kube-system` and from `/readyz`, and `kubectl cluster-info dump` collects far more detail.',
      },
    ],
  ),

  // --------------------------------------------------- Node failure and Pods
  ...selectFamily(
    'k8s-troubleshooting-node-failure',
    4,
    'A node that falls silent gets a taint. Ask which Pods tolerate it, and for how long.',
    [
      {
        key: 'five-minutes',
        question:
          'The machine `worker-2` lost power twelve minutes ago. It ran Pods of a Deployment, which set no tolerations of their own, and one Pod of a DaemonSet. Which statements are right now?',
        code: plain(`$ kubectl get nodes
NAME       STATUS     ROLES           AGE   VERSION
cp-1       Ready      control-plane   90d   v1.37.2
worker-1   Ready      <none>          90d   v1.37.2
worker-2   NotReady   <none>          90d   v1.37.2

$ kubectl describe node worker-2 | grep -A 1 Taints
Taints:             node.kubernetes.io/unreachable:NoExecute
                    node.kubernetes.io/unreachable:NoSchedule`),
        right: [
          'The Deployment Pods of `worker-2` were marked for deletion after about five minutes, and replacements run on `worker-1`',
          'The DaemonSet Pod of `worker-2` is not evicted, and no copy of it is started on another node',
        ],
        wrong: [
          'The Deployment Pods were replaced within seconds of the node turning `NotReady`',
          'No Pod is replaced until an administrator deletes the Node object by hand',
          'The kubelet of `worker-2` moved its containers to `worker-1` before it stopped',
        ],
        why: 'An unreachable node gets `NoExecute` taints. Ordinary Pods receive an automatic toleration for them of 300 seconds, so they stay bound for five minutes and are then evicted, after which their controller creates replacements elsewhere. DaemonSet Pods tolerate these taints without a time limit, and a DaemonSet runs one Pod per node, so there is nothing to move. Containers are never migrated.',
      },
    ],
  ),

  ...scenarioFamily(
    'k8s-troubleshooting-statefulset-node',
    5,
    'Some controllers promise that a Pod identity exists at most once. Ask what such a controller can know about a node that does not answer.',
    [
      {
        key: 'stuck-terminating',
        question:
          'The machine behind `worker-2` has burned out and will not return. Half an hour later the StatefulSet `db` still looks like this, while Deployment Pods from the same node were replaced long ago. What resolves it in the recommended way?',
        code: plain(`$ kubectl get pods -n store -l app=db -o wide
NAME   READY   STATUS        RESTARTS   AGE   NODE
db-0   1/1     Running       0          40d   worker-1
db-1   1/1     Terminating   0          40d   worker-2
db-2   1/1     Running       0          40d   worker-3`),
        correct:
          'Delete the Node object `worker-2` once the machine is confirmed dead; the Pod is then removed and `db-1` is created again',
        wrong: [
          'Scale the StatefulSet to four replicas; the controller then starts the missing `db-1` on a healthy node first',
          'Run `kubectl rollout restart statefulset db`; the controller then replaces `db-1` before the other two Pods',
          'Wait: the StatefulSet controller replaces a Pod on an unreachable node after one hour without a report',
        ],
        why: 'A StatefulSet guarantees at most one Pod per identity. The Pod on the silent node can only be marked for deletion; nobody can confirm that its containers have stopped, so the object stays `Terminating` and the controller must not create a second `db-1`. Deleting the Node object, after making sure the machine is really gone, removes its Pods from the API, and the StatefulSet then recreates `db-1`. Scaling or restarting waits for the same Pod.',
      },
    ],
  ),

  // -------------------------------------------------------------- Layers
  ...scenarioFamily(
    'k8s-troubleshooting-layers',
    5,
    'Split the path into name, virtual address and Pod address, and note from which node each test was made.',
    [
      {
        key: 'one-node-service',
        question:
          'A client Pod on `worker-2` cannot use the Service `cart`. There are no NetworkPolicies in the cluster. Given these tests, which component should be examined first?',
        code: plain(`# from a Pod on worker-2
$ nslookup cart.store
Name:    cart.store.svc.cluster.local
Address: 10.96.40.12
$ curl -s -m 5 http://10.96.40.12/            -> timeout
$ curl -s -m 5 http://10.244.1.7:8080/        -> 200   (a cart Pod on worker-1)

# from a Pod on worker-1
$ curl -s -m 5 http://10.96.40.12/            -> 200

$ kubectl get endpointslices -n store -l kubernetes.io/service-name=cart
NAME         ADDRESSTYPE   PORTS   ENDPOINTS               AGE
cart-b8t4q   IPv4          8080    10.244.1.7,10.244.1.8   3d`),
        correct:
          'kube-proxy on `worker-2`: the cluster IP is translated on the node of the client, and only there it fails',
        wrong: [
          'The CNI plugin on `worker-2`: packets from Pods on that node do not reach Pods on other nodes',
          'CoreDNS: the client on `worker-2` receives an address for the Service that is out of date',
          'The `cart` Pods: their readiness is failing, so the Service has no endpoint to send traffic to',
        ],
        why: 'The name resolves to the right address, so DNS is fine. The Pod address works from `worker-2`, so the Pod network and the application are fine. The Service has endpoints and works from `worker-1`. What fails is the step from cluster IP to Pod address on `worker-2`, and that translation is programmed on each node by its own kube-proxy. Look at the kube-proxy Pod of that node and its log.',
      },
      {
        key: 'cross-node-pods',
        difficulty: 4,
        question:
          'After a change to the firewall between the machines, some requests between Pods time out. All nodes are `Ready`, and the nodes can ping each other. Given these tests, which layer is at fault?',
        code: plain(`# from a Pod on worker-1 (10.244.1.20)
$ curl -s -m 5 http://10.244.1.7:8080/        -> 200       (Pod on worker-1)
$ curl -s -m 5 http://10.244.2.9:8080/        -> timeout   (Pod on worker-2)

# from a Pod on worker-2 (10.244.2.31)
$ curl -s -m 5 http://10.244.2.9:8080/        -> 200       (Pod on worker-2)
$ curl -s -m 5 http://10.244.1.7:8080/        -> timeout   (Pod on worker-1)`),
        correct:
          'The Pod network between nodes: the traffic that the CNI plugin sends from node to node is being blocked',
        wrong: [
          'kube-proxy: it has not programmed the rules that forward a Pod address to another node',
          'CoreDNS: the Pods on one node resolve the names of the Pods on the other node wrongly',
          'The kubelets: they stop traffic between Pods of different nodes while a node is busy',
        ],
        why: 'The tests use Pod addresses directly, so neither Services nor DNS are involved, which rules out kube-proxy and CoreDNS. Pods on the same node reach each other and Pods on different nodes do not: the Pod network across nodes is broken. That is the job of the CNI plugin, which often carries Pod traffic between nodes in a tunnel on a port of its own, and a firewall change can block exactly that.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const administrationQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'k8s-cluster-lifecycle': lifecycle,
  'k8s-packaging-extensions': packaging,
  'k8s-troubleshooting': troubleshooting,
};
