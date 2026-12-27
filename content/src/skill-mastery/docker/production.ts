import type { QuestionSource } from '@pracstack/content-model';
import { json, plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Docker and containers, "Security and operations": container security
 * (least privilege, secrets, dangerous flags and mounts, patched images) and
 * troubleshooting (status, exit codes, logs, inspect, health checks, restart
 * loops, memory kills, signals and the common run errors). Nothing is run:
 * every question reads a command, a file fragment or output shown as text.
 * Names, addresses and tokens are invented.
 */

const security: readonly QuestionSource[] = [
  // ------------------------------------------------------------ Shared kernel
  ...scenarioFamily(
    'dkr-security-kernel',
    1,
    'Ask which kernel answers the system calls of a process in a container.',
    [
      {
        key: 'same-kernel',
        question:
          'An engineer compares the kernel release on a Linux host and inside a container on that host. What does the result say about how well the container is isolated?',
        code: plain(`$ uname -r
6.8.0-51-generic
$ docker run --rm alpine:3.21 uname -r
6.8.0-51-generic`),
        correct:
          'The container uses the host kernel, so a kernel flaw can be reached from inside it; a virtual machine would run a kernel of its own',
        wrong: [
          'The image ships a copy of the host kernel, so the container is isolated as strongly as a virtual machine with the same kernel',
          'The container has no kernel access at all, so `uname` falls back to a value that the Docker daemon stores in the image',
          'The container was started with `--privileged`, because an unprivileged container always reports a different kernel release',
        ],
        why: 'A container is a group of host processes separated by namespaces and control groups. Every system call they make is answered by the one host kernel, which is why the release matches. An image contains no kernel, and the result is the same with or without `--privileged`. A virtual machine boots its own kernel on virtual hardware, which is the stronger boundary.',
      },
    ],
  ),

  // ----------------------------------------------------------- Non-root users
  ...scenarioFamily(
    'dkr-security-nonroot',
    2,
    'Find the last `USER` before the instruction, or the `--user` flag; without either, the default applies.',
    [
      {
        key: 'default-user',
        difficulty: 1,
        question:
          'An image is built from this Dockerfile and started with `docker run --rm ticket-api id -u`. Which user id is printed, and why?',
        code: plain(`FROM python:3.13-slim
WORKDIR /srv/app
COPY . .
RUN pip install --no-cache-dir -r requirements.txt
CMD ["python", "main.py"]`),
        correct: '`0`: no `USER` instruction is present, so the process runs as root',
        wrong: [
          '`1000`: Docker creates an unprivileged user for every new container',
          'The id of the host user who typed the command, which Docker passes in',
          '`65534`: a container without a `USER` instruction runs as `nobody`',
        ],
        why: 'A container process runs as root (uid 0) unless the image sets `USER` or the run command passes `--user`. Docker neither invents an unprivileged account nor copies the identity of the person running the client. Running as root is a default to change, because a compromised process then starts with the most powerful account in the container.',
      },
      {
        key: 'user-instruction',
        question: 'What does the `USER` line change in the image built from this Dockerfile?',
        code: plain(`FROM node:22-alpine
WORKDIR /srv/app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
RUN addgroup -S web && adduser -S -G web -u 10001 web
USER 10001
CMD ["node", "server.js"]`),
        correct:
          'Later build instructions and the default container process run as uid 10001 instead of root',
        wrong: [
          'Every instruction in the file, including the earlier `RUN npm ci`, is run again as uid 10001',
          'The files copied earlier change owner to uid 10001, while the process still runs as root',
          'Only `docker exec` sessions run as uid 10001; the process started by `CMD` keeps root',
        ],
        why: '`USER` applies from the line where it stands: to the `RUN` instructions after it during the build, and to `ENTRYPOINT` and `CMD` when a container starts. It does not go back to earlier instructions and it does not change file ownership, which is what `COPY --chown` or `chown` is for. Placing it near the end lets the root-only steps run first.',
      },
      {
        key: 'run-time-user',
        difficulty: 3,
        question:
          'A vendor image has no `USER` instruction and cannot be rebuilt. Its application needs no root rights and only writes to the mounted volume, which uid 10001 owns. Which command starts it without root?',
        code: plain(`$ docker image inspect --format '{{json .Config.User}}' vendor/exporter:4.2
""`),
        correct: '`docker run -d --user 10001:10001 -v exports:/data vendor/exporter:4.2`',
        wrong: [
          '`docker run -d --cap-drop ALL -v exports:/data vendor/exporter:4.2`',
          '`docker run -d --read-only -v exports:/data vendor/exporter:4.2`',
          '`docker run -d -e USER=10001 -v exports:/data vendor/exporter:4.2`',
        ],
        why: '`--user` sets the uid and gid of the container process at run time and overrides whatever the image says, so no rebuild is needed. Dropping capabilities or making the root file system read-only limits what root can do, but the process is still uid 0. An environment variable named `USER` is only a value the program may read; it does not change who the process runs as.',
      },
      {
        key: 'root-on-bind-mount',
        difficulty: 4,
        question:
          'A container runs with the default user on a Docker Engine that has no user namespace remapping and is not rootless. Afterward the host shows the listing below. What does it demonstrate?',
        code: plain(`$ docker run --rm -v /srv/site:/work alpine:3.21 touch /work/made-in-container
$ ls -ln /srv/site
-rw-r--r-- 1 0 0 0 Dec 12 09:14 made-in-container`),
        correct:
          'Root in the container is uid 0 on the host too, so through a mount it acts on host files with root ownership',
        wrong: [
          'Docker rewrites the owner of every file in a bind mount to uid 0 when the container that used it exits',
          'The file belongs to a container-only root account that has no meaning on the host and only looks like uid 0',
          'The bind mount was made read-only for other users, which the kernel displays as owner 0 and group 0',
        ],
        why: 'Without user namespace remapping, user ids are not translated: uid 0 inside is uid 0 outside, and the file is owned by the real root. That is why root in a container matters: any host path it can reach, by a mount or after an escape, is touched with root rights. Docker does not rewrite ownership on exit, and a read-only mount would have refused the write.',
      },
    ],
  ),

  // --------------------------------------------- Rootless and userns remapping
  ...scenarioFamily(
    'dkr-security-userns',
    3,
    'Two things can be unprivileged on the host: the root user of a container, and the daemon itself. Check which one each feature changes.',
    [
      {
        key: 'remap',
        question:
          'This setting is added to `/etc/docker/daemon.json` and the daemon is restarted. What changes for containers started afterward?',
        code: json(`{
  "userns-remap": "default"
}`),
        correct:
          'Root inside a container maps to an unprivileged range of user ids on the host, while the daemon still runs as root',
        wrong: [
          'The daemon and all containers run under the account of the user who starts them, with no root process involved',
          'Every container process is forced to a non-zero user id inside the container, as if `USER` had been set',
          'Containers lose all Linux capabilities inside their namespaces, so root in a container cannot change file owners',
        ],
        why: 'User namespace remapping translates ids: the process is still uid 0 inside the container, but on the host it is an unprivileged id from a subordinate range, so an escape does not land as host root. The daemon itself keeps running as root; removing that is what rootless mode does. Inside its namespace, the container root keeps its usual capabilities.',
      },
      {
        key: 'rootless',
        difficulty: 4,
        question:
          'A build server is set up as shown, as the ordinary user `ci`, with no system-wide daemon. Compared with a root daemon that uses user namespace remapping, what is the additional protection?',
        code: plain(`$ dockerd-rootless-setuptool.sh install
$ export DOCKER_HOST=unix:///run/user/1001/docker.sock
$ docker info --format '{{.SecurityOptions}}'
(the list includes "name=rootless")`),
        correct:
          'The daemon itself runs without root, so a flaw in the daemon or runtime yields the rights of `ci`, not of host root',
        wrong: [
          'Containers get a kernel of their own, so a kernel flaw can no longer be reached from inside any of them',
          'Images are scanned for vulnerabilities at pull time, because an unprivileged daemon refuses unscanned layers',
          'Container processes may no longer be uid 0 inside the container, so every image must declare a `USER`',
        ],
        why: 'In rootless mode both the daemon and the containers run inside a user namespace owned by an unprivileged user. With remapping alone, the daemon is still a root process, and whoever controls it controls the host. Rootless mode does not change the shared kernel, does not scan anything, and a process can still be root inside its container: that root is simply `ci` on the host.',
      },
      {
        key: 'host-network-conflict',
        difficulty: 5,
        question:
          'A host uses the daemon setting shown. One monitoring container must share the host network namespace, and the first command is refused. The second command starts. What is the cause, and what does the workaround cost?',
        code: plain(`# /etc/docker/daemon.json
{ "userns-remap": "default" }

$ docker run -d --network host netwatch:3        # refused by the daemon
$ docker run -d --network host --userns=host netwatch:3   # starts`),
        correct:
          'Remapping cannot be combined with the host network namespace; `--userns=host` turns it off for this container, whose root is host uid 0 again',
        wrong: [
          'Remapped containers cannot publish ports; `--userns=host` restores port publishing and keeps the id mapping for this container in place',
          'The image was pulled before remapping was enabled; `--userns=host` re-downloads it into the remapped storage with the id mapping intact',
          'Host networking needs the `NET_ADMIN` capability; `--userns=host` adds that one capability and leaves the id mapping in place',
        ],
        why: 'A container in a remapped user namespace cannot share the host network or PID namespace, so the daemon refuses the combination. `--userns=host` is the per-container opt-out: the container starts, but its uid 0 is the real uid 0, so this one container has lost the protection and deserves the other restrictions all the more. Publishing ports and capabilities are unrelated to the refusal.',
      },
    ],
  ),

  // ------------------------------------------------------------- Capabilities
  ...scenarioFamily(
    'dkr-security-capabilities',
    3,
    'Root in a container holds a short default list of capabilities. Name the single privilege the failing operation needs.',
    [
      {
        key: 'net-admin',
        question:
          'A network test tool runs as root in a container and fails as shown. `NET_ADMIN` is not among the capabilities Docker grants by default. Which change lets it work with the smallest increase in privilege?',
        code: plain(`$ docker run --rm nettools:2 ip link set dev eth0 mtu 1400
RTNETLINK answers: Operation not permitted`),
        correct: 'Add `--cap-add NET_ADMIN` to the `docker run` command',
        wrong: [
          'Add `--privileged` to the `docker run` command',
          'Add `--user 0:0` to the `docker run` command',
          'Add `--security-opt seccomp=unconfined` to the command',
        ],
        why: 'Root in a container is root with a reduced capability set; changing a network interface needs `NET_ADMIN`, which is not in that set. Adding that one capability is the least privilege that works. `--privileged` also works, but grants every capability and all host devices. The process is already uid 0, and the system call filter is not what refused the change.',
      },
      {
        key: 'chown-after-drop-all',
        difficulty: 4,
        question:
          'A container is hardened with `--cap-drop ALL`. Its entrypoint, which starts as root, now stops at the line shown. The directory is owned by root, and nothing else in the entrypoint fails. Which change keeps the hardening and fixes the start?',
        code: plain(`$ docker run -d --cap-drop ALL -v spool:/var/spool/mailq mailq:1.8
$ docker logs --tail 1 $(docker ps -lq)
chown: /var/spool/mailq: Operation not permitted`),
        correct: 'Keep `--cap-drop ALL` and add `--cap-add CHOWN`',
        wrong: [
          'Keep `--cap-drop ALL` and add `--cap-add DAC_OVERRIDE`',
          'Replace `--cap-drop ALL` with `--privileged`',
          'Keep `--cap-drop ALL` and add `--user 10001`',
        ],
        why: 'Changing the owner of a file is the `CHOWN` capability, one of the defaults that `--cap-drop ALL` removed. Dropping everything and adding back exactly what is needed is the recommended pattern. `DAC_OVERRIDE` bypasses permission checks for reading and writing, not for changing owners. `--privileged` discards the hardening, and an unprivileged user cannot give files away either.',
      },
    ],
  ),

  // --------------------------------------------------------------- Privileged
  ...selectFamily(
    'dkr-security-privileged',
    2,
    'The flag removes restrictions; it does not add isolation or change resource settings.',
    [
      {
        key: 'what-it-grants',
        question: 'Which statements describe what `--privileged` does to this container?',
        code: plain(`$ docker run -d --privileged --name probe diag-tools:5`),
        right: [
          'It gives the container every Linux capability',
          'It gives the container access to all devices of the host',
        ],
        wrong: [
          'It maps root in the container to an unprivileged host user',
          'It mounts the root file system of the container read-only',
          'It publishes every port the image exposes on the host',
          'It removes the memory and CPU limits set by other flags',
        ],
        why: '`--privileged` hands the container all capabilities and all host devices, and also switches off the default seccomp and AppArmor or SELinux confinement. Such a container is close to a root process on the host and is not a sandbox. It does nothing for id mapping, the root file system, port publishing or resource limits, which have their own flags.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-security-devices',
    4,
    'Compare what the workload needs with what each flag hands over.',
    [
      {
        key: 'one-device',
        question:
          'A container reads a barcode scanner that the host shows as `/dev/ttyUSB0`. It needs that one device and nothing else from the host. A colleague proposes the command below. Which replacement meets the need with the least privilege?',
        code: plain(`$ docker run -d --privileged scanner-bridge:2.0`),
        correct: '`docker run -d --device /dev/ttyUSB0 scanner-bridge:2.0`',
        wrong: [
          '`docker run -d --cap-add ALL scanner-bridge:2.0`',
          '`docker run -d -v /dev:/dev --privileged scanner-bridge:2.0`',
          '`docker run -d --security-opt seccomp=unconfined scanner-bridge:2.0`',
        ],
        why: '`--device` adds a single host device to the container and leaves capabilities and security profiles as they are. `--privileged` would expose every device and every capability for the sake of one serial port. Adding all capabilities does not make the device node appear, mounting `/dev` with `--privileged` is broader still, and the system call filter is not what hides the device.',
      },
    ],
  ),

  // ------------------------------------------------------- no-new-privileges
  ...scenarioFamily(
    'dkr-security-no-new-privileges',
    3,
    'Think about how a process that is not root could become root without anyone granting it anything at start.',
    [
      {
        key: 'meaning',
        question: 'What does the `--security-opt` setting in this command prevent?',
        code: plain(
          `$ docker run -d --user 10001 --security-opt no-new-privileges=true report-web:3.4`,
        ),
        correct:
          'Processes in the container gaining more privileges than they started with, for example through a setuid program',
        wrong: [
          'An administrator adding capabilities to the container with `--cap-add` in the same `docker run` command',
          'Processes in the container writing to the root file system, which becomes read-only for all users',
          'Anyone opening a root shell in the container from the host with `docker exec --user 0`',
        ],
        why: 'The option tells the kernel that processes in the container may never gain privileges beyond those of their parent: a setuid-root binary such as `su` then runs with the rights of the caller. It does not restrict what the operator grants at start, it has nothing to do with file system writes (that is `--read-only`), and `docker exec` is an operator action from outside.',
      },
      {
        key: 'setuid-path',
        difficulty: 4,
        question:
          'An application runs as shown. A scan of the image finds an old setuid-root helper that the base image installed. If an attacker gains code execution in the application, which additional flag closes the path from uid 10001 to root inside the container?',
        code: plain(`$ docker run -d --name invoice-web --user 10001 --read-only --tmpfs /tmp invoice-web:7
$ docker exec invoice-web ls -l /usr/local/bin/netcfg
-rwsr-xr-x 1 root root 31576 Mar  3  2025 /usr/local/bin/netcfg`),
        correct: '`--security-opt no-new-privileges=true`',
        wrong: ['`--security-opt seccomp=unconfined`', '`--pids-limit 100`', '`--userns=host`'],
        why: 'The `s` in the mode marks a setuid program: whoever runs it becomes its owner, root. With `no-new-privileges` the kernel ignores that bit, so the helper runs as uid 10001. Removing the helper from the image is the other half of the fix. Disabling seccomp removes a protection, a process limit stops fork storms, and `--userns=host` turns off id remapping.',
      },
    ],
  ),

  // --------------------------------------------- seccomp, AppArmor and SELinux
  ...scenarioFamily(
    'dkr-security-profiles',
    2,
    'Each mechanism restricts something different: system calls, or what a program may access.',
    [
      {
        key: 'seccomp-unconfined',
        question:
          'A tutorial suggests this flag "to avoid permission problems". Which default protection does it switch off?',
        code: plain(`$ docker run -d --security-opt seccomp=unconfined trace-agent:1.2`),
        correct:
          'The system call filter: the default profile that blocks a set of risky system calls for the container',
        wrong: [
          'The capability allowlist: the container root would receive every Linux capability the kernel has',
          'The user namespace: root in the container would become the root user of the host machine',
          'The control group limits: the container could use all memory and CPU of the host machine',
        ],
        why: 'Seccomp is a kernel feature that filters system calls; Docker applies a default profile that allows the common calls and refuses a few dozen risky ones. `seccomp=unconfined` removes that filter. Capabilities, user namespaces and control groups are separate mechanisms with their own flags. AppArmor and SELinux, the other profiles Docker applies by default where the host supports them, restrict what a program may access.',
      },
    ],
  ),

  // ------------------------------------------------------ Read-only file system
  ...scenarioFamily(
    'dkr-security-readonly',
    3,
    'A read-only root file system still allows writes wherever something else is mounted. Choose the mount that fits the data.',
    [
      {
        key: 'tmpfs-for-scratch',
        question:
          'After `--read-only` was added, the service fails as shown. The scratch files are small, must not reach the disk, and may be lost when the container stops. Which change fixes it and keeps the root file system read-only?',
        code: plain(`$ docker run -d --read-only --name thumbs thumbnailer:2.6
$ docker logs --tail 1 thumbs
OSError: [Errno 30] Read-only file system: '/tmp/thumb-work'`),
        correct: 'Add `--tmpfs /tmp` to the `docker run` command',
        wrong: [
          'Add `--cap-add SYS_ADMIN` to the `docker run` command',
          'Add `--user 0:0` to the `docker run` command',
          'Add `-v /srv/thumbs:/tmp:ro` to the `docker run` command',
        ],
        why: 'A tmpfs mount is an in-memory file system: it gives the process a writable `/tmp` that never touches the disk and disappears with the container, while every other path stays read-only. A capability or the root user does not make a read-only file system writable, and a bind mount marked `ro` is read-only too, besides putting the files on the host disk.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-security-readonly-writable',
    3,
    'List the mounts in the command; everything else belongs to the image.',
    [
      {
        key: 'which-paths',
        question:
          'In a container started with this command, which paths can the application write to?',
        code: plain(
          `$ docker run -d --read-only --tmpfs /run -v queue-data:/var/lib/queue broker:4.1`,
        ),
        right: ['`/run`', '`/var/lib/queue`'],
        wrong: ['`/etc/broker`', '`/usr/local/bin`', '`/var/lib`', '`/opt/broker/plugins`'],
        why: '`--read-only` mounts the root file system of the container read-only, so nothing from the image can be changed: an attacker cannot replace binaries or configuration. Mounts are separate file systems and stay writable unless marked read-only: here the tmpfs at `/run` and the volume at `/var/lib/queue`. The parent directory `/var/lib` is still part of the read-only root.',
      },
    ],
  ),

  // --------------------------------------------------------- The Docker socket
  ...scenarioFamily(
    'dkr-security-socket',
    3,
    'Ask who carries out a request sent to the daemon, and with which rights.',
    [
      {
        key: 'socket-means-root',
        question:
          'A build agent is defined as below. If a build script that runs in this container is malicious, what is the worst it can do?',
        code: yaml(`services:
  build-agent:
    image: ci/agent:12
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock`),
        correct:
          'Take over the host: it can ask the daemon for a privileged container with the host file system mounted',
        wrong: [
          'Stop or remove its own container, since a container can only manage itself through the socket',
          'Read the logs of other containers, since the socket grants read access to the daemon and no more',
          'Fill the disk of the host with images, since the socket allows pulling but not starting containers',
        ],
        why: 'The socket is the full API of the daemon, and the daemon runs as root on the host. Whoever can write to it can start any container with any options, including `--privileged` and a mount of `/`, and is therefore root on the host. The API is not limited to the calling container, to reading, or to pulling. Mount it only into tools you trust like root.',
      },
      {
        key: 'read-only-socket',
        difficulty: 5,
        question:
          'A dashboard container needs to list containers. A reviewer approves the command below, arguing that the `:ro` mount and the dropped capabilities make the socket harmless. The process runs as root in the container. Is the argument right?',
        code: plain(`$ docker run -d --read-only --cap-drop ALL \\
    -v /var/run/docker.sock:/var/run/docker.sock:ro fleet-dashboard:2`),
        correct:
          'No: `:ro` does not stop requests over the socket, and the daemon carries them out with its own root rights, not with those of the caller',
        wrong: [
          'Yes: over a read-only mount the daemon accepts only requests that read state, such as listing containers or fetching their logs',
          'Yes: the daemon checks the capabilities of the calling process and refuses to create containers for a caller that holds none',
          'No: but the only remaining risk is that the container deletes the socket file, which would disconnect other clients on the host',
        ],
        why: 'A read-only mount protects the socket file from being replaced or removed; connecting to it and sending requests still works. The daemon does not know or care which restrictions the caller runs under: it creates whatever container is requested, privileged or not. So the dashboard is still root-equivalent on the host. A safer design gives it a filtered, read-only view of the API instead of the socket.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-security-dangerous-flags',
    3,
    'Separate the options that reach outside the container from those that only configure it.',
    [
      {
        key: 'review-run-command',
        question:
          'A review of this command asks which parts give the container control over the host itself. Which are they?',
        code: plain(`$ docker run -d --name ops-panel \\
    --privileged \\
    --memory 512m \\
    -p 127.0.0.1:9000:9000 \\
    -v /var/run/docker.sock:/var/run/docker.sock \\
    -v panel-data:/data \\
    ops-panel:1.9`),
        right: ['`--privileged`', '`-v /var/run/docker.sock:/var/run/docker.sock`'],
        wrong: [
          '`--memory 512m`',
          '`-p 127.0.0.1:9000:9000`',
          '`-v panel-data:/data`',
          '`-d --name ops-panel`',
        ],
        why: '`--privileged` gives all capabilities and host devices and removes the default confinement, and the socket mount lets the container instruct the root daemon. Either one is enough to take over the host. The memory limit is a safety control, the port is bound to the loopback address of the host only, and a named volume holds only the data of the application.',
      },
    ],
  ),

  // ------------------------------------------------------ Secrets in the image
  ...scenarioFamily(
    'dkr-security-image-secrets',
    3,
    'An image is a stack of layers plus a record of how it was built. Ask whether the value is in either.',
    [
      {
        key: 'build-arg-in-history',
        difficulty: 2,
        question:
          'The image is built with `docker build --build-arg NPM_TOKEN=npm_x9Q2 -t shop-ui:8 .` and pushed to a registry that the whole company can pull from. Why is that a leak?',
        code: plain(`FROM node:22-alpine
ARG NPM_TOKEN
WORKDIR /srv/ui
COPY package*.json ./
RUN echo "//registry.npmjs.org/:_authToken=$NPM_TOKEN" > .npmrc && npm ci && rm .npmrc
COPY . .
CMD ["node", "server.js"]`),
        correct:
          'Build argument values are recorded with the image, so `docker history` shows the token to anyone who pulls it',
        wrong: [
          'The `.npmrc` file is still present in the final file system, because `rm` cannot delete it in that `RUN`',
          'A build argument becomes an environment variable of every container that is started from the image',
          'The registry stores build arguments in a public index that is separate from the image itself',
        ],
        why: 'The values of build arguments are visible in the history of the image, so everyone who can pull it can read the token. Here the file is created and removed in one `RUN`, so it is not in a layer, but the argument still leaks. An `ARG` is not kept as an environment variable of containers (that is `ENV`). Build secrets belong in a secret mount.',
      },
      {
        key: 'copy-then-remove',
        question:
          'A developer argues that the deploy key is gone from this image because of the last `RUN`. Is that correct?',
        code: plain(`FROM alpine:3.21
RUN apk add --no-cache git openssh-client
COPY deploy_key /root/.ssh/id_ed25519
RUN git clone git@git.example.com:acme/configs.git /srv/configs
RUN rm /root/.ssh/id_ed25519`),
        correct:
          'No: the key is stored in the layer that `COPY` created, and the later `rm` only hides it in the final view',
        wrong: [
          'Yes: every `RUN` rewrites the layers before it, so the file is erased from the whole image',
          'Yes: files under `/root` are never stored in image layers, so the key was not in it at any point',
          'No: but only until the image is pushed, since a registry drops files that a later layer deleted',
        ],
        why: 'Each instruction adds a layer on top of the earlier ones, and layers are never rewritten. Deleting a file in a later layer records a deletion marker; the layer that holds the key is still part of the image and can be extracted by anyone who has it. A push uploads all layers unchanged. The fix is a build secret or an SSH mount, which never enters a layer.',
      },
      {
        key: 'secret-mount',
        difficulty: 4,
        question:
          'A build needs a registry token only while `npm ci` runs. The token must not be in any layer, in the image configuration, or in the build history. Which pair of Dockerfile line and build command achieves that?',
        code: plain(`FROM node:22-alpine
WORKDIR /srv/api
COPY package*.json ./
# (install step goes here)
COPY . .
CMD ["node", "server.js"]`),
        correct:
          '`RUN --mount=type=secret,id=npm_token NPM_TOKEN=$(cat /run/secrets/npm_token) npm ci`, built with `--secret id=npm_token,src=./npm_token.txt`',
        wrong: [
          '`ARG NPM_TOKEN` followed by `RUN npm ci`, built with `--build-arg NPM_TOKEN=$(cat ./npm_token.txt)` on the command line',
          '`ENV NPM_TOKEN=npm_x9Q2` followed by `RUN npm ci` and a final `RUN unset NPM_TOKEN`, built without any extra flags',
          '`COPY npm_token.txt /tmp/token` followed by `RUN NPM_TOKEN=$(cat /tmp/token) npm ci` and `RUN rm /tmp/token`, built without extra flags',
        ],
        why: 'A BuildKit secret mount makes the secret available as a file, by default at `/run/secrets/<id>`, only while that one `RUN` executes; it is not written to a layer or to the image metadata. A build argument is visible in the history. `ENV` is stored in the image configuration and `unset` in a later `RUN` changes nothing there. A copied file stays in its layer even when a later layer deletes it.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-security-env-secret',
    3,
    '`ENV` is image configuration. Think about who can read the configuration of an image they have pulled.',
    [
      {
        key: 'where-visible',
        question:
          'An image contains the line below. Which statements are true for anyone who can pull the image?',
        code: plain(`ENV PAYMENT_API_KEY=pk_live_4f81c7`),
        right: [
          '`docker image inspect` shows the key in the configuration of the image',
          'Every container started from the image has the key in its environment',
        ],
        wrong: [
          'The key is encrypted in the image and decrypted only when a container starts',
          'The key can be read only by processes that run as root in the container',
          'A later `ENV PAYMENT_API_KEY=` line in the same Dockerfile erases the key from the image history',
          'The key is removed when the image is pushed, because registries strip variables',
        ],
        why: '`ENV` values are stored in plain text in the image configuration and are handed to every process of every container, whatever its user. Nothing encrypts or strips them, and overriding the variable later leaves the earlier value in the history of the image. A secret needed at run time is supplied when the container starts, preferably as a file, and never built in.',
      },
    ],
  ),

  // ------------------------------------------------------- Secrets at run time
  ...scenarioFamily(
    'dkr-security-runtime-secrets',
    4,
    'Follow the secret from where it is defined to where the process reads it, and note who else can see it on the way.',
    [
      {
        key: 'env-versus-file',
        question:
          'A database password is passed as shown. A reviewer objects that the value is visible in `docker inspect` to everyone who can use the daemon, and is inherited by every process in the container. The application can read the password from a file. Which change answers the objection?',
        code: plain(`$ docker run -d --name orders -e DB_PASSWORD=S3aGlass-41 orders-api:5.0`),
        correct:
          'Define a Compose secret from a file, grant it to the service, and have the application read `/run/secrets/db_password`',
        wrong: [
          'Put the same line in a file and pass it with `--env-file ./orders.env`, so that the value is no longer typed on the command line',
          'Set the value with `ENV DB_PASSWORD=...` in the Dockerfile, so that it no longer has to be supplied when the container starts',
          'Pass the value with `--build-arg DB_PASSWORD=...` at build time, so that it is available without a run-time setting',
        ],
        why: 'A secret delivered as a file is mounted into the container at `/run/secrets/<name>`, is not part of the environment of the container, and can be protected with file permissions. `--env-file` only changes where the variable is typed: it is still an environment variable, with the same visibility. `ENV` and build arguments are worse, because they put the password into the image and its history.',
      },
      {
        key: 'not-granted',
        question:
          'With this Compose file, the `api` container starts but reports that `/run/secrets/signing_key` does not exist. The file `./signing_key.pem` exists next to the Compose file. What is the cause?',
        code: yaml(`services:
  api:
    image: tokens-api:3.2
    environment:
      SIGNING_KEY_FILE: /run/secrets/signing_key
  worker:
    image: tokens-worker:3.2
    secrets:
      - signing_key

secrets:
  signing_key:
    file: ./signing_key.pem`),
        correct:
          'Defining a secret at the top level grants it to no one; `api` needs its own `secrets` list that names `signing_key`',
        wrong: [
          'A secret can be granted to one service only; `worker` holds it, so it must be removed there before `api` can use it',
          'Secrets are mounted under `/var/run/secrets/compose`; the path in `SIGNING_KEY_FILE` points to the wrong directory',
          'A file-based secret is available only after `docker compose build`; the image of `api` has to be rebuilt to contain it',
        ],
        why: 'Compose secrets are granted per service. The top-level `secrets` element only defines where the value comes from; each service that needs it lists it under its own `secrets`, and only then is the file mounted at `/run/secrets/<name>`. Several services may be granted the same secret. Nothing is built into an image, which is the point of a run-time secret.',
      },
    ],
  ),

  // ---------------------------------------------------------- Resource limits
  ...scenarioFamily(
    'dkr-security-limits',
    1,
    'Check which limits the command sets. A limit that is not set does not exist.',
    [
      {
        key: 'default-none',
        question:
          'A container is started with this command on a host with 16 GB of memory. How much memory may its processes use?',
        code: plain(`$ docker run -d --name importer csv-importer:1.4`),
        correct: 'As much as the host kernel will give them: a container has no limits by default',
        wrong: [
          'At most 1 GB, the limit that Docker applies when `--memory` is left out',
          'At most half of the host memory, which Docker reserves for each container',
          'At most the size of the image, because memory is tied to the image layers',
        ],
        why: 'By default a container has no resource constraints and can use as much memory and CPU as the host scheduler allows. A leak or an attack in one container can then starve everything else on the host, and when the host runs out of memory the kernel starts killing processes. Limits such as `--memory` and `--cpus` exist to contain that.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-security-limits-flags',
    3,
    'Tell hard ceilings from relative weights and soft reservations.',
    [
      {
        key: 'hard-ceilings',
        question:
          'An untrusted conversion job must be contained on a shared host: at most one and a half CPUs, at most 512 MB of memory, and no more than 200 processes, even when the host is idle. Which flags set these ceilings?',
        code: plain(`$ docker run -d --name convert <flags> doc-converter:3`),
        right: ['`--cpus 1.5`', '`--memory 512m`', '`--pids-limit 200`'],
        wrong: ['`--cpu-shares 1536`', '`--memory-reservation 512m`', '`--oom-kill-disable`'],
        why: '`--cpus` caps CPU time, `--memory` is a hard memory limit and `--pids-limit` caps the number of processes, which stops a fork storm. `--cpu-shares` is a relative weight that matters only when CPUs are contended, so an idle host would give the job everything. `--memory-reservation` is a soft limit, and disabling the out-of-memory killer removes a safeguard.',
      },
    ],
  ),

  // --------------------------------------------------------- Published ports
  ...scenarioFamily(
    'dkr-security-ports',
    2,
    'Read the host address in front of the port. With no address, all interfaces are meant.',
    [
      {
        key: 'all-interfaces',
        question:
          'A developer starts a database on a cloud server with this command "for local testing". Who can open a connection to port 5432?',
        code: plain(`$ docker run -d --name stock-db -p 5432:5432 stock-db:17`),
        correct:
          'Any machine that can reach an address of the server, since the port is published on all interfaces',
        wrong: [
          'Only programs on the server itself, since published ports listen on the loopback address by default',
          'Only other containers on the same Docker network, since `-p` does not involve the host interfaces',
          'No one until an `EXPOSE 5432` line is added to the image, since `-p` needs it to take effect',
        ],
        why: 'Without a host address, Docker publishes a port on all host addresses, so the database is reachable from outside the server. To keep it local, bind it to the loopback address: `-p 127.0.0.1:5432:5432`. Containers on a shared network need no published port at all to reach each other, and `EXPOSE` is documentation, not a switch.',
      },
      {
        key: 'no-publish-needed',
        difficulty: 4,
        question:
          'In this application only `api` talks to `db`. Nothing on the host and nothing outside it needs the database. Which change gives the database the smallest exposure while the application keeps working?',
        code: yaml(`services:
  api:
    image: stock-api:6.1
    ports:
      - "8443:8443"
    environment:
      DB_HOST: db
  db:
    image: postgres:17
    ports:
      - "5432:5432"`),
        correct: 'Remove `ports` from `db`: `api` reaches it by name on the network the two share',
        wrong: [
          'Change the `db` entry to `"127.0.0.1:5432:5432"`, so that only the host can connect to it',
          'Change the `db` entry to `"15432:5432"`, so that scanners do not find the usual port',
          'Add `ports: ["5432"]` to `api` as well, so that the two services share the port',
        ],
        why: 'Containers on the same network reach each other on any port by service name; publishing is only for traffic from the host or from outside. Removing `ports` from `db` leaves no host port at all. Binding to the loopback address is the right choice when the host needs access, which is ruled out here, so it leaves an opening for nothing. An unusual port number hides nothing.',
      },
    ],
  ),

  // -------------------------------------------------------------- Base images
  ...selectFamily(
    'dkr-security-base-choice',
    2,
    'Ask what decides which packages end up in the image, and whether that can change without anyone noticing.',
    [
      {
        key: 'first-line',
        question:
          'A service has this first line in its Dockerfile. Which changes reduce the risk that comes from the base image?',
        code: plain(`FROM node:latest`),
        right: [
          'Name a specific version tag, or a digest, so that every build starts from a known base',
          'Use a smaller variant of the official image, so that fewer packages are present to attack',
        ],
        wrong: [
          'Switch to a repository of an unknown publisher that has more downloads than the official one',
          'Build once and never rebuild, so that the base packages stay exactly as they were tested',
          'Add `sudo` to the image, so that the application can run as an ordinary user most of the time',
          'Add an `EXPOSE` line for each port, so that the base image opens no ports of its own',
        ],
        why: '`latest` is a moving tag: the base can change between two builds without a change in the Dockerfile. A specific version or digest makes the base known, and a minimal variant from a trusted publisher has fewer packages that can contain vulnerabilities. Never rebuilding keeps old vulnerabilities forever, popularity is not trust, and `sudo` and `EXPOSE` do nothing for the base.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-security-base-rebuild',
    5,
    'A fix published upstream reaches your image only if a build actually takes in new base content. Check what each command would fetch.',
    [
      {
        key: 'stale-digest',
        question:
          'The image below was last built in March. In December a scan reports vulnerabilities in operating system packages of the base, all with fixed versions available in the current `debian:bookworm-slim`. The application code is unchanged. Which action removes them?',
        code: plain(`# final stage of a multi-stage build
FROM debian:bookworm-slim@sha256:<digest recorded in March>
COPY --from=build /out/ledgerd /usr/local/bin/ledgerd
USER 10001
ENTRYPOINT ["/usr/local/bin/ledgerd"]`),
        correct:
          'Update the digest in `FROM` to the current one for the tag and rebuild, and repeat that update on a schedule',
        wrong: [
          'Run `docker build --pull` on the unchanged Dockerfile, so that the builder checks the registry for a newer base',
          'Run `docker build --no-cache` on the unchanged Dockerfile, so that every layer of the image is created again',
          'Run `docker pull` for the application image on each server, so that the fixed packages are downloaded',
        ],
        why: 'A digest names one exact image forever. `--pull` re-checks the registry and `--no-cache` rebuilds the layers, but both start from the March base that the digest names, and the Dockerfile has no step that upgrades packages. Pulling the application image fetches the same vulnerable build. Pinning buys reproducibility at the price of having to move the pin: update it regularly, by hand or with a bot, and rebuild.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-security-scanning',
    2,
    'A scanner compares a list with a database. Think about what is on the list and what is in the database.',
    [
      {
        key: 'what-a-scan-does',
        question:
          'A pipeline step runs the command below and reports two critical and five high findings. What did the step do to arrive at them?',
        code: plain(`$ docker scout cves --only-severity critical,high shop-api:2.3`),
        correct:
          'It listed the packages in the image and matched them against a database of known vulnerabilities',
        wrong: [
          'It started a container from the image and attacked the running application over the network',
          'It checked the signature of the image and counted the layers that were not signed by the publisher',
          'It searched the Dockerfile for passwords and for instructions that run as the root user',
        ],
        why: 'A vulnerability scanner works from an inventory of what the image contains, a software bill of materials, and compares it with a database of published vulnerabilities (CVEs). It does not run or attack the application, verify signatures or review the Dockerfile. A clean result therefore means no known vulnerability in the detected packages today, which is why images are scanned again as new ones are published.',
      },
    ],
  ),

  ...selectFamily(
    'dkr-security-scan-result',
    3,
    'Separate what a scan can know on the day it runs from what it cannot see at all.',
    [
      {
        key: 'clean-scan',
        question:
          'A release was scanned in October with the result below and has run unchanged since. Which conclusions are justified in December?',
        code: plain(`$ docker scout cves --only-severity critical,high parcel-api:5.2
(the report lists no critical and no high vulnerabilities)`),
        right: [
          'In October, no known critical or high vulnerability matched the packages found in the image',
          'The image should be scanned again, because vulnerabilities published since October are not covered',
        ],
        wrong: [
          'The image is free of vulnerabilities until its next rebuild, because its content cannot change',
          'The application code has no security flaws, because the scan analyzed its logic for mistakes',
          'The containers started from the image run without root, because the scan would have reported it',
          'The base image is the latest available version, because an outdated base always shows up as critical',
        ],
        why: 'A scan matches the packages in an image against the vulnerabilities known on that day. The image does not change, but the database does: new vulnerabilities are published for old packages all the time, so unchanged images are scanned again and rebuilt on a patched base. A package scan says nothing about flaws in the logic of the application, about the user of the process, or about how current the base is.',
      },
    ],
  ),

  // ------------------------------------------------------------- Hardening
  ...selectFamily(
    'dkr-security-hardening',
    4,
    'Match each stated need with the narrowest setting that satisfies it, and reject anything that widens privileges.',
    [
      {
        key: 'least-privilege-service',
        question:
          'This service listens on port 8080, needs no special kernel privileges, never changes its own files, and writes only a cache under `/var/cache/render` that may be lost. Which additions make it run with least privilege?',
        code: yaml(`services:
  render:
    image: render-web:4.0
    user: "10001:10001"
    ports:
      - "127.0.0.1:8080:8080"`),
        right: [
          '`read_only: true` together with `tmpfs: [/var/cache/render]`',
          '`cap_drop: [ALL]`',
          '`security_opt: [no-new-privileges:true]`',
        ],
        wrong: [
          '`privileged: true`',
          '`cap_add: [SYS_ADMIN]`',
          '`volumes: [/var/run/docker.sock:/var/run/docker.sock]`',
        ],
        why: 'The service changes nothing but a disposable cache, so the root file system can be read-only with a tmpfs for the cache. It needs no capabilities, so all can be dropped, and `no-new-privileges` stops setuid programs from raising its rights. The other three widen what a compromised process can do: full privileges, a capability close to root, and control of the daemon.',
      },
    ],
  ),
];

const troubleshooting: readonly QuestionSource[] = [
  // ------------------------------------------------------------------ Method
  ...scenarioFamily(
    'dkr-troubleshooting-method',
    1,
    'The default listing leaves something out. Ask what state the container is probably in.',
    [
      {
        key: 'missing-from-ps',
        question:
          'A container named `mailer` was started a minute ago with `docker run -d`. The listing below is empty. What is the first step to find out what happened?',
        code: plain(`$ docker ps
CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES`),
        correct: 'Run `docker ps -a`, which also lists stopped containers with their status',
        wrong: [
          'Run `docker exec -it mailer sh`, which opens a shell in the container',
          'Run `docker stats mailer`, which shows what the container is using',
          'Run `docker run -d` again, since the first start was probably lost',
        ],
        why: '`docker ps` lists running containers only. A container whose main process has ended is still there, and `docker ps -a` shows it with a STATUS such as `Exited (1) 50 seconds ago`, which gives the exit code and the time. `docker exec` and `docker stats` need a running container, and starting a second copy destroys nothing but explains nothing.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-troubleshooting-evidence',
    2,
    'Some commands need a running process to talk to; others read what the daemon has kept.',
    [
      {
        key: 'after-exit',
        question: 'The container below has stopped. Which commands still give evidence about why?',
        code: plain(`$ docker ps -a --filter name=billing
CONTAINER ID   IMAGE          COMMAND            CREATED          STATUS                     PORTS     NAMES
c41d0a9be7f2   billing:3.1    "python main.py"   12 minutes ago   Exited (1) 9 minutes ago             billing`),
        right: ['`docker logs billing`', '`docker inspect billing`'],
        wrong: [
          '`docker exec billing ps aux`',
          '`docker top billing`',
          '`docker stats --no-stream billing`',
          '`docker attach billing`',
        ],
        why: 'The daemon keeps the output and the recorded state of a stopped container until it is removed, so `docker logs` and `docker inspect` still work and usually name the cause. `docker exec`, `docker top` and `docker attach` need a running main process, and `docker stats` reports nothing useful for a stopped container. Read first, then reproduce.',
      },
    ],
  ),

  // -------------------------------------------------------------- Exit codes
  ...scenarioFamily(
    'dkr-troubleshooting-exit-codes',
    3,
    'Three codes are reserved by `docker run` itself; every other code comes from the process in the container, and codes above 128 point at a signal.',
    [
      {
        key: 'zero',
        difficulty: 1,
        question: 'What does the STATUS of this container say about how it ended?',
        code: plain(`$ docker ps -a --filter name=nightly-export
CONTAINER ID   IMAGE          COMMAND             CREATED       STATUS                   PORTS     NAMES
8e02c5d1f6a3   exporter:2.0   "./export.sh all"   2 hours ago   Exited (0) 2 hours ago             nightly-export`),
        correct: 'Its main process finished and reported success; nothing crashed',
        wrong: [
          'Its main process was killed because the container ran out of memory',
          'Docker stopped it because zero health checks had passed so far',
          'It was never started, since exit code 0 means that no process ran',
        ],
        why: 'The number in parentheses is the exit code of the main process, and 0 means success. A container lives exactly as long as that process, so a job that completes leaves an exited container behind. A memory kill would show code 137, and a container that was never started has the status `Created`. Health checks do not stop containers.',
      },
      {
        key: 'not-found',
        difficulty: 2,
        question:
          'The command prints an error from the daemon and then the code below. What is the cause?',
        code: plain(`$ docker run --rm reports:1.5 generate-report --month 11; echo $?
(error from the daemon about the container command)
127`),
        correct: 'The command `generate-report` cannot be found in the container',
        wrong: [
          'The command exists but is not marked as executable in the image',
          'The report program started and ended with an error of its own',
          'The process was ended by a signal while it produced the report',
        ],
        why: 'Exit code 127 from `docker run` means that the command for the container cannot be found: a typing error, a file that was not copied into the image, or a directory missing from `PATH`. A command that exists but cannot be invoked gives 126. A program that started and failed reports its own code, and a signal gives a code above 128.',
      },
      {
        key: 'cannot-invoke',
        question:
          'A new image fails at start with the code below. The listing was taken from the build context. What is the cause?',
        code: plain(`$ ls -l entrypoint.sh
-rw-r--r-- 1 dev dev 412 Dec  9 16:20 entrypoint.sh
$ docker run --rm queue-worker:0.9; echo $?
(error from the daemon about the container command)
126`),
        correct:
          'The entrypoint file is in the image but has no execute permission, so it cannot be invoked',
        wrong: [
          'The entrypoint file is missing from the image, so the command cannot be found there',
          'The Docker daemon rejected the options of `docker run` before a container was created',
          'The script ran and its last command returned 126 as an application error code',
        ],
        why: 'Exit code 126 means that the container command exists but cannot be invoked. The listing shows a script without the `x` bit, and `COPY` keeps the permissions of the source file. Make it executable with `chmod +x` before the build or with `COPY --chmod=755`. A missing command gives 127, and a problem with `docker run` itself gives 125.',
      },
      {
        key: 'docker-itself',
        question:
          'A deployment script contains this line, and the application log is empty. What does the exit code say?',
        code: plain(`$ docker run -d --memroy 512m --name search search-api:4.4; echo $?
(error from the docker client: the option --memroy is not known)
125`),
        correct: 'The `docker run` command itself failed, so the application was never started',
        wrong: [
          'The application started and exited with its own error code 125',
          'The application was started and then killed at its memory limit',
          'The image has no command named `--memroy` in its `PATH` to run',
        ],
        why: 'Exit code 125 is reserved for errors of Docker itself: here an option that does not exist, so no container was created. That is why there is no application log to read. A program in the container would have to start before it could return a code of its own, a memory kill shows 137, and a command that is not found shows 127.',
      },
      {
        key: 'killed-but-not-oom',
        difficulty: 5,
        question:
          'A container is found exited with code 137, and a colleague wants to raise its memory limit. `docker inspect` shows `"OOMKilled": false`, and the last `docker stats` sample before the exit showed `118MiB / 512MiB`. The events are below. What happened?',
        code: plain(`$ docker events --since 30m --filter container=geo-cache
2026-12-14T10:02:11.402Z container kill 5b7e... (image=geo-cache:2.2, name=geo-cache, signal=15)
2026-12-14T10:02:21.409Z container kill 5b7e... (image=geo-cache:2.2, name=geo-cache, signal=9)
2026-12-14T10:02:21.517Z container die 5b7e... (exitCode=137, image=geo-cache:2.2, name=geo-cache)
2026-12-14T10:02:21.630Z container stop 5b7e... (image=geo-cache:2.2, name=geo-cache)`),
        correct:
          'Someone stopped it: it did not exit on `SIGTERM` within the ten-second grace period and was then killed with `SIGKILL`',
        wrong: [
          'The kernel killed it for exceeding its memory limit: code 137 is produced only by the out-of-memory killer',
          'The application crashed with an internal error: signal 15 in the first line is how a process reports a failed assertion',
          'The restart policy ended it: Docker sends signal 15 and then signal 9 before each automatic restart of a container',
        ],
        why: 'Code 137 is 128 plus 9: the process was ended by `SIGKILL`, whoever sent it. Here the events show a stop request, signal 15 (`SIGTERM`), and ten seconds later, the default grace period, signal 9. There is no `oom` event, `OOMKilled` is false and memory use was far below the limit. The questions to ask are who stopped the container and why the application ignores `SIGTERM`.',
      },
    ],
  ),

  // -------------------------------------------------------------------- Logs
  ...scenarioFamily(
    'dkr-troubleshooting-logs',
    3,
    'Ask which streams the daemon collects, and where this application writes.',
    [
      {
        key: 'writes-to-file',
        question:
          'The container is running and answers requests, but the first command prints nothing at all. What is the cause?',
        code: plain(`$ docker logs --tail 20 inventory
$ docker exec inventory tail -n 2 /var/log/inventory/app.log
2026-12-11 08:14:02 INFO  request GET /items 200 12ms
2026-12-11 08:14:05 INFO  request GET /items/418 200 9ms`),
        correct:
          'The application logs to a file; `docker logs` shows only what the main process writes to standard output and standard error',
        wrong: [
          'The `--tail` option hides output until the container has written at least twenty lines to its log',
          'The container has no terminal attached; `docker logs` needs a container that was started with `-t`',
          'The log lines have the level INFO; `docker logs` shows only warnings and errors unless `--details` is given',
        ],
        why: 'Docker captures the standard output and standard error streams of the container. Lines written to a file inside the container never reach the daemon, as the second command shows. The fix is to make the application log to standard output, or to link the log file to `/dev/stdout` as some official images do. `--tail` only limits the number of lines, and no terminal or level filter is involved.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-troubleshooting-logs-options',
    3,
    'Take the options one at a time: which entries are selected, how many are printed, how each is shown, and whether the command waits for more.',
    [
      {
        key: 'since-tail-timestamps',
        question: 'Which statements about this command are true?',
        code: plain(`$ docker logs --since 15m --tail 100 -t ledger-worker`),
        right: [
          'Only entries from the last 15 minutes are considered',
          'At most 100 lines are printed, the most recent ones',
          'Each line is printed with a timestamp in front of it',
        ],
        wrong: [
          'The command keeps running and prints new lines as they arrive',
          'Only lines written to standard error are printed by the command',
          'The command fails if the container has already exited',
        ],
        why: '`--since` accepts a duration such as `15m` or a timestamp and selects newer entries, `--tail` limits the output to the last lines, and `-t` adds timestamps. Without `-f` the command prints what exists and returns. Both output streams are shown, and logs of a stopped container stay available until the container is removed.',
      },
    ],
  ),

  // ----------------------------------------------------------------- Inspect
  ...scenarioFamily(
    'dkr-troubleshooting-inspect',
    2,
    '`docker inspect` returns one large JSON document; a template picks a field by its path.',
    [
      {
        key: 'format-exit-code',
        question:
          'A script must read only the exit code of a finished container named `migrate`. The relevant part of the `docker inspect` output is below. Which command prints just that number?',
        code: json(`{
  "State": {
    "Status": "exited",
    "ExitCode": 3,
    "OOMKilled": false
  }
}`),
        correct: "`docker inspect --format '{{.State.ExitCode}}' migrate`",
        wrong: [
          "`docker inspect --filter 'State.ExitCode' migrate`",
          "`docker logs --format '{{.ExitCode}}' migrate`",
          "`docker inspect --format '{{.ExitCode}}' migrate`",
        ],
        why: '`--format` takes a Go template that is applied to the JSON document, and the field is addressed by its full path from the top: `.State.ExitCode`. `docker inspect` has no `--filter` option, `docker logs` prints output, not state, and `.ExitCode` without `.State` names a field that does not exist at the top level.',
      },
      {
        key: 'mount-destination',
        difficulty: 4,
        question:
          'After a container was removed and created again, its data was gone although "a volume was mounted". The application log says `data directory: /var/lib/ledger`. The fragment below comes from `docker inspect` of the old container. What is the cause?',
        code: json(`{
  "Mounts": [
    {
      "Type": "volume",
      "Name": "ledger-data",
      "Source": "/var/lib/docker/volumes/ledger-data/_data",
      "Destination": "/var/lib/ledgerd",
      "RW": true
    }
  ]
}`),
        correct:
          'The volume is mounted at a path the application does not use, so the data went to the writable layer of the container',
        wrong: [
          'The volume is mounted read-only, so the application could not write its data anywhere and kept it in memory',
          'The mount is a bind mount of a host directory, and bind mounts are emptied when their container is removed',
          'The volume is a named volume, and named volumes are deleted together with the last container that used them',
        ],
        why: '`Destination` is the path inside the container: `/var/lib/ledgerd`, while the application writes to `/var/lib/ledger`. Its data therefore lived in the writable layer, which is deleted with the container. `RW` is true, the type is `volume`, and a named volume survives the removal of containers. Comparing `Mounts` with the paths the application really uses settles such cases quickly.',
      },
    ],
  ),

  // ------------------------------------------------------------- Memory kills
  ...scenarioFamily(
    'dkr-troubleshooting-oom',
    3,
    'Read the state fields together: the exit code says how the process ended, another field says why.',
    [
      {
        key: 'oom-killed',
        question:
          'A container stops a few minutes after each start, without an error in its own log. What do these fields from `docker inspect` show?',
        code: json(`{
  "State": {
    "Status": "exited",
    "OOMKilled": true,
    "ExitCode": 137,
    "Error": ""
  },
  "HostConfig": {
    "Memory": 268435456
  }
}`),
        correct: 'A process in the container hit the 256 MB memory limit and the kernel killed it',
        wrong: [
          'An operator ran `docker stop`, and the process took too long to shut down',
          'The image could not be started because 256 MB is below the allowed minimum',
          'The application ended itself with code 137 after detecting a configuration error',
        ],
        why: '`OOMKilled` is true when a process in the container was killed for running out of memory, and `Memory` is the limit in bytes: 268435456 is 256 MB. The kill is a `SIGKILL`, which gives exit code 137 and leaves the application no chance to log anything. Next, find out whether the limit is too low for normal use or whether the application leaks.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-troubleshooting-oom-fix',
    4,
    'Compare what the process is allowed to ask for with what the container is allowed to have.',
    [
      {
        key: 'heap-above-limit',
        question:
          'This container is killed with exit code 137 and `"OOMKilled": true` whenever traffic is high. The host has plenty of free memory. Which changes address the cause?',
        code: plain(`$ docker run -d --name pricing --memory 512m \\
    -e JAVA_TOOL_OPTIONS="-Xmx1g" pricing-engine:9.2`),
        right: [
          'Lower the maximum heap so that the whole process fits within 512 MB',
          'Raise `--memory` above what the process may use with a 1 GB heap',
        ],
        wrong: [
          'Add `--restart always` so that the container comes back after each kill',
          'Add `--oom-kill-disable` so that the kernel stops killing the process',
          'Add `--cpus 2` so that garbage collection keeps up with the traffic',
          'Add `--memory-reservation 1g` so that 1 GB is guaranteed to the container',
        ],
        why: 'The process is told it may grow its heap to 1 GB inside a container limited to 512 MB, so under load it crosses the limit and is killed. Either the heap or the limit must change so that they agree. A restart policy hides the kills, disabling the killer can hang the container at its limit, CPU is not the problem, and a reservation is a soft limit that guarantees nothing.',
      },
    ],
  ),

  // ----------------------------------------------------------- Restart loops
  ...scenarioFamily(
    'dkr-troubleshooting-restart',
    3,
    'A restart policy reacts to the exit of the main process. Ask how it exited, and how often.',
    [
      {
        key: 'hidden-crash',
        question:
          'Monitoring only checks that the container is running, and it always is. Users report errors every few seconds. What do these fields from `docker inspect` reveal, taken at 14:20:10 UTC?',
        code: json(`{
  "RestartCount": 214,
  "State": {
    "Status": "running",
    "StartedAt": "2026-12-15T14:20:06.118Z"
  },
  "HostConfig": {
    "RestartPolicy": { "Name": "always", "MaximumRetryCount": 0 }
  }
}`),
        correct:
          'The application keeps crashing and the restart policy keeps starting it again, which hides the crash from a running check',
        wrong: [
          'The container has been healthy for 214 seconds, which is the time since the restart policy was last applied',
          'An operator restarted the container 214 times by hand, which the policy `always` records as a counter',
          'The image was pulled 214 times because the policy `always` downloads the image before every start',
        ],
        why: '`RestartCount` counts automatic restarts, and `StartedAt` shows that the current run is four seconds old. The process exits again and again, and the policy `always` brings it back each time, so a check that only asks "is it running?" passes. The cause is in `docker logs` and in the exit code. A restart policy is for recovery, not a substitute for fixing the crash.',
      },
      {
        key: 'on-failure-success',
        difficulty: 4,
        question:
          'A queue consumer is meant to run forever. It is started as shown and found stopped the next morning. Why was it not restarted?',
        code: plain(`$ docker run -d --restart on-failure --name consumer queue-consumer:2.7
$ docker ps -a --filter name=consumer --format '{{.Status}}'
Exited (0) 6 hours ago
$ docker logs --tail 1 consumer
queue empty, nothing left to do, exiting`),
        correct:
          'The process exited with code 0, and `on-failure` restarts a container only after a non-zero exit code',
        wrong: [
          'The process exited after more than ten seconds, and `on-failure` covers only failures during the start',
          'The policy needs a retry count such as `on-failure:5`; without one, the number of restarts is zero',
          'The container was started with `-d`, and restart policies apply only to containers in the foreground',
        ],
        why: '`on-failure` reacts to an error, which Docker recognizes by a non-zero exit code. This consumer decides to exit cleanly when the queue is empty, so the policy does nothing. Either the program should wait for work instead of exiting, or the policy should be `always` or `unless-stopped`. The retry count is optional and only limits the attempts.',
      },
    ],
  ),

  // ------------------------------------------------------------ Health checks
  ...scenarioFamily(
    'dkr-troubleshooting-health',
    3,
    'A health check is a command that Docker runs inside the container on a schedule. Follow what it runs, how often, and what Docker does with the result.',
    [
      {
        key: 'retries',
        difficulty: 2,
        question:
          'A container built from this Dockerfile has been healthy for an hour when its application stops answering. When does its health status change to `unhealthy`?',
        code: plain(`FROM caddy:2.8-alpine
COPY site /srv
HEALTHCHECK --interval=10s --timeout=3s --retries=3 \\
  CMD wget -q -O /dev/null http://localhost:80/healthz || exit 1`),
        correct: 'After three consecutive failed checks',
        wrong: [
          'After the first failed check',
          'After three failed checks in total since the start',
          'After one check has run for three seconds',
        ],
        why: 'A single failure does not change the status: it takes `--retries` consecutive failures, here three, for a container to be considered unhealthy, and one success in between starts the count again. `--timeout` is how long one check may run before it counts as failed. With a ten-second interval the change comes roughly half a minute after the application stops answering.',
      },
      {
        key: 'unhealthy-not-restarted',
        question:
          'This container runs on a single Docker Engine, without an orchestrator, and was started with `--restart always`. It has been unhealthy for two hours and is still running. Why did the restart policy not act?',
        code: json(`{
  "State": {
    "Status": "running",
    "Health": {
      "Status": "unhealthy",
      "FailingStreak": 240
    }
  }
}`),
        correct:
          'A restart policy reacts when the main process exits; the health status is only reported, and here the process is still running',
        wrong: [
          'A restart policy waits for 256 consecutive failed checks before it restarts a container that is unhealthy',
          'A restart policy and a health check cannot be combined; with both set, the health check is switched off',
          'A restart policy restarts unhealthy containers only if the check was defined with `docker run`, not in the image',
        ],
        why: 'The Docker Engine records the health status and shows it in `docker ps`, `docker inspect` and events, but it does not stop or restart a container for being unhealthy. Restart policies are triggered by the exit of the main process, which has not happened. Acting on the status is the job of something else: an orchestrator, a Compose dependency condition, or monitoring.',
      },
      {
        key: 'check-tool-missing',
        difficulty: 4,
        question:
          'A service answers correctly on its published port, yet the container is reported as unhealthy. The fragment below is from `docker inspect`. What is the cause?',
        code: json(`{
  "State": {
    "Status": "running",
    "Health": {
      "Status": "unhealthy",
      "FailingStreak": 12,
      "Log": [
        {
          "Start": "2026-12-16T09:41:30.220Z",
          "End": "2026-12-16T09:41:30.291Z",
          "ExitCode": 1,
          "Output": "/bin/sh: curl: not found\\n"
        }
      ]
    }
  }
}`),
        correct:
          'The check runs inside the container, and the image does not contain the `curl` program that the check calls',
        wrong: [
          'The check runs on the host, and the host has no `curl` program installed for the Docker daemon to call',
          'The check reached the service, and the service answered with an error status that `curl` reports as exit code 1',
          'The check took longer than its timeout, and Docker records every check that timed out with exit code 1',
        ],
        why: 'The `Log` of the health state keeps the output of the last checks. Here the shell inside the container cannot find `curl`, so every check fails before any request is made, in 71 milliseconds. Health check commands run in the container and can use only what the image contains: install the tool, or use one that is present. The application itself is fine.',
      },
      {
        key: 'start-period',
        difficulty: 5,
        question:
          'An orchestrator replaces containers that become unhealthy. This service needs about 45 seconds to load its data before `/ready` answers, and new containers are replaced before they finish loading. After start, a real failure must still be detected within about 30 seconds. Which change to the instruction fits?',
        code: plain(`HEALTHCHECK --interval=10s --timeout=3s --retries=3 \\
  CMD ["/usr/local/bin/probe", "http://localhost:8080/ready"]`),
        correct:
          'Add `--start-period=60s`, so that failures during the first minute do not count toward the retries',
        wrong: [
          'Set `--interval=30s`, so that three failed checks take longer than the service needs to load its data',
          'Set `--timeout=60s`, so that each check waits long enough for the service to finish loading its data',
          'Set `--retries=6`, so that the container is given twice as many failed checks before it is unhealthy',
        ],
        why: 'The start period is made for slow starts: failed checks in that time are not counted, and once a check succeeds the container is healthy. Afterward the original interval and retries still detect a failure in about 30 seconds. A longer interval or more retries would also survive the start, but would slow down detection for the whole life of the container. The timeout limits one check; an unanswered probe still fails.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-troubleshooting-health-states',
    3,
    'Check each statement against how the check is defined, where it runs and which results it can report.',
    [
      {
        key: 'facts',
        question: 'Which statements about the health check in this Dockerfile are true?',
        code: plain(`FROM registry.example.com/base/python:3.13
HEALTHCHECK --interval=1m CMD python /srv/check_db.py
COPY . /srv
HEALTHCHECK --interval=20s CMD python /srv/check_http.py
CMD ["python", "/srv/main.py"]`),
        right: [
          'Only `check_http.py` is used, because the last `HEALTHCHECK` in a Dockerfile wins',
          'A new container reports the status `starting` until a check has succeeded or enough have failed',
        ],
        wrong: [
          'Both checks run, and the container is healthy when either of the two succeeds',
          'The check runs on the host and connects to the port that the container publishes',
          'A check that exits with code 0 marks the container as `unhealthy`',
          'A container without any check reports the status `healthy` at all times',
        ],
        why: 'A Dockerfile can hold only one effective `HEALTHCHECK`: the last one. The status starts as `starting`, becomes `healthy` after a successful check (exit code 0) and `unhealthy` after the configured number of consecutive failures (exit code 1). The command runs inside the container. A container without a check has no health status at all, which is different from being healthy.',
      },
    ],
  ),

  // ------------------------------------------------- Signals and shutting down
  ...scenarioFamily(
    'dkr-troubleshooting-signals',
    3,
    'Find out which process is PID 1 in the container, because that is the one `docker stop` signals.',
    [
      {
        key: 'shell-form',
        question:
          '`docker stop api` always takes about ten seconds for this container, and it ends with exit code 137. The application has a `SIGTERM` handler that should close it within a second. What is the cause?',
        code: plain(`# Dockerfile (last line)
ENTRYPOINT node server.js

$ docker exec api ps
PID   USER     TIME  COMMAND
    1 node      0:00 /bin/sh -c node server.js
    7 node      0:03 node server.js`),
        correct:
          'The shell-form `ENTRYPOINT` makes a shell PID 1; it receives the signal and does not pass it on to `node`',
        wrong: [
          'The handler is called, but closing open connections always takes longer than the grace period of the daemon',
          'The `node` process runs as a user without the `KILL` capability, so the signal cannot be delivered to it',
          'The image defines no `STOPSIGNAL`, so `docker stop` sends no signal and waits for the timeout instead',
        ],
        why: 'In shell form the command is run by `/bin/sh -c`, and the process listing shows that shell as PID 1 with `node` as its child. `docker stop` signals PID 1 only; the shell does not forward `SIGTERM`, so after the grace period everything is killed, hence 137. The exec form, `ENTRYPOINT ["node", "server.js"]`, makes `node` PID 1. Without `STOPSIGNAL` the signal is `SIGTERM`.',
      },
      {
        key: 'grace-period',
        question:
          'During deployments, requests in flight are cut off. The log of the old container ends as shown, and its exit code is 137. Draining takes up to 25 seconds. Which change lets the shutdown finish?',
        code: plain(`$ docker stop gateway
$ docker logs --tail 3 -t gateway
2026-12-17T11:30:00.004Z SIGTERM received, refusing new connections
2026-12-17T11:30:00.005Z draining 42 open connections
2026-12-17T11:30:09.612Z 17 connections still open`),
        correct:
          'Stop it with `docker stop --timeout 30 gateway`, or create it with `--stop-timeout 30`',
        wrong: [
          'Stop it with `docker kill gateway`, which gives the process unlimited time to finish',
          'Add `STOPSIGNAL SIGKILL` to the image, so that the shutdown starts without a delay',
          'Create it with `--restart unless-stopped`, so that the drain continues after the stop',
        ],
        why: 'The application reacts to `SIGTERM` correctly but needs longer than the default grace period of ten seconds, after which Docker sends `SIGKILL`. A longer timeout, per stop or as a property of the container, gives it the time. `docker kill` sends `SIGKILL` at once, `STOPSIGNAL SIGKILL` removes the graceful phase entirely, and a restart policy does not apply to a container that was stopped by hand.',
      },
      {
        key: 'stop-signal',
        question:
          'A proxy treats `SIGTERM` as "exit at once" and `SIGQUIT` as "finish open requests, then exit". Which instruction in its Dockerfile makes `docker stop` trigger the graceful variant without extra flags?',
        code: plain(`FROM registry.example.com/edge/proxy-base:3
COPY proxy.conf /etc/proxy/proxy.conf
# (instruction goes here)
CMD ["proxyd", "--foreground"]`),
        correct: '`STOPSIGNAL SIGQUIT`',
        wrong: [
          '`HEALTHCHECK CMD kill -QUIT 1`',
          '`ENV STOPSIGNAL=SIGQUIT`',
          '`SHELL ["/bin/sh", "-c", "trap QUIT"]`',
        ],
        why: '`STOPSIGNAL` sets the signal that is sent to the container when it is stopped; the default is `SIGTERM`. With `SIGQUIT` recorded in the image, every `docker stop` starts the graceful shutdown, and `--stop-signal` can still override it for one container. A health check is not a stop hook, an environment variable of that name means nothing to Docker, and `SHELL` only sets the shell for shell-form instructions.',
      },
      {
        key: 'pid-one-without-handler',
        difficulty: 5,
        question:
          'The image uses the exec form, and the process listing confirms that the program is PID 1. The program installs no signal handlers. `docker stop` still takes ten seconds and ends with code 137. The image cannot be changed today. What is the cause, and which run option fixes it?',
        code: plain(`# Dockerfile (last line)
ENTRYPOINT ["/usr/local/bin/tile-server"]

$ docker exec tiles ps -o pid,args
PID   COMMAND
    1 /usr/local/bin/tile-server`),
        correct:
          'PID 1 is not ended by a signal it has no handler for; `--init` adds a small init as PID 1 that forwards the signal to the program',
        wrong: [
          'The exec form does not deliver signals to the program; `--entrypoint "sh -c /usr/local/bin/tile-server"` starts it through a shell instead',
          'The program needs more time to end; `--stop-timeout 60` gives it a minute to react before Docker sends the second signal',
          'The stop request never reaches the container; `--sig-proxy=true` makes the daemon pass the signal on to the program',
        ],
        why: 'The kernel treats PID 1 specially: a signal whose action is the default one does not end it, so a program without a `SIGTERM` handler ignores `docker stop` until the kill. With `--init`, a minimal init is PID 1 and forwards signals to the program, which is now an ordinary process and ends on `SIGTERM`. A shell would make matters worse, more time changes nothing, and `--sig-proxy` concerns an attached terminal.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-troubleshooting-init',
    4,
    'An init process has two classic duties toward the processes below it.',
    [
      {
        key: 'what-init-does',
        question:
          'A container that spawns many short-lived helper processes is started as shown. What does `--init` add?',
        code: plain(`$ docker run -d --init --name crawler web-crawler:5.3`),
        right: [
          'A small init process runs as PID 1 and forwards signals to the application',
          'Child processes that have ended are reaped instead of remaining as zombies',
        ],
        wrong: [
          'The application is started again automatically whenever it crashes',
          'The grace period of `docker stop` is extended until all children have ended',
          'A full service manager such as systemd runs inside the container',
          'The application is guaranteed to be PID 1 so that it receives signals itself',
        ],
        why: '`--init` runs a minimal init as PID 1 with the application as its child. It forwards signals such as `SIGTERM` and collects the exit status of ended children, so they do not pile up as zombies. It is not a supervisor: restarts come from a restart policy. It does not change the stop timeout, and it is far smaller than a service manager.',
      },
    ],
  ),

  // --------------------------------------------------------------- Port taken
  ...selectFamily(
    'dkr-troubleshooting-port-allocated',
    3,
    'A published port has two numbers. Decide which side of the mapping is in conflict.',
    [
      {
        key: 'two-fixes',
        question:
          'The second command fails with the message shown, and the engineer removes the half-created `blog` container. `docs` is an old test that nobody needs any more. Which actions would each let `blog` start?',
        code: plain(`$ docker run -d --name docs -p 8080:80 docs-site:1.0
$ docker run -d --name blog -p 8080:80 blog-site:1.0
docker: Error response from daemon: ... Bind for 0.0.0.0:8080 failed: port is already allocated`),
        right: [
          'Start `blog` with `-p 8081:80`, a host port that is free',
          'Remove `docs` with `docker rm -f docs`, then start `blog` as before',
        ],
        wrong: [
          'Start `blog` with `-p 8080:81`, a different container port',
          'Add `EXPOSE 8080` to the image of `blog` and build it again',
          'Start `blog` with `--restart always` so that it retries the bind',
          'Pull the image of `blog` again before the second start',
        ],
        why: 'The message means that host port 8080 on all addresses is taken, here by `docs`. A host port can be bound only once, so either `blog` gets another host port or the container that holds 8080 goes away; the container port 80 can be the same in both, because each container has its own network namespace. Changing the container side, `EXPOSE`, a restart policy or a pull leaves the conflict in place.',
      },
    ],
  ),

  // ------------------------------------------------------- Exits immediately
  ...scenarioFamily(
    'dkr-troubleshooting-exits-at-once',
    3,
    'A container ends when its main process ends. Ask what the main process does after it has started the real work.',
    [
      {
        key: 'daemonized',
        question:
          'A container from this image exits within a second, with empty logs. The web server inside is configured to put itself into the background after starting. What is the cause?',
        code: plain(`# Dockerfile (last line)
CMD ["webserverd", "--config", "/etc/webserverd.conf"]

$ docker run -d --name static static-site:2.1
$ docker ps -a --filter name=static --format '{{.Status}}'
Exited (0) 1 second ago`),
        correct:
          'The command that Docker started returned after handing over to a background process, and the container ends with its main process',
        wrong: [
          'The container was started with `-d`, which ends the main process as soon as the terminal is detached',
          'The image has no `ENTRYPOINT`, so Docker ran `CMD` once as a setup step and then stopped the container',
          'The web server needs a published port, and a container without `-p` is stopped by the daemon at once',
        ],
        why: 'A server that daemonizes starts a copy of itself in the background and lets the original process exit, here with code 0. That original process was PID 1, so the container is over and the background copy is ended with it. Run the server in the foreground, with its "do not daemonize" option. `-d` only detaches the terminal, `CMD` alone is a normal main command, and ports are optional.',
      },
    ],
  ),

  // ---------------------------------------------------------- Wrong platform
  ...scenarioFamily(
    'dkr-troubleshooting-exec-format',
    3,
    'Compare what the image was built for with what the machine can execute.',
    [
      {
        key: 'architecture-mismatch',
        question:
          'An image built on a developer laptop works there. On the server the container exits at once, with the output below. What is the cause?',
        code: plain(`$ uname -m
x86_64
$ docker image inspect --format '{{.Os}}/{{.Architecture}}' registry.example.com/acme/ingest:1.3
linux/arm64
$ docker logs ingest
exec /usr/local/bin/ingest: exec format error`),
        correct:
          'The image holds binaries for arm64 and the server has an x86-64 CPU; build it for `linux/amd64` or as a multi-platform image',
        wrong: [
          'The binary has no execute permission in the image and the server enforces that; add `chmod +x` to the Dockerfile',
          'The binary is missing from the image because the push was incomplete; push the image to the registry once more',
          'The server runs an older Docker Engine that cannot read the image format; convert the image with `docker save`',
        ],
        why: 'An "exec format error" means that the kernel was asked to run a file it cannot execute, typically a binary for another CPU architecture. The image is `linux/arm64` and the server is x86-64. Build with `docker buildx build --platform linux/amd64` or for both platforms, so that each machine pulls its own variant. A missing execute bit says "permission denied", and a missing file says so too.',
      },
    ],
  ),

  // ------------------------------------------------- Bind mount permissions
  ...selectFamily(
    'dkr-troubleshooting-bind-permission',
    4,
    'A bind mount shows the host directory as it is, including its owner and mode. Compare them with the user of the process.',
    [
      {
        key: 'uid-mismatch',
        question:
          'A report generator fails as shown. The host is a plain Linux server without SELinux, and the listing shows numeric ids. Which changes let the process write the file?',
        code: plain(`$ ls -ldn /srv/reports
drwxr-xr-x 2 1000 1000 4096 Dec  2 08:00 /srv/reports
$ docker run --rm --user 10001:10001 -v /srv/reports:/out reportgen:3.0
PermissionError: [Errno 13] Permission denied: '/out/2026-12.csv'`),
        right: [
          'Change the owner of `/srv/reports` on the host to uid 10001',
          'Run the container with `--user 1000:1000`, the owner of the directory',
        ],
        wrong: [
          'Mount the directory with `-v /srv/reports:/out:rw`',
          'Add `--privileged` and keep `--user 10001:10001`',
          'Add `--read-only` so that only the mount is writable',
          'Mount the directory at `/srv/reports` instead of `/out`',
        ],
        why: 'A bind mount keeps the ownership and mode of the host directory. `drwxr-xr-x` owned by uid 1000 lets only that user write, and the process is uid 10001. Either the directory must belong to the uid of the process, or the process must run as the owner. Bind mounts are read-write by default already, `--privileged` does not change the uid of the process, and the mount path is irrelevant.',
      },
    ],
  ),

  // ------------------------------------------------------ Unreachable service
  ...scenarioFamily(
    'dkr-troubleshooting-unreachable',
    4,
    'Trace the path of the request: host port, container interface, and the address the application is bound to.',
    [
      {
        key: 'listens-on-loopback',
        question:
          'Requests from the host to `http://localhost:3000/` fail with a connection error, although the container is up. What is the cause?',
        code: plain(`$ docker ps --filter name=notes --format '{{.Status}}  {{.Ports}}'
Up 4 minutes  0.0.0.0:3000->3000/tcp, [::]:3000->3000/tcp
$ docker logs --tail 1 notes
Server listening on http://127.0.0.1:3000
$ docker exec notes wget -q -O - http://127.0.0.1:3000/ping
pong`),
        correct:
          'The application listens only on the loopback address inside the container; it must listen on `0.0.0.0` to receive published traffic',
        wrong: [
          'The port is published for IPv6 as well, which makes the IPv4 mapping unusable; publish it with `-p 0.0.0.0:3000:3000`',
          'The application listens on port 3000 while the host forwards to port 80; publish it with `-p 3000:80` to match',
          'The image has no `EXPOSE 3000` instruction, so the mapping exists but carries no traffic; rebuild the image with it',
        ],
        why: 'Publishing works: the PORTS column shows host port 3000 mapped to container port 3000. Published traffic arrives on the network interface of the container, but the log shows the server bound to `127.0.0.1`, the loopback of the container, which is why only the request from inside succeeds. Bind the server to `0.0.0.0`. The mapping targets the right port, and `EXPOSE` is not needed for `-p`.',
      },
    ],
  ),

  // --------------------------------------------------------------- Disk space
  ...scenarioFamily(
    'dkr-troubleshooting-disk',
    2,
    'Before deleting anything, find out which kind of Docker object is using the space.',
    [
      {
        key: 'system-df',
        question:
          'A build on a CI server fails with the message below. Which command shows how much disk space Docker uses for images, containers, volumes and build cache, and how much of it can be reclaimed?',
        code: plain(
          `ERROR: failed to solve: ... write /var/lib/docker/...: no space left on device`,
        ),
        correct: '`docker system df`',
        wrong: ['`docker stats --no-stream`', '`docker system events`', '`docker ps --size --all`'],
        why: '`docker system df` summarizes the disk space used by the daemon per type of object, with a RECLAIMABLE column, and `-v` lists the individual items. `docker stats` shows live CPU and memory use, `docker system events` streams what happens on the daemon, and `docker ps --size` covers the writable layers of containers only, not images, volumes or build cache.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-troubleshooting-disk-prune',
    4,
    'Read which row holds the reclaimable space, then ask which objects each prune command removes by default.',
    [
      {
        key: 'unused-tagged-images',
        question:
          'After `docker system prune -f` the server is still almost full, and the summary looks as below. All images have tags, and most belong to old releases that no container uses. Which commands free the space held by those images?',
        code: plain(`$ docker system df
TYPE            TOTAL     ACTIVE    SIZE      RECLAIMABLE
Images          41        3         39.8GB    37.2GB (93%)
Containers      3         3         18.4MB    0B (0%)
Local Volumes   2         2         1.1GB     0B (0%)
Build Cache     0         0         0B        0B`),
        right: ['`docker image prune -a`', '`docker system prune -a`'],
        wrong: [
          '`docker system prune --volumes`',
          '`docker container prune`',
          '`docker builder prune`',
          '`docker image prune`',
        ],
        why: 'By default, pruning removes only dangling images, those without a tag. These images are tagged but unused, so the `-a` option is needed, on `docker image prune` or on `docker system prune`. The containers and volumes are all in use and hold little, the build cache is empty, and plain `docker image prune` repeats what the earlier system prune already did.',
      },
    ],
  ),

  // ------------------------------------------------------- Getting a shell
  ...scenarioFamily(
    'dkr-troubleshooting-debug-shell',
    3,
    'Decide whether there is a running container to enter, and what the image would run if you only add an argument.',
    [
      {
        key: 'exec-into-running',
        difficulty: 1,
        question: 'The container `cart` is running. What does the second command below do?',
        code: plain(`$ docker ps --filter name=cart --format '{{.Status}}'
Up 3 hours
$ docker exec -it cart sh`),
        correct: 'It starts an interactive shell as an additional process in the running container',
        wrong: [
          'It starts a second container from the same image with a shell as its command',
          'It replaces the main process of the container with an interactive shell',
          'It attaches the terminal to the output of the main process of the container',
        ],
        why: '`docker exec` runs an extra command inside a container that is already running, here a shell with a terminal, next to the main process. It sees the same file system, network and environment, which makes it the quickest way to look around. A new container comes from `docker run`, the main process is not replaced, and attaching to its output is `docker attach`.',
      },
      {
        key: 'override-entrypoint',
        question:
          'A container exits one second after every start, so the first command fails. Which command gives a shell in the file system of the image to look for the problem?',
        code: plain(`$ docker exec -it loader sh
(error: the container is not running)
$ docker image inspect --format '{{json .Config.Entrypoint}}' batch-loader:1.1
["/opt/loader/run.sh"]`),
        correct: '`docker run --rm -it --entrypoint sh batch-loader:1.1`',
        wrong: [
          '`docker start -i loader` followed by typing `sh`',
          '`docker attach loader` followed by typing `sh`',
          '`docker logs -f loader` followed by typing `sh`',
        ],
        why: '`docker exec` needs a running container, and this one never stays up. Starting a fresh container from the same image with `--entrypoint sh` replaces the failing script with a shell, so the files, permissions and environment can be examined and the script can be run by hand. Starting or attaching to the old container only runs or watches the failing entrypoint again, and `docker logs` is read-only.',
      },
      {
        key: 'arguments-go-to-entrypoint',
        difficulty: 4,
        question:
          'An engineer wants a shell in this image and runs the command shown, which fails with a message from the application about an unknown argument. Why, and what works?',
        code: plain(`$ docker image inspect --format '{{json .Config.Entrypoint}} {{json .Config.Cmd}}' geo-api:6.0
["/usr/local/bin/geo-api"] ["--config","/etc/geo/api.yaml"]
$ docker run --rm -it geo-api:6.0 sh
geo-api: unknown argument "sh"`),
        correct:
          'Arguments after the image name replace `CMD` and are passed to the `ENTRYPOINT`; use `--entrypoint sh` to replace the program itself',
        wrong: [
          'Arguments after the image name are added behind `CMD`; put `sh` in front of the image name so that it runs before the program',
          'The image contains no shell, which the application reports as an unknown argument; use `docker exec` on a stopped container',
          'The `-it` options are passed on to the application as arguments; leave them out so that `sh` is taken as the command',
        ],
        why: 'With an exec-form `ENTRYPOINT`, what follows the image name replaces `CMD` and becomes the arguments of the entrypoint, so the application was started as `geo-api sh`. The `--entrypoint` flag replaces the program, and the image `CMD` is then dropped. The error comes from the application, not from a missing shell, and `-it` are options of `docker run` that never reach the container.',
      },
    ],
  ),

  // ------------------------------------------------- Stats, top and events
  ...scenarioFamily(
    'dkr-troubleshooting-observe',
    2,
    'Pick the column that relates use to the allowed maximum, or the command that records what happened over time.',
    [
      {
        key: 'read-stats',
        question: 'Which container in this snapshot is closest to being killed for memory?',
        code: plain(`$ docker stats --no-stream
CONTAINER ID   NAME      CPU %     MEM USAGE / LIMIT     MEM %     NET I/O          BLOCK I/O     PIDS
3f9a1c0d7b22   search    182.40%   1.21GiB / 4GiB        30.25%    1.2GB / 3.4GB    12MB / 0B     64
a07c44e19d35   resize    4.10%     497.3MiB / 512MiB     97.13%    88MB / 12MB      0B / 0B       9
d2e8b6f0c1a4   cache     0.35%     2.02GiB / 15.6GiB     12.95%    410MB / 395MB    0B / 0B       5`),
        correct: '`resize`: it uses 97 percent of its 512 MiB limit',
        wrong: [
          '`search`: it uses the most CPU, 182 percent of one core',
          '`cache`: it uses the most memory in absolute terms, about 2 GiB',
          '`search`: it has the highest number of processes, 64',
        ],
        why: 'A container is killed for memory when it exceeds its own limit, so the figure to read is use relative to the limit: `resize` is at 497 of 512 MiB. `cache` uses more memory in absolute terms but only 13 percent of what it may use, and its limit equals the memory of the host, which is what the column shows when no limit is set. CPU use and process counts do not cause memory kills.',
      },
      {
        key: 'events',
        difficulty: 3,
        question:
          'A container was replaced during the night and its logs say nothing. An engineer wants to see what the daemon recorded for it in the last eight hours: kills with their signal, exits with their code, out-of-memory events and health changes. Which command shows that?',
        code: plain(`$ docker ps -a --filter name=render --format '{{.Names}}  {{.Status}}'
render  Up 5 hours`),
        correct: '`docker events --since 8h --filter container=render`',
        wrong: [
          '`docker logs --since 8h --details render`',
          '`docker top render --since 8h`',
          '`docker stats --all --no-stream render`',
        ],
        why: '`docker events` reports what the daemon did and observed: `kill` with the signal, `die` with the exit code, `oom`, `health_status`, `start`, `stop` and more. `--since` replays recent events, of which the daemon keeps a limited number, and the filter narrows them to one container. `docker logs` holds application output, `docker top` lists current processes, and `docker stats` shows current use.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-troubleshooting-live-tools',
    2,
    'One command reports resource use, another lists processes; neither reads logs or stored state.',
    [
      {
        key: 'usage-and-processes',
        question:
          'A running container is slow. An engineer wants its current CPU and memory use, and a list of the processes running in it, without installing anything in the container. Which commands provide that?',
        code: plain(`$ docker ps --filter name=ocr --format '{{.Names}}  {{.Status}}'
ocr  Up 2 days`),
        right: ['`docker stats ocr`', '`docker top ocr`'],
        wrong: [
          '`docker logs -f ocr`',
          '`docker system df -v`',
          '`docker port ocr`',
          '`docker history ocr`',
        ],
        why: '`docker stats` streams CPU, memory, network and block I/O figures and the number of processes per container, and `docker top` lists the processes of a container as the host sees them, so no tool is needed in the image. `docker logs` shows output, `docker system df` disk use, `docker port` the published ports, and `docker history` the layers of an image.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const productionQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'dkr-security': security,
  'dkr-troubleshooting': troubleshooting,
};
