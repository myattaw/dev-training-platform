import type { QuestionSource } from '@pracstack/content-model';
import { plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Configuration, resources and observability: ConfigMaps and Secrets, requests
 * and limits, scheduling and autoscaling, probes, logs and debugging.
 * Artifacts (manifests, kubectl commands with their output, events, describe
 * excerpts) are shown as text; nothing is run, so every key is reviewed by
 * hand against the Kubernetes v1.37 documentation. Output is abridged where
 * the exact wording does not matter for the answer.
 */

const configuration: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-configuration-object-choice',
    1,
    'Ask whether the value would do harm if everyone who can read the namespace saw it.',
    [
      {
        key: 'plain-settings',
        question:
          'An application needs the two settings below at startup. Neither is confidential, and they should be changeable without rebuilding the image. Which Kubernetes object is meant for holding them?',
        code: plain(`REPORT_TIMEZONE=Europe/Vienna
ITEMS_PER_PAGE=40`),
        correct: 'A ConfigMap, which stores non-confidential key-value pairs',
        wrong: [
          'A Secret, which is the only object a Pod can read values from',
          'A PersistentVolumeClaim, which stores settings on a disk',
          'A Service, which publishes settings to the Pods it selects',
        ],
        why: 'A ConfigMap holds non-confidential configuration as key-value pairs, separate from the image, and a Pod can consume it as environment variables or files. A Secret has the same shape but is intended for confidential values such as passwords. A PersistentVolumeClaim requests storage for application data, and a Service gives Pods a stable network address; neither carries configuration.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-create-literal',
    1,
    'Each `--from-literal` argument has the form key=value. Count the arguments.',
    [
      {
        key: 'two-literals',
        question: 'What does the ConfigMap created by this command contain?',
        code: plain(`$ kubectl create configmap shop-settings \\
    --from-literal=LOG_LEVEL=info \\
    --from-literal=PAGE_SIZE=25
configmap/shop-settings created`),
        correct:
          'Two keys under `data`, `LOG_LEVEL` and `PAGE_SIZE`, with the values `info` and `25`',
        wrong: [
          'One key under `data` named `from-literal` that holds both assignments as text',
          'Two keys under `binaryData` whose values are stored in base64 encoding',
          'Two environment variables that are set in every running Pod of the namespace',
        ],
        why: 'Every `--from-literal=key=value` adds one entry to the `data` map of the ConfigMap, so there are two keys with plain string values. Nothing is base64-encoded: `binaryData` is only used for content that is not UTF-8 text. Creating a ConfigMap changes no Pod; a Pod sees the values only when its spec refers to the ConfigMap.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-create-from-file',
    2,
    'With `--from-file` the file is one value. With `--from-env-file` each line is one entry.',
    [
      {
        key: 'file-becomes-key',
        question:
          'The file `proxy.conf` has 30 lines of proxy configuration. What does the ConfigMap created by this command contain?',
        code: plain(`$ kubectl create configmap edge-proxy --from-file=proxy.conf
configmap/edge-proxy created`),
        correct: 'One key named `proxy.conf` whose value is the whole content of the file',
        wrong: [
          'Thirty keys, one for each line of the file, numbered from 1 to 30',
          'One key named `edge-proxy` whose value is the path of the file',
          'One key named `proxy` whose value is the first line of the file',
        ],
        why: 'With `--from-file` the key defaults to the base name of the file, here `proxy.conf`, and the value is the complete file content. That is what makes the key usable later as a file name in a mounted volume. The ConfigMap name is not used as a key, the extension is not removed, and lines are not split; splitting lines into entries is what `--from-env-file` does.',
      },
      {
        key: 'env-file-lines',
        difficulty: 3,
        question:
          'The same file is used in two commands. Which statement describes the two ConfigMaps that result?',
        code: plain(`$ cat batch.env
# nightly job
MODE=batch
RETRIES=4

$ kubectl create configmap job-a --from-file=batch.env
$ kubectl create configmap job-b --from-env-file=batch.env`),
        correct: '`job-a` has one key, `batch.env`; `job-b` has the two keys `MODE` and `RETRIES`',
        wrong: [
          '`job-a` has the two keys `MODE` and `RETRIES`; `job-b` has one key, `batch.env`',
          'Both have the two keys `MODE` and `RETRIES`, because the file has an env format',
          'Both have three keys, because the comment line is stored under an empty key',
        ],
        why: '`--from-file` stores the whole file under one key named after the file, comment included. `--from-env-file` parses the file: every `VAR=VAL` line becomes its own key, and comment lines and blank lines are ignored, which gives `MODE` and `RETRIES`. The second form is the one to use when the entries should become separate environment variables through `envFrom`.',
      },
      {
        key: 'custom-key',
        question:
          'A Pod will mount this ConfigMap as a volume, and the application expects a file called `settings.json`. Which key does the command below create?',
        code: plain(
          `$ kubectl create configmap api-config --from-file=settings.json=./deploy/prod-settings.json`,
        ),
        correct: '`settings.json`, the name given in front of the path',
        wrong: [
          '`prod-settings.json`, the base name of the file on disk',
          '`deploy/prod-settings.json`, the path as it was typed',
          '`api-config`, the name of the ConfigMap itself',
        ],
        why: 'The form `--from-file=<key>=<path>` sets the key explicitly, so the content of `prod-settings.json` is stored under `settings.json`. Without the `key=` part the key would be the base name `prod-settings.json`. A path is never used as a key (a slash is not allowed in one), and the ConfigMap name is unrelated to its keys.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-configuration-manifest-fields',
    2,
    'Look at which of the two maps each key sits in, and what that map is meant for.',
    [
      {
        key: 'data-and-binary',
        question: 'Which statements about this manifest are true?',
        code: yaml(`apiVersion: v1
kind: ConfigMap
metadata:
  name: kiosk-assets
  namespace: retail
data:
  greeting.txt: "Welcome"
  refresh-seconds: "30"
binaryData:
  logo.png: iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==`),
        right: [
          'The values under `data` are UTF-8 strings, which is why the number 30 is written in quotes',
          'The value under `binaryData` is base64-encoded, which lets the map carry bytes that are not text',
        ],
        wrong: [
          'A ConfigMap volume can project the keys under `data` as files, but not the key `logo.png`',
          'The value of `logo.png` is encrypted, so only Pods in the namespace `retail` can decode it',
          'The key `refresh-seconds` is invalid, because a key may not contain a hyphen',
          'The manifest is rejected, because a ConfigMap may not have both `data` and `binaryData`',
        ],
        why: '`data` holds UTF-8 strings, so numbers and booleans must be quoted, and `binaryData` holds base64-encoded bytes for content such as images. A ConfigMap may use both maps as long as no key appears in both, and a volume shows the keys of both as files. Base64 is an encoding, not encryption. Keys may contain letters, digits, hyphens, underscores and dots.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-env-key-ref',
    2,
    'Follow the reference: which object, which key, and which variable name receives the value?',
    [
      {
        key: 'single-key',
        question:
          'The ConfigMap and the container below are in the same namespace. Which environment variables from this ConfigMap does the container see?',
        code: yaml(`apiVersion: v1
kind: ConfigMap
metadata:
  name: cache-settings
data:
  ttl-seconds: "900"
  max-entries: "5000"
---
# container of a Pod
containers:
  - name: api
    image: registry.example.com/shop/api:3.2
    env:
      - name: CACHE_TTL
        valueFrom:
          configMapKeyRef:
            name: cache-settings
            key: ttl-seconds`),
        correct: 'Only `CACHE_TTL`, with the value `900`',
        wrong: [
          '`ttl-seconds` with the value `900`, and nothing else',
          '`CACHE_TTL` with the value `900` and `max-entries` with the value `5000`',
          '`CACHE_TTL` with the value `ttl-seconds`, the name of the key',
        ],
        why: '`configMapKeyRef` copies the value of exactly one key into the variable named by `name`, so the container gets `CACHE_TTL=900`. The variable name is chosen in the Pod spec and need not match the key. Other keys of the ConfigMap, such as `max-entries`, are not copied; importing every key is what `envFrom` does.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-env-from',
    3,
    '`envFrom` imports every key. What does `prefix` do to the names, and what happens when `env` defines the same name?',
    [
      {
        key: 'prefix',
        question:
          'The ConfigMap `mailer-settings` has the keys `HOST` and `PORT`. Which environment variables does the container below receive from it?',
        code: yaml(`containers:
  - name: mailer
    image: registry.example.com/notify/mailer:1.8
    envFrom:
      - prefix: SMTP_
        configMapRef:
          name: mailer-settings`),
        correct: '`SMTP_HOST` and `SMTP_PORT`',
        wrong: [
          '`HOST` and `PORT`',
          '`SMTP_` only',
          '`mailer-settings_HOST` and `mailer-settings_PORT`',
        ],
        why: '`envFrom` with `configMapRef` turns every key of the ConfigMap into an environment variable, and the optional `prefix` is put in front of each name, giving `SMTP_HOST` and `SMTP_PORT`. Without the prefix the names would be the bare keys. The prefix is not a variable of its own, and the ConfigMap name never becomes part of a variable name.',
      },
      {
        key: 'env-wins',
        difficulty: 4,
        question:
          'The ConfigMap `worker-defaults` contains `LOG_LEVEL: warn` and `QUEUE: default`. What are the values of `LOG_LEVEL` and `QUEUE` in the container below?',
        code: yaml(`containers:
  - name: worker
    image: registry.example.com/jobs/worker:5.0
    envFrom:
      - configMapRef:
          name: worker-defaults
    env:
      - name: LOG_LEVEL
        value: debug`),
        correct: '`LOG_LEVEL` is `debug` and `QUEUE` is `default`',
        wrong: [
          '`LOG_LEVEL` is `warn` and `QUEUE` is `default`',
          '`LOG_LEVEL` is `debug` and `QUEUE` is not set',
          'The Pod is rejected, because `LOG_LEVEL` is defined twice',
        ],
        why: 'A name defined in `env` takes precedence over the same name coming from `envFrom`, so `LOG_LEVEL` is `debug`. The other keys of the ConfigMap are still imported, so `QUEUE` keeps the value `default`. Defining a name in both places is allowed and is a common way to give defaults in a ConfigMap and override one of them for a single workload.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-volume-files',
    2,
    'In a ConfigMap volume a key is a file name and a value is the file content. What is at the mount path afterwards?',
    [
      {
        key: 'each-key-a-file',
        question:
          'The ConfigMap `render-config` has the two keys `app.yaml` and `logging.yaml`. What does the container find in `/etc/render`?',
        code: yaml(`spec:
  containers:
    - name: render
      image: registry.example.com/media/render:2.4
      volumeMounts:
        - name: config
          mountPath: /etc/render
          readOnly: true
  volumes:
    - name: config
      configMap:
        name: render-config`),
        correct: 'Two files, `app.yaml` and `logging.yaml`, each holding the value of its key',
        wrong: [
          'One file named `render-config` that holds both keys as a YAML document',
          'Two environment variables that are named after the keys of the ConfigMap',
          'An empty directory, until the application asks the API server for the keys',
        ],
        why: 'A `configMap` volume projects every key as a file in the mount directory: the key is the file name and the value is the content. So `/etc/render/app.yaml` and `/etc/render/logging.yaml` exist as soon as the container starts. No single combined file is written, and a volume creates files, not environment variables.',
      },
      {
        key: 'items',
        difficulty: 3,
        question:
          'The ConfigMap `render-config` has the two keys `app.yaml` and `logging.yaml`, and the volume below is mounted at `/etc/render`. Which files exist under the mount path?',
        code: yaml(`volumes:
  - name: config
    configMap:
      name: render-config
      items:
        - key: app.yaml
          path: main/settings.yaml`),
        correct: 'Only `/etc/render/main/settings.yaml`, with the content of the key `app.yaml`',
        wrong: [
          '`/etc/render/main/settings.yaml` and `/etc/render/logging.yaml`',
          '`/etc/render/app.yaml` and `/etc/render/logging.yaml`',
          'Only `/etc/render/app.yaml`, because `path` is ignored for a single item',
        ],
        why: 'When `items` is present, only the listed keys are projected, each at the relative `path` given for it. The key `app.yaml` therefore appears as `main/settings.yaml` under the mount path, and `logging.yaml` is not projected at all. Without `items`, every key would appear under its own name.',
      },
      {
        key: 'hides-directory',
        difficulty: 4,
        question:
          'The image `registry.example.com/web/gateway:7` ships several files in `/etc/gateway`, among them `mime.types`. After the mount below is added, the container fails at startup because `/etc/gateway/mime.types` is missing. The ConfigMap `gateway-routes` has one key, `routes.conf`. What is the cause?',
        code: yaml(`containers:
  - name: gateway
    image: registry.example.com/web/gateway:7
    volumeMounts:
      - name: routes
        mountPath: /etc/gateway
volumes:
  - name: routes
    configMap:
      name: gateway-routes`),
        correct:
          'The volume is mounted over `/etc/gateway`, so the files the image has there are hidden',
        wrong: [
          'The ConfigMap is missing a `mime.types` key, which every ConfigMap volume requires',
          'A ConfigMap volume is read-only, so the image could not unpack its files at startup',
          'The mount deleted `mime.types` from the image, so the image must be pulled again',
        ],
        why: 'Mounting a volume at a directory replaces the view of that directory: the container sees only the projected keys, here `routes.conf`, and the files the image placed in `/etc/gateway` are inaccessible. Nothing is deleted from the image. The usual fixes are to mount at a directory of its own, or to mount a single key with `subPath` so the rest of the directory stays visible.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-subpath',
    4,
    'A `subPath` mount places one file into an existing directory. What does it give up in return?',
    [
      {
        key: 'no-refresh',
        question:
          'An hour ago the key `routes.conf` of the ConfigMap `gateway-routes` was changed with `kubectl edit`. The Pod below was not restarted and still reads the old content from `/etc/gateway/routes.conf`. Why?',
        code: yaml(`containers:
  - name: gateway
    image: registry.example.com/web/gateway:7
    volumeMounts:
      - name: routes
        mountPath: /etc/gateway/routes.conf
        subPath: routes.conf
volumes:
  - name: routes
    configMap:
      name: gateway-routes`),
        correct: 'A file mounted with `subPath` does not receive later updates of the ConfigMap',
        wrong: [
          'The kubelet refreshes mounted ConfigMaps once a day, so the change is still pending',
          'A ConfigMap changed with `kubectl edit` is only stored after `kubectl apply` is run',
          'Mounted ConfigMap files are never refreshed; only environment variables are',
        ],
        why: 'A ConfigMap mounted as a whole volume is refreshed by the kubelet after a short delay, but a container that uses a `subPath` mount of that volume does not receive the updates. The Pod must be recreated to see the new content. `kubectl edit` writes the change to the API server immediately, and it is environment variables, not mounted directories, that never follow a change.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-configuration-update-propagation',
    4,
    'Go through the three ways the Pod consumes the ConfigMap and decide for each whether anything rewrites it while the container runs.',
    [
      {
        key: 'three-ways',
        question:
          'The Pod below has been running for a day. The value of `banner` in the ConfigMap `storefront` is then changed, and nothing else is done. Which statements are true ten minutes later?',
        code: yaml(`containers:
  - name: web
    image: registry.example.com/shop/storefront:9.1
    env:
      - name: BANNER
        valueFrom:
          configMapKeyRef:
            name: storefront
            key: banner
    volumeMounts:
      - name: cfg
        mountPath: /etc/storefront
      - name: cfg
        mountPath: /srv/banner.txt
        subPath: banner
volumes:
  - name: cfg
    configMap:
      name: storefront`),
        right: [
          'The file `/etc/storefront/banner` contains the new value',
          'The environment variable `BANNER` still has the old value',
        ],
        wrong: [
          'The file `/srv/banner.txt` contains the new value',
          'The kubelet has restarted the container to apply the change',
          'The environment variable `BANNER` has the new value',
        ],
        why: 'Keys projected by a ConfigMap volume are eventually updated by the kubelet, so the file in `/etc/storefront` shows the new value after a short delay. Environment variables are read once when the container starts and never change afterwards, and a `subPath` mount does not receive updates either. Changing a ConfigMap restarts nothing: the application must re-read the file, or the Pod must be recreated.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-apply-change',
    3,
    'Environment variables are fixed when a container starts. What creates new containers for a Deployment in a controlled way?',
    [
      {
        key: 'rollout-restart',
        question:
          'The Deployment `pricing` reads the ConfigMap below through `envFrom`. The ConfigMap was just changed as shown, and the Pods must use the new value. Which command achieves that?',
        code: plain(`$ kubectl get configmap pricing-settings -o jsonpath='{.data}'
{"CURRENCY":"EUR","ROUNDING":"half-even"}
$ kubectl get pods -l app=pricing
NAME                       READY   STATUS    RESTARTS   AGE
pricing-6d9c7b5f48-k2xqp   1/1     Running   0          3d
pricing-6d9c7b5f48-w8mzt   1/1     Running   0          3d`),
        correct: '`kubectl rollout restart deployment/pricing`',
        wrong: [
          '`kubectl rollout undo deployment/pricing`',
          '`kubectl annotate configmap pricing-settings reload=now`',
          '`kubectl get configmap pricing-settings --watch`',
        ],
        why: 'Variables from `envFrom` are set when a container starts, so only new Pods see the new values. `kubectl rollout restart` replaces the Pods of the Deployment with a rolling update, and the new containers read the current ConfigMap. `rollout undo` goes back to the previous Pod template, which is unrelated to the ConfigMap; annotating or watching the ConfigMap changes no Pod.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-missing-reference',
    3,
    'The container was never created. Read the event: which object or key could the kubelet not find, and where did it look?',
    [
      {
        key: 'missing-configmap',
        question: 'What does the output below say about the Pod `mailer-5f7d8c9b6-t4nlq`?',
        code: plain(`$ kubectl get pods
NAME                     READY   STATUS                       RESTARTS   AGE
mailer-5f7d8c9b6-t4nlq   0/1     CreateContainerConfigError   0          2m

$ kubectl describe pod mailer-5f7d8c9b6-t4nlq    # Events, abridged
  Warning  Failed  12s (x9 over 2m)  kubelet  Error: configmap "mail-settings" not found`),
        correct:
          'A container refers to a ConfigMap `mail-settings` that does not exist in the namespace of the Pod',
        wrong: [
          'The image of the container could not be pulled from the registry `mail-settings`',
          'The application started and then exited because it could not parse its settings',
          'The scheduler found no node that carries the label `mail-settings`',
        ],
        why: '`CreateContainerConfigError` means the kubelet could not assemble the configuration of a container: here an environment variable refers to a ConfigMap that is not there. The container was never started, so the application cannot have exited, and the restart count is 0. The Pod was scheduled (the kubelet reports the error), and an image problem would show `ErrImagePull` or `ImagePullBackOff`. Creating the ConfigMap lets the kubelet start the container on a later attempt.',
      },
      {
        key: 'other-namespace',
        difficulty: 4,
        question:
          'A Pod in the namespace `orders` stays in `CreateContainerConfigError`; its event says that the ConfigMap `mail-settings` was not found. Given the output below, what fixes it?',
        code: plain(`$ kubectl get configmap --all-namespaces --field-selector metadata.name=mail-settings
NAMESPACE   NAME            DATA   AGE
shared      mail-settings   3      41d`),
        correct: 'Create a ConfigMap `mail-settings` in the namespace `orders`',
        wrong: [
          'Refer to it as `shared/mail-settings` in the `configMapKeyRef` of the Pod',
          'Add `namespace: shared` next to `name` in the `configMapKeyRef` of the Pod',
          'Grant the ServiceAccount of the Pod read access to ConfigMaps in `shared`',
        ],
        why: 'A Pod can only refer to ConfigMaps in its own namespace. `configMapKeyRef` has no namespace field and the name cannot carry a namespace prefix, so the ConfigMap must exist in `orders`. RBAC for the ServiceAccount of the Pod does not matter here: the kubelet resolves the reference, and it only looks in the namespace of the Pod.',
      },
      {
        key: 'optional',
        question:
          'No ConfigMap named `feature-flags` exists in the namespace. What happens when the Pod with this container is created?',
        code: yaml(`containers:
  - name: api
    image: registry.example.com/shop/api:3.2
    env:
      - name: BETA_CHECKOUT
        valueFrom:
          configMapKeyRef:
            name: feature-flags
            key: beta-checkout
            optional: true`),
        correct: 'The container starts, and the variable `BETA_CHECKOUT` is not set',
        wrong: [
          'The container is not started, and the Pod reports `CreateContainerConfigError`',
          'The container starts, and `BETA_CHECKOUT` has the value `true`',
          'The API server rejects the Pod, because the referenced ConfigMap must exist',
        ],
        why: 'A reference marked `optional: true` may point at a ConfigMap or key that does not exist: the kubelet starts the container and leaves the variable out. Without `optional`, the same Pod would be accepted by the API server but its container would not start until the ConfigMap exists. `optional` describes the reference; it is not a default value for the variable.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-configuration-missing-key',
    3,
    'The ConfigMap exists. Compare the key the Pod asks for with the keys the ConfigMap has, character by character.',
    [
      {
        key: 'key-spelling',
        question:
          'The Pod `notify-0` stays in `CreateContainerConfigError`. Given the output below, which changes would each let the container start?',
        code: plain(`$ kubectl describe pod notify-0    # Events, abridged
  Warning  Failed  8s (x4 over 40s)  kubelet  Error: couldn't find key smtp-host in ConfigMap orders/notify-settings

$ kubectl get configmap notify-settings -n orders -o jsonpath='{.data}'
{"SMTP_HOST":"mail.internal.example","SMTP_PORT":"587"}`),
        right: [
          'Change `key` in the `configMapKeyRef` of the Pod to `SMTP_HOST` and recreate the Pod',
          'Add a key `smtp-host` with the host name to the ConfigMap `notify-settings`',
        ],
        wrong: [
          'Rename the environment variable in the Pod spec to `smtp-host`',
          'Delete the Pod so that it is created again from the same spec',
          'Copy the ConfigMap `notify-settings` to the namespace `default`',
        ],
        why: 'The ConfigMap exists, but the Pod asks for the key `smtp-host` while the ConfigMap has `SMTP_HOST`; keys are case-sensitive and must match exactly. Either the reference is corrected or the missing key is added, after which the kubelet can start the container. The name of the environment variable is independent of the key, an identical new Pod fails in the same way, and a copy in another namespace is never consulted.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-configuration-secret-env',
    2,
    'A `secretKeyRef` works like a `configMapKeyRef`: one key, copied once. In what form does the value arrive?',
    [
      {
        key: 'key-ref',
        question:
          'The Secret `ledger-db` in the same namespace has the keys `username` and `password`. Which statements about the container below are true?',
        code: yaml(`containers:
  - name: ledger
    image: registry.example.com/finance/ledger:6.3
    env:
      - name: DB_PASSWORD
        valueFrom:
          secretKeyRef:
            name: ledger-db
            key: password`),
        right: [
          'The process reads the decoded password from the variable `DB_PASSWORD`',
          'If the Secret `ledger-db` did not exist, the container would not be started',
        ],
        wrong: [
          'The process reads base64 text from `DB_PASSWORD` and has to decode it',
          'The variable `username` is set as well, because both keys are in one Secret',
          'The variable `DB_PASSWORD` follows later changes of the Secret automatically',
        ],
        why: 'A `secretKeyRef` copies the decoded value of one key into one environment variable when the container starts. Base64 is only how the value is written in the Secret object. A Secret is required unless the reference is marked `optional`, so a missing Secret keeps the container from starting. Other keys are not imported, and environment variables never change in a running container.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-configuration-immutable',
    3,
    'Think about what the field forbids, whether it can be switched off again, and what the kubelet no longer has to do.',
    [
      {
        key: 'effects',
        question: 'Which statements about this ConfigMap are true?',
        code: yaml(`apiVersion: v1
kind: ConfigMap
metadata:
  name: tax-rates-2026
data:
  standard: "0.20"
  reduced: "0.10"
immutable: true`),
        right: [
          'To change `standard`, the ConfigMap must be deleted and created again',
          'The kubelet does not keep watching it for changes, which reduces load on the API server',
        ],
        wrong: [
          'Setting `immutable: false` with `kubectl edit` makes the data editable again',
          'Pods that mount it cannot be deleted for as long as the ConfigMap exists',
          'Its values are stored encrypted, so they are safe for confidential data',
        ],
        why: 'Once a ConfigMap is immutable, neither its data nor the `immutable` field itself can be changed; the only way to new content is to delete and recreate it (and recreate the Pods that use it). Because the content cannot change, the kubelet closes its watch on it, which lowers API server load in large clusters. Immutability adds no encryption and places no restriction on deleting Pods.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-secret-encoding',
    2,
    'Base64 can be reversed by anyone, without a key. Which field takes plain text, and which one wins when both name the same key?',
    [
      {
        key: 'encoded-not-encrypted',
        difficulty: 1,
        question:
          'A developer who may read Secrets in the namespace runs the commands below. What does the result show?',
        code: plain(`$ kubectl get secret ledger-db -o jsonpath='{.data.password}'
aHVudGVyMg==
$ echo 'aHVudGVyMg==' | base64 --decode
hunter2`),
        correct:
          'Values under `data` are only base64-encoded: anyone who can read the Secret can read the password',
        wrong: [
          'Values under `data` are encrypted, and `base64` decrypts them with the key of the cluster',
          'The Secret is corrupt, because a stored password must never be recoverable',
          'The password was hashed, and `base64 --decode` happened to find a matching value',
        ],
        why: 'The `data` field of a Secret holds base64-encoded values. Base64 is an encoding that needs no key, so it hides nothing: whoever can read the Secret object can decode every value, exactly as shown. Protection comes from limiting who can read Secrets (RBAC) and from encrypting them at rest in etcd, not from the encoding.',
      },
      {
        key: 'string-data',
        question:
          'A team wants to write a Secret manifest by hand without encoding the values first. Which statement about the manifest below is true?',
        code: yaml(`apiVersion: v1
kind: Secret
metadata:
  name: ledger-db
type: Opaque
stringData:
  username: ledger
  password: Tr0ub4dor`),
        correct: 'It is valid: the API server stores the values base64-encoded under `data`',
        wrong: [
          'It is rejected: the values of a Secret must be base64-encoded in the manifest',
          'It is valid: values given through `stringData` are stored encrypted, unlike `data`',
          'It is valid, but Pods can only consume keys that were written under `data`',
        ],
        why: '`stringData` accepts plain strings and exists for convenience: the API server merges its entries into `data`, base64-encoded, and a later `kubectl get secret -o yaml` shows them under `data`. Nothing about the storage differs from a Secret written with `data` directly, so it is no more and no less protected, and Pods consume the keys in the same way.',
      },
      {
        key: 'both-fields',
        difficulty: 3,
        question:
          'The manifest below is applied. Which value does a container receive for the key `password`? (`b2xkLXZhbHVl` is the base64 encoding of `old-value`.)',
        code: yaml(`apiVersion: v1
kind: Secret
metadata:
  name: report-api
type: Opaque
data:
  password: b2xkLXZhbHVl
stringData:
  password: new-value`),
        correct: '`new-value`, because `stringData` takes precedence over `data` for the same key',
        wrong: [
          '`old-value`, because `data` takes precedence over `stringData` for the same key',
          '`b2xkLXZhbHVl`, because values under `data` are passed on without decoding',
          'Neither: the API server rejects a Secret that names a key in both fields',
        ],
        why: 'All entries of `stringData` are merged into `data`, and when a key appears in both, the value from `stringData` wins. The stored Secret therefore holds the encoding of `new-value`. A container always receives the decoded value, never the base64 text, whether the Secret is consumed as an environment variable or as a file.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-secret-create',
    2,
    'Each `kubectl create secret` subcommand produces one Secret type with fixed key names.',
    [
      {
        key: 'tls',
        question: 'What does this command create in the current namespace of the cluster?',
        code: plain(
          `$ kubectl create secret tls storefront-tls --cert=./storefront.crt --key=./storefront.key`,
        ),
        correct: 'A Secret of type `kubernetes.io/tls` with the keys `tls.crt` and `tls.key`',
        wrong: [
          'A Secret of type `Opaque` with the keys `storefront.crt` and `storefront.key`',
          'A Secret of type `kubernetes.io/tls` with the keys `cert` and `key`',
          'A new certificate and key pair, signed by the cluster and stored in a Secret',
        ],
        why: '`kubectl create secret tls` packages an existing PEM certificate and private key into a Secret of type `kubernetes.io/tls`, always under the fixed keys `tls.crt` and `tls.key`, which is what consumers such as an Ingress expect. The file names are not used as keys, and the command signs nothing: the key pair must exist beforehand. `Opaque` is the type that `kubectl create secret generic` produces.',
      },
      {
        key: 'generic',
        difficulty: 1,
        question: 'Which type does the Secret created by this command have?',
        code: plain(`$ kubectl create secret generic report-api \\
    --from-literal=token=example-token-value
secret/report-api created`),
        correct: '`Opaque`, the default type for arbitrary user-defined data',
        wrong: [
          '`kubernetes.io/service-account-token`, because the key is named `token`',
          '`kubernetes.io/basic-auth`, because the value is a credential',
          '`kubernetes.io/tls`, because a token is sent over an encrypted connection',
        ],
        why: 'The `generic` subcommand creates a Secret of type `Opaque`, which is also the type a manifest gets when it names none. `Opaque` puts no rules on the keys. The other types are for specific purposes and require specific keys; Kubernetes does not derive a type from the name of a key or from what a value looks like.',
      },
      {
        key: 'docker-registry',
        difficulty: 3,
        question:
          'What is the purpose of the Secret this command creates, and what type does it have?',
        code: plain(`$ kubectl create secret docker-registry registry-login \\
    --docker-server=registry.example.com \\
    --docker-username=ci-reader \\
    --docker-password=example-password`),
        correct:
          'Credentials for pulling images from a registry; type `kubernetes.io/dockerconfigjson`',
        wrong: [
          'Credentials for pulling images from a registry; type `Opaque` with three keys',
          'A TLS certificate for the registry; type `kubernetes.io/tls`',
          'A login for the Docker daemon on every node; type `kubernetes.io/basic-auth`',
        ],
        why: 'The `docker-registry` subcommand builds a registry credentials file from the arguments and stores it under the key `.dockerconfigjson` in a Secret of type `kubernetes.io/dockerconfigjson`. A Pod names such a Secret in `imagePullSecrets` so the kubelet can pull a private image. It is not a set of three separate keys, it is not a certificate, and it logs nothing in on the nodes.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-image-pull-secret',
    3,
    'The kubelet pulls the image before any container exists. Which field of the Pod hands it the registry credentials, and where must the Secret live?',
    [
      {
        key: 'where-to-reference',
        question:
          'The registry `registry.example.com` requires a login, and the namespace contains the Secret `registry-login` of type `kubernetes.io/dockerconfigjson`. The Pod below stays in `ImagePullBackOff` with an authentication error from the registry. Which change lets the image be pulled?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: invoice-export
spec:
  containers:
    - name: export
      image: registry.example.com/billing/export:4.2`),
        correct: 'Add `imagePullSecrets` with `- name: registry-login` to the Pod `spec`',
        wrong: [
          'Add `envFrom` with a `secretRef` to `registry-login` to the container',
          'Mount `registry-login` as a volume at `/root/.docker` in the container',
          'Add the annotation `registry-login: "true"` to the Pod metadata',
        ],
        why: '`spec.imagePullSecrets` lists Secrets that the kubelet uses when it pulls the images of the Pod. Environment variables and volume mounts only exist inside a container after it has started, which is too late: the image is pulled first, by the kubelet and the container runtime on the node. No annotation has this effect.',
      },
      {
        key: 'wrong-namespace',
        difficulty: 4,
        question:
          'The Pod `invoice-export` in the namespace `billing` names `registry-login` in `imagePullSecrets`, yet it stays in `ImagePullBackOff` with an authentication error. The credentials themselves are correct. Given the output below, what is the cause?',
        code: plain(`$ kubectl get secret --all-namespaces --field-selector metadata.name=registry-login
NAMESPACE   NAME             TYPE                             DATA   AGE
platform    registry-login   kubernetes.io/dockerconfigjson   1      90d`),
        correct:
          'The Secret is in `platform`; `imagePullSecrets` only refers to Secrets in the namespace of the Pod',
        wrong: [
          'The Secret has the wrong type; image pulls need a Secret of type `kubernetes.io/tls`',
          'The Secret has only one data key; a registry login needs a user key and a password key',
          'The Secret is too old; registry credentials in a Secret expire after 30 days',
        ],
        why: 'Entries in `imagePullSecrets` are references to Secrets in the same namespace as the Pod. A Secret with that name in `platform` is invisible to a Pod in `billing`, so the kubelet pulls without credentials and the registry refuses. The type and the single `.dockerconfigjson` key are exactly what an image pull Secret looks like, and Kubernetes does not expire Secrets by age.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-configuration-secret-volume',
    3,
    'Consider what a container sees in a Secret volume, where the kubelet keeps the data, and what `defaultMode` sets.',
    [
      {
        key: 'mode-and-tmpfs',
        question:
          'The Secret `ledger-db` has the keys `username` and `password`. Which statements about the Pod below are true?',
        code: yaml(`spec:
  containers:
    - name: ledger
      image: registry.example.com/finance/ledger:6.3
      volumeMounts:
        - name: db-login
          mountPath: /etc/db-login
          readOnly: true
  volumes:
    - name: db-login
      secret:
        secretName: ledger-db
        defaultMode: 0400`),
        right: [
          'The file `/etc/db-login/password` contains the decoded password, readable only by its owner',
          'The kubelet keeps the Secret data for this volume in memory (tmpfs), not on the disk of the node',
        ],
        wrong: [
          'The file `/etc/db-login/password` contains base64 text that the application must decode',
          'The files stay on the node after the Pod is deleted, until the Secret itself is deleted',
          'The container additionally receives the variables `username` and `password` in its environment',
        ],
        why: 'A Secret volume shows each key as a file with the decoded value. `defaultMode: 0400` sets the permission bits of those files to read-only for the owner; without it the mode is 0644. The kubelet stores the data in a tmpfs so it is not written to durable storage, and removes its copy when the Pod is deleted. A volume never creates environment variables.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-configuration-secret-rotation',
    4,
    'Compare how each container consumes the Secret. Which form is read once at start, and which one does the kubelet keep in sync?',
    [
      {
        key: 'env-versus-volume',
        question:
          'The password in the Secret `ledger-db` is replaced with a new one, and the database stops accepting the old one. Both Pods below were running before the change and are not restarted. Which statements are true a few minutes later?',
        code: yaml(`# Pod reporter
containers:
  - name: reporter
    image: registry.example.com/finance/reporter:2.0
    env:
      - name: DB_PASSWORD
        valueFrom:
          secretKeyRef:
            name: ledger-db
            key: password
---
# Pod archiver
containers:
  - name: archiver
    image: registry.example.com/finance/archiver:2.0
    volumeMounts:
      - name: db-login
        mountPath: /etc/db-login
volumes:
  - name: db-login
    secret:
      secretName: ledger-db`),
        right: [
          '`reporter` still has the old password in `DB_PASSWORD` and fails to log in',
          '`archiver` finds the new password in `/etc/db-login/password` once it reads the file again',
        ],
        wrong: [
          '`reporter` has the new password in `DB_PASSWORD`, because Secrets are synced to variables',
          '`archiver` keeps the old file content until its Pod is deleted and created again',
          'Both containers were restarted by the kubelet when the Secret changed',
        ],
        why: 'A Secret consumed through `secretKeyRef` is copied into the environment when the container starts and never changes afterwards, so `reporter` must be restarted. A Secret mounted as a volume (without `subPath`) is updated by the kubelet after a short delay, so `archiver` sees the new file content, provided the application re-reads it. A change to a Secret restarts no container.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-configuration-secret-protection',
    3,
    'Separate three things: how a value is written in the object, how the object is stored, and who is allowed to read it.',
    [
      {
        key: 'defaults',
        question:
          'A cluster was installed with default settings, and the Secret below was applied. Which statements are true?',
        code: yaml(`apiVersion: v1
kind: Secret
metadata:
  name: payment-gateway
  namespace: checkout
type: Opaque
data:
  api-key: czNjcjN0LXB3`),
        right: [
          'The Secret is stored unencrypted in etcd unless encryption at rest is configured for the API server',
          'Someone allowed to create Pods in `checkout` can read the value by mounting the Secret in a Pod',
        ],
        wrong: [
          'The value is encrypted with a key of the namespace, and base64 is how the ciphertext is shown',
          'Only the Pods that mount the Secret can read it; `kubectl get secret -o yaml` hides the value',
          'The kubelet copies the Secret to every node of the cluster, so each node has it on disk',
        ],
        why: 'By default a Secret is written to etcd without encryption; an administrator must configure encryption at rest. Base64 is not encryption. Anyone with RBAC permission to read the Secret gets the value from the API, and anyone who can create Pods in the namespace can mount it and print it. A Secret is only sent to nodes that run a Pod using it, and is held in memory there.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-secret-access',
    5,
    'List every route to the value: the API, the data store behind it, and a Pod that mounts it. Which measure closes which route?',
    [
      {
        key: 'etcd-backup-and-rbac',
        question:
          'A security review of the namespace `billing` states the two requirements below. Which combination of measures meets both?',
        code: plain(`Requirement 1: a stolen backup of etcd must not reveal the database passwords
               that are kept in Secrets.
Requirement 2: developers who work in the namespace "web" must not be able to
               read the Secrets of the namespace "billing" through the API.`),
        correct:
          'Configure encryption at rest for Secrets on the API server, and give the developers no RBAC permission on Secrets in `billing`',
        wrong: [
          'Write the Secrets with `stringData` instead of `data`, and give the developers no RBAC permission on Secrets in `billing`',
          'Configure encryption at rest for Secrets on the API server, and mount the Secrets with `defaultMode: 0400`',
          'Mark the Secrets `immutable: true`, and mount them as volumes instead of environment variables',
        ],
        why: 'A backup of etcd contains Secrets as they are stored, which is unencrypted unless encryption at rest is configured, so that measure answers requirement 1. Reading through the API is governed by RBAC, so withholding `get`, `list` and `watch` on Secrets in `billing` answers requirement 2. `stringData` is stored exactly like `data`, file modes only matter inside a container, and `immutable` prevents changes, not reads.',
      },
      {
        key: 'pod-creator',
        question:
          'The Role below is bound to a contractor in the namespace `billing`, which also holds the Secret `ledger-db`. The Role has no rule for Secrets. Can the contractor learn the password stored in `ledger-db`?',
        code: yaml(`apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata:
  name: pod-operator
  namespace: billing
rules:
  - apiGroups: [""]
    resources: ["pods", "pods/log"]
    verbs: ["get", "list", "create", "delete"]`),
        correct:
          'Yes: the contractor can create a Pod that consumes the Secret and prints the value to its log',
        wrong: [
          'No: a Pod may only consume a Secret that its creator is allowed to `get`',
          'No: without a rule for Secrets, the kubelet refuses to mount them into new Pods',
          'Yes: `get` on Pods includes `get` on every Secret in the same namespace',
        ],
        why: 'Permission to create Pods in a namespace is indirect access to every Secret in it: the Pod spec may name any Secret of the namespace, the kubelet (not the user) fetches it, and the container can print it where `pods/log` makes it readable. The API server does not check whether the creator of a Pod may read the Secrets it references. `get` on Pods grants nothing on the Secret objects themselves, which is why the direct route stays closed while this one is open.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-configuration-live-reload',
    5,
    'Two requirements pull in different directions: one rules out anything read once at start, the other rules out covering the directory.',
    [
      {
        key: 'reload-without-hiding',
        question:
          'The gateway image keeps its own files in `/etc/gateway` and re-reads its route file whenever that file changes; the location of the route file can be set with a command-line flag. Routes come from the ConfigMap `gateway-routes` (key `routes.conf`). Changed routes must take effect without restarting Pods, and the files that the image ships in `/etc/gateway` must stay visible. Which approach meets both requirements?',
        code: yaml(`# current state: neither volume nor environment variable is configured
containers:
  - name: gateway
    image: registry.example.com/web/gateway:7
    args: ["--routes=/etc/gateway/routes.conf"]`),
        correct:
          'Mount the ConfigMap as a volume at a new directory such as `/etc/gateway-routes` and point `--routes` at the file there',
        wrong: [
          'Mount the key at `/etc/gateway/routes.conf` with `subPath: routes.conf` and leave `--routes` as it is',
          'Mount the ConfigMap as a volume at `/etc/gateway` and leave `--routes` as it is',
          'Import the ConfigMap with `envFrom` and pass the variable to `--routes` in `args`',
        ],
        why: 'A ConfigMap mounted as a whole volume is refreshed by the kubelet, and a directory of its own covers nothing that the image ships, so both requirements hold. The `subPath` mount keeps the image files visible but never receives updates. Mounting at `/etc/gateway` receives updates but hides the image files. Environment variables are fixed at container start, and `--routes` expects a file path, not the file content.',
      },
    ],
  ),
];

const HPA_CHECKOUT = `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: checkout
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: checkout
  minReplicas: 2
  maxReplicas: 10
  metrics:
    - type: Resource
      resource:
        name: cpu
        target:
          type: Utilization
          averageUtilization: 60`;

const resources: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-resources-scheduling-units',
    1,
    'The suffix `m` on a CPU quantity means one thousandth of a CPU.',
    [
      {
        key: 'millicores',
        question: 'How much CPU does the container in this Pod spec request?',
        code: yaml(`containers:
  - name: thumbnailer
    image: registry.example.com/media/thumbnailer:1.4
    resources:
      requests:
        cpu: 250m
        memory: 128Mi`),
        correct: 'A quarter of one CPU core',
        wrong: ['250 CPU cores', '250 megabytes of CPU cache', 'A quarter of all CPUs of the node'],
        why: 'CPU is measured in CPU units, where 1 is one core (or one virtual core), and the suffix `m` means millicpu: 250m is 0.25 of one core. It is an absolute amount, not a share of the node, so the same request means the same on a 2-core and on a 64-core machine. `128Mi` is the memory request, 128 mebibytes.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-request-role',
    1,
    'One of the two numbers is a reservation used for placement; the other is a ceiling enforced while the container runs.',
    [
      {
        key: 'scheduler-uses-requests',
        question:
          'Which values does the scheduler use when it decides whether this container fits on a node?',
        code: yaml(`resources:
  requests:
    cpu: 200m
    memory: 256Mi
  limits:
    cpu: "1"
    memory: 1Gi`),
        correct: 'The requests: 200m of CPU and 256Mi of memory',
        wrong: [
          'The limits: 1 CPU and 1Gi of memory',
          'The average of requests and limits for each resource',
          'Neither: it measures what the container really uses',
        ],
        why: 'A request is what the scheduler reserves: a node is feasible only if its allocatable capacity minus the requests of the Pods already on it covers the new requests. Limits play no part in placement; they are enforced on the node while the container runs. The scheduler cannot measure a container that does not run yet, and it does not look at the live usage of other Pods either.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-resources-scheduling-requests-limits',
    2,
    'Take CPU and memory separately: one can be slowed down, the other cannot be taken back.',
    [
      {
        key: 'both-set',
        question: 'Which statements about a container with these resources are true?',
        code: yaml(`resources:
  requests:
    cpu: 250m
    memory: 256Mi
  limits:
    cpu: 500m
    memory: 512Mi`),
        right: [
          'If it tries to use more than 500m of CPU, it is throttled and keeps running',
          'If it uses more than 512Mi of memory, it can be terminated with the reason `OOMKilled`',
        ],
        wrong: [
          'If it tries to use more than 500m of CPU, it is terminated and restarted',
          'If it uses more than 256Mi of memory, it is terminated at once',
          'Its Pod is in the `Guaranteed` QoS class, because every value is set',
        ],
        why: 'A CPU limit is enforced by throttling: the container gets no more CPU time than the limit and simply runs slower. Memory cannot be throttled, so a container over its memory limit is killed by the kernel and reported as `OOMKilled`. Exceeding a request is allowed up to the limit. `Guaranteed` needs requests equal to limits; here they differ, so the class is `Burstable`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-resources-scheduling-quantities',
    2,
    'Read each quantity with its suffix: a lowercase m is a thousandth, and the suffixes ending in i are powers of 1024.',
    [
      {
        key: 'suffixes',
        question: 'Which statements about the quantities in this container spec are true?',
        code: yaml(`resources:
  requests:
    cpu: 0.5
    memory: 400m
  limits:
    cpu: "1"
    memory: 1Gi`),
        right: [
          'The CPU request `0.5` is the same amount as `500m`',
          'The memory request `400m` is less than one byte; `400Mi` was probably meant',
        ],
        wrong: [
          'The memory request `400m` means 400 megabytes',
          'The CPU request `0.5` is invalid, because fractions must be written with `m`',
          'The memory limit `1Gi` is a smaller amount than `1G`',
        ],
        why: 'CPU may be written as a decimal fraction or in millicpu, so `0.5` and `500m` are equal. The suffix `m` always means a thousandth, also for memory: `400m` is 0.4 bytes, a classic typing mistake for `400Mi` (mebibytes) or `400M` (megabytes). `Gi` is the binary unit, 1024 to the third power bytes, which is slightly more than the decimal `G`, one billion bytes.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-resources-scheduling-prefer-no-schedule',
    3,
    'This effect is the soft one of the three. What may the scheduler still do, and what happens to Pods that are already there?',
    [
      {
        key: 'soft-taint',
        question:
          'Pods without tolerations already run on `spot-1` when this command is executed. Which statements are true afterwards?',
        code: plain(`$ kubectl taint nodes spot-1 lifecycle=spot:PreferNoSchedule
node/spot-1 tainted`),
        right: [
          'The scheduler avoids `spot-1` for Pods without a matching toleration, but may still use it if no other node fits',
          'The Pods that already run on `spot-1` keep running there',
        ],
        wrong: [
          'A Pod without a matching toleration can never be scheduled on `spot-1` again',
          'The Pods that already run on `spot-1` are evicted after 300 seconds',
          'The taint only affects Pods that have a `priorityClassName`',
        ],
        why: '`PreferNoSchedule` is the soft version of `NoSchedule`: the scheduler tries not to place Pods that do not tolerate the taint on the node, but it is a preference and gives way when nothing else is feasible. Like `NoSchedule`, it leaves running Pods alone; only `NoExecute` evicts. Taints apply to every Pod regardless of its priority.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-cpu-throttling',
    2,
    'Compare the usage with the limit, and look at the restart count.',
    [
      {
        key: 'pinned-at-limit',
        question:
          'Requests to the `resizer` container have become slow under load. Its CPU limit is 500m. What does the output below indicate?',
        code: plain(`$ kubectl top pod resizer-64f8b9d7c-p2vkh --containers
POD                       NAME      CPU(cores)   MEMORY(bytes)
resizer-64f8b9d7c-p2vkh   resizer   500m         140Mi

$ kubectl get pod resizer-64f8b9d7c-p2vkh
NAME                      READY   STATUS    RESTARTS   AGE
resizer-64f8b9d7c-p2vkh   1/1     Running   0          5h`),
        correct: 'The container is at its CPU limit and is being throttled, not restarted',
        wrong: [
          'The container exceeded its CPU limit and will be killed at the next check',
          'The node has run out of CPU, so the Pod is about to be evicted from it',
          'The container has a memory leak, which shows as CPU use at the limit',
        ],
        why: 'Usage sitting exactly at the limit, with no restarts, is the picture of CPU throttling: the kernel gives the container at most 500m of CPU time, and work that needs more waits. Exceeding a CPU limit never kills a container; only memory limits do. The kubelet does not evict Pods for CPU pressure, and 140Mi of memory says nothing about a leak. Raising the CPU limit or adding replicas addresses the slowness.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-oom',
    2,
    'Read `Last State`: the reason and the exit code name the cause. Then compare with the configured limit.',
    [
      {
        key: 'describe-excerpt',
        question:
          'The container `importer` keeps restarting. What does this excerpt of `kubectl describe pod` say about the cause?',
        code: plain(`Containers:
  importer:
    Image:          registry.example.com/data/importer:2.7
    State:          Running
      Started:      Mon, 21 Dec 2026 10:14:09 +0000
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137
    Restart Count:  6
    Limits:
      memory:  96Mi
    Requests:
      memory:  96Mi`),
        correct: 'The container used more memory than its 96Mi limit and was killed by the kernel',
        wrong: [
          'The application exited by itself with the error code 137 after a failed import',
          'The liveness probe failed 137 times in a row, so the kubelet restarted it',
          'The node ran out of disk space, so the kubelet evicted the Pod six times',
        ],
        why: '`OOMKilled` means the kernel terminated the container because it went over its memory limit. Exit code 137 is 128 plus 9, the number of the KILL signal, which fits: the process was killed from outside and did not exit by itself. A probe failure would not be reported as `OOMKilled`, and an eviction removes the whole Pod instead of restarting a container. The fix is a higher memory limit or an application that uses less.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-qos',
    3,
    'Check every container: are CPU and memory both set, and is each request equal to its limit?',
    [
      {
        key: 'best-effort',
        difficulty: 1,
        question: 'Which QoS class does Kubernetes assign to this Pod?',
        code: yaml(`apiVersion: v1
kind: Pod
metadata:
  name: scratchpad
spec:
  containers:
    - name: shell
      image: busybox:1.37
      command: ["sleep", "3600"]`),
        correct: '`BestEffort`, because no container sets a CPU or memory request or limit',
        wrong: [
          '`Guaranteed`, because the Pod may use everything the node has',
          '`Burstable`, because that is the class of a Pod that sets nothing',
          'None, because a QoS class is only assigned when `resources` is present',
        ],
        why: 'Every Pod gets one of three QoS classes. A Pod in which no container has any CPU or memory request or limit is `BestEffort`: it may use whatever is free, and it is the first candidate for eviction when the node runs short. `Burstable` needs at least one request or limit somewhere, and `Guaranteed` needs requests equal to limits for both resources in every container.',
      },
      {
        key: 'limits-only',
        difficulty: 4,
        question:
          'The namespace has no LimitRange. Which QoS class does the Pod with this single container get?',
        code: yaml(`containers:
  - name: ledger
    image: registry.example.com/finance/ledger:6.3
    resources:
      limits:
        cpu: 500m
        memory: 512Mi`),
        correct: '`Guaranteed`: the missing requests are set to the limits, so they are equal',
        wrong: [
          '`Burstable`: limits without requests leave the requests at zero',
          '`BestEffort`: without requests the scheduler reserves nothing',
          '`Burstable`: `Guaranteed` requires requests to be written in the manifest',
        ],
        why: 'When a container specifies a limit but no request, and nothing at admission supplies a default, Kubernetes copies the limit into the request. The container then has requests equal to limits for CPU and for memory, which is the definition of `Guaranteed`. The requests are not zero: the scheduler reserves 500m and 512Mi for this Pod.',
      },
      {
        key: 'mixed-containers',
        question: 'Which QoS class does a Pod with these two containers get?',
        code: yaml(`spec:
  containers:
    - name: api
      image: registry.example.com/shop/api:3.2
      resources:
        requests:
          cpu: 500m
          memory: 256Mi
        limits:
          cpu: 500m
          memory: 256Mi
    - name: log-forwarder
      image: registry.example.com/platform/log-forwarder:1.1`),
        correct:
          '`Burstable`: one container sets requests, but not every container has equal requests and limits',
        wrong: [
          '`Guaranteed`: the main container has requests equal to its limits',
          '`BestEffort`: one container sets no requests or limits at all',
          '`Guaranteed` for `api` and `BestEffort` for `log-forwarder`',
        ],
        why: 'The QoS class belongs to the Pod, not to a container. `Guaranteed` requires every container to have CPU and memory requests equal to their limits, and `log-forwarder` sets nothing, so the Pod is not `Guaranteed`. It is not `BestEffort` either, because at least one container has a request. That leaves `Burstable`. Giving the second container equal requests and limits would make the Pod `Guaranteed`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-eviction-order',
    3,
    'Under node pressure the kubelet first looks at which Pods use more than they requested.',
    [
      {
        key: 'memory-pressure',
        question:
          'A node runs short of memory and the kubelet must evict a Pod. The three Pods below have the same priority. Which one is evicted first?',
        code: plain(`Pod       QoS class    memory request   memory in use
cache     BestEffort   (none)           300Mi
search    Burstable    500Mi            350Mi
ledger    Guaranteed   400Mi            380Mi`),
        correct: '`cache`, because its usage exceeds its request, which is zero',
        wrong: [
          '`ledger`, because it uses the most memory of the three',
          '`search`, because it has the largest memory request',
          '`ledger`, because it is closest to its own limit',
        ],
        why: 'For eviction the kubelet first considers whether a Pod uses more of the scarce resource than it requested, then Pod priority, then how far usage is above the request. A `BestEffort` Pod requests nothing, so any usage exceeds its request, and it goes first. `search` and `ledger` both stay below their requests and are the last candidates. Absolute usage and the size of a request do not decide the order.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-limit-range',
    3,
    'A LimitRange acts when a Pod is admitted: it fills in what is missing, then checks the result against its bounds.',
    [
      {
        key: 'defaults-applied',
        question:
          'The LimitRange below exists in the namespace `team-blue`. A Pod whose single container has no `resources` section is created there. What is the result?',
        code: yaml(`apiVersion: v1
kind: LimitRange
metadata:
  name: container-defaults
  namespace: team-blue
spec:
  limits:
    - type: Container
      default:
        cpu: 500m
        memory: 256Mi
      defaultRequest:
        cpu: 100m
        memory: 128Mi
      max:
        cpu: "1"
        memory: 1Gi`),
        correct: 'The Pod is created with requests of 100m and 128Mi and limits of 500m and 256Mi',
        wrong: [
          'The Pod is created with requests and limits of 1 CPU and 1Gi, the maximum',
          'The Pod is created without requests or limits and stays `BestEffort`',
          'The Pod is rejected, because a LimitRange makes `resources` mandatory',
        ],
        why: 'At admission the LimitRange fills in missing values: `defaultRequest` becomes the request and `default` becomes the limit of each container that sets none. The result is then checked against `max`, which it satisfies. `max` is only an upper bound and is never used as a default. Because defaults exist, the Pod is not rejected, and it ends up `Burstable` instead of `BestEffort`.',
      },
      {
        key: 'above-max',
        difficulty: 4,
        question:
          'The same LimitRange (maximum of 1 CPU per container) is in force in `team-blue`. What happens when the Pod with this container is created there with `kubectl apply`?',
        code: yaml(`containers:
  - name: transcoder
    image: registry.example.com/media/transcoder:3.0
    resources:
      requests:
        cpu: "1"
      limits:
        cpu: "2"`),
        correct:
          'The API server rejects the request with a Forbidden error that names the violated maximum',
        wrong: [
          'The Pod is created and stays `Pending` until the LimitRange is raised',
          'The Pod is created, and its CPU limit is lowered to 1 without notice',
          'The Pod is created and runs, but is throttled at 1 CPU by the kubelet',
        ],
        why: 'A LimitRange is enforced by an admission controller: a Pod that violates `min` or `max` is refused when it is created, with HTTP status 403 Forbidden and a message naming the constraint. No Pod object exists afterwards, so nothing is `Pending`. The LimitRange never rewrites values that the manifest sets explicitly; it only supplies defaults for values that are missing.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-resources-scheduling-limit-range-existing',
    3,
    'Admission happens when an object is created. What does that mean for objects that already exist?',
    [
      {
        key: 'added-later',
        question:
          'The namespace `team-red` runs ten Pods that set no requests or limits. An administrator then creates the LimitRange below in it. Which statements are true?',
        code: yaml(`apiVersion: v1
kind: LimitRange
metadata:
  name: memory-defaults
  namespace: team-red
spec:
  limits:
    - type: Container
      default:
        memory: 512Mi
      defaultRequest:
        memory: 256Mi`),
        right: [
          'The ten running Pods continue unchanged, still without requests or limits',
          'A Pod created afterwards without memory settings gets a 256Mi request and a 512Mi limit',
        ],
        wrong: [
          'The ten running Pods are restarted so that the defaults can be applied to them',
          'The ten running Pods are evicted, because they now violate the LimitRange',
          'A Pod created afterwards in another namespace gets the same defaults',
        ],
        why: 'A LimitRange is checked only when a Pod is admitted. Pods that already exist are neither changed nor removed when a LimitRange is added or modified; they pick up the defaults only when they are recreated. New Pods in the namespace get the default request and limit for every container that sets none. A LimitRange is a namespaced object and affects its own namespace only.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-quota',
    3,
    'A ResourceQuota adds up what the Pods of a namespace declare. What can it add up for a Pod that declares nothing?',
    [
      {
        key: 'missing-requests',
        question:
          'The ResourceQuota below is the only policy object in the namespace `team-green`; there is no LimitRange. What happens when a Pod whose container has no `resources` section is created there?',
        code: yaml(`apiVersion: v1
kind: ResourceQuota
metadata:
  name: team-quota
  namespace: team-green
spec:
  hard:
    requests.cpu: "4"
    requests.memory: 8Gi
    limits.cpu: "8"
    limits.memory: 16Gi
    pods: "20"`),
        correct:
          'The Pod is rejected: under this quota every container must state its CPU and memory requests and limits',
        wrong: [
          'The Pod is created and counts as zero toward the CPU and memory quota',
          'The Pod is created with a quarter of the remaining quota as its requests',
          'The Pod is created and stays `Pending` until an administrator assigns it requests',
        ],
        why: 'When a quota constrains compute resources such as `requests.cpu` or `limits.memory`, every new Pod must declare those values, otherwise the quota system cannot account for it and the API server refuses the Pod with a Forbidden error. Nothing is filled in by the quota itself. A LimitRange with defaults in the same namespace is the usual companion: it supplies the missing values before the quota is checked.',
      },
      {
        key: 'exceeded',
        difficulty: 4,
        question:
          'A Pod with one container that requests 750m of CPU and 1Gi of memory, with limits of 1 CPU and 2Gi, is created in `team-green`. Given the quota usage below, what happens?',
        code: plain(`$ kubectl describe quota team-quota -n team-green
Name:            team-quota
Namespace:       team-green
Resource         Used   Hard
--------         ----   ----
limits.cpu       5      8
limits.memory    9Gi    16Gi
pods             11     20
requests.cpu     3500m  4
requests.memory  6Gi    8Gi`),
        correct:
          'It is rejected, because `requests.cpu` would rise to 4250m, above the hard value of 4',
        wrong: [
          'It is admitted, because the Pod count and both limits stay within the quota',
          'It is admitted and stays `Pending` until another Pod of the namespace is deleted',
          'It is rejected, because `limits.memory` would rise above the hard value',
        ],
        why: 'Every constrained resource must stay within its hard value. Adding 750m to the 3500m already requested gives 4250m, more than 4 CPUs, so the API server refuses the Pod with a message that names the exceeded quota. The other resources would fit: memory requests reach 7Gi of 8Gi, CPU limits 6 of 8, memory limits 11Gi of 16Gi, and the Pod count 12 of 20. A quota rejects at creation; it never leaves a Pod `Pending`.',
      },
      {
        key: 'deployment-short',
        difficulty: 5,
        question:
          'The Deployment `render` in `team-green` was scaled from 3 to 5 replicas ten minutes ago; each Pod requests 400m of CPU. Given the output below, what explains the missing replicas, and where is the evidence?',
        code: plain(`$ kubectl get deployment render -n team-green
NAME     READY   UP-TO-DATE   AVAILABLE   AGE
render   3/5     3            3           8d

$ kubectl get pods -n team-green -l app=render
NAME                      READY   STATUS    RESTARTS   AGE
render-7b6c9d5f4d-4hq8n   1/1     Running   0          8d
render-7b6c9d5f4d-j7xwz   1/1     Running   0          8d
render-7b6c9d5f4d-s9b2k   1/1     Running   0          8d

$ kubectl get quota team-quota -n team-green -o jsonpath='{.status.used.requests\\.cpu}'
3900m`),
        correct:
          'The quota refuses the new Pods at creation; the events of the ReplicaSet show the failed attempts',
        wrong: [
          'The scheduler finds no node with free CPU; the events of the two `Pending` Pods show it',
          'The kubelet evicted the new Pods for exceeding the quota; the events of the nodes show it',
          'The Deployment waits for the quota silently; no object records a reason until it frees up',
        ],
        why: 'With 3900m of 4 CPUs already requested, another 400m does not fit, so the API server rejects each Pod that the ReplicaSet tries to create. No Pod object comes into existence, which is why the list shows three Pods and none `Pending`: the scheduler and the kubelet are never involved. The ReplicaSet records each refused attempt as a warning event, visible with `kubectl describe replicaset`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-pending',
    3,
    'The message counts nodes by the reason each was ruled out. Compare the reasons with what the Pod asks for.',
    [
      {
        key: 'insufficient-memory',
        question:
          'The container of `analytics-0` requests 12Gi of memory. Each of the two worker nodes has 8Gi allocatable, and the control plane node has 4Gi. Given the event below (the exact wording varies between versions), which change lets the Pod be scheduled?',
        code: plain(`$ kubectl get pod analytics-0
NAME          READY   STATUS    RESTARTS   AGE
analytics-0   0/1     Pending   0          6m

$ kubectl describe pod analytics-0    # Events, abridged
  Warning  FailedScheduling  6m  default-scheduler  0/3 nodes are available:
    1 node(s) had untolerated taint {node-role.kubernetes.io/control-plane: },
    2 Insufficient memory.`),
        correct: 'Lower the memory request to an amount that a worker node still has unreserved',
        wrong: [
          'Add a toleration for the control plane taint to the Pod',
          'Raise the memory limit of the container above 12Gi',
          'Delete the Pod, because scheduling is attempted only once',
        ],
        why: 'The scheduler ruled out every node: one for a taint, two because the request does not fit. No worker can ever hold a 12Gi request with 8Gi allocatable, so the request must shrink (or a larger node must join). Tolerating the control plane taint does not help, since that node has only 4Gi. A limit plays no part in scheduling, and the scheduler keeps retrying a `Pending` Pod by itself.',
      },
      {
        key: 'usage-is-not-requests',
        difficulty: 4,
        question:
          'A new Pod that requests 500m of CPU stays `Pending` with the reason `Insufficient cpu` on both worker nodes. A colleague objects that the nodes are nearly idle. Given the output below, what explains the scheduling failure?',
        code: plain(`$ kubectl top nodes
NAME       CPU(cores)   CPU(%)   MEMORY(bytes)   MEMORY(%)
worker-1   310m         15%      2100Mi          27%
worker-2   280m         14%      1900Mi          25%

$ kubectl describe node worker-1    # abridged; worker-2 looks the same
Allocatable:
  cpu:     2
  memory:  7800Mi
Allocated resources:
  Resource  Requests     Limits
  --------  --------     ------
  cpu       1800m (90%)  3 (150%)
  memory    3Gi (39%)    5Gi (65%)`),
        correct:
          'The scheduler compares requests with allocatable capacity: 1800m of 2 CPUs are already requested',
        wrong: [
          'The CPU limits on the node add up to 150%, and the scheduler refuses overcommitted nodes',
          'The scheduler uses the figures of `kubectl top`, which lag several minutes behind',
          'The nodes are under CPU pressure, so the kubelet refuses to accept any new Pods',
        ],
        why: 'Scheduling is based on requests, not on measured usage. Pods on each worker have already requested 1800m of the 2 allocatable CPUs, leaving 200m, which is less than the 500m the new Pod asks for. That the running Pods use far less than they requested does not free the reservation. Limits may add up to more than the node has; that is permitted and does not block scheduling.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-resources-scheduling-pending-fixes',
    3,
    'Only two things decide whether a request fits: the size of the request, and the unreserved capacity of some node.',
    [
      {
        key: 'insufficient-cpu',
        question:
          'The Pod `indexer-0` requests 3 CPUs and stays `Pending`. The scheduler reports that both nodes of the cluster have insufficient CPU; each node has 4 allocatable CPUs, of which 2 are requested by other Pods. Which changes could each allow the Pod to be scheduled?',
        code: plain(`$ kubectl get pod indexer-0
NAME        READY   STATUS    RESTARTS   AGE
indexer-0   0/1     Pending   0          12m`),
        right: [
          'Lower the CPU request of the container to 2 CPUs or less',
          'Add a node that has at least 3 unreserved allocatable CPUs',
        ],
        wrong: [
          'Raise the CPU limit of the container from 3 to 4 CPUs',
          'Add a toleration with `operator: Exists` to the Pod',
          'Give the Pod a `nodeSelector` that names one of the two nodes',
        ],
        why: 'Each node has 2 CPUs left to reserve and the Pod asks for 3, so either the request must come down to what a node can offer, or a node with enough unreserved CPU must exist. A limit is not used for placement. Tolerations and node selectors only change which nodes are considered; they do not create capacity, and no taint is involved here.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-node-selector',
    3,
    'A `nodeSelector` is a hard requirement: every listed label must be present on the node with exactly that value.',
    [
      {
        key: 'no-matching-label',
        question:
          'A Pod with the `nodeSelector` below is created. No taints are involved, and every node has spare capacity. Given the node labels shown, what happens to the Pod?',
        code: plain(`# in the Pod spec
nodeSelector:
  disktype: ssd

$ kubectl get nodes -L disktype
NAME       STATUS   ROLES    AGE   VERSION   DISKTYPE
worker-1   Ready    <none>   60d   v1.37.0   hdd
worker-2   Ready    <none>   60d   v1.37.0
worker-3   Ready    <none>   60d   v1.37.0   hdd`),
        correct: 'It stays `Pending` until some node carries the label `disktype=ssd`',
        wrong: [
          'It is scheduled on `worker-2`, the node that has no `disktype` label',
          'It is scheduled on any node, because a `nodeSelector` is only a preference',
          'It is rejected by the API server, because no node matches the selector',
        ],
        why: '`nodeSelector` is a hard filter: only nodes that carry every listed label with the given value are feasible. No node has `disktype=ssd`, so the Pod is accepted by the API server but cannot be placed and remains `Pending`; the scheduler retries, so `kubectl label nodes worker-2 disktype=ssd` would let it start. A node without the label does not match, and a soft preference is expressed with preferred node affinity instead.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-node-affinity',
    4,
    'Expressions inside one term must all hold. The terms of the list are alternatives.',
    [
      {
        key: 'or-of-terms',
        question:
          'A Pod has the node affinity below. All four nodes have spare capacity and no taints. On which nodes can the Pod be scheduled?',
        code: yaml(`affinity:
  nodeAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      nodeSelectorTerms:
        - matchExpressions:
            - key: topology.kubernetes.io/zone
              operator: In
              values: ["zone-a"]
            - key: disktype
              operator: In
              values: ["ssd"]
        - matchExpressions:
            - key: node-pool
              operator: In
              values: ["batch"]
# node labels
# node-1: zone-a, disktype=hdd, node-pool=general
# node-2: zone-b, disktype=ssd, node-pool=general
# node-3: zone-b, disktype=hdd, node-pool=batch
# node-4: zone-a, disktype=ssd, node-pool=general`),
        correct: '`node-3` and `node-4`',
        wrong: [
          '`node-4` only',
          '`node-1`, `node-2` and `node-4`',
          'No node at all: the Pod stays `Pending`',
        ],
        why: 'The entries of `nodeSelectorTerms` are ORed, and the expressions within one term are ANDed. The first term needs zone-a and an SSD together, which only `node-4` satisfies. The second term needs the batch pool, which `node-3` satisfies. A node qualifies if it meets either term, so both are feasible. `node-1` and `node-2` each meet only half of the first term and not the second.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-resources-scheduling-affinity-semantics',
    4,
    'Read the two long field names word by word: one half says what happens at scheduling time, the other what happens afterwards.',
    [
      {
        key: 'required-and-preferred',
        question: 'Which statements about a Pod with this affinity are true?',
        code: yaml(`affinity:
  nodeAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      nodeSelectorTerms:
        - matchExpressions:
            - key: node-pool
              operator: In
              values: ["web"]
  podAntiAffinity:
    preferredDuringSchedulingIgnoredDuringExecution:
      - weight: 100
        podAffinityTerm:
          labelSelector:
            matchLabels:
              app: storefront
          topologyKey: kubernetes.io/hostname`),
        right: [
          'If the label `node-pool=web` is removed from its node after the Pod started, the Pod keeps running there',
          'If every `web` node already runs a Pod labeled `app: storefront`, the Pod is still scheduled on one of them',
        ],
        wrong: [
          'If no node has the label `node-pool=web`, the Pod is scheduled on another node after a timeout',
          'If the label `node-pool=web` is removed from its node after the Pod started, the Pod is evicted',
          'A weight of 100 turns the anti-affinity into a rule the scheduler may not break',
        ],
        why: 'A required rule must hold when the Pod is scheduled; without a matching node the Pod stays `Pending` for as long as it takes. `IgnoredDuringExecution` means a later label change does not affect a Pod that already runs. A preferred rule only influences scoring: the scheduler tries to honor it, and places the Pod anyway when it cannot. The weight, 1 to 100, ranks preferences against each other and never makes one mandatory.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-node-name',
    4,
    'Which component enforces `NoSchedule`, and does that component ever see this Pod?',
    [
      {
        key: 'bypasses-scheduler',
        question:
          'The node `worker-3` has the taint shown below and enough free resources. The Pod has no tolerations. What happens when the Pod is created?',
        code: plain(`$ kubectl describe node worker-3 | grep Taints
Taints:             maintenance=true:NoSchedule

# Pod spec
spec:
  nodeName: worker-3
  containers:
    - name: probe
      image: busybox:1.37
      command: ["sleep", "3600"]`),
        correct:
          'It runs on `worker-3`: with `nodeName` set, the scheduler and its taint check are bypassed',
        wrong: [
          'It stays `Pending`, because the scheduler finds an untolerated taint on `worker-3`',
          'It is scheduled on a different node, because `nodeName` is only a preference',
          'It is rejected by the API server, because `nodeName` conflicts with the taint',
        ],
        why: 'A Pod that already has `nodeName` is ignored by the scheduler; the kubelet on that node simply runs it. `NoSchedule` is enforced by the scheduler, so it has no effect on such a Pod. Only a `NoExecute` taint would make the kubelet eject it. This is why `nodeName` is meant for special cases: it skips every scheduling rule, including resource checks, node selectors and affinity.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-taints',
    2,
    'A taint repels Pods that do not tolerate it. Ask what the effect means for new Pods and for Pods that already run on the node.',
    [
      {
        key: 'no-schedule',
        question:
          'Several Pods without tolerations run on the node `gpu-1` when this command is executed. What is the effect?',
        code: plain(`$ kubectl taint nodes gpu-1 hardware=gpu:NoSchedule
node/gpu-1 tainted`),
        correct:
          'New Pods without a matching toleration are not scheduled on `gpu-1`; the running Pods stay',
        wrong: [
          'The running Pods without a matching toleration are evicted from `gpu-1` at once',
          'Only Pods that carry the label `hardware=gpu` may be scheduled on `gpu-1` from now on',
          'The node is marked `NotReady` until the taint is removed again',
        ],
        why: 'A taint with the effect `NoSchedule` stops the scheduler from placing new Pods on the node unless they tolerate the taint. Pods that already run there are left alone; evicting running Pods is what `NoExecute` does. A taint is matched by tolerations in the Pod spec, not by Pod labels, and it does not change the readiness of the node.',
      },
      {
        key: 'control-plane',
        question:
          'A Deployment with 6 replicas is created on a cluster built with kubeadm. None of its Pods lands on the node `cp-1`. Given the output below, why?',
        code: plain(`$ kubectl get nodes
NAME       STATUS   ROLES           AGE   VERSION
cp-1       Ready    control-plane   30d   v1.37.0
worker-1   Ready    <none>          30d   v1.37.0
worker-2   Ready    <none>          30d   v1.37.0

$ kubectl describe node cp-1 | grep Taints
Taints:             node-role.kubernetes.io/control-plane:NoSchedule`),
        correct:
          'The Pods have no toleration for the taint that kubeadm puts on control plane nodes',
        wrong: [
          'The role `control-plane` in the `ROLES` column forbids every workload on the node',
          'The kubelet on a control plane node only runs Pods of the namespace `kube-system`',
          'The Deployment controller spreads replicas across nodes with the role `<none>` only',
        ],
        why: 'kubeadm taints control plane nodes with `node-role.kubernetes.io/control-plane:NoSchedule`, so ordinary Pods, which do not tolerate it, are never scheduled there. The role shown by `kubectl get nodes` comes from a label and restricts nothing by itself. A Pod with a matching toleration can run on the node, whatever its namespace, and the Deployment controller does not choose nodes at all; the scheduler does.',
      },
      {
        key: 'matching-toleration',
        difficulty: 3,
        question:
          'The nodes of an analytics pool carry the taint below. Which toleration lets a Pod be scheduled on them?',
        code: plain(`$ kubectl describe node analytics-1 | grep Taints
Taints:             dedicated=analytics:NoSchedule`),
        correct: '`key: dedicated`, `operator: Equal`, `value: analytics`, `effect: NoSchedule`',
        wrong: [
          '`key: analytics`, `operator: Exists`, `effect: NoSchedule`',
          '`key: dedicated`, `operator: Equal`, `value: analytics`, `effect: NoExecute`',
          '`key: dedicated`, `operator: Equal`, `value: batch`, `effect: NoSchedule`',
        ],
        why: 'A toleration matches a taint when the key and the effect are the same and, with the operator `Equal`, the value is the same too. The key of this taint is `dedicated`, not `analytics`. A toleration for the effect `NoExecute` does not cover a `NoSchedule` taint, and the value `batch` differs from `analytics`. `operator: Exists` with the key `dedicated` and the effect `NoSchedule` would also match, without a value.',
      },
      {
        key: 'toleration-is-not-attraction',
        difficulty: 5,
        question:
          'Two nodes are reserved for analytics jobs: they carry the taint `dedicated=analytics:NoSchedule` and the label `pool=analytics`. The other six nodes have neither. The Pods of the Job below must run only on the reserved nodes, yet some of them start on the other nodes. Which change enforces the requirement?',
        code: yaml(`# Pod template of the Job
spec:
  tolerations:
    - key: dedicated
      operator: Equal
      value: analytics
      effect: NoSchedule
  containers:
    - name: crunch
      image: registry.example.com/analytics/crunch:4.1`),
        correct: 'Add `nodeSelector` with `pool: analytics` and keep the toleration',
        wrong: [
          'Change the toleration to `effect: NoExecute` and keep the rest',
          'Replace the toleration with `nodeSelector` and `pool: analytics`',
          'Add a second toleration with `operator: Exists` and no key',
        ],
        why: 'A toleration only permits a Pod to use a tainted node; it does not attract the Pod to it, so untainted nodes remain just as eligible. Restricting the Pods to the reserved nodes needs a node selector or required node affinity on their label, and the toleration must stay, or the taint would repel the Pods from the only nodes the selector allows and they would be `Pending`. More or different tolerations never narrow the choice of nodes.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-resources-scheduling-no-execute',
    4,
    '`NoExecute` also concerns Pods that already run. For each Pod, check whether it tolerates the taint, and for how long.',
    [
      {
        key: 'toleration-seconds',
        question:
          'Three Pods run on `worker-2` when the taint below is added. `cache-a` has no tolerations. `cache-b` and `cache-c` have the tolerations shown. Which statements are true five minutes later?',
        code: plain(`$ kubectl taint nodes worker-2 maintenance=planned:NoExecute

# cache-b
tolerations:
  - key: maintenance
    operator: Exists
    effect: NoExecute
    tolerationSeconds: 120

# cache-c
tolerations:
  - key: maintenance
    operator: Exists
    effect: NoExecute`),
        right: [
          '`cache-c` still runs on `worker-2`',
          '`cache-b` was evicted from `worker-2` about two minutes after the taint was added',
        ],
        wrong: [
          '`cache-a` still runs on `worker-2`, because it was there before the taint',
          '`cache-b` still runs on `worker-2`, because it tolerates the taint',
          '`cache-c` was evicted after the default of 300 seconds',
        ],
        why: 'A `NoExecute` taint evicts running Pods that do not tolerate it immediately, so `cache-a` is gone. A toleration with `tolerationSeconds` lets the Pod stay for that long after the taint appears and then it is evicted: `cache-b` leaves after 120 seconds. A toleration without `tolerationSeconds` tolerates the taint indefinitely, so `cache-c` remains. The 300-second default only applies to the tolerations Kubernetes adds for unreachable and not-ready nodes.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-resources-scheduling-toleration-matching',
    4,
    'A node is open to a Pod only if every one of its `NoSchedule` taints is tolerated by the Pod.',
    [
      {
        key: 'two-taints',
        question:
          'The node `gpu-2` has the two taints below and spare capacity. Which Pods can the scheduler place on it?',
        code: plain(`$ kubectl describe node gpu-2 | grep -A1 Taints
Taints:             dedicated=research:NoSchedule
                    hardware=gpu:NoSchedule

Pod trainer:  tolerations for dedicated=research:NoSchedule and hardware=gpu:NoSchedule
Pod notebook: toleration for dedicated=research:NoSchedule only
Pod agent:    one toleration with operator: Exists and no key and no effect
Pod web:      no tolerations
Pod probe:    toleration for hardware=gpu with effect NoExecute only`),
        right: ['`trainer`', '`agent`'],
        wrong: ['`notebook`', '`web`', '`probe`'],
        why: 'Taints work like a filter: those matched by a toleration are ignored, and any `NoSchedule` taint that remains keeps the Pod off the node. `trainer` tolerates both taints. `agent` has a toleration with `operator: Exists`, an empty key and an empty effect, which matches every taint. `notebook` leaves the `hardware` taint untolerated, `web` tolerates nothing, and the toleration of `probe` names a different effect, so it matches neither taint.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-pod-anti-affinity',
    4,
    'The rule is required, and the topology key makes each node its own domain. Count the domains a replica may use.',
    [
      {
        key: 'more-replicas-than-nodes',
        question:
          'The Deployment below is created on a cluster with two worker nodes and one control plane node that carries the usual `NoSchedule` taint. All nodes have spare capacity. What is the state of the three replicas?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: session-store
spec:
  replicas: 3
  selector:
    matchLabels:
      app: session-store
  template:
    metadata:
      labels:
        app: session-store
    spec:
      affinity:
        podAntiAffinity:
          requiredDuringSchedulingIgnoredDuringExecution:
            - labelSelector:
                matchLabels:
                  app: session-store
              topologyKey: kubernetes.io/hostname
      containers:
        - name: redis
          image: redis:8`),
        correct: 'Two run, one on each worker node, and the third stays `Pending`',
        wrong: [
          'Three run: two on one worker node and one on the other worker node',
          'Three run: one on each worker node and one on the control plane node',
          'None runs, because the Pods of a Deployment match their own selector',
        ],
        why: 'The required anti-affinity forbids placing a Pod on a node (the domain of `kubernetes.io/hostname`) that already runs a Pod labeled `app: session-store`. Two workers can take one replica each. The third replica has no allowed node left: both workers are occupied, and the control plane node is excluded by its taint. A required rule is never relaxed, so the Pod waits. With a preferred rule all three would run.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-resources-scheduling-topology-spread',
    4,
    'Skew is the count in the zone after placing the Pod minus the smallest count in any zone. Try each zone.',
    [
      {
        key: 'allowed-zones',
        question:
          'Four Pods labeled `app: search` already run: two in `zone-a`, one in `zone-b` and one in `zone-c`. Every zone has nodes with spare capacity. In which zones may the scheduler place a fifth Pod that has the constraint below?',
        code: yaml(`topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: DoNotSchedule
    labelSelector:
      matchLabels:
        app: search`),
        right: ['`zone-b`', '`zone-c`'],
        wrong: [
          '`zone-a`',
          'No zone: the Pod stays `Pending`',
          'A zone without any node labeled with the topology key',
        ],
        why: '`maxSkew: 1` allows the number of matching Pods in a zone to exceed the smallest number in any zone by at most one. Placing the Pod in `zone-b` or `zone-c` gives 2, 2, 1, a skew of 1, which is allowed. Placing it in `zone-a` gives 3, 1, 1, a skew of 2, which `DoNotSchedule` forbids. Nodes without the topology key label are not part of any domain and are skipped.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-topology-capacity',
    5,
    'Work out the skew for each zone first. Then ask whether the zone that passes can actually take the Pod.',
    [
      {
        key: 'only-zone-is-full',
        question:
          'Four Pods labeled `app: search` run: two in `zone-a` and two in `zone-b`. The nodes of `zone-c` are healthy and carry the zone label, but all their CPU is requested by other workloads; `zone-a` and `zone-b` have plenty of room. A fifth Pod with the constraint below stays `Pending`. Why, and which change lets it run without adding capacity?',
        code: yaml(`topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: DoNotSchedule
    labelSelector:
      matchLabels:
        app: search`),
        correct:
          'Only `zone-c` keeps the skew at 1 and it has no room; `whenUnsatisfiable: ScheduleAnyway` lets the Pod run elsewhere',
        wrong: [
          'Only `zone-c` keeps the skew at 1 and it has no room; `maxSkew: 2` lets the Pod run in `zone-a` or `zone-b`',
          'Zones without free capacity are not counted, so the skew is fine; the Pod needs a toleration for `zone-c`',
          'The constraint allows two Pods per zone at most; `maxSkew: 3` raises that to three per zone',
        ],
        why: '`zone-c` counts as a domain with zero matching Pods even though its nodes are full. A fifth Pod in `zone-a` or `zone-b` would make 3 against 0, a skew of 3, so only `zone-c` satisfies the constraint, and there the Pod does not fit. `ScheduleAnyway` turns the constraint into a preference, so the Pod is placed in another zone. `maxSkew: 2` is still exceeded by a skew of 3, and `maxSkew` is a difference between zones, not a cap per zone.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-priority',
    3,
    'When nothing fits, the scheduler may make room. Whose Pods can it remove, and which field switches that off?',
    [
      {
        key: 'preemption',
        question:
          'Every node of the cluster is full with Pods that have no `priorityClassName`. A Pod that uses the PriorityClass below and requests 1 CPU is created. What does the scheduler do?',
        code: yaml(`apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: business-critical
value: 100000
globalDefault: false
description: "Customer-facing services"
---
# in the Pod spec
priorityClassName: business-critical`),
        correct: 'It may evict lower-priority Pods from a node so that the new Pod fits there',
        wrong: [
          'It leaves the Pod `Pending` until running Pods finish by themselves',
          'It places the Pod on the least loaded node and exceeds the capacity of that node',
          'It lowers the CPU requests of the running Pods to make room for the new one',
        ],
        why: 'When no node can hold a pending Pod, the scheduler looks for a node where removing Pods of lower priority would make it fit; this is preemption. The existing Pods have priority zero, far below 100000, so some of them are evicted (with their graceful termination period) and the new Pod is then scheduled. The scheduler never overcommits requests and never edits the requests of other Pods.',
      },
      {
        key: 'never-preempt',
        difficulty: 4,
        question:
          'Every node of the cluster is full with Pods of priority zero. A Pod that uses the PriorityClass below is created. What happens to it?',
        code: yaml(`apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: batch-first-in-line
value: 50000
preemptionPolicy: Never
globalDefault: false`),
        correct:
          'It waits ahead of lower-priority pending Pods and is scheduled when capacity frees up, without evicting anything',
        wrong: [
          'It evicts Pods of priority zero at once, because its value is higher than theirs',
          'It is treated as priority zero, because `preemptionPolicy: Never` cancels the value',
          'It is rejected, because a PriorityClass with a value must be allowed to preempt',
        ],
        why: '`preemptionPolicy` defaults to `PreemptLowerPriority`. With `Never`, the Pod keeps its priority for ordering in the scheduling queue, so it is considered before pending Pods of lower priority, but it does not cause running Pods to be evicted. It stays `Pending` until enough resources are free. This suits work that should go first when there is room and must not disturb what already runs.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-hpa-math',
    3,
    'Desired replicas = current replicas times current value divided by target value, rounded up. Then apply the tolerance and the bounds.',
    [
      {
        key: 'scale-up',
        question:
          'The Deployment `checkout` runs 3 replicas, and their average CPU utilization has been 120% for several minutes. How many replicas does this HorizontalPodAutoscaler ask for?',
        code: yaml(HPA_CHECKOUT),
        correct: '6',
        wrong: ['4', '5', '10'],
        why: 'The autoscaler computes the current replicas times the ratio of the current metric to the target, rounded up: 3 times 120 divided by 60 is 6. The result lies between `minReplicas` 2 and `maxReplicas` 10, so it is used as it is. The controller does not add one replica at a time, and it only goes to the maximum when the formula says so.',
      },
      {
        key: 'within-tolerance',
        difficulty: 4,
        question:
          'The Deployment `checkout` runs 5 replicas at an average CPU utilization of 63%. The cluster uses the default autoscaler settings. How many replicas does this HorizontalPodAutoscaler ask for?',
        code: yaml(`${HPA_CHECKOUT}
# kubectl get hpa checkout shows 63% against the target of 60%`),
        correct: '5, because the ratio 1.05 is within the default tolerance of 10%',
        wrong: [
          '6, because 5 times 63 divided by 60 is 5.25, which is rounded up',
          '4, because the autoscaler removes a replica whenever it is near the target',
          '10, because any value above the target scales to `maxReplicas`',
        ],
        why: 'Before applying the formula, the controller checks how far the ratio of current to target is from 1.0. With 63% against 60% the ratio is 1.05, and by default no scaling happens while the ratio is within 0.1 of 1.0. This tolerance prevents constant small changes. Only beyond 66% would the formula be applied and rounded up.',
      },
      {
        key: 'scale-down-window',
        difficulty: 5,
        question:
          'The Deployment `checkout` runs 8 replicas. Traffic drops suddenly, and from then on the average CPU utilization stays at 20%. The HorizontalPodAutoscaler below has no `behavior` section and the cluster uses default settings. What happens?',
        code: yaml(`${HPA_CHECKOUT}
# 8 replicas, average utilization 20% and steady`),
        correct: 'It scales to 3 replicas, but only after about five minutes',
        wrong: [
          'It scales to 3 replicas at the next evaluation, within seconds',
          'It scales to 2 replicas, but only after about five minutes',
          'It scales to 2 replicas, the minimum, at the next evaluation',
        ],
        why: 'The formula gives 8 times 20 divided by 60, which is 2.67, and the result is rounded up to 3, which is above the minimum of 2. Scaling down is deliberately slow: by default the controller uses the highest recommendation of the last five minutes (the scale-down stabilization window), so the replica count stays at 8 until the lower value has held that long. Scaling up has no such window. Rounding down to 2 is the tempting mistake.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-resources-scheduling-hpa-requirements',
    3,
    'Utilization is a percentage of something, and the numbers have to come from somewhere.',
    [
      {
        key: 'bare-cluster',
        question:
          'The HorizontalPodAutoscaler below is created on a cluster that was just installed with kubeadm and has no add-ons. The containers of the Deployment `checkout` have no `resources` section. Which two things must be in place before the autoscaler can scale on this metric?',
        code: yaml(HPA_CHECKOUT),
        right: [
          'CPU requests on the containers of the Deployment `checkout`',
          'The metrics-server add-on, or another provider of the resource metrics API',
        ],
        wrong: [
          'CPU limits on the containers of the Deployment `checkout`',
          'A VerticalPodAutoscaler object for the Deployment `checkout`',
          'A PriorityClass for the Pods of the Deployment `checkout`',
          'At least as many nodes as the value of `maxReplicas`',
        ],
        why: 'Utilization is usage as a percentage of the CPU request, so without requests it is undefined and the autoscaler takes no action for the metric. The usage figures come from the resource metrics API, which a kubeadm cluster does not serve until metrics-server (or an equivalent) is installed. Limits are not part of the calculation, a VerticalPodAutoscaler is a different, separately installed autoscaler, and neither priorities nor a node count are prerequisites.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-autoscale-command',
    2,
    'The command creates an object. Which kind, and what do the three numbers become in it?',
    [
      {
        key: 'kubectl-autoscale',
        question: 'What does this command do to the Deployment `storefront`?',
        code: plain(`$ kubectl autoscale deployment storefront --min=2 --max=8 --cpu=70%
horizontalpodautoscaler.autoscaling/storefront autoscaled`),
        correct:
          'It creates a HorizontalPodAutoscaler that keeps 2 to 8 replicas, aiming at 70% average CPU utilization',
        wrong: [
          'It sets the CPU limit of each container to 70% of a core and restarts 2 to 8 Pods',
          'It scales the Deployment to 8 replicas now and back to 2 when CPU use falls below 70%',
          'It creates a VerticalPodAutoscaler that raises CPU requests by up to 70%',
        ],
        why: '`kubectl autoscale` creates a HorizontalPodAutoscaler for the named workload. `--min` and `--max` bound the replica count, and `--cpu=70%` sets the target average CPU utilization, measured against the CPU requests of the Pods. It changes neither requests nor limits, and it does not jump to the maximum: the controller computes the replica count from the metric. Older kubectl versions spelled the option `--cpu-percent=70`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-vpa',
    3,
    'Compare the API group of this kind with the one of the HorizontalPodAutoscaler. Which of the two ships with Kubernetes?',
    [
      {
        key: 'not-built-in',
        question:
          'On a cluster without add-ons, `kubectl apply` refuses the manifest below with an error that says there are no matches for the kind `VerticalPodAutoscaler`. What is the reason?',
        code: yaml(`apiVersion: autoscaling.k8s.io/v1
kind: VerticalPodAutoscaler
metadata:
  name: ledger
spec:
  targetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: ledger
  updatePolicy:
    updateMode: "Off"`),
        correct:
          'The VerticalPodAutoscaler is an add-on: its custom resource definition and controllers must be installed first',
        wrong: [
          'The VerticalPodAutoscaler was removed from Kubernetes in favor of in-place Pod resize',
          'The manifest must use `apiVersion: autoscaling/v2`, like a HorizontalPodAutoscaler',
          'The Deployment `ledger` needs CPU and memory limits before a VerticalPodAutoscaler is accepted',
        ],
        why: 'Unlike the HorizontalPodAutoscaler, which is part of the core API (`autoscaling/v2`), the VerticalPodAutoscaler is defined by a custom resource definition in the group `autoscaling.k8s.io` and comes with its own components. Until they are installed, the API server does not know the kind. A VerticalPodAutoscaler adjusts the requests of Pods instead of their number; with `updateMode: "Off"` it only publishes recommendations.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-resources-scheduling-resize',
    4,
    'In current Kubernetes the CPU and memory of a running container can be changed through a dedicated subresource. What does the default resize policy say about restarts?',
    [
      {
        key: 'in-place',
        question:
          'The running Pod `render-0` has one container with a CPU request and limit of 500m and no `resizePolicy`. The node has spare CPU. What is the result of this command?',
        code: plain(`$ kubectl patch pod render-0 --subresource resize --patch \\
    '{"spec":{"containers":[{"name":"render","resources":{"requests":{"cpu":"800m"},"limits":{"cpu":"800m"}}}]}}'
pod/render-0 patched`),
        correct:
          'The container gets 800m of CPU while it keeps running; the Pod is not recreated and the restart count is unchanged',
        wrong: [
          'The container is restarted with 800m of CPU, because every resource change needs a restart',
          'The Pod is deleted and its controller creates a replacement with 800m of CPU',
          'The patch is stored but has no effect until the Pod is deleted and created again',
        ],
        why: 'In-place Pod resize lets the CPU and memory requests and limits of a running container be changed through the `resize` subresource of the Pod. The default `resizePolicy` for a resource is `NotRequired`, so the kubelet applies the new CPU values without restarting the container, and the Pod object stays the same. A container restarts on resize only when its `resizePolicy` says `RestartContainer` for that resource.',
      },
    ],
  ),
];

const observability: readonly QuestionSource[] = [
  ...scenarioFamily(
    'k8s-observability-probe-roles',
    1,
    'Each probe answers a different question: has it started, is it alive, can it take traffic? Match the failing check to its probe.',
    [
      {
        key: 'liveness-fails',
        question:
          'The container below has been serving traffic for an hour when its `/healthz` endpoint starts to fail on every request, while `/ready` keeps answering 200. What does the kubelet do?',
        code: yaml(`containers:
  - name: api
    image: registry.example.com/shop/api:3.2
    livenessProbe:
      httpGet:
        path: /healthz
        port: 8080
    readinessProbe:
      httpGet:
        path: /ready
        port: 8080`),
        correct:
          'It restarts the container after the liveness probe has failed several times in a row',
        wrong: [
          'It deletes the Pod, and the scheduler places a replacement on another node',
          'It keeps the container running and only removes the Pod from its Services',
          'It does nothing until the readiness probe starts to fail as well',
        ],
        why: 'A liveness probe decides whether a container must be restarted. Once it has failed `failureThreshold` times in a row (3 by default), the kubelet kills the container and starts it again in the same Pod, on the same node. Removing a Pod from Service endpoints without a restart is what a failing readiness probe does. The two probes are evaluated independently of each other.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-observability-probe-effects',
    2,
    'Readiness is about traffic, not about the life of the container. What changes for the Pod, and what does not?',
    [
      {
        key: 'readiness-fails',
        question: 'The Pod below belongs to a Service. Which statements describe its situation?',
        code: plain(`$ kubectl get pod cart-6c8d7f9b5d-x4lwn
NAME                    READY   STATUS    RESTARTS   AGE
cart-6c8d7f9b5d-x4lwn   0/1     Running   0          40m

$ kubectl describe pod cart-6c8d7f9b5d-x4lwn    # Events, abridged
  Warning  Unhealthy  7s (x52 over 9m)  kubelet  Readiness probe failed: HTTP probe failed with statuscode: 503`),
        right: [
          'The Service does not send traffic to this Pod while the probe keeps failing',
          'The container keeps running and is not restarted because of this probe',
        ],
        wrong: [
          'The kubelet restarts the container once the probe has failed often enough',
          'The Pod is deleted and replaced by its ReplicaSet after ten minutes',
          'The container has crashed, which is why `READY` shows `0/1`',
        ],
        why: 'A failing readiness probe marks the container as not ready: the Pod shows `0/1` and its address is taken out of the endpoints of matching Services, so it receives no traffic. Nothing is restarted or replaced; `STATUS` is still `Running` and `RESTARTS` is 0. The kubelet keeps probing, and the Pod receives traffic again as soon as the probe succeeds. Restarting is the job of a liveness probe.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-startup-probe',
    3,
    'A startup probe has a budget of `failureThreshold` times `periodSeconds`. The other probes wait until it has succeeded once.',
    [
      {
        key: 'budget',
        question:
          'How long may the application in this container take to start before the kubelet kills the container?',
        code: yaml(`containers:
  - name: reports
    image: registry.example.com/finance/reports:5.5
    startupProbe:
      httpGet:
        path: /healthz
        port: 8080
      periodSeconds: 10
      failureThreshold: 30
    livenessProbe:
      httpGet:
        path: /healthz
        port: 8080
      periodSeconds: 5
      failureThreshold: 2`),
        correct: 'About 300 seconds: 30 failed startup probes, 10 seconds apart',
        wrong: [
          'About 10 seconds: 2 failed liveness probes, 5 seconds apart',
          'About 30 seconds: one startup probe for each unit of the threshold',
          'About 310 seconds: the startup budget plus the liveness budget',
        ],
        why: 'While a startup probe is defined and has not yet succeeded, the liveness and readiness probes are not run at all. The startup probe may fail `failureThreshold` times, `periodSeconds` apart: 30 times 10 seconds gives roughly 300 seconds. If it still fails then, the container is killed and restarted. After the first success the startup probe stops and the liveness probe, with its tight budget of about 10 seconds, takes over.',
      },
      {
        key: 'slow-start-fix',
        difficulty: 4,
        question:
          'The application needs up to 90 seconds to start. With the probe below it is killed during every start and never becomes healthy. A deadlock after startup must still be noticed within about 15 seconds. Which change achieves both?',
        code: yaml(`livenessProbe:
  httpGet:
    path: /healthz
    port: 8080
  initialDelaySeconds: 10
  periodSeconds: 5
  failureThreshold: 3`),
        correct:
          'Add a `startupProbe` on `/healthz` with `periodSeconds: 5` and `failureThreshold: 20`, and keep the liveness probe',
        wrong: [
          'Raise `failureThreshold` of the liveness probe to 20 and keep everything else',
          'Replace the liveness probe with a `readinessProbe` that has the same settings',
          'Add a `startupProbe` on `/healthz` with `periodSeconds: 5` and `failureThreshold: 3`',
        ],
        why: 'A startup probe with 20 attempts 5 seconds apart gives the application about 100 seconds to start, and holds the liveness probe back until then. Afterwards the unchanged liveness probe detects a deadlock within 3 times 5 seconds. Raising the liveness threshold to 20 would also survive the start, but would then take 100 seconds to notice a deadlock. A readiness probe never restarts anything, and a startup budget of 15 seconds is as short as before.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-probe-timing',
    3,
    'Count consecutive failures: how many are needed, and how far apart are the attempts? Fields that are not written take their defaults.',
    [
      {
        key: 'explicit-values',
        question:
          'The application deadlocks immediately after a liveness probe succeeded and never answers again. Counting from that last success, about when does the kubelet decide to restart the container?',
        code: yaml(`livenessProbe:
  httpGet:
    path: /healthz
    port: 8080
  initialDelaySeconds: 15
  periodSeconds: 10
  timeoutSeconds: 1
  failureThreshold: 3`),
        correct: 'After about 30 seconds, when the third probe in a row has failed',
        wrong: [
          'After about 10 seconds, when the next probe fails',
          'After about 45 seconds, the initial delay plus three periods',
          'After about 3 seconds, three timeouts of one second each',
        ],
        why: 'The probe runs every 10 seconds, and the container is restarted only after `failureThreshold` consecutive failures. The probes 10, 20 and 30 seconds after the last success each time out after 1 second, so the decision falls at about 30 seconds. `initialDelaySeconds` only delays the first probe after the container starts and plays no part later. One failed probe alone never triggers a restart with a threshold of 3.',
      },
      {
        key: 'defaults',
        difficulty: 4,
        question:
          'Only the handler of this liveness probe is configured. The application stops answering right after a successful probe. Counting from that success, about when is the container restarted?',
        code: yaml(`livenessProbe:
  tcpSocket:
    port: 6379`),
        correct: 'After about 30 seconds: the defaults are a 10-second period and 3 failures',
        wrong: [
          'After about 1 second: the defaults are a 1-second period and 1 failure',
          'After about 10 seconds: the defaults are a 10-second period and 1 failure',
          'Never: a probe without `failureThreshold` only records events',
        ],
        why: 'Fields that are left out take their defaults: `periodSeconds` is 10, `failureThreshold` is 3, `timeoutSeconds` is 1, `successThreshold` is 1 and `initialDelaySeconds` is 0. So the probe is tried every 10 seconds and the third consecutive failure, about 30 seconds after the last success, triggers the restart. The 1-second default belongs to the timeout of a single attempt, not to the period.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-observability-probe-defaults',
    3,
    'This is a readiness probe with every optional field left out. Recall the defaults, and what this kind of probe can and cannot cause.',
    [
      {
        key: 'readiness-defaults',
        question: 'Which statements about this probe are true?',
        code: yaml(`readinessProbe:
  httpGet:
    path: /ready
    port: 8080`),
        right: [
          'The kubelet sends the request about every 10 seconds',
          'After 3 consecutive failures the container is marked as not ready',
        ],
        wrong: [
          'After 3 consecutive failures the container is restarted',
          'The kubelet waits up to 30 seconds for each response',
          'The first request is sent 10 seconds after the container started',
          'A response with status 404 counts as a success, because the server answered',
        ],
        why: 'The defaults are `periodSeconds: 10`, `failureThreshold: 3`, `timeoutSeconds: 1` and `initialDelaySeconds: 0`: the probe starts right away, repeats every 10 seconds and gives each attempt 1 second. Three failures in a row make the container not ready; a readiness probe never restarts it. An HTTP probe succeeds for status codes from 200 to 399, so a 404 is a failure.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-observability-probe-handlers',
    3,
    'Each handler has its own definition of success: a status code range, an open port, an exit code.',
    [
      {
        key: 'success-criteria',
        question:
          'A Pod has three containers with the probes below. Which probe results count as a success?',
        code: yaml(`# container web
livenessProbe:
  httpGet:
    path: /healthz
    port: 8080
# container cache
livenessProbe:
  tcpSocket:
    port: 6379
# container worker
livenessProbe:
  exec:
    command: ["cat", "/tmp/alive"]`),
        right: [
          '`web` answers the request with the status 302 and a redirect',
          '`worker`: the command exits with code 0',
        ],
        wrong: [
          '`web` answers the request with the status 404',
          '`cache`: the connection to port 6379 is refused',
          '`worker`: the command prints a message and exits with code 1',
        ],
        why: 'An `httpGet` probe succeeds when the status code is at least 200 and below 400, so 302 passes and 404 fails. A `tcpSocket` probe succeeds when the port accepts a connection; a refused connection is a failure. An `exec` probe succeeds only when the command exits with code 0, whatever it prints. A fourth handler, `grpc`, calls the standard gRPC health checking service of the application.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-probe-fields',
    3,
    'One of these fields is only meaningful for readiness; for the other two kinds of probe it has a fixed value.',
    [
      {
        key: 'success-threshold',
        question:
          'The API server rejects a Pod that contains the probe below as invalid. Which field is the reason?',
        code: yaml(`livenessProbe:
  httpGet:
    path: /healthz
    port: 8080
  initialDelaySeconds: 5
  periodSeconds: 20
  timeoutSeconds: 3
  successThreshold: 2
  failureThreshold: 5`),
        correct: '`successThreshold`, which must be 1 for liveness and startup probes',
        wrong: [
          '`timeoutSeconds`, which may not be larger than 1 second',
          '`periodSeconds`, which may not be larger than 10 seconds',
          '`initialDelaySeconds`, which may not be smaller than the period',
        ],
        why: '`successThreshold` is the number of consecutive successes needed to count as successful again after a failure. Values above 1 are only allowed for readiness probes, where they make a flapping container prove itself before it gets traffic again; for liveness and startup probes the field must be 1. The other values are legal: the timeout, the period and the initial delay only have a minimum.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-probe-design',
    5,
    'Ask what a restart would repair. A probe should only trigger the action that helps with the failure it detects.',
    [
      {
        key: 'liveness-on-dependency',
        question:
          'All 12 replicas of `orders` use the probe below; `/healthz` answers 500 whenever the shared database cannot be reached. During a two-minute database outage every replica was restarted several times, and the service took ten more minutes to recover after the database was back. Which change prevents this while still keeping traffic away from replicas that cannot reach the database?',
        code: yaml(`livenessProbe:
  httpGet:
    path: /healthz     # checks the process and the database connection
    port: 8080
  periodSeconds: 5
  failureThreshold: 3`),
        correct:
          'Check the database in a `readinessProbe`, and let the liveness probe test only the process itself',
        wrong: [
          'Raise `failureThreshold` of the liveness probe to 30 and keep the database check in it',
          'Add a `startupProbe` on `/healthz` so that restarted replicas get more time to start',
          'Remove the liveness probe and rely on the process exiting when the database is gone',
        ],
        why: 'Restarting a container cannot repair a database that is down; it only adds restart back-off and cold starts on top of the outage, for all replicas at once. A dependency belongs in the readiness probe: replicas without a database connection drop out of the Service and return as soon as it is back, without a restart. A liveness probe should fail only when the process itself is stuck. A higher threshold merely delays the same restarts, and the other two options stop protecting traffic.',
      },
      {
        key: 'two-budgets',
        question:
          'A service needs up to 150 seconds to load its data before it can answer. Once it is up, a hang must lead to a restart within about 30 seconds. Which probe configuration on the `/healthz` endpoint meets both requirements?',
        code: plain(`Requirement 1: starting may take up to 150 seconds; the container must not be killed during that time.
Requirement 2: after a successful start, a hung process is restarted within about 30 seconds.`),
        correct:
          'A `startupProbe` with `periodSeconds: 5` and `failureThreshold: 30`, plus a `livenessProbe` with `periodSeconds: 10` and `failureThreshold: 3`',
        wrong: [
          'A `livenessProbe` alone with `periodSeconds: 10` and `failureThreshold: 15`, and no other probe',
          'A `startupProbe` with `periodSeconds: 10` and `failureThreshold: 3`, plus a `livenessProbe` with the same values',
          'A `readinessProbe` with `periodSeconds: 10` and `failureThreshold: 15`, plus a `startupProbe` with the same values',
        ],
        why: 'The startup probe allows 30 attempts 5 seconds apart, 150 seconds, during which the liveness probe does not run. After the first success the liveness probe restarts a hung process after 3 failures 10 seconds apart. A liveness probe with 15 failures tolerates the slow start but needs 150 seconds to notice a hang. A startup budget of 30 seconds kills the container while it loads, and a readiness probe never restarts anything.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-logs-basics',
    1,
    'Kubernetes does not look inside the application. Which two streams of a container does the runtime capture?',
    [
      {
        key: 'log-source',
        question: 'Where do the lines printed by this command come from?',
        code: plain(`$ kubectl logs invoice-api-7d4b8c6f59-qm2zt
2026-12-21T09:14:02Z listening on :8080
2026-12-21T09:14:07Z connected to database
2026-12-21T09:15:31Z GET /invoices/1042 200`),
        correct: 'From what the container wrote to its standard output and standard error',
        wrong: [
          'From the file `/var/log/app.log` inside the file system of the container',
          'From the events that the kubelet recorded about the Pod',
          'From the audit log that the API server keeps for the namespace',
        ],
        why: 'The container runtime captures the standard output and standard error streams of each container, the kubelet keeps them in log files on the node, and `kubectl logs` reads them back through the API. Files that an application writes inside its own file system are not part of this. Events describe what Kubernetes did with the Pod and are shown by `kubectl describe` and `kubectl events`, not by `kubectl logs`.',
      },
      {
        key: 'pick-container',
        difficulty: 2,
        question:
          'The Pod `checkout-0` has the containers `app` and `proxy`. Which command prints the last 50 log lines of `proxy` and then keeps printing new lines as they arrive?',
        code: plain(`$ kubectl get pod checkout-0 -o jsonpath='{.spec.containers[*].name}'
app proxy`),
        correct: '`kubectl logs checkout-0 -c proxy --tail=50 -f`',
        wrong: [
          '`kubectl logs checkout-0/proxy --last=50 --watch`',
          '`kubectl logs proxy --pod=checkout-0 --tail=50`',
          '`kubectl logs checkout-0 --previous --since=50`',
        ],
        why: '`-c` (`--container`) selects the container, `--tail=50` limits the output to the most recent 50 lines, and `-f` (`--follow`) streams new lines. `kubectl logs` takes the Pod name as its argument, not a container name, and has no `--last`, `--watch` or `--pod` options. `--previous` shows the earlier instance of a restarted container, and `--since` expects a duration such as `10m`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-logs-previous',
    3,
    'The container that is running now is a new instance. Which instance wrote the lines that explain the crash?',
    [
      {
        key: 'after-crash',
        question:
          'The container of `importer-0` was restarted a minute ago. `kubectl logs importer-0` shows only a few startup lines and no error. Which command shows what the container printed before it died?',
        code: plain(`$ kubectl get pod importer-0
NAME         READY   STATUS    RESTARTS      AGE
importer-0   1/1     Running   1 (58s ago)   3h`),
        correct: '`kubectl logs importer-0 --previous`',
        wrong: [
          '`kubectl logs importer-0 --since=3h`',
          '`kubectl logs importer-0 --all-containers`',
          '`kubectl logs importer-0 --timestamps`',
        ],
        why: 'After a restart, `kubectl logs` shows the current instance of the container. `--previous` (or `-p`) returns the log of the instance that ran before it, which contains the last lines before the crash. `--since` filters by time within the current instance, `--all-containers` adds the other containers of the Pod, and `--timestamps` only prefixes each line with its time.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-observability-logs-selection',
    3,
    'Work out which Pods, which containers and which part of each log every flag selects.',
    [
      {
        key: 'flags',
        question: 'Which statements about this command are true?',
        code: plain(`$ kubectl logs -l app=checkout --all-containers --since=15m --prefix`),
        right: [
          'It reads the logs of every Pod that carries the label `app=checkout`',
          'It leaves out log lines that are older than 15 minutes',
        ],
        wrong: [
          'It reads only the first container of each Pod it selects',
          'It keeps streaming new lines until it is interrupted',
          'It shows the logs of containers that crashed before their last restart',
          'It needs the metrics-server add-on to find the Pods',
        ],
        why: '`-l` selects Pods by label, `--all-containers` includes every container of each selected Pod, `--since=15m` returns only lines newer than 15 minutes, and `--prefix` marks each line with its Pod and container. Streaming needs `-f`, and logs of an earlier container instance need `--previous`. Logs come from the kubelet through the API server; metrics-server is only needed for `kubectl top`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-logs-file',
    4,
    'Compare where the application writes with where `kubectl logs` reads.',
    [
      {
        key: 'writes-to-file',
        question:
          'The container below runs and serves requests, yet `kubectl logs billing-0` prints nothing. Which change makes its log lines available to `kubectl logs`?',
        code: yaml(`containers:
  - name: billing
    image: registry.example.com/finance/billing:8.0
    args: ["--log-file=/var/log/billing/app.log"]`),
        correct: 'Configure the application to write its log to standard output instead of a file',
        wrong: [
          'Mount an `emptyDir` volume at `/var/log/billing` in the container',
          'Add `--all-containers` to the `kubectl logs` command',
          'Add a readiness probe so that the kubelet starts collecting the log',
        ],
        why: '`kubectl logs` returns only what a container writes to standard output and standard error. A file inside the container, on a volume or not, is invisible to it. The application should log to standard output (many accept `/dev/stdout` as the file), or a sidecar container can stream the file to its own standard output. Flags of `kubectl logs` and probes do not change what is captured.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-crash-loop',
    2,
    'The status names a waiting period between restarts, not a cause. The cause is in the last state and in the log of the previous instance.',
    [
      {
        key: 'meaning',
        question: 'What does the status of this Pod mean?',
        code: plain(`$ kubectl get pod notifier-5b9f7c8d6-r8vkc
NAME                       READY   STATUS             RESTARTS        AGE
notifier-5b9f7c8d6-r8vkc   0/1     CrashLoopBackOff   7 (2m14s ago)   15m`),
        correct:
          'The container keeps starting and exiting, and the kubelet waits a growing delay before each restart',
        wrong: [
          'The image cannot be pulled, and the kubelet waits a growing delay before each attempt',
          'The Pod cannot be scheduled, and the scheduler retries seven times before giving up',
          'The container is being stopped, and the kubelet waits for its grace period to end',
        ],
        why: '`CrashLoopBackOff` says that a container was started, terminated, and is now waiting to be restarted. The kubelet restarts it with an exponential back-off (10 seconds, 20 seconds, 40 seconds and so on, capped at five minutes), and resets the delay once the container has run for ten minutes without problems. An image that cannot be pulled shows `ImagePullBackOff`, and an unschedulable Pod shows `Pending`.',
      },
      {
        key: 'next-step',
        difficulty: 3,
        question:
          'The Pod `notifier-5b9f7c8d6-r8vkc` is in `CrashLoopBackOff`. Given this excerpt of `kubectl describe pod`, which command is the most direct next step to find the cause?',
        code: plain(`Containers:
  notifier:
    State:          Waiting
      Reason:       CrashLoopBackOff
    Last State:     Terminated
      Reason:       Error
      Exit Code:    1
    Restart Count:  7`),
        correct: '`kubectl logs notifier-5b9f7c8d6-r8vkc --previous`',
        wrong: [
          '`kubectl exec -it notifier-5b9f7c8d6-r8vkc -- sh`',
          '`kubectl top pod notifier-5b9f7c8d6-r8vkc`',
          '`kubectl port-forward notifier-5b9f7c8d6-r8vkc 8080`',
        ],
        why: 'Exit code 1 with the reason `Error` means the application itself ended with a failure, so its own output is the best evidence, and `--previous` shows the log of the instance that just terminated. `kubectl exec` and `kubectl port-forward` need a running container, and this one is waiting between restarts. `kubectl top` shows current CPU and memory use, which says nothing about an application error.',
      },
      {
        key: 'exit-zero',
        difficulty: 4,
        question:
          'The Pod of a Deployment is in `CrashLoopBackOff`, but its log shows no error. Given the excerpts below, what is the cause?',
        code: plain(`# kubectl describe pod, abridged
    Last State:     Terminated
      Reason:       Completed
      Exit Code:    0
    Restart Count:  9

# Pod template of the Deployment
containers:
  - name: migrate
    image: registry.example.com/shop/migrate:3.2
    command: ["sh", "-c", "./run-migrations.sh && echo done"]`),
        correct:
          'The command finishes successfully, and with the restart policy `Always` the kubelet starts it again each time',
        wrong: [
          'The container is killed for exceeding its memory limit before it can log an error',
          'The liveness probe fails, because the script does not listen on any port',
          'The image is pulled again on every start, which the kubelet counts as a restart',
        ],
        why: 'Exit code 0 with the reason `Completed` means the main process ended normally. Pods of a Deployment always have the restart policy `Always`, so a container that exits, even successfully, is restarted, and repeated exits lead to `CrashLoopBackOff`. A Deployment is for processes that keep running; a task that runs to completion belongs in a Job or an init container. An out-of-memory kill would show `OOMKilled` and exit code 137.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-image-pull',
    2,
    'No container has started yet, so there is no log. Read what the kubelet reports about the image.',
    [
      {
        key: 'typo-in-tag',
        question: 'What is the cause of the status of this Pod?',
        code: plain(`$ kubectl get pod docs-site-76c5d8f4b9-hn2pj
NAME                         READY   STATUS             RESTARTS   AGE
docs-site-76c5d8f4b9-hn2pj   0/1     ImagePullBackOff   0          4m

$ kubectl describe pod docs-site-76c5d8f4b9-hn2pj    # Events, abridged
  Normal   Pulling  3m (x4 over 4m)  kubelet  Pulling image "nginx:1.29-alpnie"
  Warning  Failed   3m (x4 over 4m)  kubelet  Failed to pull image "nginx:1.29-alpnie": ... not found
  Warning  Failed   3m (x4 over 4m)  kubelet  Error: ErrImagePull
  Normal   BackOff  9s (x15 over 4m) kubelet  Back-off pulling image "nginx:1.29-alpnie"`),
        correct: 'The image tag does not exist in the registry: `alpnie` is a misspelling',
        wrong: [
          'The container starts and crashes at once, so the kubelet backs off',
          'The node has no free memory left for the layers of the image',
          'The readiness probe of the container fails while the image loads',
        ],
        why: '`ErrImagePull` reports a failed pull, and `ImagePullBackOff` is the waiting state between further attempts, with a delay that grows up to five minutes. The event names the image and says it was not found, which points at the reference: the tag is misspelled. No container has started, so nothing can crash and no probe runs; `RESTARTS` is 0. Correcting the image in the workload fixes it.',
      },
      {
        key: 'where-to-look',
        difficulty: 3,
        question: 'A Pod has been in the state below for two minutes. Which command shows why?',
        code: plain(`$ kubectl get pod ledger-export-0
NAME              READY   STATUS         RESTARTS   AGE
ledger-export-0   0/1     ErrImagePull   0          2m

$ kubectl logs ledger-export-0
# fails: the container is waiting to start, so there is no log yet`),
        correct:
          '`kubectl describe pod ledger-export-0`, whose Events section reports the pull failure',
        wrong: [
          '`kubectl logs ledger-export-0 --previous`, which shows the log of the failed pull',
          '`kubectl exec ledger-export-0 -- cat /var/log/pull.log`, which reads the pull log',
          '`kubectl top pod ledger-export-0`, which shows how far the download has come',
        ],
        why: 'Until an image is pulled there is no container, hence no log (current or previous) and nothing to `exec` into. What happened is recorded by the kubelet as events on the Pod, which `kubectl describe pod` lists at the bottom and `kubectl events --for pod/ledger-export-0` shows as well. They name the image and the error from the registry. `kubectl top` reports CPU and memory use of running containers.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-config-error',
    3,
    'The image is fine and the Pod has a node. What else must the kubelet assemble before it can create the container?',
    [
      {
        key: 'missing-secret',
        question: 'What must be done before the container of this Pod can start?',
        code: plain(`$ kubectl get pod gateway-58d6c7b9f4-zt5wq
NAME                       READY   STATUS                       RESTARTS   AGE
gateway-58d6c7b9f4-zt5wq   0/1     CreateContainerConfigError   0          90s

$ kubectl describe pod gateway-58d6c7b9f4-zt5wq    # Events, abridged
  Normal   Pulled  8s (x8 over 88s)  kubelet  Container image "registry.example.com/web/gateway:7" already present on machine
  Warning  Failed  8s (x8 over 88s)  kubelet  Error: secret "gateway-api-keys" not found`),
        correct: 'Create the Secret `gateway-api-keys` in the namespace of the Pod',
        wrong: [
          'Push the image `gateway:7` to the registry again',
          'Add `gateway-api-keys` to `imagePullSecrets` of the Pod',
          'Raise the memory limit of the `gateway` container',
        ],
        why: '`CreateContainerConfigError` means the kubelet could not build the configuration of the container; the event says a Secret that the Pod spec refers to (for an environment variable) does not exist. The image is not the problem: the event before it shows that it is present. Once the Secret exists, a later attempt of the kubelet succeeds without any change to the Pod. Pull secrets and memory limits are unrelated to this error.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-observability-triage',
    4,
    'A log exists only if a container has run at least once. Decide for each status whether one ever did.',
    [
      {
        key: 'which-have-logs',
        question:
          'For which of these Pods can `kubectl logs` (with or without `--previous`) show output of the application?',
        code: plain(`$ kubectl get pods
NAME          READY   STATUS                       RESTARTS       AGE
api-0         0/1     CrashLoopBackOff             5 (40s ago)    6m
batch-0       0/1     Pending                      0              6m
cache-0       0/1     ImagePullBackOff             0              6m
mailer-0      0/1     CreateContainerConfigError   0              6m
web-0         0/1     Running                      0              6m`),
        right: ['`api-0`', '`web-0`'],
        wrong: ['`batch-0`', '`cache-0`', '`mailer-0`'],
        why: 'The container of `api-0` has run and exited five times, so `--previous` shows its last output, and `web-0` runs (it is merely not ready), so it has a current log. `batch-0` has not been scheduled, the image of `cache-0` was never pulled, and the container of `mailer-0` could not be created; none of them has started a process. For those three the reason is in the events of the Pod.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-events',
    2,
    'Events are records that Kubernetes components write about an object. Which command lists them for one Pod?',
    [
      {
        key: 'pending-reason',
        question:
          'The Pod `search-0` has been `Pending` for ten minutes. Which part of the output of `kubectl describe pod search-0` explains why it is not running?',
        code: plain(`$ kubectl get pod search-0
NAME       READY   STATUS    RESTARTS   AGE
search-0   0/1     Pending   0          10m`),
        correct: 'The Events section at the end, where the scheduler reports why no node fits',
        wrong: [
          'The Containers section, where the last exit code of the container is shown',
          'The Labels line, where the reason for the phase is stored as a label',
          'The Volumes section, where the log of the container is attached',
        ],
        why: 'A `Pending` Pod has not been placed on a node, and the scheduler records the reason as a `FailedScheduling` event on the Pod. `kubectl describe` prints the events of the object at the end of its output. No container has run, so there is no exit code and no log, and labels are set by users, not by the scheduler.',
      },
      {
        key: 'events-command',
        difficulty: 3,
        question: 'What does this command list when it is run against a cluster?',
        code: plain(`$ kubectl events --for pod/cart-6c8d7f9b5d-x4lwn --types=Warning`),
        correct: 'The events of type `Warning` that concern that one Pod, in the current namespace',
        wrong: [
          'The lines of the container log of that Pod that contain a warning',
          'Every warning event of the cluster, starting with those of that Pod',
          'The alerts that the metrics-server raised for that Pod',
        ],
        why: '`kubectl events` lists Event objects. `--for` restricts them to events about the named object, and `--types=Warning` keeps warnings and leaves out `Normal` events such as `Pulled` or `Started`. Without `--all-namespaces` only the current namespace is read. Events are written by components such as the scheduler and the kubelet; they are not log lines of the application, and metrics-server raises no alerts.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-top',
    2,
    'Usage figures are not part of the core API. Which component has to serve them?',
    [
      {
        key: 'metrics-missing',
        question:
          'On a cluster that was just created with kubeadm, `kubectl top pods` fails with an error saying that the Metrics API is not available. What is missing?',
        code: plain(`$ kubectl top pods
# fails: the Metrics API is not available`),
        correct:
          'The metrics-server add-on, which collects usage from the kubelets and serves the Metrics API',
        wrong: [
          'Resource requests on the Pods, without which usage cannot be measured',
          'A HorizontalPodAutoscaler, which switches on metrics collection for a workload',
          'The `--containers` flag, which `kubectl top pods` requires',
        ],
        why: '`kubectl top` reads current CPU and memory use from the resource Metrics API (`metrics.k8s.io`). That API is not built into the API server; it is provided by metrics-server, an add-on that must be deployed separately and that gathers the figures from the kubelet of each node. Usage is measured whether or not Pods declare requests, and a HorizontalPodAutoscaler consumes the same API instead of providing it.',
      },
      {
        key: 'near-limit',
        difficulty: 4,
        question:
          'The container `report` has a memory limit of 256Mi and has been restarted repeatedly. Given the output below, what is the most likely explanation?',
        code: plain(`$ kubectl top pod reporting-0 --containers
POD           NAME     CPU(cores)   MEMORY(bytes)
reporting-0   report   35m          249Mi
reporting-0   proxy    4m           18Mi

$ kubectl get pod reporting-0 -o jsonpath='{.status.containerStatuses[?(@.name=="report")].lastState.terminated.reason}'
OOMKilled`),
        correct:
          'The container repeatedly grows past its memory limit and is killed; it needs a higher limit or less memory use',
        wrong: [
          'The container is throttled at 35m of CPU, and the kubelet restarts throttled containers',
          'The node is short of memory, and the kubelet evicts the Pod to another node each time',
          'The `proxy` container takes memory away from `report` inside the shared limit of the Pod',
        ],
        why: 'Memory use of 249Mi against a limit of 256Mi, together with a last termination reason of `OOMKilled`, shows a container that keeps hitting its own memory limit. The remedy is a higher limit or a fix for the memory growth. CPU throttling never restarts a container. An eviction would remove the Pod rather than restart one container, and limits here are set per container, so `proxy` does not eat into the limit of `report`.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-observability-exit-codes',
    3,
    'The reason and the exit code together say who ended the process: the process itself, or something outside it.',
    [
      {
        key: 'three-terminations',
        question:
          'The last terminations of three containers, taken from `kubectl describe pod`, are summarized below. Which statements are true?',
        code: plain(`container   Last State   Reason      Exit Code
fetch       Terminated   Completed   0
parse       Terminated   Error       1
index       Terminated   OOMKilled   137`),
        right: [
          '`index` was killed because it used more memory than its limit',
          '`fetch` ended by itself without reporting an error',
        ],
        wrong: [
          '`parse` was killed by the kernel with the KILL signal',
          '`fetch` was restarted because its liveness probe failed',
          '`index` ended by itself after an error in the application',
        ],
        why: 'Exit code 0 with `Completed` is a process that finished normally. Exit code 1 with `Error` is a failure that the application reported itself; its log explains it. Exit code 137 is 128 plus 9, the KILL signal, and the reason `OOMKilled` says the kernel sent it because the container exceeded its memory limit. A container killed after a failed liveness probe would not show `Completed` with code 0.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-observability-top-nodes',
    3,
    'Ask what is being measured, at which moment, and by which component.',
    [
      {
        key: 'reading',
        question: 'Which statements about this output are true?',
        code: plain(`$ kubectl top nodes
NAME       CPU(cores)   CPU(%)   MEMORY(bytes)   MEMORY(%)
worker-1   1450m        72%      5200Mi          66%
worker-2   240m         12%      2100Mi          27%`),
        right: [
          'The figures are the current measured use of each node, not the requests of its Pods',
          'The command only works when the Metrics API is served, usually by metrics-server',
        ],
        wrong: [
          'The `CPU(%)` column shows how much of each node is reserved by Pod requests',
          'The figures are averages over the last hour of each node',
          'The scheduler will refuse new Pods on `worker-1` because it is above 70%',
        ],
        why: '`kubectl top nodes` reports recent measured CPU and memory use, as an amount and as a percentage of the allocatable capacity of the node. It reads the Metrics API, which metrics-server provides. Reservations are a different figure, shown under Allocated resources by `kubectl describe node`, and they, not usage, are what the scheduler works with. The command keeps no history.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-exec',
    1,
    'Everything after the double dash is the command that runs inside the container.',
    [
      {
        key: 'interactive-shell',
        question: 'What does this command do when the Pod `ledger-0` is running?',
        code: plain(`$ kubectl exec -it ledger-0 -c ledger -- sh`),
        correct:
          'It starts an interactive shell inside the running container `ledger` of the Pod `ledger-0`',
        wrong: [
          'It creates a new Pod from the image of `ledger-0` and opens a shell in it',
          'It restarts the container `ledger` with `sh` as its new command',
          'It opens a shell on the node that runs the Pod `ledger-0`',
        ],
        why: '`kubectl exec` runs an additional process inside an existing, running container. `-c` names the container, `-i` and `-t` attach standard input and a terminal, and what follows `--` is the command, here `sh`. Nothing is created or restarted, and the shell sees the file system and network of that container, not of the node. It works only if the image contains the program being run.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-debug',
    3,
    'Decide what you need: tools next to a live process, a changed copy of a Pod that cannot stay up, or a view of the node itself.',
    [
      {
        key: 'ephemeral-container',
        question:
          'The image of the running Pod `router-0` contains only the application binary, so the first command fails. What does the second command do?',
        code: plain(`$ kubectl exec -it router-0 -- sh
# fails: the image contains no shell

$ kubectl debug -it router-0 --image=busybox:1.37 --target=router`),
        correct:
          'It adds a temporary `busybox` container to the running Pod, which can see the processes of the container `router`',
        wrong: [
          'It replaces the image of the container `router` with `busybox` and restarts it',
          'It creates a copy of the Pod named `router` in which every container runs `busybox`',
          'It starts a `busybox` Pod on the same node that has the disk of the node mounted',
        ],
        why: '`kubectl debug` with a Pod name and `--image` adds an ephemeral container to the existing Pod, without restarting anything. It shares the network of the Pod, and `--target` places it in the process namespace of the named container, so tools such as `ps` see the application. Copying a Pod needs `--copy-to`, and node debugging uses `node/<name>` as the target.',
      },
      {
        key: 'copy-with-shell',
        difficulty: 4,
        question:
          'The container `app` of the Pod `importer-0` exits two seconds after every start, so neither `kubectl exec` nor an ephemeral container gets a chance to inspect its file system while it runs. Which command gives a shell in an environment with the same image, volumes and configuration?',
        code: plain(`$ kubectl get pod importer-0
NAME         READY   STATUS             RESTARTS      AGE
importer-0   0/1     CrashLoopBackOff   12 (3m ago)   45m`),
        correct: '`kubectl debug importer-0 -it --copy-to=importer-debug --container=app -- sh`',
        wrong: [
          '`kubectl exec -it importer-0 -c app --previous -- sh`',
          '`kubectl logs importer-0 -c app --previous --follow`',
          '`kubectl debug node/importer-0 -it --image=busybox:1.37`',
        ],
        why: '`--copy-to` creates a copy of the Pod, and naming an existing container with `--container` followed by a command replaces the command of that container in the copy. The copy therefore starts `sh` instead of the crashing program, with the same image and mounts, and stays up for inspection. `kubectl exec` has no `--previous` and needs a running container, logs give no shell, and `node/` expects a node name.',
      },
      {
        key: 'node',
        question: 'What does this command create on the cluster, and what can it see?',
        code: plain(`$ kubectl debug node/worker-2 -it --image=busybox:1.37`),
        correct:
          'A Pod on `worker-2` in the host network, PID and IPC namespaces, with the file system of the node mounted at `/host`',
        wrong: [
          'An ephemeral container inside the kubelet of `worker-2`, with the kubelet log on standard output',
          'An SSH session to `worker-2`, opened with the credentials of the kubeconfig file',
          'A copy of every Pod of `worker-2`, each with a `busybox` container added to it',
        ],
        why: 'With `node/<name>` as the target, `kubectl debug` creates a new Pod on that node. Its container runs in the host network, PID and IPC namespaces, and the root file system of the node is mounted at `/host`, so files and processes of the node can be examined without SSH access. The kubelet is not a Pod and gets no ephemeral containers, and nothing on the node is copied. The Pod should be deleted afterwards.',
      },
      {
        key: 'choose-technique',
        difficulty: 5,
        question:
          'The Pod `ledger-0` runs in production and holds an in-memory state that is lost on any restart. Its image has no shell. An engineer must look at the open network connections of the live application process. Which approach fits?',
        code: plain(`$ kubectl get pod ledger-0
NAME       READY   STATUS    RESTARTS   AGE
ledger-0   1/1     Running   0          23d

$ kubectl exec -it ledger-0 -- sh
# fails: the image contains no shell`),
        correct:
          '`kubectl debug -it ledger-0 --image=busybox:1.37 --target=ledger`, which adds an ephemeral container to the running Pod',
        wrong: [
          '`kubectl debug ledger-0 -it --copy-to=ledger-debug --image=busybox:1.37`, which adds the tools to a copy of the Pod',
          '`kubectl edit pod ledger-0` to add a `busybox` container to `spec.containers` of the running Pod',
          '`kubectl set image pod/ledger-0 ledger=busybox:1.37`, which swaps in an image that has a shell',
        ],
        why: 'An ephemeral container joins the running Pod without restarting it, shares its network and, with `--target`, sees the processes of the application container, so the live process can be examined. A copy made with `--copy-to` is a different Pod with a fresh process and none of the state or connections in question. Regular containers cannot be added to an existing Pod, and changing the image restarts the container and destroys the state.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-observability-ephemeral-containers',
    4,
    'An ephemeral container is a guest in a Pod that already exists. Which guarantees of a regular container does it lack?',
    [
      {
        key: 'properties',
        question:
          'The command below succeeded. Which statements about the container it added are true?',
        code: plain(`$ kubectl debug -it cart-0 --image=busybox:1.37 --target=cart
# an interactive session starts in a new container of the Pod cart-0`),
        right: [
          'It was added without restarting the Pod or its other containers',
          'It is never restarted automatically when its process exits',
        ],
        wrong: [
          'It can be removed from the Pod again with `kubectl edit pod cart-0`',
          'It may define a liveness probe and container ports of its own',
          'It is also added to the other Pods of the same StatefulSet',
        ],
        why: 'Ephemeral containers are added to a running Pod through a dedicated subresource, without any restart. They are meant for inspection only: they are never restarted, may not have ports or probes, and cannot set resources. Once added, an ephemeral container cannot be changed or removed; it disappears when the Pod is deleted. The change affects this one Pod, not the template of its controller.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-port-forward',
    2,
    'The first number is a port on the machine where `kubectl` runs; the second is a port in the Pod.',
    [
      {
        key: 'local-to-pod',
        question:
          'The application in the Pod `admin-ui-0` listens on port 3000 and has no Service. While the command below runs, which address reaches it from the machine on which the command was started?',
        code: plain(`$ kubectl port-forward pod/admin-ui-0 8080:3000`),
        correct: '`http://localhost:8080`',
        wrong: ['`http://localhost:3000`', '`http://admin-ui-0:8080`', '`http://admin-ui-0:3000`'],
        why: 'The form is `LOCAL_PORT:REMOTE_PORT`: `kubectl` listens on port 8080 of the local machine and forwards connections through the API server to port 3000 of the Pod. Nothing listens on local port 3000, and the Pod name is not a host name that the local machine can resolve. The forwarding exists only while the command runs.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-observability-port-forward-scope',
    3,
    'Think about who listens, on which address, and for how long.',
    [
      {
        key: 'what-it-is',
        question: 'Which statements about this command are true?',
        code: plain(`$ kubectl port-forward deployment/reports 9090:8080`),
        right: [
          'By default the local port 9090 only accepts connections from the same machine',
          'The forwarding goes to one Pod of the Deployment and ends when that Pod terminates',
        ],
        wrong: [
          'It creates a Service of type NodePort that stays after the command ends',
          'It opens port 9090 on every node of the cluster',
          'It balances the connections across all Pods of the Deployment',
        ],
        why: '`kubectl port-forward` is a debugging aid, not a way to expose an application. It listens on `localhost` unless `--address` says otherwise, picks one Pod when given a Deployment or Service, and tunnels to that Pod through the API server. The session ends when the command is stopped or the Pod terminates. No Service or other object is created, and no port is opened on the nodes.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-api-removed',
    3,
    'The kind still exists. Look at the group and version in front of it, and ask the cluster which version it serves.',
    [
      {
        key: 'no-matches',
        question:
          'A manifest that worked years ago is applied to a current cluster and fails as shown. What is the cause?',
        code: plain(`$ head -2 nightly-report.yaml
apiVersion: batch/v1beta1
kind: CronJob

$ kubectl apply -f nightly-report.yaml
error: resource mapping not found for name: "nightly-report" namespace: "" from "nightly-report.yaml": no matches for kind "CronJob" in version "batch/v1beta1"
ensure CRDs are installed first`),
        correct:
          'The API version `batch/v1beta1` is no longer served; a CronJob must now be written with `batch/v1`',
        wrong: [
          'CronJob became a custom resource whose definition has to be installed first',
          'The manifest has no `namespace`, which a CronJob requires',
          'The user lacks the RBAC permission to create CronJobs in the namespace',
        ],
        why: 'The error says the cluster knows no kind `CronJob` in the version `batch/v1beta1`. That beta version was deprecated and then removed; CronJob is served as `batch/v1`. Changing `apiVersion` (and any fields that differ between the versions) fixes it. The hint about CRDs is generic text for every unknown kind. A missing namespace falls back to the default one, and a permission problem produces a Forbidden error instead.',
      },
      {
        key: 'find-served-version',
        difficulty: 2,
        question: 'Which `apiVersion` should a new CronJob manifest for this cluster use?',
        code: plain(`$ kubectl api-resources --api-group=batch
NAME       SHORTNAMES   APIVERSION   NAMESPACED   KIND
cronjobs   cj           batch/v1     true         CronJob
jobs                    batch/v1     true         Job`),
        correct: '`batch/v1`',
        wrong: ['`batch/v1beta1`', '`v1`', '`cj/v1`'],
        why: '`kubectl api-resources` lists the resource types the API server serves, and the `APIVERSION` column gives the group and version to write in a manifest: `batch/v1` for CronJob. Plain `v1` is the core group, which holds Pods and Services but not CronJobs. `cj` is only a short name for use on the command line. `kubectl api-versions` and `kubectl explain cronjob` are two more ways to find the served version.',
      },
      {
        key: 'convert-plugin',
        difficulty: 4,
        question:
          'A team has 60 old manifests to migrate and tries the command that the migration guide mentions. What does the failure below mean?',
        code: plain(`$ kubectl convert -f ./legacy/ingress.yaml --output-version networking.k8s.io/v1
error: unknown command "convert" for "kubectl"`),
        correct:
          '`convert` is not built into kubectl: it is a separate plugin, `kubectl-convert`, that must be installed',
        wrong: [
          '`convert` only runs on the control plane node, next to the API server',
          '`convert` was replaced by `kubectl apply --convert`, which rewrites manifests on the fly',
          '`convert` is unavailable because the cluster no longer serves the old version',
        ],
        why: '`kubectl convert` rewrites a manifest from one API version to another, but it was taken out of kubectl itself and is distributed as the plugin `kubectl-convert`. After installing the plugin binary on the workstation, the command works; it runs locally and needs no particular cluster state. Its output should be reviewed, since defaults may differ between versions. There is no `--convert` option of `kubectl apply`.',
      },
    ],
  ),
  ...scenarioFamily(
    'k8s-observability-deprecation-policy',
    4,
    'Deprecated means still working, with an announced end. What does the warning say about when, and what does the policy promise for stable versions?',
    [
      {
        key: 'warning',
        question:
          'An administrator of a cluster that runs Kubernetes v1.30 sees the output below. What does it mean for the planned upgrade to v1.32?',
        code: plain(`$ kubectl apply -f tenant-reads.yaml
Warning: flowcontrol.apiserver.k8s.io/v1beta3 FlowSchema is deprecated in v1.29+, unavailable in v1.32+; use flowcontrol.apiserver.k8s.io/v1 FlowSchema
flowschema.flowcontrol.apiserver.k8s.io/tenant-reads created`),
        correct:
          'The manifest works today, but must be changed to `flowcontrol.apiserver.k8s.io/v1` before v1.32, where the beta version is not served',
        wrong: [
          'The object was not created; a deprecated version is refused as soon as the warning appears',
          'Nothing needs to change; the API server keeps converting deprecated versions in every later release',
          'The object will be deleted from the cluster during the upgrade to v1.32',
        ],
        why: 'A deprecation warning accompanies a request that still succeeded: the object was created. The warning also announces the release in which the version stops being served; from then on, a manifest or client that names the beta version fails. Objects already stored stay accessible through the newer version, so nothing is deleted, but manifests, charts and clients must be migrated before the upgrade.',
      },
      {
        key: 'ga-versus-beta',
        difficulty: 5,
        question:
          'A platform team reviews the API versions in its repository against the Kubernetes deprecation policy. Which statement about the list below is correct?',
        code: plain(`manifest               apiVersion                 stability
deployment.yaml        apps/v1                    GA (stable)
autoscaler.yaml        autoscaling/v2             GA (stable)
experiment.yaml        example.k8s.io/v1beta2     beta (illustrative group)`),
        correct:
          'The GA versions may be marked deprecated but are not removed within Kubernetes 1.x; the beta version can stop being served some releases after it is deprecated',
        wrong: [
          'All three are safe indefinitely: once a version is served by default, it is never removed',
          'The GA versions can be removed nine months after a deprecation notice; the beta version at any time without notice',
          'The beta version is protected for as long as objects of it exist in the cluster; the GA versions are protected for one year',
        ],
        why: 'The deprecation policy ties lifetime to stability. A GA API version may be deprecated, but must not be removed within a major version of Kubernetes. A beta version is deprecated no later than 9 months or 3 minor releases after its introduction, and stops being served 9 months or 3 minor releases after the deprecation, whichever is longer in each case. Existing objects do not extend that; they are served through the newer version instead.',
      },
    ],
  ),
  ...selectFamily(
    'k8s-observability-api-migration',
    4,
    'The server no longer knows the version the file names. Which actions change the file, and which only change how it is sent?',
    [
      {
        key: 'fixes',
        question:
          'Applying `budget.yaml` fails as shown. Which actions lead to a manifest that the cluster accepts?',
        code: plain(`$ kubectl apply -f budget.yaml
error: resource mapping not found for name: "web-budget" namespace: "shop" from "budget.yaml": no matches for kind "PodDisruptionBudget" in version "policy/v1beta1"
ensure CRDs are installed first

$ kubectl api-resources --api-group=policy
NAME                   SHORTNAMES   APIVERSION   NAMESPACED   KIND
poddisruptionbudgets   pdb          policy/v1    true         PodDisruptionBudget`),
        right: [
          'Edit the file to use `apiVersion: policy/v1` and check its fields with `kubectl explain poddisruptionbudget`',
          'Install the `kubectl-convert` plugin and convert the file with `--output-version policy/v1`',
        ],
        wrong: [
          'Apply the file with `--validate=false` so that the version is not checked',
          'Apply the file with `--force` so that the API server accepts the old version',
          'Install a CustomResourceDefinition for PodDisruptionBudget, as the last line suggests',
        ],
        why: 'The cluster serves PodDisruptionBudget only as `policy/v1`, so the manifest must name that version; this can be done by hand, checking the schema with `kubectl explain`, or with the `kubectl-convert` plugin. Client flags such as `--validate=false` or `--force` cannot make the server serve a version it has removed. PodDisruptionBudget is a built-in kind, so no CRD is involved; the last line of the error is a generic hint.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const configQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'k8s-configuration': configuration,
  'k8s-resources-scheduling': resources,
  'k8s-observability': observability,
};
