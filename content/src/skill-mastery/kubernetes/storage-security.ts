import type { QuestionSource } from '@pracstack/content-model';
import { plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Storage and security: volumes, PersistentVolumes, claims and storage
 * classes; RBAC, ServiceAccounts and the path of an API request; security
 * contexts and Pod Security Admission. Artifacts (manifests, kubectl commands
 * and their output, events) are shown as text; nothing is run, so every key is
 * reviewed by hand against the Kubernetes v1.37 documentation and source.
 */

const storage: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-storage-container-fs',
    1,
    'Where do files go that a container writes outside any volume, and what does a restarted container start from?',
    [
      {
        key: 'crash-restart',
        question:
          'The Pod below has no volumes. Its process writes `/var/notes/journal.txt`, then crashes, and the kubelet restarts the container. What does the new container find at that path?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: notes
spec:
  restartPolicy: Always
  containers:
    - name: notes
      image: registry.example.com/notes:1.4`),
        correct: 'Nothing: the restarted container starts again from the files of the image',
        wrong: [
          'The file: the kubelet copies the writable layer into the restarted container',
          'The file: a Pod keeps one writable layer for all restarts of its containers',
          'An empty file: the path is kept on restart, but its contents are cleared',
        ],
        why: 'Files written outside a volume live in the writable layer of that one container. When the container crashes, the kubelet starts a fresh container from the image, with a clean state, so the journal is gone. Nothing is copied over and nothing of the old layer is kept. Data that must survive a container restart belongs in a volume.',
      },
      {
        key: 'emptydir-lifetime',
        difficulty: 2,
        question:
          'The process in the Pod below writes `/work/progress.json`. First the container crashes and is restarted. Later the Pod is deleted and its Deployment creates a replacement. What happens to the file?',
        code: yaml(`spec:
  containers:
    - name: cruncher
      image: registry.example.com/cruncher:3.0
      volumeMounts:
        - name: work
          mountPath: /work
  volumes:
    - name: work
      emptyDir: {}`),
        correct: 'It survives the container restart and is lost when the Pod is deleted',
        wrong: [
          'It survives the container restart and is handed on to the replacement Pod',
          'It is lost at the container restart, because `emptyDir` is emptied each start',
          'It is lost at the container restart, and restored when the new Pod is created',
        ],
        why: 'An `emptyDir` volume belongs to the Pod, not to a container. It is created when the Pod is assigned to a node and stays for as long as the Pod runs there, so a container crash does not touch it. When the Pod is removed, the data is deleted permanently, and the replacement Pod gets a new, empty directory.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-volume-mounts',
    2,
    'A volume is declared once for the Pod and then mounted by name. What must the two names have in common?',
    [
      {
        key: 'name-mismatch',
        question: 'What happens when the manifest below is applied?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: thumbnailer
spec:
  containers:
    - name: thumbnailer
      image: registry.example.com/thumbnailer:2.2
      volumeMounts:
        - name: cache
          mountPath: /var/cache/thumbs
  volumes:
    - name: scratch
      emptyDir: {}`),
        correct: 'The API server rejects the Pod: the mount names a volume that is not defined',
        wrong: [
          'The Pod runs, and the single volume is mounted because there is only one',
          'The Pod runs, and an extra `emptyDir` named `cache` is created for the mount',
          'The Pod is accepted, and the container fails at start with a mount error',
        ],
        why: 'Each entry in `volumeMounts` refers by `name` to an entry in `spec.volumes` of the same Pod. Here the mount asks for `cache` while the only volume is called `scratch`, so validation fails and the Pod is never created. Kubernetes neither guesses which volume was meant nor creates one, and the error comes from the API server, not from the container runtime.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-storage-emptydir-memory',
    3,
    'With `medium: Memory` the directory is a RAM-backed file system. Whose memory do the files use, and whose lifetime do they share?',
    [
      {
        key: 'tmpfs',
        question: 'Which statements about the volume in the Pod spec below are true?',
        code: yaml(`spec:
  containers:
    - name: renderer
      image: registry.example.com/renderer:5.1
      resources:
        limits:
          memory: 512Mi
      volumeMounts:
        - name: frames
          mountPath: /frames
  volumes:
    - name: frames
      emptyDir:
        medium: Memory
        sizeLimit: 256Mi`),
        right: [
          'Files written to `/frames` are held in RAM and count against the memory limit of the container',
          'The contents of `/frames` are deleted when the Pod is removed from its node',
        ],
        wrong: [
          'The 256Mi are granted on top of the limit, so the container may use 768Mi of memory',
          'A restart of the `renderer` container empties `/frames`, because the memory is released',
          'The files are also written to the disk of the node, so that they survive a node reboot',
        ],
        why: 'With `medium: Memory` Kubernetes mounts a tmpfs, a file system kept in RAM. Files in it count against the memory limit of the container that wrote them; `sizeLimit` caps the volume and adds no memory. Like every `emptyDir`, the volume lives as long as the Pod: it survives a container restart and is deleted with the Pod. Nothing is written to disk, so a node reboot clears it.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-ephemeral-types',
    1,
    'Each of these volume types gets its content from somewhere else. Where does the content of this one come from?',
    [
      {
        key: 'downward-api',
        question:
          'The application wants to read the labels of its own Pod from a file. Which volume type replaces `<type>` in the fragment below?',
        code: yaml(`volumes:
  - name: podinfo
    <type>:
      items:
        - path: labels
          fieldRef:
            fieldPath: metadata.labels`),
        correct: '`downwardAPI`',
        wrong: ['`configMap`', '`emptyDir`', '`hostPath`'],
        why: 'A `downwardAPI` volume exposes fields of the Pod itself, such as its labels and annotations, as files. A `configMap` volume shows the keys of a ConfigMap object, an `emptyDir` starts empty, and a `hostPath` shows a directory of the node. None of those three knows the metadata of the Pod.',
      },
      {
        key: 'generic-ephemeral',
        difficulty: 3,
        question:
          'The Pod `indexer` contains the volume below. Which statement describes what Kubernetes does with it?',
        code: yaml(`volumes:
  - name: scratch
    ephemeral:
      volumeClaimTemplate:
        spec:
          accessModes: ["ReadWriteOnce"]
          storageClassName: fast-local
          resources:
            requests:
              storage: 40Gi`),
        correct:
          'It creates the claim `indexer-scratch` for this Pod and deletes it when the Pod is deleted',
        wrong: [
          'It creates the claim `scratch`, which remains for reuse after the Pod is deleted',
          'It creates an `emptyDir` of 40Gi on the node and ignores the storage class',
          'It waits until someone creates a claim that matches the template by hand',
        ],
        why: 'This is a generic ephemeral volume: storage from a storage class, with the lifetime of the Pod. Kubernetes creates a PersistentVolumeClaim named after the Pod and the volume (`indexer-scratch`) and makes the Pod its owner, so deleting the Pod deletes the claim. The volume is provisioned by the class like any other claim, not taken from an `emptyDir`, and nobody has to create the claim by hand.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-hostpath',
    3,
    'A `hostPath` is a directory of one particular node. What does a Pod on another node see at the same path?',
    [
      {
        key: 'per-node',
        question:
          'The Deployment below runs on a cluster with three worker nodes, one replica on each. Users report that a file they uploaded is there on one request and missing on the next. What explains it?',
        code: yaml(`spec:
  replicas: 3
  template:
    spec:
      containers:
        - name: uploads
          image: registry.example.com/uploads:1.9
          volumeMounts:
            - name: files
              mountPath: /srv/files
      volumes:
        - name: files
          hostPath:
            path: /var/lib/uploads
            type: DirectoryOrCreate`),
        correct: 'Each replica writes to the directory of its own node; the nodes share nothing',
        wrong: [
          'A `hostPath` directory is emptied each time a request reaches another replica',
          'Only the first replica may write; the other two mount the path read-only',
          '`DirectoryOrCreate` creates a new empty directory for every started container',
        ],
        why: '`hostPath` mounts a path of the node the Pod happens to run on. Three replicas on three nodes therefore use three unrelated directories, and a request sees only the files of the replica that answers it. Nothing is emptied or made read-only, and `DirectoryOrCreate` creates the directory only if it does not exist yet. Shared data needs a volume that several nodes can mount.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-storage-hostpath-risks',
    3,
    'Think about what the container can now read and write, and about what happens when the Pod is scheduled elsewhere.',
    [
      {
        key: 'review',
        question:
          'A reviewer asks for the volume below to be replaced. Which reasons are valid objections to it?',
        code: yaml(`volumes:
  - name: node-root
    hostPath:
      path: /
      type: Directory`),
        right: [
          'The container gets access to the file system of the node, including credentials stored there',
          'The Pod depends on the content of one node and sees other files when it runs on another node',
        ],
        wrong: [
          'Everything under a `hostPath` is deleted from the node as soon as the Pod is deleted',
          'A `hostPath` volume can only be mounted read-write, never with `readOnly: true`',
          'A `hostPath` volume is refused in every namespace, whatever Pod Security level it has',
        ],
        why: 'A `hostPath` volume opens the file system of the node to the container, which can expose credentials of the kubelet and other privileged files, and it ties the Pod to whatever one node has at that path. The data is not deleted with the Pod, a mount can be read-only, and `hostPath` is only refused where a policy such as the baseline Pod Security Standard is enforced.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-claim-binding',
    3,
    'A claim binds to a volume of its class that offers the requested access mode and at least the requested size. Check each volume against all three.',
    [
      {
        key: 'capacity',
        question:
          'The claim below is created while the three volumes exist as shown. No StorageClass object named `manual` exists, so nothing is provisioned dynamically. Which volume is bound, and which capacity does the claim report?',
        code: plain(`$ kubectl get pv
NAME         CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS      CLAIM   STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
vol-small    2Gi        RWO            Retain           Available           manual         <unset>                          9m
vol-shared   8Gi        ROX            Retain           Available           manual         <unset>                          9m
vol-large    10Gi       RWO            Retain           Available           manual         <unset>                          9m

# claim.yaml (spec)
accessModes: ["ReadWriteOnce"]
storageClassName: manual
resources:
  requests:
    storage: 5Gi`),
        correct: '`vol-large`, and the claim reports a capacity of 10Gi',
        wrong: [
          '`vol-large`, and the claim reports a capacity of 5Gi',
          '`vol-shared`, and the claim reports a capacity of 8Gi',
          '`vol-small`, and the claim reports a capacity of 2Gi',
        ],
        why: 'A volume matches when it has the same class, offers the requested access mode and is at least as large as the request. `vol-small` is too small and `vol-shared` does not offer `ReadWriteOnce`, which leaves `vol-large`. Binding is one to one and takes the whole volume, so the claim shows the 10Gi of the volume, not the 5Gi it asked for. An exact size match is not required, and a volume smaller than the request never binds.',
      },
      {
        key: 'default-class',
        difficulty: 4,
        question:
          'The claim below is created on the cluster shown. It has no `storageClassName` field. What happens?',
        code: plain(`$ kubectl get storageclass
NAME                 PROVISIONER              RECLAIMPOLICY   VOLUMEBINDINGMODE   ALLOWVOLUMEEXPANSION   AGE
standard (default)   csi.blockstore.example   Delete          Immediate           true                   40d

$ kubectl get pv
NAME         CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS      CLAIM   STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
archive-pv   50Gi       RWO            Retain           Available           manual         <unset>                          3d

# claim.yaml (spec)
accessModes: ["ReadWriteOnce"]
resources:
  requests:
    storage: 20Gi`),
        correct: 'The claim gets the class `standard`, and a new 20Gi volume is provisioned for it',
        wrong: [
          'The claim binds to `archive-pv`, because that volume is free and large enough',
          'The claim stays Pending, because a claim without a class matches no volume',
          'The claim binds to `archive-pv`, and its class is then changed to `standard`',
        ],
        why: 'A claim that leaves out `storageClassName` is given the default class, here `standard`. From then on only volumes of that class can satisfy it, so `archive-pv` with class `manual` is not a candidate even though it is big enough. The provisioner of `standard` creates a new volume of the requested size and the claim binds to that. A volume never changes its class to fit a claim.',
      },
      {
        key: 'selector',
        difficulty: 5,
        question:
          'The class `standard` has a working provisioner and binding mode `Immediate`. The only existing volume of that class is labeled `tier: silver` and is 30Gi. The claim below stays Pending. Why?',
        code: yaml(`apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: ledger-data
spec:
  accessModes: ["ReadWriteOnce"]
  storageClassName: standard
  selector:
    matchLabels:
      tier: gold
  resources:
    requests:
      storage: 30Gi`),
        correct:
          'No volume has the label, and a claim with a selector is never provisioned dynamically',
        wrong: [
          'A selector is only a preference, so the claim waits for the provisioner to add the label',
          'A selector and a class cannot be combined, so the API server leaves the claim unprocessed',
          'The provisioner creates volumes of `tier: silver` only, as the existing volume shows',
        ],
        why: 'A selector and a class are combined with AND: the claim binds only to a volume of class `standard` that also carries `tier: gold`. The existing volume has the wrong label. Dynamic provisioning would normally step in, but Kubernetes does not provision a volume for a claim that has a non-empty selector. The claim therefore waits until an administrator creates a matching volume, or until it is recreated without the selector.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-access-modes',
    2,
    'Read the name of the mode literally, then ask what the "once" counts: Pods or nodes?',
    [
      {
        key: 'abbreviation',
        difficulty: 1,
        question: 'What does the access mode of the volume below allow?',
        code: plain(`$ kubectl get pv media-share
NAME          CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS   CLAIM              STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
media-share   200Gi      RWX            Retain           Bound    media/site-media   nfs-shared     <unset>                          12d`),
        correct: 'Mounting the volume read-write on many nodes at the same time',
        wrong: [
          'Mounting the volume read-write on one node at a time',
          'Mounting the volume read-only on many nodes at the same time',
          'Mounting the volume read-write by one Pod in the whole cluster',
        ],
        why: '`RWX` is the short form of `ReadWriteMany`: the volume can be mounted read-write by many nodes. `RWO` (`ReadWriteOnce`) is read-write on a single node, `ROX` (`ReadOnlyMany`) is read-only on many nodes, and `RWOP` (`ReadWriteOncePod`) is read-write for a single Pod.',
      },
      {
        key: 'single-pod',
        difficulty: 3,
        question:
          'A payment journal must never be opened by two Pods at once, not even by two Pods on the same node. Which access mode replaces `<mode>` in the claim below?',
        code: yaml(`apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: payment-journal
spec:
  accessModes: ["<mode>"]
  storageClassName: csi-block
  resources:
    requests:
      storage: 10Gi`),
        correct: '`ReadWriteOncePod`',
        wrong: ['`ReadWriteOnce`', '`ReadOnlyMany`', '`ReadWriteMany`'],
        why: '`ReadWriteOncePod` limits the volume to one Pod in the whole cluster. `ReadWriteOnce` sounds similar but counts nodes: several Pods on the same node may use the volume together. `ReadOnlyMany` and `ReadWriteMany` both allow many nodes, and `ReadOnlyMany` would not let the journal be written. `ReadWriteOncePod` requires a CSI volume.',
      },
      {
        key: 'rwo-same-node',
        difficulty: 4,
        question:
          'Both Pods below mount the same claim and both write to it without errors. A teammate calls this a bug, since the claim is `ReadWriteOnce`. What is the correct explanation?',
        code: plain(`$ kubectl get pvc report-data
NAME          STATUS   VOLUME         CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
report-data   Bound    pvc-7c1e52aa   20Gi       RWO            csi-block      <unset>                 6d

$ kubectl get pods -o wide
NAME                      READY   STATUS    RESTARTS   AGE   IP            NODE       NOMINATED NODE   READINESS GATES
reporter-6d9f7c5b8-4xkqz   1/1     Running   0          2h    10.244.2.17   worker-2   <none>           <none>
reporter-6d9f7c5b8-ptm2v   1/1     Running   0          2h    10.244.2.21   worker-2   <none>           <none>`),
        correct: '`ReadWriteOnce` limits the volume to one node, and both Pods run on `worker-2`',
        wrong: [
          '`ReadWriteOnce` limits writing to one Pod, so the second Pod is silently read-only',
          '`ReadWriteOnce` is only checked at binding and never affects where a volume is used',
          '`ReadWriteOnce` allows two Pods as long as they belong to the same Deployment',
        ],
        why: '`ReadWriteOnce` means the volume can be mounted read-write by a single node. Pods on that node can share it, which is what happens here: both replicas run on `worker-2`. A replica scheduled to another node could not use the volume. The mode says nothing about Deployments and does not make any mount read-only; for one Pod only, the mode is `ReadWriteOncePod`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-reclaim',
    3,
    'The reclaim policy belongs to the volume and decides what happens to it after its claim is deleted.',
    [
      {
        key: 'delete-policy',
        difficulty: 2,
        question:
          'The volume below was provisioned dynamically. What happens when its claim is removed with `kubectl delete pvc build-cache -n ci`, once no Pod uses the claim?',
        code: plain(`$ kubectl get pv
NAME           CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS   CLAIM            STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
pvc-2b9f04de   30Gi       RWO            Delete           Bound    ci/build-cache   standard       <unset>                          18d`),
        correct: 'The PersistentVolume object and the storage behind it are both deleted',
        wrong: [
          'The PersistentVolume becomes Available again, with its data still on it',
          'The PersistentVolume becomes Released, and the data waits for an administrator',
          'The PersistentVolume object is deleted, and the storage behind it is kept',
        ],
        why: 'With the reclaim policy `Delete`, deleting the claim removes the PersistentVolume object and the storage asset in the infrastructure behind it. That is the default for dynamically provisioned volumes, which inherit the policy of their storage class. Keeping the data in a Released volume is what `Retain` does, and no policy puts a used volume straight back to Available.',
      },
      {
        key: 'retain-released',
        question:
          'The claim `docs/wiki-data` was deleted. A new claim with the same name, class, size and access mode is created and stays Pending. No dynamic provisioner exists for the class `manual`. Why does the new claim not bind to `wiki-pv`?',
        code: plain(`$ kubectl get pv wiki-pv
NAME      CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS     CLAIM            STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
wiki-pv   15Gi       RWO            Retain           Released   docs/wiki-data   manual         <unset>                          90d`),
        correct:
          'A Released volume still holds the old data and claim reference, so it is not offered again',
        wrong: [
          'A Released volume is offered again only after a waiting period set by the class',
          'A Released volume is offered only to claims in a namespace other than the old one',
          'A Released volume has lost its capacity and must be expanded before it can bind',
        ],
        why: 'With `Retain`, deleting the claim leaves the volume in phase Released. It still carries the data of the previous claimant and the reference to the old claim, so the control plane does not hand it to another claim, even one with the same name. An administrator has to reclaim it: clean up and recreate the volume, or remove the claim reference to make it Available. There is no timer and no namespace rule.',
      },
      {
        key: 'keep-before-delete',
        difficulty: 4,
        question:
          'The claim `ci/build-cache` will be deleted tomorrow, but the disk behind its volume must be kept. Which command, run today, achieves that?',
        code: plain(`$ kubectl get pv
NAME           CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS   CLAIM            STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
pvc-2b9f04de   30Gi       RWO            Delete           Bound    ci/build-cache   standard       <unset>                          18d`),
        correct: `\`kubectl patch pv pvc-2b9f04de -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'\``,
        wrong: [
          `\`kubectl patch pvc build-cache -n ci -p '{"spec":{"persistentVolumeReclaimPolicy":"Retain"}}'\``,
          `\`kubectl patch storageclass standard -p '{"reclaimPolicy":"Retain"}'\``,
          `\`kubectl annotate pvc build-cache -n ci persistentVolumeReclaimPolicy=Retain\``,
        ],
        why: 'The reclaim policy is the field `spec.persistentVolumeReclaimPolicy` of the PersistentVolume, and it can be changed on an existing volume. Patched to `Retain`, the volume and its disk remain when the claim is deleted. A claim has no such field, and an annotation with that name means nothing. The `reclaimPolicy` of a storage class cannot be changed after creation and would only apply to volumes provisioned later.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-storage-pv-phases',
    3,
    'Each phase says where the volume is in its life: free, in use, left behind by a deleted claim, or failed during reclamation.',
    [
      {
        key: 'read-phases',
        question: 'Which statements about the volumes below are true?',
        code: plain(`$ kubectl get pv
NAME       CAPACITY   ACCESS MODES   RECLAIM POLICY   STATUS      CLAIM             STORAGECLASS   VOLUMEATTRIBUTESCLASS   REASON   AGE
pv-cache   5Gi        RWO            Retain           Available                     manual         <unset>                          2d
pv-db      50Gi       RWO            Retain           Bound       shop/orders-db    manual         <unset>                          30d
pv-logs    20Gi       RWO            Retain           Released    shop/audit-logs   manual         <unset>                          75d`),
        right: [
          '`pv-cache` is free: a claim of class `manual` that it satisfies can bind to it',
          'The claim `shop/audit-logs` was deleted, and the storage of `pv-logs` has not been reclaimed',
        ],
        wrong: [
          '`pv-db` can serve a second claim as long as the two requests add up to 50Gi or less',
          '`pv-logs` returns to Available by itself once its old data has aged out',
          '`pv-cache` has no claim because a volume of 5Gi is below the minimum size for binding',
        ],
        why: 'Available means free and not yet bound; Bound means bound to exactly one claim; Released means the claim was deleted but the storage has not been reclaimed. Binding is exclusive, so `pv-db` cannot be shared between two claims. With `Retain` a Released volume stays Released until an administrator acts. There is no minimum size for binding; `pv-cache` is simply waiting for a claim.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-storage-class-fields',
    2,
    'Two fields are left out of this class. What does Kubernetes fill in for each of them?',
    [
      {
        key: 'defaults',
        question: 'Which statements about volumes provisioned through the class below are true?',
        code: yaml(`apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: bulk
provisioner: csi.blockstore.example
parameters:
  tier: hdd`),
        right: [
          'Their reclaim policy is `Delete`, because the class does not set `reclaimPolicy`',
          'They are provisioned as soon as a claim is created, since the binding mode defaults to `Immediate`',
        ],
        wrong: [
          'Their reclaim policy is `Retain`, because that is the default for every volume',
          'They are provisioned only when a Pod uses the claim, as that is the default binding mode',
          'Their claims can be expanded, because `allowVolumeExpansion` is true unless set to false',
        ],
        why: 'A storage class without `reclaimPolicy` uses `Delete`, and one without `volumeBindingMode` uses `Immediate`, which provisions and binds when the claim is created. Waiting for a Pod is `WaitForFirstConsumer` and must be set explicitly. Expansion is allowed only when the class sets `allowVolumeExpansion: true`. `parameters` are passed to the provisioner and mean whatever that driver defines.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-default-class',
    2,
    'The default class is not a field of the claim or a special name. How is a class marked, and what does an empty string in the claim say?',
    [
      {
        key: 'mark-default',
        question:
          'No class below is the default. Claims that leave out `storageClassName` should use `fast`. Which change achieves that?',
        code: plain(`$ kubectl get storageclass
NAME   PROVISIONER              RECLAIMPOLICY   VOLUMEBINDINGMODE      ALLOWVOLUMEEXPANSION   AGE
bulk   csi.blockstore.example   Delete          Immediate              false                  20d
fast   csi.blockstore.example   Delete          WaitForFirstConsumer   true                   20d`),
        correct:
          'Set the annotation `storageclass.kubernetes.io/is-default-class` to `"true"` on `fast`',
        wrong: [
          'Set the field `spec.default` to `true` in the manifest of the class `fast`',
          'Add the label `kubernetes.io/default-class` with the value `fast` to each namespace',
          'Rename the class `fast` to `default`, the name that claims fall back to',
        ],
        why: 'A storage class becomes the default through the annotation `storageclass.kubernetes.io/is-default-class: "true"`; `kubectl get storageclass` then prints `(default)` after its name. A StorageClass has no `spec.default` field, namespaces do not select a class by label, and the name `default` has no special meaning.',
      },
      {
        key: 'empty-string',
        difficulty: 4,
        question:
          'The cluster has a default storage class with a working provisioner and no PersistentVolumes. The claim below is created. What is its status a minute later, and why?',
        code: yaml(`apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: legacy-export
spec:
  accessModes: ["ReadWriteOnce"]
  storageClassName: ""
  resources:
    requests:
      storage: 8Gi`),
        correct:
          'Pending: the empty string asks for a volume with no class and rules out provisioning',
        wrong: [
          'Bound: the empty string is treated like a missing field, so the default class is used',
          'Bound: the empty string selects the default class without recording its name',
          'Pending: the empty string is invalid, and the claim waits to be corrected',
        ],
        why: '`storageClassName: ""` is a valid and deliberate value. It requests a volume that has no class, so the default class is not applied and nothing is provisioned dynamically. With no pre-created volume without a class, the claim stays Pending. Leaving the field out is the case that receives the default class.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-binding-mode',
    4,
    'The binding mode decides when a volume is chosen or created: when the claim appears, or when a Pod that uses it is scheduled.',
    [
      {
        key: 'wait-for-consumer',
        difficulty: 3,
        question:
          'The claim below was created five minutes ago. No Pod refers to it yet. What should be done?',
        code: plain(`$ kubectl get pvc -n search
NAME         STATUS    VOLUME   CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
index-data   Pending                                      fast           <unset>                 5m

$ kubectl describe pvc index-data -n search
...
Events:
  Type    Reason                Age                  From                         Message
  ----    ------                ----                 ----                         -------
  Normal  WaitForFirstConsumer  12s (x21 over 5m)    persistentvolume-controller  waiting for first consumer to be created before binding`),
        correct:
          'Create the Pod that uses the claim; the volume is provisioned when it is scheduled',
        wrong: [
          'Delete the claim and create it again, because the provisioner missed the first request',
          'Create a PersistentVolume by hand, because the class `fast` cannot provision volumes',
          'Change the class of the claim to one whose binding mode is `Immediate`',
        ],
        why: 'The event is informational, not an error. The class `fast` uses `volumeBindingMode: WaitForFirstConsumer`, so provisioning and binding are delayed until a Pod that uses the claim is being scheduled; the volume is then created where that Pod can run. Recreating the claim changes nothing, a hand-made volume is not needed, and the class of an existing claim cannot be changed to another one.',
      },
      {
        key: 'zonal',
        difficulty: 5,
        question:
          'Disks of the class `standard` can only be attached to nodes in the zone where they were created. The claim `gpu/model-cache` was created first and bound at once. The Pod that uses it requires a GPU node, and all GPU nodes are in zone `b`. The Pod stays Pending. Which change prevents this for future claims with the least effort?',
        code: plain(`$ kubectl get storageclass
NAME                 PROVISIONER              RECLAIMPOLICY   VOLUMEBINDINGMODE   ALLOWVOLUMEEXPANSION   AGE
standard (default)   csi.blockstore.example   Delete          Immediate           true                   40d

$ kubectl describe pod trainer-0 -n gpu
...
Events (abridged):
  Warning  FailedScheduling  default-scheduler
    0/6 nodes are available: 2 node(s) had volume node affinity conflict,
    4 node(s) didn't match Pod's node affinity/selector.`),
        correct: 'Use a class with `volumeBindingMode: WaitForFirstConsumer` for such claims',
        wrong: [
          'Use a class with `reclaimPolicy: Retain`, so that the disk can follow the Pod',
          'Use the access mode `ReadWriteMany` in the claim, so that any zone can attach it',
          'Use a class with `allowVolumeExpansion: true` and request a larger volume',
        ],
        why: 'With `Immediate` the disk is created when the claim appears, before anything is known about the Pod; here it landed in a zone without GPU nodes, and the two requirements can no longer be met together. `WaitForFirstConsumer` delays provisioning until the Pod is scheduled, so the disk is created in a zone that satisfies the Pod. The reclaim policy and expansion do not move a disk, and an access mode in a claim does not change what the storage can do.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-pending',
    4,
    'A Pending claim explains itself in its events. Read the reason and the message, then compare with what exists in the cluster.',
    [
      {
        key: 'class-not-found',
        difficulty: 3,
        question: 'The claim `reports-data` stays Pending. What is the cause?',
        code: plain(`$ kubectl describe pvc reports-data
...
StorageClass:  fast-ssd
Status:        Pending
Events:
  Type     Reason              Age                From                         Message
  ----     ------              ----               ----                         -------
  Warning  ProvisioningFailed  9s (x7 over 90s)   persistentvolume-controller  storageclass.storage.k8s.io "fast-ssd" not found

$ kubectl get storageclass
NAME                 PROVISIONER              RECLAIMPOLICY   VOLUMEBINDINGMODE   ALLOWVOLUMEEXPANSION   AGE
ssd-fast             csi.blockstore.example   Delete          Immediate           true                   20d
standard (default)   csi.blockstore.example   Delete          Immediate           true                   40d`),
        correct: 'The claim names a storage class that does not exist in the cluster',
        wrong: [
          'The claim names a class while a default class exists, and the two are in conflict',
          'The provisioner of the class has run out of capacity for new volumes',
          'The claim must be used by a Pod before a volume is provisioned for it',
        ],
        why: 'The event says that the StorageClass `fast-ssd` was not found, and the list confirms it: the class is called `ssd-fast`. A claim that names a class is provisioned only by that class; the default applies only when the field is left out. Nothing here points at capacity, and both classes use `Immediate`, so no Pod is needed first. The claim has to be recreated with the right class name.',
      },
      {
        key: 'wrong-namespace',
        question:
          'The Pod `orders-api` in namespace `shop` stays Pending. Its volume refers to `claimName: orders-data`. What is the cause?',
        code: plain(`$ kubectl describe pod orders-api -n shop
...
Events (abridged):
  Warning  FailedScheduling  default-scheduler
    0/3 nodes are available: persistentvolumeclaim "orders-data" not found.

$ kubectl get pvc --all-namespaces
NAMESPACE      NAME          STATUS   VOLUME         CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
shop-staging   orders-data   Bound    pvc-91d0a3f7   20Gi       RWO            standard       <unset>                 4d`),
        correct:
          'A Pod can only use a claim in its own namespace, and the claim is in `shop-staging`',
        wrong: [
          'A Bound claim is taken, so the Pod needs a second claim for the same volume',
          'A claim must be listed in `volumeMounts` by name, not in `volumes`, to be found',
          'A claim of 20Gi is too large for the nodes, so the scheduler reports it as missing',
        ],
        why: 'PersistentVolumeClaims are namespaced, and `claimName` is looked up in the namespace of the Pod. The only `orders-data` lives in `shop-staging`, so for a Pod in `shop` it does not exist. Bound is the normal state of a claim that is ready for use. The claim is referenced under `volumes` exactly as here, and the size of a claim plays no part in this message.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-storage-pending-fix',
    4,
    'A claim can be satisfied in two ways: by a volume that already exists, or by a class that creates one.',
    [
      {
        key: 'no-class-no-volume',
        question:
          'The claim `inbox-data` has no `storageClassName` field. Which actions would each let it become Bound?',
        code: plain(`$ kubectl describe pvc inbox-data
...
Status:        Pending
Events:
  Type    Reason         Age                 From                         Message
  ----    ------         ----                ----                         -------
  Normal  FailedBinding  14s (x9 over 2m)    persistentvolume-controller  no persistent volumes available for this claim and no storage class is set

$ kubectl get storageclass
No resources found

$ kubectl get pv
No resources found`),
        right: [
          'Create a PersistentVolume without a class that offers the access mode and size of the claim',
          'Create a StorageClass with a working provisioner and mark it as the default class',
        ],
        wrong: [
          'Create a Pod that uses the claim, so that the kubelet allocates the storage on its node',
          'Add `storageClassName: ""` to the claim, which turns on provisioning without a class',
          'Wait: after its retries the controller falls back to an `emptyDir` on a node',
        ],
        why: 'The cluster has neither a volume nor a class. A statically created volume that matches the claim is bound to it. Alternatively, once a default StorageClass exists, the control plane sets it on existing claims that have no class, and its provisioner creates a volume. A Pod does not make the kubelet invent storage, an empty class name disables dynamic provisioning, and there is no fallback to `emptyDir`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-expand',
    3,
    'Which object states how much storage is wanted, and which object says whether growing is permitted?',
    [
      {
        key: 'how',
        question:
          'The claim `metrics-data` is Bound with 10Gi and needs 20Gi. Its class is shown below. What is the correct way to grow it?',
        code: plain(`$ kubectl get storageclass standard
NAME                 PROVISIONER              RECLAIMPOLICY   VOLUMEBINDINGMODE   ALLOWVOLUMEEXPANSION   AGE
standard (default)   csi.blockstore.example   Delete          Immediate           true                   40d`),
        correct: 'Edit the claim and set `spec.resources.requests.storage` to `20Gi`',
        wrong: [
          'Edit the PersistentVolume and set `spec.capacity.storage` to `20Gi`',
          'Delete the claim and create it again with a request of `20Gi`',
          'Create a second claim of `10Gi` and mount both at the same path',
        ],
        why: 'A volume is expanded by raising the storage request of its claim; the class must allow it with `allowVolumeExpansion: true`, as `standard` does. The existing volume is resized, and no new one is created. Editing the capacity of the PersistentVolume directly can prevent the automatic resize. Deleting the claim would, with `Delete`, destroy the data, and two volumes cannot be mounted at one path.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-storage-expand-rules',
    4,
    'Expansion goes one way only, and one field of the class decides whether it is offered at all.',
    [
      {
        key: 'rejected',
        question:
          'The claim `media-data` is Bound with 40Gi through the class `bulk`. Which statements are true?',
        code: plain(`$ kubectl get storageclass bulk
NAME   PROVISIONER              RECLAIMPOLICY   VOLUMEBINDINGMODE   ALLOWVOLUMEEXPANSION   AGE
bulk   csi.blockstore.example   Delete          Immediate           false                  20d`),
        right: [
          'A patch that raises the request of the claim to 80Gi is rejected by the API server',
          'A patch that lowers the request of the claim to 20Gi is rejected, whatever the class allows',
        ],
        wrong: [
          'A patch that raises the request to 80Gi is accepted and takes effect when the Pod restarts',
          'A patch that lowers the request to 20Gi is accepted and frees the unused 20Gi',
          'A patch that raises the request to 80Gi creates a second volume and copies the data',
        ],
        why: 'A claim can only be expanded when its class has `allowVolumeExpansion: true`; `bulk` does not, so a larger request is refused. Shrinking a claim below its current size is not supported by Kubernetes at all, so the smaller request is refused for every class. Where expansion is allowed, the existing volume grows; Kubernetes never creates a second volume to satisfy the claim.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-pvc-protection',
    3,
    'A finalizer delays deletion until a condition is met. Which condition protects a claim?',
    [
      {
        key: 'terminating',
        question:
          'Someone ran `kubectl delete pvc orders-db-data -n shop` while the database Pod was running. What is the state of things now?',
        code: plain(`$ kubectl describe pvc orders-db-data -n shop
Name:          orders-db-data
Namespace:     shop
StorageClass:  standard
Status:        Terminating (lasts 3m12s)
Volume:        pvc-5e0c7a19
Finalizers:    [kubernetes.io/pvc-protection]
Capacity:      50Gi
Access Modes:  RWO
Used By:       orders-db-0`),
        correct: 'The Pod keeps its volume; the claim is removed once no Pod uses it any longer',
        wrong: [
          'The Pod lost its volume; the claim is kept as a record until the Pod is restarted',
          'The Pod keeps its volume; the deletion was canceled and the claim stays for good',
          'The Pod is being evicted, so that the claim and its volume can be removed at once',
        ],
        why: 'The finalizer `kubernetes.io/pvc-protection` postpones the removal of a claim that is in use by a Pod. The claim shows `Terminating`, the Pod continues to read and write, and nothing is evicted. The deletion is not canceled: as soon as no Pod uses the claim, it is removed, and the reclaim policy of the volume then applies.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-volume-mode',
    2,
    'One mode gives the container a directory, the other a device. Which fields of the container go with the device?',
    [
      {
        key: 'block',
        question:
          'The claim `raw-store` was created with `volumeMode: Block`. What does the container below get?',
        code: yaml(`spec:
  containers:
    - name: engine
      image: registry.example.com/engine:7.3
      volumeDevices:
        - name: store
          devicePath: /dev/xvdb
  volumes:
    - name: store
      persistentVolumeClaim:
        claimName: raw-store`),
        correct: 'A raw block device at `/dev/xvdb`, with no file system put on it by Kubernetes',
        wrong: [
          'A directory at `/dev/xvdb`, on a file system that Kubernetes created',
          'A raw block device, which the container must first mount with `volumeMounts`',
          'A directory at `/dev/xvdb` that is shared with every Pod on the node',
        ],
        why: 'With `volumeMode: Block` the volume is handed to the container as a raw block device, listed under `volumeDevices` with a `devicePath`. Kubernetes puts no file system on it; the application manages the device itself. The default mode, `Filesystem`, is the one that is mounted as a directory through `volumeMounts`. Nothing about either mode shares the volume with other Pods.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-statefulset',
    3,
    'A claim template is stamped out once per replica. How is each copy named, and who deletes it?',
    [
      {
        key: 'claim-names',
        question:
          'Which PersistentVolumeClaims does the StatefulSet below create when it is applied?',
        code: yaml(`apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: ledger
spec:
  serviceName: ledger
  replicas: 3
  selector:
    matchLabels:
      app: ledger
  template:
    metadata:
      labels:
        app: ledger
    spec:
      containers:
        - name: ledger
          image: registry.example.com/ledger:2.8
          volumeMounts:
            - name: data
              mountPath: /var/lib/ledger
  volumeClaimTemplates:
    - metadata:
        name: data
      spec:
        accessModes: ["ReadWriteOnce"]
        resources:
          requests:
            storage: 10Gi`),
        correct: '`data-ledger-0`, `data-ledger-1` and `data-ledger-2`, one for each Pod',
        wrong: [
          '`data`, a single claim that the three Pods mount together',
          '`ledger-data-0`, `ledger-data-1` and `ledger-data-2`, one for each Pod',
          '`ledger-0`, `ledger-1` and `ledger-2`, named exactly like the Pods',
        ],
        why: 'Each Pod of a StatefulSet gets its own claim from every entry in `volumeClaimTemplates`, named `<template name>-<Pod name>`: `data-ledger-0` and so on. The Pods do not share one claim, which would not work across nodes with `ReadWriteOnce` anyway. Because no class is given, the default storage class provisions the three volumes.',
      },
      {
        key: 'scale-down-up',
        difficulty: 4,
        question:
          'The StatefulSet `ledger` (three replicas, a claim template named `data`, no `persistentVolumeClaimRetentionPolicy`) is scaled as shown. What does the new Pod `ledger-2` find in its data directory?',
        code: plain(`$ kubectl scale statefulset ledger --replicas=1
statefulset.apps/ledger scaled
$ kubectl get pvc
NAME            STATUS   VOLUME         CAPACITY   ACCESS MODES   STORAGECLASS   VOLUMEATTRIBUTESCLASS   AGE
data-ledger-0   Bound    pvc-0a4d6c11   10Gi       RWO            standard       <unset>                 9d
data-ledger-1   Bound    pvc-3f8e2b70   10Gi       RWO            standard       <unset>                 9d
data-ledger-2   Bound    pvc-c95a1d42   10Gi       RWO            standard       <unset>                 9d
$ kubectl scale statefulset ledger --replicas=3
statefulset.apps/ledger scaled`),
        correct: 'The data the earlier `ledger-2` wrote, because its claim was kept and is reused',
        wrong: [
          'An empty directory, because a new claim replaces the one of the earlier Pod',
          'A copy of the data of `ledger-0`, because new replicas are seeded from the first',
          'An empty directory, because scaling down deleted the volume behind the claim',
        ],
        why: 'By default a StatefulSet does not delete the claims of Pods that are removed by scaling down; the listing after the scale-down still shows all three. When `ledger-2` is created again, it gets the claim with its name, `data-ledger-2`, and with it the old volume and data. Kubernetes does not copy data between replicas. Unneeded claims have to be deleted by hand, or through a retention policy.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-choose-volume',
    1,
    'Ask two questions: must the data outlive the Pod, and where does its content come from?',
    [
      {
        key: 'scratch',
        question: 'Which kind of volume fits the requirements below with the least to manage?',
        code: plain(`Requirements for the Pod "gallery"
- the container "resizer" writes thumbnails, the container "web" serves them
- thumbnails can be regenerated at any time from the originals
- nothing needs to be kept when the Pod is deleted`),
        correct: 'An `emptyDir` volume mounted into both containers',
        wrong: [
          'A PersistentVolumeClaim with the access mode `ReadWriteMany`',
          'A `hostPath` volume that points at a directory of the node',
          'A `configMap` volume that holds the thumbnails as keys',
        ],
        why: 'The data is disposable and only has to be shared by two containers of one Pod, which is exactly what `emptyDir` provides, with nothing to provision or clean up. A claim adds storage that outlives the Pod for no benefit, `hostPath` ties the Pod to a node and opens its file system, and a `configMap` volume is read-only configuration, not a place for generated files.',
      },
      {
        key: 'durable',
        difficulty: 2,
        question: 'Which kind of volume fits the requirements below?',
        code: plain(`Requirements for the Pod "tracker-db"
- one PostgreSQL container with its data directory on the volume
- the Pod may be deleted and recreated on another node at any time
- the data must still be there afterwards`),
        correct: 'A `persistentVolumeClaim` volume that refers to a claim',
        wrong: [
          'An `emptyDir` volume with a `sizeLimit` large enough for the data',
          'An `emptyDir` volume with `medium: Memory` for faster access',
          'A `hostPath` volume with the type `DirectoryOrCreate`',
        ],
        why: 'Only a persistent volume has a life of its own: the claim and the volume behind it remain when the Pod is deleted, and the new Pod mounts the same data wherever it runs, as far as the storage allows. Every `emptyDir` is deleted with its Pod, on disk or in memory, and a `hostPath` directory stays behind on the old node where the new Pod cannot see it.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-storage-class-design',
    5,
    'Take the requirements one at a time and name the field of the class that answers each.',
    [
      {
        key: 'three-fields',
        question:
          'A team needs a storage class for its databases. Which settings meet all the requirements below?',
        code: plain(`Requirements
- disks can only be attached in the zone where they were created,
  and database Pods are restricted to certain nodes
- deleting a claim by mistake must not destroy the disk
- claims must be able to grow later without being recreated`),
        correct:
          '`reclaimPolicy: Retain`, `volumeBindingMode: WaitForFirstConsumer`, `allowVolumeExpansion: true`',
        wrong: [
          '`reclaimPolicy: Delete`, `volumeBindingMode: WaitForFirstConsumer`, `allowVolumeExpansion: true`',
          '`reclaimPolicy: Retain`, `volumeBindingMode: Immediate`, `allowVolumeExpansion: true`',
          '`reclaimPolicy: Retain`, `volumeBindingMode: WaitForFirstConsumer`, `allowVolumeExpansion: false`',
        ],
        why: '`Retain` keeps the volume and its disk when a claim is deleted, where `Delete` would remove both. `WaitForFirstConsumer` creates the disk only when the Pod is scheduled, in a zone where that Pod can run; `Immediate` may pick a zone without a suitable node. `allowVolumeExpansion: true` is what lets a claim be enlarged in place. Each of the other options gets exactly one of the three wrong.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-storage-shared-write',
    3,
    'Two things must be true: the claim has to ask for the right mode, and the storage has to be able to deliver it.',
    [
      {
        key: 'many-nodes',
        question: 'Which two things are needed to meet the requirements below?',
        code: plain(`Requirements for the Deployment "intake"
- three replicas, spread over three nodes
- every replica reads and writes the same directory of uploaded files
- the files must survive the deletion of all three Pods`),
        right: [
          'A claim that requests the access mode `ReadWriteMany`',
          'Storage that can be mounted read-write from several nodes, such as a network file system',
        ],
        wrong: [
          'A claim that requests the access mode `ReadWriteOnce`, one write per replica',
          'A claim that requests the access mode `ReadWriteOncePod`, shared by the Pods',
          'An `emptyDir` volume in the Pod template, which the replicas share',
          'A claim that requests the access mode `ReadOnlyMany`, mounted by all nodes',
        ],
        why: 'Replicas on different nodes that all write need a volume that many nodes can mount read-write: the claim asks for `ReadWriteMany`, and the storage behind it must really support that, which network file systems do and most block disks do not. `ReadWriteOnce` is limited to one node and `ReadWriteOncePod` to one Pod, `ReadOnlyMany` does not allow writing, and each replica gets its own `emptyDir`, deleted with its Pod.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-storage-static-match',
    4,
    'Check each claim on its own against the class, the access mode and the size of the volume. What does a claim without a class become on this cluster?',
    [
      {
        key: 'which-claims',
        question:
          'An administrator created the volume below on a cluster that has a default storage class. Each of the following claims is considered on its own. Which of them would bind to this volume?',
        code: yaml(`apiVersion: v1
kind: PersistentVolume
metadata:
  name: team-share
spec:
  capacity:
    storage: 50Gi
  accessModes: ["ReadWriteMany"]
  persistentVolumeReclaimPolicy: Retain
  storageClassName: ""
  nfs:
    server: nfs.internal.example
    path: /exports/team`),
        right: [
          'A claim with `storageClassName: ""`, `ReadWriteMany` and a request of 20Gi',
          'A claim with `storageClassName: ""`, `ReadWriteMany` and a request of 50Gi',
        ],
        wrong: [
          'A claim with no `storageClassName` field, `ReadWriteMany` and a request of 20Gi',
          'A claim with `storageClassName: ""`, `ReadWriteMany` and a request of 80Gi',
          'A claim with `storageClassName: ""`, `ReadWriteOnce` and a request of 20Gi',
        ],
        why: 'The volume has no class, offers only `ReadWriteMany` and holds 50Gi. A claim binds if it also has no class (`storageClassName: ""`), requests a mode the volume offers, and asks for 50Gi or less. A claim that omits the field receives the default class and no longer matches. A request of 80Gi is larger than the volume, and `ReadWriteOnce` is not among the access modes of this volume.',
      },
    ],
  ),
];

const rbac: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-rbac-request-path',
    1,
    'The API server first asks who is calling, then whether that caller may do this, and only then lets plug-ins look at the object.',
    [
      {
        key: 'order',
        question:
          'The command below sends a request to create a Deployment. In which order does the API server process it before anything is stored?',
        code: plain(`$ kubectl apply -f checkout-deployment.yaml -n shop`),
        correct: 'Authentication, then authorization, then admission control',
        wrong: [
          'Authorization, then authentication, then admission control',
          'Admission control, then authentication, then authorization',
          'Authentication, then admission control, then authorization',
        ],
        why: 'The API server first authenticates the request to establish who sent it, then authorizes it by checking whether that identity may perform the action, and finally runs admission controllers, which can change or reject the object. Only a request that passes all three is validated and stored. Authorization cannot come first, because it needs the identity that authentication provides.',
      },
      {
        key: 'which-stage',
        difficulty: 2,
        question: 'Which stage of request processing rejected the request below?',
        code: plain(`$ kubectl get pods -n billing
Error from server (Forbidden): pods is forbidden: User "dana" cannot list resource "pods" in API group "" in the namespace "billing"`),
        correct: 'Authorization: the user is known, but no rule allows her to list Pods there',
        wrong: [
          'Authentication: the API server could not establish who sent the request',
          'Admission control: a validating plug-in refused the listed objects',
          'Scheduling: no node could be found on which the request can run',
        ],
        why: 'The message names the user, so authentication succeeded: the request was recognized as coming from `dana`. It was then denied by authorization, because no RBAC rule lets her list Pods in `billing`; that is what "forbidden" (HTTP 403) means. A failed authentication is answered with "Unauthorized" (401). Admission controllers do not act on requests that only read, and the scheduler takes no part in API requests.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rbac-admission',
    4,
    'Admission has two phases, and it only concerns requests that change something. What may each phase do to the object?',
    [
      {
        key: 'phases',
        question:
          'A namespace has the LimitRange below. A Pod is created there without any `resources` section, and the stored Pod has a memory request of 128Mi. Which statements about admission control are true?',
        code: yaml(`apiVersion: v1
kind: LimitRange
metadata:
  name: defaults
  namespace: shop
spec:
  limits:
    - type: Container
      defaultRequest:
        memory: 128Mi
      default:
        memory: 256Mi`),
        right: [
          'The request was added by a mutating admission controller, after the request had been authorized',
          'Validating admission controllers run after the mutating ones and therefore see the final object',
        ],
        wrong: [
          'The request was added during authorization, which completes objects before checking them',
          'Validating admission controllers may also add missing fields, as long as they add no rules',
          'Admission controllers process every request, including a plain `kubectl get pods`',
        ],
        why: 'Admission control runs after authentication and authorization, in two phases: mutating controllers first, which may change the object (the LimitRanger filled in the defaults here), then validating controllers, which can only accept or reject what they see. Authorization never changes an object. Admission controllers act on requests that create, change or delete objects, not on requests that only read.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-authentication',
    2,
    'Kubernetes stores no user accounts for people. Where does the name in a request come from, then?',
    [
      {
        key: 'client-certificate',
        question:
          'A kubeconfig contains a client certificate signed by the certificate authority of the cluster, with the subject below. As whom does the API server treat requests made with it?',
        code: plain(`Subject of the client certificate:
  O  = payments-devs
  CN = dana`),
        correct: 'As the user `dana`, a member of the group `payments-devs`',
        wrong: [
          'As the user `payments-devs`, a member of the group `dana`',
          'As the ServiceAccount `dana` in the namespace `payments-devs`',
          'As the user `dana`, with the default role named `payments-devs`',
        ],
        why: 'With client certificate authentication the common name (CN) of the subject becomes the user name, and each organization (O) entry becomes a group. RBAC bindings can then name the user `dana` or the group `payments-devs` as a subject. A certificate does not create a ServiceAccount, and the organization is a group name, not a role.',
      },
      {
        key: 'no-user-object',
        difficulty: 3,
        question:
          'A new colleague, `omar`, needs access. An engineer tries to look at the existing users first and gets the output below. What does it show about how Kubernetes handles people?',
        code: plain(`$ kubectl get users
error: the server doesn't have a resource type "users"`),
        correct:
          'There is no User object: a user is whatever name a valid credential presents to the API server',
        wrong: [
          'The User resource exists, but it is only listed with the flag `--all-namespaces`',
          'The User resource exists, but it is hidden from everyone without `cluster-admin`',
          'There is no User object: people must use the token of a ServiceAccount instead',
        ],
        why: 'Kubernetes has no API object for normal users and no command that adds one. A person is authenticated by a credential issued outside the API, such as a client certificate or a token from an identity provider, and the name in it is the user. RBAC bindings refer to that name as a string. ServiceAccounts are objects, but they are meant for workloads, not as a replacement for people.',
      },
      {
        key: 'serviceaccount-name',
        question:
          'The Pod below calls the Kubernetes API with its mounted token. Under which user name does the API server see these requests?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: nightly-report
  namespace: shop
spec:
  serviceAccountName: report-runner
  containers:
    - name: report
      image: registry.example.com/report:4.0`),
        correct: '`system:serviceaccount:shop:report-runner`',
        wrong: [
          '`system:serviceaccount:report-runner:shop`',
          '`serviceaccount/report-runner`',
          '`shop/nightly-report`',
        ],
        why: 'A ServiceAccount authenticates with the user name `system:serviceaccount:<namespace>:<name>`, here `system:serviceaccount:shop:report-runner`. The namespace comes before the name. The Pod name is not an identity, and `serviceaccount/report-runner` is only how kubectl prints the object. The same string is used with `--as` to test the permissions of a ServiceAccount.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-node-authorizer',
    2,
    'Several authorizers can be active at once. One of them exists for a single kind of client.',
    [
      {
        key: 'mode',
        question:
          'The API server of a cluster is started with the flag below. What is the `Node` entry for?',
        code: plain(`kube-apiserver --authorization-mode=Node,RBAC ...`),
        correct: 'It authorizes requests from kubelets, based on the Pods assigned to their node',
        wrong: [
          'It authorizes requests from Pods, based on the node on which they are running',
          'It authorizes users to log in to nodes, based on their RBAC role bindings',
          'It authorizes the scheduler to place Pods, based on the labels of each node',
        ],
        why: 'The Node authorizer is a special-purpose authorization mode for kubelets: it grants a kubelet the API access it needs for the Pods that are scheduled to its own node. Everything else, such as users and ServiceAccounts, is decided by RBAC here. It has nothing to do with shell access to nodes or with scheduling.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-role-rules',
    2,
    'A rule is a combination of API group, resource and verb. Check all three against the request, and check the namespace of the Role.',
    [
      {
        key: 'read-pods',
        question:
          'The user `dana` is bound to the Role below and has no other permissions. Which command succeeds for her?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: shop
rules:
  - apiGroups: [""]
    resources: ["pods"]
    verbs: ["get", "list", "watch"]`),
        correct: '`kubectl get pods -n shop`',
        wrong: [
          '`kubectl get pods -n billing`',
          '`kubectl delete pod cart-0 -n shop`',
          '`kubectl get deployments -n shop`',
        ],
        why: 'The Role lives in `shop` and allows reading Pods there: `get`, `list` and `watch` on the resource `pods` of the core API group, written as `""`. Another namespace is outside the Role, `delete` is not among the verbs, and Deployments are a different resource in a different API group. Whatever is not granted is denied.',
      },
      {
        key: 'api-group',
        difficulty: 3,
        question:
          'A user bound to the Role below runs `kubectl get deployments -n shop` and is refused. What is wrong with the Role?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: deployment-reader
  namespace: shop
rules:
  - apiGroups: [""]
    resources: ["deployments"]
    verbs: ["get", "list", "watch"]`),
        correct:
          'Deployments belong to the API group `apps`, and the rule names only the core group',
        wrong: [
          'Deployments are cluster-scoped, and a Role can only name namespaced resources',
          'Deployments are read through their ReplicaSets, which the rule would have to name',
          'Deployments need the verb `read`, which stands for the three verbs listed here',
        ],
        why: '`apiGroups: [""]` means the core group, which holds Pods, Services, ConfigMaps and the like. Deployments are in the group `apps`, so the rule must say `apiGroups: ["apps"]`; as written it matches no existing resource. Deployments are namespaced, reading them does not go through ReplicaSets, and there is no verb called `read`.',
      },
      {
        key: 'subresource',
        difficulty: 3,
        question:
          'The user `dana` can list Pods in `shop`, but reading logs fails as shown. Which rule, added to her Role, fixes exactly this?',
        code: plain(`$ kubectl logs api-7d4b9c6f5-x2kqp -n shop
Error from server (Forbidden): pods "api-7d4b9c6f5-x2kqp" is forbidden: User "dana" cannot get resource "pods/log" in API group "" in the namespace "shop"`),
        correct: '`apiGroups: [""]`, `resources: ["pods/log"]`, `verbs: ["get"]`',
        wrong: [
          '`apiGroups: [""]`, `resources: ["pods"]`, `verbs: ["logs"]`',
          '`apiGroups: ["logs"]`, `resources: ["pods"]`, `verbs: ["get"]`',
          '`apiGroups: [""]`, `resources: ["logs"]`, `verbs: ["get"]`',
        ],
        why: 'The error message spells out the missing permission: verb `get`, resource `pods/log`, API group `""`. Logs are a subresource of Pods, written in RBAC as `pods/log`, and permission on `pods` does not include it. There is no verb `logs`, no API group `logs`, and no top-level resource called `logs`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rbac-resource-names',
    4,
    'With `resourceNames`, a rule covers single named objects. Which requests name one object, and which do not?',
    [
      {
        key: 'named-configmap',
        question:
          'A ServiceAccount is bound to the Role below and has no other permissions. Which requests in the namespace `shop` is it allowed to make?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: flag-editor
  namespace: shop
rules:
  - apiGroups: [""]
    resources: ["configmaps"]
    resourceNames: ["feature-flags"]
    verbs: ["get", "update"]`),
        right: [
          'Read the ConfigMap `feature-flags` with a `get` request',
          'Replace the content of the ConfigMap `feature-flags` with an `update` request',
        ],
        wrong: [
          'List all ConfigMaps of the namespace and pick `feature-flags` from the result',
          'Read the ConfigMap `pricing-rules` with a `get` request',
          'Create the ConfigMap `feature-flags` again after it has been deleted',
        ],
        why: '`resourceNames` narrows the rule to the object called `feature-flags`, and the verbs are `get` and `update`, so exactly those two requests on that one ConfigMap are allowed. Listing needs the verb `list`, which is not granted. Another ConfigMap is outside `resourceNames`. Creating is not granted either, and a top-level `create` cannot be restricted by resource name in any case.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-bindings',
    3,
    'The role says what is allowed. The kind of binding, and where it lives, says where it is allowed.',
    [
      {
        key: 'rolebinding-clusterrole',
        question: 'What does the binding below allow the user `dana` to do?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: dana-view
  namespace: team-a
subjects:
  - kind: User
    name: dana
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: ClusterRole
  name: view
  apiGroup: rbac.authorization.k8s.io`),
        correct: 'Read most objects in the namespace `team-a`, and nothing in other namespaces',
        wrong: [
          'Read most objects in every namespace, because `view` is a ClusterRole',
          'Read cluster-scoped objects such as nodes, because `view` is a ClusterRole',
          'Nothing, because a RoleBinding cannot refer to a ClusterRole',
        ],
        why: 'A RoleBinding may refer to a ClusterRole, and then grants its rules only inside the namespace of the binding. `dana` can read what `view` covers in `team-a` and nowhere else. This is how one ClusterRole is reused in many namespaces. Granting it everywhere, or for cluster-scoped objects, takes a ClusterRoleBinding.',
      },
      {
        key: 'cluster-scoped',
        difficulty: 4,
        question:
          'The two objects below were applied, yet the command at the bottom is refused. Why?',
        code: plain(`# role.yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: node-reader
  namespace: ops
rules:
  - apiGroups: [""]
    resources: ["nodes"]
    verbs: ["get", "list"]
---
# binding.yaml
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: omar-node-reader
  namespace: ops
subjects:
  - kind: User
    name: omar
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: Role
  name: node-reader
  apiGroup: rbac.authorization.k8s.io

$ kubectl get nodes --as omar
Error from server (Forbidden): nodes is forbidden: User "omar" cannot list resource "nodes" in API group "" at the cluster scope`),
        correct: 'Nodes are cluster-scoped; that takes a ClusterRole and a ClusterRoleBinding',
        wrong: [
          'Nodes are in the API group `nodes.k8s.io`; the rule must name that group',
          'Nodes can only be read by kubelets; no role can grant it to a user',
          'Nodes need the verb `watch` as well; `kubectl get` uses it for lists',
        ],
        why: 'A Role and a RoleBinding grant access inside one namespace. Nodes do not live in a namespace, so a rule about them in a Role never matches, as "at the cluster scope" in the message hints. The same rule in a ClusterRole, bound with a ClusterRoleBinding, works. Nodes are in the core group, users can be allowed to read them, and `kubectl get` needs only `list` here.',
      },
      {
        key: 'subject-namespace',
        difficulty: 4,
        question:
          'A Pod in the namespace `shop` runs with the ServiceAccount `report-runner` of that namespace. The Role `pod-reader` exists in `shop` and is correct. The Pod is still refused when it lists Pods in `shop`. What is wrong with the binding below?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: report-runner-reads-pods
  namespace: shop
subjects:
  - kind: ServiceAccount
    name: report-runner
    namespace: default
roleRef:
  kind: Role
  name: pod-reader
  apiGroup: rbac.authorization.k8s.io`),
        correct:
          'The subject is the ServiceAccount `report-runner` of `default`, not the one of `shop`',
        wrong: [
          'The subject of a RoleBinding must be a User or a Group, never a ServiceAccount',
          'The binding must be a ClusterRoleBinding for a ServiceAccount to be accepted',
          'The `roleRef` must use the kind `ClusterRole` when the subject is a ServiceAccount',
        ],
        why: 'A ServiceAccount subject is identified by name and namespace. This binding grants the role to `report-runner` in `default`, a different account from the one the Pod uses, `shop:report-runner`. Changing the subject namespace to `shop` fixes it. ServiceAccounts are valid subjects of a RoleBinding, and neither a ClusterRoleBinding nor a ClusterRole is required for them.',
      },
      {
        key: 'dangling-roleref',
        difficulty: 5,
        question:
          'Both objects below were applied without errors. The command at the bottom still prints `no`. What is the cause?',
        code: plain(`apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: job-runner
  namespace: batch
rules:
  - apiGroups: ["batch"]
    resources: ["jobs"]
    verbs: ["create", "get", "list"]
---
apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: importer-runs-jobs
  namespace: batch
subjects:
  - kind: ServiceAccount
    name: importer
    namespace: batch
roleRef:
  kind: ClusterRole
  name: job-runner
  apiGroup: rbac.authorization.k8s.io

$ kubectl auth can-i create jobs -n batch --as=system:serviceaccount:batch:importer
no`),
        correct: 'The `roleRef` points at a ClusterRole `job-runner`, but `job-runner` is a Role',
        wrong: [
          'The `roleRef` needs the API group `batch`, the group of the resource being granted',
          'The rule lacks the verb `watch`, which `can-i` requires together with `create`',
          'The subject needs `apiGroup: rbac.authorization.k8s.io`, as User subjects do',
        ],
        why: 'A binding refers to a role by kind and name, and the API server accepts a binding whose role does not exist. Here the binding names a ClusterRole called `job-runner`; the object that exists is a Role, so the binding grants nothing. Setting `kind: Role` fixes it, in a new binding, because `roleRef` cannot be changed. The `apiGroup` of `roleRef` is always the RBAC group, `watch` is not needed, and a ServiceAccount subject takes a namespace, not an API group.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rbac-additive',
    3,
    'RBAC has only rules that allow. What is the result when several bindings apply to the same user?',
    [
      {
        key: 'two-bindings',
        question:
          'The user `dana` is the subject of both bindings below, in the namespace `shop`, and has no other permissions. The ClusterRole `view` allows reading most objects but not Secrets. Which requests in `shop` are allowed?',
        code: plain(`$ kubectl get rolebindings -n shop -o wide
NAME            ROLE                 AGE   USERS   GROUPS   SERVICEACCOUNTS
dana-view       ClusterRole/view     12d   dana
dana-restarts   Role/pod-restarter   2d    dana

$ kubectl describe role pod-restarter -n shop
Name:         pod-restarter
Labels:       <none>
Annotations:  <none>
PolicyRule:
  Resources  Non-Resource URLs  Resource Names  Verbs
  ---------  -----------------  --------------  -----
  pods       []                 []              [delete]`),
        right: ['Listing the Deployments of the namespace', 'Deleting a Pod of the namespace'],
        wrong: [
          'Reading the Secrets of the namespace',
          'Deleting a Deployment of the namespace',
          'Listing the Pods of the namespace `billing`',
        ],
        why: 'Permissions are purely additive: `dana` may do whatever any of her bindings allows. `view` lets her list Deployments, and `pod-restarter` lets her delete Pods. Nothing grants reading Secrets, which `view` leaves out on purpose, and nothing grants deleting Deployments. Both bindings are RoleBindings in `shop`, so they give no access to `billing`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-no-deny',
    3,
    'Look for a way to write "may not" in a rule. Is there one?',
    [
      {
        key: 'remove-permission',
        question:
          'Members of the group `interns` can delete Pods in `shop` through the binding below. That must stop, while they keep read access. Which change achieves it?',
        code: plain(`$ kubectl get rolebindings -n shop -o wide
NAME           ROLE               AGE   USERS   GROUPS    SERVICEACCOUNTS
interns-edit   ClusterRole/edit   30d           interns`),
        correct: 'Delete the binding and create one that binds `interns` to the ClusterRole `view`',
        wrong: [
          'Add a Role with a rule that has `verbs: ["!delete"]` and bind it to `interns`',
          'Add a second binding to `view`, since the more restrictive role takes precedence',
          'Add a Role with `effect: Deny` for `delete` on Pods and bind it to `interns`',
        ],
        why: 'RBAC has no deny rules and no precedence between roles: every binding only adds permissions. The only way to take a permission away is to remove the binding that grants it and grant something narrower instead, here `view`. A new binding is needed because the role of an existing binding cannot be changed. Negated verbs and an `effect` field do not exist in RBAC.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-roleref',
    3,
    'One part of a binding can be edited freely; the other is fixed when the binding is created.',
    [
      {
        key: 'immutable',
        question:
          'An engineer edits the manifest of the existing binding `omar-access`, changing only the line shown, and runs `kubectl apply`. The API server rejects the update with a validation error on `roleRef`. What is the correct way to make the change?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: omar-access
  namespace: team-a
subjects:
  - kind: User
    name: omar
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: ClusterRole
  name: edit # was: view
  apiGroup: rbac.authorization.k8s.io`),
        correct: 'Delete the binding and create it again with the new `roleRef`',
        wrong: [
          'Change the `roleRef` with `kubectl edit`, which may update immutable fields',
          'Rename the ClusterRole `edit` to `view`, so that the reference stays the same',
          'Add `edit` as a second entry under `roleRef`, which accepts a list of roles',
        ],
        why: 'The `roleRef` of a binding is immutable: after creation it cannot point at another role, whichever command is used. The binding has to be deleted and created again. The subjects, by contrast, can be changed in place. `roleRef` holds a single role, not a list, and renaming a built-in role is neither possible in place nor sensible.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-default-roles',
    2,
    'The built-in user-facing roles form a ladder. What does each step add, and what does even the top namespace role leave out?',
    [
      {
        key: 'view-secrets',
        question:
          'The user `omar` holds the ClusterRole `view` in the namespace `shop` through a RoleBinding. Why is the request below refused?',
        code: plain(`$ kubectl get secrets -n shop --as omar
Error from server (Forbidden): secrets is forbidden: User "omar" cannot list resource "secrets" in API group "" in the namespace "shop"`),
        correct: '`view` leaves out Secrets on purpose, since reading them can reveal credentials',
        wrong: [
          '`view` covers Secrets only when it is granted with a ClusterRoleBinding',
          '`view` covers Secrets only after they have been labeled as readable',
          '`view` was not applied, because `--as` checks the permissions of the caller',
        ],
        why: 'The built-in role `view` gives read-only access to most objects in a namespace but deliberately not to Secrets, because their contents include credentials that would allow acting as other identities. The kind of binding does not change which rules the role has, and Secrets have no "readable" label. `--as` makes the request as `omar`, which is why the message names him.',
      },
      {
        key: 'choose-role',
        difficulty: 3,
        question:
          'Which built-in ClusterRole, granted with a RoleBinding in the namespace `team-b`, meets the requirements below without granting more?',
        code: plain(`Requirements for the team lead of team-b
- create and change workloads, Services, ConfigMaps and Secrets in team-b
- create Roles and RoleBindings in team-b for other team members
- no access outside team-b`),
        correct: '`admin`',
        wrong: ['`edit`', '`view`', '`cluster-admin`'],
        why: '`admin`, bound in a namespace, allows read and write access to most resources there, including creating Roles and RoleBindings. `edit` allows changing workloads and reading Secrets but not viewing or changing roles and bindings, and `view` is read-only. `cluster-admin` in a RoleBinding gives full control of everything in the namespace, including quota and the namespace itself, which is more than required.',
      },
      {
        key: 'aggregation',
        difficulty: 4,
        question:
          'A cluster has a custom resource `reports` in the API group `stats.example.com`. The ClusterRole below is created. No binding refers to it. What is its effect?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRole
metadata:
  name: reports-view
  labels:
    rbac.authorization.k8s.io/aggregate-to-view: "true"
rules:
  - apiGroups: ["stats.example.com"]
    resources: ["reports"]
    verbs: ["get", "list", "watch"]`),
        correct:
          'Its rules are added to the built-in role `view`, so holders of `view` can read reports',
        wrong: [
          'None: a ClusterRole has no effect until a binding refers to it by name',
          'It replaces the built-in role `view`, whose holders can now read only reports',
          'Its rules are granted to every authenticated user, since the label makes them public',
        ],
        why: 'The built-in roles `view`, `edit` and `admin` are aggregated ClusterRoles: the control plane fills their rules from every ClusterRole that carries the matching label. With `aggregate-to-view: "true"`, these rules become part of `view`, and everyone bound to `view` can read `reports`. Because `view` is in turn aggregated into `edit`, and `edit` into `admin`, holders of those roles gain the rules too. Nothing is replaced, and nobody who holds none of these roles gains anything.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-kubectl-create',
    2,
    'Each object has its own `kubectl create` subcommand. Which flags describe a rule, and which describe a subject?',
    [
      {
        key: 'role',
        question:
          'Which command creates a Role in the namespace `shop` that is equivalent to the manifest below?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-reader
  namespace: shop
rules:
  - apiGroups: [""]
    resources: ["pods"]
    verbs: ["get", "list", "watch"]`),
        correct: '`kubectl create role pod-reader --verb=get,list,watch --resource=pods -n shop`',
        wrong: [
          '`kubectl create role pod-reader --allow=get,list,watch --on=pods -n shop`',
          '`kubectl create clusterrole pod-reader --verb=get,list,watch --resource=pods -n shop`',
          '`kubectl create rolebinding pod-reader --verb=get,list,watch --resource=pods -n shop`',
        ],
        why: '`kubectl create role` takes the verbs in `--verb` and the resources in `--resource`, and creates the Role in the namespace given with `-n`. There are no `--allow` and `--on` flags. `create clusterrole` makes a cluster-wide ClusterRole, for which a namespace means nothing, and `create rolebinding` connects subjects to a role and has no flags for rules.',
      },
      {
        key: 'rolebinding-serviceaccount',
        difficulty: 3,
        question:
          'The ServiceAccount `report-runner` in the namespace `shop` must get the permissions of the ClusterRole `view`, in `shop` only. Which command does that?',
        code: plain(`$ kubectl get serviceaccount report-runner -n shop
NAME            AGE
report-runner   3d`),
        correct:
          '`kubectl create rolebinding report-view --clusterrole=view --serviceaccount=shop:report-runner -n shop`',
        wrong: [
          '`kubectl create rolebinding report-view --clusterrole=view --serviceaccount=report-runner -n shop`',
          '`kubectl create rolebinding report-view --clusterrole=view --user=report-runner -n shop`',
          '`kubectl create clusterrolebinding report-view --clusterrole=view --serviceaccount=shop:report-runner`',
        ],
        why: 'A RoleBinding in `shop` that refers to the ClusterRole `view` grants it in that namespace only. The subject is given as `--serviceaccount=<namespace>:<name>`; without the namespace the value is not accepted. `--user=report-runner` would bind a user of that name, which is a different identity from the ServiceAccount. A ClusterRoleBinding would grant `view` in every namespace.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-can-i',
    2,
    'The command asks the authorizer a question and prints the answer. Whose permissions is it asking about?',
    [
      {
        key: 'list',
        difficulty: 1,
        question: 'What does the command below print for the user who runs it?',
        code: plain(`$ kubectl auth can-i --list -n shop`),
        correct: 'The resources and verbs that the current user is allowed to use in `shop`',
        wrong: [
          'The names of all users and groups that have any access in `shop`',
          'The Roles and RoleBindings that exist in `shop`, one per line',
          'The word `yes` if the current user may list something in `shop`',
        ],
        why: '`kubectl auth can-i --list` prints a table of what the current user may do in the namespace: resources, resource names and the allowed verbs. It does not show other users or the RBAC objects themselves; those are read with `kubectl get rolebindings` and similar. A plain `yes` or `no` is the answer to a single question such as `kubectl auth can-i list pods`.',
      },
      {
        key: 'as-serviceaccount',
        difficulty: 3,
        question:
          'An administrator wants to check whether the ServiceAccount `scaler` of the namespace `shop` may patch Deployments in `shop`. Which command asks that question?',
        code: plain(`$ kubectl get serviceaccounts -n shop
NAME      AGE
default   60d
scaler    5d`),
        correct:
          '`kubectl auth can-i patch deployments -n shop --as=system:serviceaccount:shop:scaler`',
        wrong: [
          '`kubectl auth can-i patch deployments -n shop --as=scaler`',
          '`kubectl auth can-i patch deployments -n shop --serviceaccount=shop:scaler`',
          '`kubectl auth can-i patch deployments -n shop --as=serviceaccount/scaler`',
        ],
        why: '`--as` impersonates a user name, and the user name of a ServiceAccount is `system:serviceaccount:<namespace>:<name>`. `--as=scaler` would ask about a user called `scaler`, which is not the ServiceAccount. `kubectl auth can-i` has no `--serviceaccount` flag, and `serviceaccount/scaler` is not a user name. The administrator needs permission to impersonate for `--as` to work.',
      },
      {
        key: 'read-answers',
        question:
          'An administrator with full access runs the commands below. What do the two answers say?',
        code: plain(`$ kubectl auth can-i delete pods -n staging --as omar
yes
$ kubectl auth can-i delete pods -n production --as omar
no`),
        correct: 'The user `omar` may delete Pods in `staging` and may not in `production`',
        wrong: [
          'The administrator may delete Pods in `staging` and may not in `production`',
          'The user `omar` has Pods in `staging` to delete and none in `production`',
          'The user `omar` exists in `staging` and does not exist in `production`',
        ],
        why: 'With `--as`, the question is asked on behalf of the named user, so both answers describe the permissions of `omar`, not those of the administrator who typed the command. `can-i` asks the authorizer whether the action would be allowed; it does not look at which Pods exist. Users are not objects in a namespace, so "exists in" has no meaning.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-serviceaccount',
    2,
    'Every Pod runs as some ServiceAccount. Which one, when the manifest names none, and what is mounted for it?',
    [
      {
        key: 'default-account',
        difficulty: 1,
        question: 'Which ServiceAccount does the Pod below run as?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: cart
  namespace: shop
spec:
  containers:
    - name: cart
      image: registry.example.com/cart:6.2`),
        correct: 'The ServiceAccount named `default` in the namespace `shop`',
        wrong: [
          'The ServiceAccount named `default` in the namespace `kube-system`',
          'The ServiceAccount named `cart`, which is created along with the Pod',
          'No ServiceAccount, because the manifest does not name one',
        ],
        why: 'Every namespace has a ServiceAccount called `default`. When a Pod does not set `spec.serviceAccountName`, admission fills in `default`, and the Pod runs as that account of its own namespace. Kubernetes does not create an account per Pod, and a Pod never runs without one.',
      },
      {
        key: 'mounted-token',
        question: 'What is the file `token` in the listing below?',
        code: plain(`$ kubectl exec cart -n shop -- ls /var/run/secrets/kubernetes.io/serviceaccount
ca.crt
namespace
token`),
        correct: 'A time-limited token for the ServiceAccount of the Pod, renewed by the kubelet',
        wrong: [
          'A permanent token for the ServiceAccount of the Pod, copied from a Secret',
          'A time-limited token for the user who created the Pod with kubectl',
          'A permanent token for the node, shared by all Pods that run on it',
        ],
        why: 'The directory is a projected volume that Kubernetes adds to Pods. `token` is a short-lived token for the ServiceAccount of the Pod, which the kubelet requests from the API server and replaces before it expires. `ca.crt` lets the client verify the API server, and `namespace` names the namespace of the Pod. The token does not belong to the person who created the Pod or to the node.',
      },
      {
        key: 'automount-precedence',
        difficulty: 4,
        question:
          'The two objects below are applied. Is a ServiceAccount token mounted into the container of the Pod?',
        code: yaml(`apiVersion: v1
kind: ServiceAccount
metadata:
  name: exporter
  namespace: shop
automountServiceAccountToken: false
---
apiVersion: v1
kind: Pod
metadata:
  name: metrics-exporter
  namespace: shop
spec:
  serviceAccountName: exporter
  automountServiceAccountToken: true
  containers:
    - name: exporter
      image: registry.example.com/exporter:1.1`),
        correct: 'Yes: when both set the field, the value in the Pod spec takes precedence',
        wrong: [
          'No: when both set the field, the value of the ServiceAccount takes precedence',
          'No: when the two values differ, `false` wins, as the safer of the two settings',
          'Yes: the field of the ServiceAccount only affects Pods that use `default`',
        ],
        why: '`automountServiceAccountToken` can be set on a ServiceAccount, as the default for Pods that use it, and on a Pod. When both are set, the Pod spec wins, so this Pod gets the token volume. The usual hardening is the reverse: set the field to `false` for workloads that never call the API. The setting of an account applies to every Pod that runs as that account, not just to `default`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rbac-tokens',
    3,
    'Compare the token a Pod gets automatically with one you request yourself. How long does each live, and where is it kept?',
    [
      {
        key: 'create-token',
        question: 'Which statements about the command below are true?',
        code: plain(`$ kubectl create token report-runner -n shop --duration 10m`),
        right: [
          'It prints a token that authenticates as the ServiceAccount `report-runner` of `shop`',
          'The token it prints stops being valid after the requested ten minutes',
        ],
        wrong: [
          'It stores the token in a Secret named `report-runner-token` in the namespace `shop`',
          'It grants the ServiceAccount the permissions of the user who runs the command',
          'It creates the ServiceAccount `report-runner` if that account does not exist yet',
        ],
        why: '`kubectl create token` asks the API server for a time-limited token for an existing ServiceAccount and prints it; `--duration` requests its lifetime. The token is not saved in a Secret, and the command neither creates the account nor changes any permission. What the token may do is decided by the RBAC bindings of the ServiceAccount.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-forbidden',
    4,
    'A "forbidden" message names the identity, the verb, the resource, the API group and the namespace. Compare each with what was granted.',
    [
      {
        key: 'scale-subresource',
        question:
          'An autoscaling tool logs the error below. Its ServiceAccount is already bound to a Role in `shop` that allows `get` and `list` on Deployments. Which rule must be added to that Role?',
        code: plain(
          `deployments.apps "checkout" is forbidden: User "system:serviceaccount:shop:scaler" cannot patch resource "deployments/scale" in API group "apps" in the namespace "shop"`,
        ),
        correct: '`apiGroups: ["apps"]`, `resources: ["deployments/scale"]`, `verbs: ["patch"]`',
        wrong: [
          '`apiGroups: [""]`, `resources: ["deployments/scale"]`, `verbs: ["patch"]`',
          '`apiGroups: ["apps"]`, `resources: ["deployments"]`, `verbs: ["scale"]`',
          '`apiGroups: ["apps"]`, `resources: ["scale"]`, `verbs: ["patch"]`',
        ],
        why: 'The message lists what is missing: the verb `patch` on the resource `deployments/scale` in the API group `apps`. `scale` is a subresource of Deployments and must be named as `deployments/scale`; permission on `deployments` alone does not cover it. The core group `""` is the wrong group, `scale` is not a verb, and a subresource is never named without its parent.',
      },
      {
        key: 'wrong-identity',
        question:
          'The Role and RoleBinding for the ServiceAccount `scaler` in `shop` are correct, and `kubectl auth can-i` confirms that `scaler` may patch `deployments/scale`. The tool, which runs as the Deployment below, still logs the error shown. What is the cause?',
        code: plain(`# error in the log of the tool
deployments.apps "checkout" is forbidden: User "system:serviceaccount:shop:default" cannot patch resource "deployments/scale" in API group "apps" in the namespace "shop"

# Deployment of the tool (fragment)
spec:
  template:
    metadata:
      labels:
        app: scaler
    spec:
      containers:
        - name: scaler
          image: registry.example.com/scaler:0.9`),
        correct: 'The Pod template sets no `serviceAccountName`, so the Pods run as `default`',
        wrong: [
          'The token of `scaler` has expired, so the API server falls back to `default`',
          'The label `app: scaler` must be `serviceaccount: scaler` to select the account',
          'The Role must be bound to `default` as well, because every token includes it',
        ],
        why: 'The identity in the message is `system:serviceaccount:shop:default`, not `scaler`. The Pod template names no ServiceAccount, so its Pods run as `default`, which holds none of the permissions. Adding `serviceAccountName: scaler` to the template fixes it. An expired token is refused at authentication and never turned into another identity, labels do not choose an account, and granting rights to `default` would give them to every Pod in the namespace that names no account.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rbac-subjects',
    3,
    'A binding lists who receives the role. What identifies each kind of subject, and does the subject have to exist as an object?',
    [
      {
        key: 'three-kinds',
        question: 'Which statements about the binding below are true?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: RoleBinding
metadata:
  name: shop-readers
  namespace: shop
subjects:
  - kind: User
    name: dana
    apiGroup: rbac.authorization.k8s.io
  - kind: Group
    name: auditors
    apiGroup: rbac.authorization.k8s.io
  - kind: ServiceAccount
    name: deployer
    namespace: ci
roleRef:
  kind: ClusterRole
  name: view
  apiGroup: rbac.authorization.k8s.io`),
        right: [
          'Every authenticated user whose credential places them in the group `auditors` can read objects in `shop`',
          'The ServiceAccount `deployer` of the namespace `ci` can read objects in `shop`',
        ],
        wrong: [
          'The binding takes effect for `dana` only after a User object named `dana` has been created',
          'The ServiceAccount `deployer` can read objects in `ci`, because that is where the account lives',
          'The subjects can read objects in all namespaces, because the role is a ClusterRole',
        ],
        why: 'A binding grants its role to every subject, in the namespace of the binding: `shop`. A Group subject matches anyone whose credential carries that group, and a ServiceAccount subject is identified by name and namespace, so an account from `ci` can be given access in `shop`. Users and groups are plain strings; no object has to exist. Nothing here grants access in `ci` or in other namespaces.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rbac-least-privilege',
    5,
    'Decide where the permission must apply, then where the role and the binding must live, and how the subject from another namespace is named.',
    [
      {
        key: 'cross-namespace',
        question:
          'A pipeline runs in the namespace `ci` as the ServiceAccount `deployer`. Which two objects together meet the requirements below?',
        code: plain(`Requirements
- deployer may create, update and patch Deployments in the namespace shop
- deployer gets no access in any other namespace, including ci
- no built-in role is to be used`),
        right: [
          'A Role in `shop` with a rule for `deployments` in the API group `apps`',
          'A RoleBinding in `shop` whose subject is the ServiceAccount `deployer` with `namespace: ci`',
        ],
        wrong: [
          'A Role in `ci` with a rule for `deployments` in the API group `apps`',
          'A RoleBinding in `ci` whose subject is the ServiceAccount `deployer` with `namespace: shop`',
          'A ClusterRoleBinding whose subject is the ServiceAccount `deployer` with `namespace: ci`',
          'A ClusterRole with a rule for `deployments`, bound through a RoleBinding in `ci`',
        ],
        why: 'Permissions apply where the binding lives, so both the Role and the RoleBinding belong in `shop`. The subject names the account where it lives: `deployer` with `namespace: ci`. A Role or RoleBinding in `ci` would grant access in `ci`, which is excluded, and a ClusterRoleBinding would grant it in every namespace. A ClusterRole bound in `ci` again applies to the wrong namespace.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-rbac-escalation',
    5,
    'Could a user who may create bindings hand out any role at all? What does the API server compare before it accepts the binding?',
    [
      {
        key: 'bind-more-than-held',
        question:
          'The user `dana` holds only the Role below in the namespace `team-a`. She creates a RoleBinding in `team-a` that binds the ClusterRole `admin` to herself, and the API server refuses it. Why?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: binding-manager
  namespace: team-a
rules:
  - apiGroups: ["rbac.authorization.k8s.io"]
    resources: ["rolebindings"]
    verbs: ["create", "get", "list"]
  - apiGroups: [""]
    resources: ["pods"]
    verbs: ["get", "list"]`),
        correct:
          'She may only bind a role whose permissions she already holds, or one she has the `bind` verb on',
        wrong: [
          'She may only bind Roles, since a RoleBinding to a ClusterRole needs a cluster administrator',
          'She may only bind other users, since a user can never be the subject of her own binding',
          'She may only create bindings after also receiving the verb `update` on `rolebindings`',
        ],
        why: 'RBAC prevents privilege escalation. Permission to create RoleBindings is not enough: a user can bind a role only if she already has every permission in it at that scope, or if she has been granted the `bind` verb on that particular role. `dana` holds far less than `admin`, so the request is forbidden. A RoleBinding may refer to a ClusterRole, a user may be her own subject, and `update` plays no part in creating.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rbac-cluster-binding',
    2,
    'A ClusterRoleBinding has no namespace of its own. Where does that leave the permissions it grants?',
    [
      {
        key: 'view-everywhere',
        question:
          'The built-in ClusterRole `view` allows reading most namespaced objects, but not Secrets. Which statements about the binding below are true?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: ClusterRoleBinding
metadata:
  name: support-view
subjects:
  - kind: Group
    name: support
    apiGroup: rbac.authorization.k8s.io
roleRef:
  kind: ClusterRole
  name: view
  apiGroup: rbac.authorization.k8s.io`),
        right: [
          'Members of `support` can list Pods in every namespace of the cluster',
          'Members of `support` can list Pods in a namespace that is created next month',
        ],
        wrong: [
          'Members of `support` can list Pods only in the namespace `default`',
          'Members of `support` can delete Pods in every namespace of the cluster',
          'Members of `support` can read Secrets in every namespace of the cluster',
        ],
        why: 'A ClusterRoleBinding grants its ClusterRole across the whole cluster, in all namespaces that exist now or later. It is not tied to `default` or to any other namespace. What is granted is still only what `view` contains: reading, so no deleting, and no Secrets. To limit `view` to one namespace, a RoleBinding in that namespace is used instead.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-rbac-all-namespaces',
    4,
    'A request across all namespaces is a different request from one inside a namespace. At which scope is it authorized?',
    [
      {
        key: 'list-everywhere',
        question:
          'The ServiceAccount `inventory` of the namespace `ops` is bound to the ClusterRole `view` by one RoleBinding in `shop` and one in `billing`, and by nothing else. Which statements are true?',
        code: plain(`$ kubectl get pods --all-namespaces --as=system:serviceaccount:ops:inventory
Error from server (Forbidden): pods is forbidden: User "system:serviceaccount:ops:inventory" cannot list resource "pods" in API group "" at the cluster scope`),
        right: [
          '`kubectl get pods -n shop` succeeds when it is run as the same ServiceAccount',
          'Listing Pods across all namespaces in one request would need a ClusterRoleBinding',
        ],
        wrong: [
          '`kubectl get pods -n ops` succeeds, because the ServiceAccount lives in `ops`',
          'Listing across all namespaces would work once `view` also includes the verb `watch`',
          'Listing across all namespaces would work with a third RoleBinding, in `kube-system`',
        ],
        why: 'The RoleBindings grant `view` inside `shop` and inside `billing`, so listing Pods in either namespace works. A request with `--all-namespaces` is authorized at the cluster scope, as the message says, and only a ClusterRoleBinding grants at that scope; no number of RoleBindings adds up to it. Living in `ops` gives the account no permissions there, and `view` already contains `watch`.',
      },
    ],
  ),
];

const securityContext: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-security-context-precedence',
    2,
    'A setting at Pod level is the default for every container. What happens when a container sets the same field itself?',
    [
      {
        key: 'override',
        question: 'As which user ID do the processes of the two containers below run?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: importer
spec:
  securityContext:
    runAsUser: 1000
  containers:
    - name: fetch
      image: registry.example.com/fetch:2.0
    - name: convert
      image: registry.example.com/convert:2.0
      securityContext:
        runAsUser: 2000`),
        correct: '`fetch` runs as 1000 and `convert` runs as 2000',
        wrong: [
          '`fetch` runs as 1000 and `convert` runs as 1000',
          '`fetch` runs as 2000 and `convert` runs as 2000',
          '`fetch` runs as the user of its image and `convert` runs as 2000',
        ],
        why: 'A `securityContext` at Pod level applies to all containers of the Pod. A container may set the same field in its own `securityContext`, and that value then overrides the Pod-level one for that container only. `fetch` sets nothing and inherits 1000; `convert` overrides it with 2000. The user named in the image is used only when neither level sets `runAsUser`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-security-context-field-levels',
    3,
    'Some settings describe the Pod as a whole, some describe one process environment. Which ones make no sense for a whole Pod?',
    [
      {
        key: 'container-only',
        question:
          'The manifest below has a `securityContext` at two levels. Which of the following fields can only be set at the container level, in place of the second comment?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: ledger
spec:
  securityContext:
    # Pod-level settings
  containers:
    - name: ledger
      image: registry.example.com/ledger:2.8
      securityContext:
        # container-level settings`),
        right: ['`readOnlyRootFilesystem`', '`allowPrivilegeEscalation`'],
        wrong: ['`runAsUser`', '`fsGroup`', '`seccompProfile`', '`runAsNonRoot`'],
        why: '`readOnlyRootFilesystem` and `allowPrivilegeEscalation`, like `privileged` and `capabilities`, exist only in the `securityContext` of a container. `runAsUser`, `runAsNonRoot` and `seccompProfile` can be set at either level, with the container value taking precedence. `fsGroup` is the opposite case: it concerns the volumes of the Pod and exists only at Pod level.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-run-as',
    1,
    'Two fields choose the user and the primary group. What is the group when only the user is given?',
    [
      {
        key: 'user-and-group',
        question:
          'With which user ID and primary group ID do the processes in the container below run?',
        code: yaml(`spec:
  securityContext:
    runAsUser: 1500
    runAsGroup: 3500
  containers:
    - name: worker
      image: registry.example.com/worker:1.0`),
        correct: 'User ID 1500 and primary group ID 3500',
        wrong: [
          'User ID 3500 and primary group ID 1500',
          'User ID 0 and primary group ID 3500',
          'User ID 1500 and primary group ID 1500',
        ],
        why: '`runAsUser` sets the user ID of the processes and `runAsGroup` sets their primary group ID, so `id` inside the container reports uid 1500 and gid 3500. Both are applied whatever the image defines. The group does not default to the user ID, and nothing here makes the process root.',
      },
      {
        key: 'group-omitted',
        difficulty: 3,
        question:
          'The process in the container below creates a file in an `emptyDir` volume. Which owner and group does the new file have?',
        code: yaml(`spec:
  securityContext:
    runAsUser: 1500
  containers:
    - name: worker
      image: registry.example.com/worker:1.0
      volumeMounts:
        - name: out
          mountPath: /out
  volumes:
    - name: out
      emptyDir: {}`),
        correct:
          'Owner 1500 and group 0, because the primary group stays root without `runAsGroup`',
        wrong: [
          'Owner 1500 and group 1500, because the group follows the user by default',
          'Owner 0 and group 0, because files in volumes always belong to root',
          'Owner 1500 and no group, because a group needs `fsGroup` to be set',
        ],
        why: 'When `runAsGroup` is left out, the primary group ID of the processes remains 0, the root group. A file created by the process therefore belongs to user 1500 and group 0. That is why `runAsGroup` is usually set together with `runAsUser`. Kubernetes does not derive the group from the user, and files in a volume belong to whoever creates them.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-run-as-non-root',
    3,
    '`runAsNonRoot` does not choose a user. It makes the kubelet check the user the container would start with. What can it check, and what not?',
    [
      {
        key: 'image-runs-as-root',
        difficulty: 2,
        question: 'The Pod below does not start. What is the cause?',
        code: plain(`$ kubectl get pod storefront
NAME         READY   STATUS                       RESTARTS   AGE
storefront   0/1     CreateContainerConfigError   0          40s

$ kubectl describe pod storefront
...
    Image:  registry.example.com/storefront:3.1
...
Events (abridged):
  Warning  Failed  kubelet  Error: container has runAsNonRoot and image will run as root (pod: "storefront_default(...)", container: storefront)`),
        correct: 'The Pod requires a non-root user, and the image would start its process as root',
        wrong: [
          'The Pod requires a non-root user, and the node itself runs its kubelet as root',
          'The image could not be pulled, since non-root Pods may not use private registries',
          'The container was started and then killed, since root processes are stopped at once',
        ],
        why: 'With `runAsNonRoot: true` the kubelet checks, before starting the container, which user it would run as. This image defines no non-root user and no `runAsUser` is set, so the process would be root and the kubelet refuses to create the container. Nothing was started and nothing was killed, the image was found, and the user of the kubelet is irrelevant.',
      },
      {
        key: 'fix',
        difficulty: 4,
        question:
          'The container below fails with "container has runAsNonRoot and image will run as root". The application works under any user ID. Which change lets it start and keeps the protection?',
        code: yaml(`spec:
  containers:
    - name: storefront
      image: registry.example.com/storefront:3.1
      securityContext:
        runAsNonRoot: true
        allowPrivilegeEscalation: false`),
        correct: 'Add `runAsUser: 10001` to the `securityContext` of the container',
        wrong: [
          'Add `runAsGroup: 10001` to the `securityContext` of the container',
          'Add `runAsUser: 0` to the `securityContext` of the container',
          'Add `privileged: false` to the `securityContext` of the container',
        ],
        why: '`runAsNonRoot` only verifies; it needs something that makes the user non-root. `runAsUser: 10001` starts the process with that user ID, which passes the check. `runAsGroup` changes the group and leaves the user as root, `runAsUser: 0` asks for root explicitly, and `privileged: false` is already the default. The other route is an image whose Dockerfile sets a numeric non-root `USER`.',
      },
      {
        key: 'named-user',
        difficulty: 5,
        question:
          'The Dockerfile of the image ends with `USER app`, and `app` has the user ID 1001 in the image. The Pod sets `runAsNonRoot: true` and nothing else, and fails as shown. Which explanation and fix are correct?',
        code: plain(`Events (abridged):
  Warning  Failed  kubelet  Error: container has runAsNonRoot and image has non-numeric user (app), cannot verify user is non-root (pod: "billing_default(...)", container: billing)`),
        correct:
          'The kubelet cannot map a user name to an ID; set `runAsUser: 1001` or use `USER 1001` in the image',
        wrong: [
          'The kubelet treats every named user as root; set `runAsNonRoot: false` to start the container',
          'The kubelet cannot map a user name to an ID; set `runAsGroup: 1001` to state the ID',
          'The kubelet found that `app` is root in the image; rebuild the image with another user name',
        ],
        why: 'The check for `runAsNonRoot` needs a numeric user ID. A user given by name in the image cannot be verified, so the kubelet refuses, even though `app` really is 1001. Stating the number, with `runAsUser: 1001` in the manifest or `USER 1001` in the Dockerfile, makes the check possible. Turning the check off gives up the protection, `runAsGroup` says nothing about the user, and the name itself is not the problem.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-fsgroup',
    3,
    'A non-root process needs some way to write to a mounted volume. Which Pod-level field is about the group of volume files?',
    [
      {
        key: 'what-it-does',
        question:
          'What is the effect of `fsGroup` in the Pod below, for a volume type that supports ownership management?',
        code: yaml(`spec:
  securityContext:
    runAsUser: 1500
    runAsGroup: 3500
    fsGroup: 2500
    supplementalGroups: [4500]
  containers:
    - name: archive
      image: registry.example.com/archive:5.5
      volumeMounts:
        - name: store
          mountPath: /store
  volumes:
    - name: store
      persistentVolumeClaim:
        claimName: archive-store`),
        correct:
          'The volume is made group-owned by 2500, and the processes get 2500 as a supplementary group',
        wrong: [
          'The volume is made owned by user 2500, and the processes run with the user ID 2500',
          'The primary group of the processes becomes 2500, which replaces the value of `runAsGroup`',
          'The root file system of the image is made group-owned by 2500 for every container',
        ],
        why: '`fsGroup` is about volumes: Kubernetes changes the group ownership of the mounted volume to 2500, files created in it get that group, and every process in the Pod receives 2500 as a supplementary group, so user 1500 can write there. The user ID and the primary group still come from `runAsUser` and `runAsGroup`. `supplementalGroups` adds further group IDs (here 4500) to the processes. The image file system is not touched.',
      },
      {
        key: 'permission-denied',
        difficulty: 4,
        question:
          'The application runs as user 1500 and fails with "permission denied" when it writes to `/store`, a newly provisioned volume whose root directory belongs to root and is writable only by its owner and group. Which change fixes it with the least privilege?',
        code: yaml(`spec:
  securityContext:
    runAsUser: 1500
    runAsGroup: 3500
    runAsNonRoot: true
  containers:
    - name: archive
      image: registry.example.com/archive:5.5
      volumeMounts:
        - name: store
          mountPath: /store
  volumes:
    - name: store
      persistentVolumeClaim:
        claimName: archive-store`),
        correct: 'Add `fsGroup: 2500` to the Pod-level `securityContext`',
        wrong: [
          'Set `runAsUser: 0` and remove `runAsNonRoot` from the `securityContext`',
          'Add `privileged: true` to the `securityContext` of the container',
          'Add `allowPrivilegeEscalation: true` to the `securityContext` of the container',
        ],
        why: 'With `fsGroup`, Kubernetes gives the volume to that group and adds the group to the processes, so the non-root user can write without any extra power. Running as root or as a privileged container would also get past the permission check, but grants far more than the task needs. `allowPrivilegeEscalation: true` is already the default and does not change who owns the directory.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-privilege-escalation',
    2,
    'The field is about a process becoming more powerful than the process that started it. Which mechanism does that on Linux?',
    [
      {
        key: 'meaning',
        question: 'What does the setting in the container below prevent?',
        code: yaml(`containers:
  - name: api
    image: registry.example.com/api:8.4
    securityContext:
      allowPrivilegeEscalation: false`),
        correct:
          'A process gaining more privileges than its parent, for example through a setuid binary',
        wrong: [
          'A process running as root, whatever user the image or the manifest names',
          'A process writing to the root file system of the container',
          'A process opening network connections to the Kubernetes API server',
        ],
        why: '`allowPrivilegeEscalation: false` sets the `no_new_privs` flag on the container process, so a child process cannot gain more privileges than its parent, for instance by running a setuid binary. It does not choose the user (that is `runAsUser` and `runAsNonRoot`), does not make the file system read-only (`readOnlyRootFilesystem`), and has nothing to do with network access. Left out, the field defaults to true.',
      },
      {
        key: 'with-privileged',
        difficulty: 4,
        question: 'What happens when a Pod with the container below is applied?',
        code: yaml(`containers:
  - name: node-agent
    image: registry.example.com/node-agent:1.6
    securityContext:
      privileged: true
      allowPrivilegeEscalation: false`),
        correct: 'The API server rejects the Pod, because the two settings contradict each other',
        wrong: [
          'The Pod runs privileged, and the escalation setting limits it to its start privileges',
          'The Pod runs unprivileged, because the more restrictive of two settings wins',
          'The Pod is accepted, and the kubelet fails to start the container on the node',
        ],
        why: 'A privileged container can always gain privileges, so `allowPrivilegeEscalation: false` cannot be honored for it. The API server treats the combination as invalid and refuses the Pod at validation; the same applies to a container that adds the capability `SYS_ADMIN`. Kubernetes does not pick one of the two settings, and the error does not wait for the kubelet.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-privileged',
    2,
    'Ordinary containers are confined by several kernel mechanisms. What does this one flag do to them?',
    [
      {
        key: 'meaning',
        question: 'What does the setting below give the container?',
        code: yaml(`containers:
  - name: disk-tool
    image: registry.example.com/disk-tool:0.4
    securityContext:
      privileged: true`),
        correct:
          'Nearly the access of root on the node: all capabilities and the devices of the host',
        wrong: [
          'A higher scheduling priority, so that the Pod is placed before other Pods',
          'Administrator rights in the Kubernetes API for the ServiceAccount of the Pod',
          'The right to run as root inside the container, with all other confinement kept',
        ],
        why: 'A privileged container is barely confined: it gets all Linux capabilities and access to the devices of the node, and it overrides hardening such as the seccomp and AppArmor profiles. A process that breaks out of it controls the node. It has nothing to do with scheduling priority or API permissions, and it goes far beyond running as root in a normally confined container.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-capabilities',
    3,
    'Capabilities split the power of root into pieces. Which pieces remain after this list is applied?',
    [
      {
        key: 'names',
        difficulty: 2,
        question:
          'A network tool needs the Linux capability `CAP_NET_ADMIN`. Which entry replaces `<name>` in the fragment below?',
        code: yaml(`securityContext:
  capabilities:
    add: ["<name>"]`),
        correct: '`NET_ADMIN`',
        wrong: ['`CAP_NET_ADMIN`', '`net-admin`', '`cap.net.admin`'],
        why: 'Linux names its capabilities `CAP_XXX`, but in a Kubernetes manifest the `CAP_` prefix is left out: `CAP_NET_ADMIN` is written `NET_ADMIN`. The names are upper case with underscores; lower-case or dotted spellings are not capability names.',
      },
      {
        key: 'drop-all-add-one',
        question:
          'The process in the container below runs as root. Which statement describes what it can do?',
        code: yaml(`containers:
  - name: edge
    image: registry.example.com/edge:4.2
    securityContext:
      runAsUser: 0
      capabilities:
        drop: ["ALL"]
        add: ["NET_BIND_SERVICE"]`),
        correct: 'It can bind to port 80, but it cannot change the owner of files it does not own',
        wrong: [
          'It can bind to port 80 and change file owners, because root keeps its powers',
          'It can do neither, because `drop: ["ALL"]` is applied after the `add` list',
          'It can change file owners, but it cannot bind to any port below 1024',
        ],
        why: 'Root is powerful through capabilities, and this container keeps exactly one. `drop: ["ALL"]` removes every capability the runtime grants by default, and `add` gives back `NET_BIND_SERVICE`, which allows binding ports below 1024. Changing file ownership needs `CHOWN`, which is gone. The order of the two keys in the manifest does not matter: the result is "all dropped, plus the added ones".',
      },
      {
        key: 'instead-of-privileged',
        difficulty: 4,
        question:
          'The container below was made privileged only so that its process can set the system clock, which needs the capability `CAP_SYS_TIME`. Which replacement for the `securityContext` grants that and as little else as possible?',
        code: yaml(`containers:
  - name: clock-sync
    image: registry.example.com/clock-sync:1.3
    securityContext:
      privileged: true`),
        correct: '`capabilities` with `drop: ["ALL"]` and `add: ["SYS_TIME"]`',
        wrong: [
          '`capabilities` with `add: ["SYS_TIME"]` and no `drop` list',
          '`capabilities` with `add: ["ALL"]` and `drop: ["SYS_TIME"]`',
          '`allowPrivilegeEscalation: true` and `runAsUser: 0`',
        ],
        why: 'Dropping all capabilities and adding back `SYS_TIME` leaves the process with the single capability it needs. Adding `SYS_TIME` without a drop list keeps the default set of the runtime as well, which is more than necessary. Adding `ALL` and dropping `SYS_TIME` does the opposite of what is wanted. Running as root with escalation allowed grants no `SYS_TIME`, which is not in the default set.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-read-only-root',
    3,
    'The root file system comes from the image. Which paths in a container do not?',
    [
      {
        key: 'tmp-fails',
        question:
          'After the setting below was added, the application fails with the logged error. It must keep the setting. Which change fixes it?',
        code: plain(`# container (fragment)
securityContext:
  readOnlyRootFilesystem: true

$ kubectl logs upload-api
open /tmp/upload-4f2a.part: read-only file system`),
        correct: 'Add an `emptyDir` volume and mount it at `/tmp`',
        wrong: [
          'Add `fsGroup` to the Pod so that `/tmp` becomes group-writable',
          'Add the capability `DAC_OVERRIDE` so that the write is permitted',
          'Add `runAsUser: 0` so that the process may write as root',
        ],
        why: 'With `readOnlyRootFilesystem: true` the file system from the image is mounted read-only for everyone, root included, so no user, group or capability setting helps. Volumes are separate mounts and stay writable. Mounting an `emptyDir` at `/tmp` gives the application a writable scratch directory while the rest of the file system stays protected.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-security-context-writable-paths',
    3,
    'Sort the paths into two groups: those that belong to the image, and those where something else is mounted.',
    [
      {
        key: 'which-paths',
        question: 'To which paths can the process in the container below write?',
        code: yaml(`spec:
  containers:
    - name: render
      image: registry.example.com/render:2.4
      securityContext:
        readOnlyRootFilesystem: true
      volumeMounts:
        - name: scratch
          mountPath: /tmp
        - name: results
          mountPath: /var/lib/render
        - name: settings
          mountPath: /etc/render
          readOnly: true
  volumes:
    - name: scratch
      emptyDir: {}
    - name: results
      persistentVolumeClaim:
        claimName: render-results
    - name: settings
      emptyDir: {}`),
        right: ['`/tmp/frame-001.png`', '`/var/lib/render/job-17/output.bin`'],
        wrong: [
          '`/etc/render/override.conf`',
          '`/var/log/render.log`',
          '`/home/render/.cache/index`',
        ],
        why: 'The root file system is read-only, so only mounted volumes can be written. `/tmp` and `/var/lib/render` are volumes mounted read-write. `/etc/render` is a volume too, but its mount has `readOnly: true`. `/var/log` and `/home/render` are not volumes at all; they are part of the image file system and therefore read-only.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-seccomp',
    2,
    'A seccomp profile filters the system calls a process may make. Where does each profile type get its filter from?',
    [
      {
        key: 'runtime-default',
        question: 'What does the Pod-level setting below do for the containers of the Pod?',
        code: yaml(`spec:
  securityContext:
    seccompProfile:
      type: RuntimeDefault`),
        correct:
          'It applies the default system call filter of the container runtime to all containers',
        wrong: [
          'It removes every system call filter, so that all system calls are allowed',
          'It loads a system call filter from a ConfigMap named `RuntimeDefault`',
          'It applies the default set of Linux capabilities of the container runtime',
        ],
        why: '`RuntimeDefault` selects the seccomp profile that the container runtime ships as its default, which blocks system calls that ordinary applications do not need. Set at Pod level, it applies to every container. No filter at all is `Unconfined`. Profiles are never read from a ConfigMap, and capabilities are a separate mechanism configured under `capabilities`.',
      },
      {
        key: 'localhost',
        difficulty: 3,
        question:
          'A team has placed its own seccomp profile in the file `profiles/audit.json` under the seccomp directory of the kubelet on every node. Which fragment makes a container use it?',
        code: plain(`# on each node, relative to the kubelet seccomp directory
profiles/audit.json`),
        correct:
          '`seccompProfile` with `type: Localhost` and `localhostProfile: profiles/audit.json`',
        wrong: [
          '`seccompProfile` with `type: RuntimeDefault` and `localhostProfile: profiles/audit.json`',
          '`seccompProfile` with `type: Unconfined` and `localhostProfile: profiles/audit.json`',
          '`seccompProfile` with `type: profiles/audit.json` and no further fields',
        ],
        why: 'The type `Localhost` loads a profile from a file on the node, named in `localhostProfile` as a path relative to the seccomp directory of the kubelet. `localhostProfile` may only be set together with `type: Localhost`. `RuntimeDefault` uses the profile of the runtime and `Unconfined` uses none, and `type` accepts only these three values, not a path.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-apparmor-selinux',
    2,
    'Both are Linux security modules configured through the `securityContext`. Which field belongs to which module?',
    [
      {
        key: 'apparmor-field',
        question:
          'A container should run under the default AppArmor profile of the container runtime. Which line replaces `<field>` in the fragment below on a current cluster?',
        code: yaml(`containers:
  - name: api
    image: registry.example.com/api:8.4
    securityContext:
      <field>:
        type: RuntimeDefault`),
        correct: '`appArmorProfile`',
        wrong: ['`seLinuxOptions`', '`capabilities`', '`apparmor.kubernetes.io/profile`'],
        why: 'AppArmor is configured with the `appArmorProfile` field of a `securityContext`, which has a `type` of `RuntimeDefault`, `Localhost` or `Unconfined`. Older clusters used an annotation on the Pod for this. `seLinuxOptions` assigns SELinux labels (user, role, type, level) and has no `type: RuntimeDefault`, and `capabilities` holds `add` and `drop` lists.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-security-context-host-namespaces',
    3,
    'A normal Pod has its own network and process namespaces. What does the Pod see once it uses those of the node instead?',
    [
      {
        key: 'host-network-pid',
        question: 'Which statements about the Pod below are true?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: probe
spec:
  hostNetwork: true
  hostPID: true
  containers:
    - name: probe
      image: registry.example.com/probe:0.7`),
        right: [
          'A process in the container that listens on port 9100 listens on port 9100 of the node',
          'A process in the container can see the processes of the node and of other Pods on it',
        ],
        wrong: [
          'The Pod receives a second IP address from the Pod network in addition to the node address',
          'The Pod is admitted to a namespace that enforces the baseline Pod Security Standard',
          'The container runs as root on the node, because host namespaces imply `privileged: true`',
        ],
        why: 'With `hostNetwork: true` the Pod uses the network namespace of the node: it has the address of the node, and its ports are the ports of the node. With `hostPID: true` it shares the process ID namespace and can see every process on the node. It gets no Pod IP of its own. Both settings are forbidden by the baseline standard, and neither makes the container privileged.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-pss-levels',
    1,
    'There are three standards, from open to hardened. What does the middle one stop, and what does it still let through?',
    [
      {
        key: 'privileged-level',
        question: 'Which Pods does Pod Security Admission reject in the namespace below?',
        code: yaml(`apiVersion: v1
kind: Namespace
metadata:
  name: node-tools
  labels:
    pod-security.kubernetes.io/enforce: privileged`),
        correct: 'None: the `privileged` level places no restrictions on Pods',
        wrong: [
          'All Pods that do not set `privileged: true` in a container',
          'All Pods that run as root or use host namespaces',
          'All Pods that are created by users other than cluster administrators',
        ],
        why: 'The Pod Security Standards define three levels. `privileged` is entirely unrestricted, `baseline` blocks known privilege escalations while allowing an ordinary default Pod, and `restricted` requires current hardening practice. A namespace that enforces `privileged` therefore rejects nothing. The levels describe what a Pod may contain, not who may create it.',
      },
      {
        key: 'baseline',
        difficulty: 3,
        question: 'Four Pods are created in the namespace below. Which one is rejected?',
        code: yaml(`apiVersion: v1
kind: Namespace
metadata:
  name: shop
  labels:
    pod-security.kubernetes.io/enforce: baseline`),
        correct: 'A Pod whose container sets `privileged: true`',
        wrong: [
          'A Pod that has no `securityContext` anywhere in its manifest',
          'A Pod whose container runs as the root user of its image',
          'A Pod whose container leaves `allowPrivilegeEscalation` unset',
        ],
        why: '`baseline` forbids the settings that are known ways out of a container: privileged containers, host namespaces, `hostPath` volumes, host ports and capabilities beyond a default list. A plain Pod without any `securityContext` passes, even though it may run as root and allow privilege escalation. Those two are only ruled out by `restricted`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-security-context-restricted',
    3,
    'The restricted standard is a fixed checklist. Which hardening settings are on it, and which good practices are not?',
    [
      {
        key: 'requirements',
        question:
          'Which of the following must every container of a Pod satisfy to be admitted to the namespace below?',
        code: yaml(`apiVersion: v1
kind: Namespace
metadata:
  name: payments
  labels:
    pod-security.kubernetes.io/enforce: restricted`),
        right: [
          '`allowPrivilegeEscalation` is set to `false`',
          'The `capabilities.drop` list includes `ALL`',
        ],
        wrong: [
          '`readOnlyRootFilesystem` is set to `true`',
          'Memory and CPU limits are set under `resources`',
          '`automountServiceAccountToken` is set to `false`',
        ],
        why: '`restricted` requires, on top of everything in `baseline`, that containers set `allowPrivilegeEscalation: false`, drop `ALL` capabilities (only `NET_BIND_SERVICE` may be added back), run as non-root, and use the seccomp profile `RuntimeDefault` or `Localhost`; it also limits the volume types. A read-only root file system, resource limits and turning off the token mount are sound practice but are not part of the Pod Security Standards.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-psa-labels',
    2,
    'Pod Security Admission is configured per namespace, and each of its three modes reacts differently to a violation.',
    [
      {
        key: 'enforce-command',
        question:
          'Which command makes Pod Security Admission reject Pods in the namespace `shop` that violate the restricted standard?',
        code: plain(`$ kubectl get namespace shop --show-labels
NAME   STATUS   AGE   LABELS
shop   Active   60d   kubernetes.io/metadata.name=shop`),
        correct: '`kubectl label namespace shop pod-security.kubernetes.io/enforce=restricted`',
        wrong: [
          '`kubectl label namespace shop pod-security.kubernetes.io/warn=restricted`',
          '`kubectl annotate namespace shop pod-security.kubernetes.io/enforce=restricted`',
          '`kubectl label namespace shop pod-security.kubernetes.io/level=restricted`',
        ],
        why: 'Pod Security Admission reads labels on the namespace. The label `pod-security.kubernetes.io/enforce` sets the level whose violations cause a Pod to be rejected. The `warn` mode only returns a warning and lets the Pod in. The settings are labels, not annotations, and there is no `level` key: the key names the mode, and the value names the level.',
      },
      {
        key: 'modes',
        difficulty: 3,
        question:
          'A Pod that satisfies `baseline` but not `restricted` is created in the namespace below. What happens?',
        code: yaml(`apiVersion: v1
kind: Namespace
metadata:
  name: catalog
  labels:
    pod-security.kubernetes.io/enforce: baseline
    pod-security.kubernetes.io/enforce-version: v1.37
    pod-security.kubernetes.io/warn: restricted
    pod-security.kubernetes.io/audit: restricted`),
        correct: 'The Pod is created, and the client receives a warning that lists the violations',
        wrong: [
          'The Pod is rejected, because the strictest level among the labels applies',
          'The Pod is created without any message, since only `enforce` has an effect',
          'The Pod is created and deleted again as soon as the audit mode evaluates it',
        ],
        why: 'Each mode has its own level. Only `enforce` rejects, and the Pod meets `baseline`, so it is admitted. Against `restricted`, the `warn` mode returns a warning to the client and the `audit` mode adds an annotation to the audit log entry; neither blocks or removes anything. The `enforce-version` label pins the enforced policy to the definition of that Kubernetes minor version.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-security-context-rejection',
    4,
    'The message lists each failed check and, in parentheses, the field that would satisfy it. Compare that list with what the manifest already sets.',
    [
      {
        key: 'two-missing',
        question:
          'The Pod below is rejected with the message shown. Which changes are needed for it to be admitted?',
        code: plain(`# pod.yaml (spec)
securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  seccompProfile:
    type: RuntimeDefault
containers:
  - name: quotes
    image: registry.example.com/quotes:1.2

$ kubectl apply -f pod.yaml -n payments
Error from server (Forbidden): error when creating "pod.yaml": pods "quotes" is forbidden: violates PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "quotes" must set securityContext.allowPrivilegeEscalation=false), unrestricted capabilities (container "quotes" must set securityContext.capabilities.drop=["ALL"])`),
        right: [
          'Set `allowPrivilegeEscalation: false` in the `securityContext` of the container',
          'Set `capabilities` with `drop: ["ALL"]` in the `securityContext` of the container',
        ],
        wrong: [
          'Move `runAsNonRoot: true` from the Pod level to the `securityContext` of the container',
          'Move `seccompProfile` from the Pod level to the `securityContext` of the container',
          'Set `readOnlyRootFilesystem: true` in the `securityContext` of the container',
          'Set `allowPrivilegeEscalation: false` in the Pod-level `securityContext`',
        ],
        why: 'The message names two failed checks and the fix for each: the container must set `allowPrivilegeEscalation: false` and must drop `ALL` capabilities. Both fields exist only at container level, so the Pod level is not an option. `runAsNonRoot` and `seccompProfile` are accepted at Pod level and are not mentioned in the message. A read-only root file system is not required by the restricted standard.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-init-containers',
    5,
    'The standard is checked for every container of the Pod. Which settings does a container inherit from the Pod level, and which can it only set itself?',
    [
      {
        key: 'init-container',
        question:
          'The Pod below is rejected in a namespace that enforces `restricted`. Which explanation is correct?',
        code: yaml(`spec:
  securityContext:
    runAsNonRoot: true
    runAsUser: 10001
    seccompProfile:
      type: RuntimeDefault
  initContainers:
    - name: migrate
      image: registry.example.com/migrate:3.3
  containers:
    - name: web
      image: registry.example.com/web:3.3
      securityContext:
        allowPrivilegeEscalation: false
        capabilities:
          drop: ["ALL"]
          add: ["NET_BIND_SERVICE"]`),
        correct:
          'The init container `migrate` sets neither `allowPrivilegeEscalation: false` nor `drop: ["ALL"]`',
        wrong: [
          'The container `web` adds `NET_BIND_SERVICE`, and `restricted` allows no added capability',
          'The container `web` relies on the Pod level for `seccompProfile`, which each container must set',
          'The init container `migrate` relies on the Pod level for `runAsNonRoot`, which it must set itself',
        ],
        why: 'The restricted standard applies to init containers and ephemeral containers as well as to ordinary ones. `runAsNonRoot` and `seccompProfile` may be set once at Pod level and then cover every container, `migrate` included. `allowPrivilegeEscalation` and `capabilities` exist only per container, and `migrate` sets neither. `web` is fine: `NET_BIND_SERVICE` is the one capability that may be added back after dropping `ALL`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-workload-rejected',
    4,
    'Pod Security Admission enforces on Pods. Who creates the Pods of a Deployment, and so who receives the rejection?',
    [
      {
        key: 'where-is-the-error',
        question:
          'The namespace `payments` enforces and warns at `restricted`. After the commands below, no Pod of the Deployment exists. Where is the reason recorded?',
        code: plain(`$ kubectl apply -f web-deployment.yaml -n payments
Warning: would violate PodSecurity "restricted:latest": allowPrivilegeEscalation != false (container "web" must set securityContext.allowPrivilegeEscalation=false), ...
deployment.apps/web created

$ kubectl get deployment web -n payments
NAME   READY   UP-TO-DATE   AVAILABLE   AGE
web    0/3     0            0           2m

$ kubectl get pods -n payments
No resources found in payments namespace.`),
        correct: 'In the events of the ReplicaSet, whose attempts to create Pods are rejected',
        wrong: [
          'In the events of the Pods, which are created and then stopped by the kubelet',
          'In the logs of the containers, which exit as soon as the policy is applied',
          'Nowhere: the Deployment was rejected, and "created" refers only to a dry run',
        ],
        why: 'Enforcement applies to Pod objects, not to workload resources. The Deployment is accepted (with a warning, because of the `warn` label) and creates a ReplicaSet. When the ReplicaSet controller tries to create the Pods, admission rejects each request, and the controller records a `FailedCreate` event on the ReplicaSet; `kubectl describe replicaset` shows it. No Pod ever exists, so there are no Pod events or container logs.',
      },
      {
        key: 'baseline-hostpath',
        difficulty: 5,
        question:
          'The Pod template of a Deployment mounts a `hostPath` volume and is otherwise an ordinary template without a `securityContext`. The Deployment is applied to the namespace below. What is the result?',
        code: yaml(`apiVersion: v1
kind: Namespace
metadata:
  name: catalog
  labels:
    pod-security.kubernetes.io/enforce: baseline
    pod-security.kubernetes.io/warn: restricted`),
        correct:
          'The Deployment is created with a warning, and its ReplicaSet cannot create any Pod',
        wrong: [
          'The Deployment is created with a warning, and its Pods run, as `hostPath` only violates `restricted`',
          'The Deployment is rejected, because its Pod template violates the enforced level',
          'The Deployment is created without a warning, and its Pods run with the volume removed',
        ],
        why: 'A `hostPath` volume is forbidden by `baseline` already, not just by `restricted`. Enforcement is applied to Pods only, so the Deployment itself is accepted; the `warn` mode does apply to workload resources and returns a warning. Each Pod the ReplicaSet tries to create is then rejected by the enforced `baseline` level. Admission never rewrites a Pod to make it compliant.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-security-context-existing-pods',
    4,
    'Admission control looks at requests to create or change objects. What does that mean for Pods that are already running?',
    [
      {
        key: 'label-running-namespace',
        question:
          'The namespace `legacy` contains running Pods. An administrator runs the command below. Which statements are true?',
        code: plain(`$ kubectl label namespace legacy pod-security.kubernetes.io/enforce=restricted
Warning: existing pods in namespace "legacy" violate the new PodSecurity enforce level "restricted:latest"
Warning: reports-7c9d5b6f4-kx2mp (and 2 other pods): allowPrivilegeEscalation != false, unrestricted capabilities, runAsNonRoot != true, seccompProfile
namespace/legacy labeled`),
        right: [
          'The Pods that are already running keep running and are not evicted',
          'A replacement for one of these Pods, created from the same template, is rejected',
        ],
        wrong: [
          'The label was not applied, because a namespace with violating Pods cannot be labeled',
          'The running Pods are restarted with the missing security settings filled in',
          'The warning means that the level was lowered to `baseline` for this namespace',
        ],
        why: 'The label is applied (`namespace/legacy labeled`); the warnings only report which existing Pods violate the new level. Pod Security Admission acts when Pods are created or updated, so running Pods are left alone. When one of them is deleted, its replacement comes from the same non-compliant template and is rejected. Nothing is filled in automatically, and the level is exactly what was set. Adding `--dry-run=server` shows the same warnings without changing the namespace.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-security-context-psp',
    1,
    'This resource belongs to an older mechanism. What happened to it, and what took its place?',
    [
      {
        key: 'removed',
        question:
          'An old repository contains the manifest below. `kubectl apply` on a current cluster fails with an error saying that there are no matches for the kind `PodSecurityPolicy` in the version `policy/v1beta1`. Why?',
        code: yaml(`apiVersion: policy/v1beta1
kind: PodSecurityPolicy
metadata:
  name: no-root
spec:
  runAsUser:
    rule: MustRunAsNonRoot`),
        correct:
          'PodSecurityPolicy was removed from Kubernetes; Pod Security Admission replaces it',
        wrong: [
          'PodSecurityPolicy moved to the API version `policy/v1`, which the manifest must use',
          'PodSecurityPolicy is an optional add-on that this cluster has not installed',
          'PodSecurityPolicy can only be created with `kubectl create`, not with `kubectl apply`',
        ],
        why: 'PodSecurityPolicy was deprecated and then removed in Kubernetes v1.25, so current API servers do not know the kind in any version. Its built-in successor is Pod Security Admission, which enforces the Pod Security Standards through namespace labels. There is no `policy/v1` version of it and no add-on that brings it back, and the kubectl subcommand makes no difference.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-security-context-kept-capabilities',
    3,
    'Start from an empty set, add what the list adds, and match each operation with the capability it needs.',
    [
      {
        key: 'two-added',
        question:
          'The process in the container below runs as root. Which operations can it perform?',
        code: yaml(`containers:
  - name: gateway
    image: registry.example.com/gateway:9.1
    securityContext:
      runAsUser: 0
      capabilities:
        drop: ["ALL"]
        add: ["NET_BIND_SERVICE", "CHOWN"]`),
        right: [
          'Listen on port 443, which needs `NET_BIND_SERVICE`',
          'Change the owner of a file, which needs `CHOWN`',
        ],
        wrong: [
          'Set the system clock, which needs `SYS_TIME`',
          'Change the routing table, which needs `NET_ADMIN`',
          'Load a kernel module, which needs `SYS_MODULE`',
        ],
        why: 'After `drop: ["ALL"]` the process has no capabilities, and `add` returns exactly two: `NET_BIND_SERVICE` for ports below 1024 and `CHOWN` for changing file ownership. `SYS_TIME`, `NET_ADMIN` and `SYS_MODULE` are not in the list, so those operations fail even though the process is root. Being root without a capability does not grant the power that the capability stands for.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-security-context-baseline-violations',
    4,
    'Baseline blocks ways out of the container and leaves ordinary defaults alone. Which settings here reach outside the container?',
    [
      {
        key: 'which-settings',
        question:
          'The Pod below is rejected in a namespace that enforces the `baseline` standard. Which settings are the violations?',
        code: yaml(`spec:
  hostNetwork: true
  securityContext:
    runAsUser: 0
  containers:
    - name: tuner
      image: registry.example.com/tuner:1.8
      securityContext:
        allowPrivilegeEscalation: true
        capabilities:
          add: ["NET_ADMIN"]`),
        right: ['`hostNetwork: true`', '`capabilities` with `add: ["NET_ADMIN"]`'],
        wrong: [
          '`runAsUser: 0`',
          '`allowPrivilegeEscalation: true`',
          'The absence of a `seccompProfile`',
        ],
        why: '`baseline` forbids host namespaces, so `hostNetwork: true` is a violation, and it allows adding only capabilities from a short default list, which does not contain `NET_ADMIN`. Running as root, allowing privilege escalation and having no seccomp profile are all accepted by `baseline`; those are the things that `restricted` adds to the list.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const storageSecurityQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'k8s-storage': storage,
  'k8s-rbac': rbac,
  'k8s-security-context': securityContext,
};
