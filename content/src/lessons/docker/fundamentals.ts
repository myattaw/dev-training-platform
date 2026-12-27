import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS = 'Docker Engine and Docker Desktop as of December 2026';

const containersImagesLesson: LessonSource = {
  skillId: 'dkr-containers-images',
  version: 1,
  versions: VERSIONS,
  summary:
    'What a container really is (an isolated process on a shared kernel), what an image is (read-only layers plus configuration), how a container moves through its life, what disappears when it is removed, and the open standards that let any tool build, store and run the same image.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Software that works on one machine and fails on the next usually fails because of what surrounds it: a different library version, a missing tool, another configuration file. A container solves this by shipping the application together with all the files it needs, and by running it in a way that hides the rest of the machine from it.',
    },
    {
      kind: 'paragraph',
      text: 'A container is not a small computer. It is an ordinary process (or a few processes) of the host, started with two features of the Linux kernel. Namespaces give the process its own view of the system: its own process IDs, network interfaces, mount points, host name and users, so it cannot see what is outside. Control groups, or cgroups, meter and limit what the process may use: memory, CPU, disk input and output. There is no second operating system. Every container on a machine runs on the one kernel of that machine.',
    },
    {
      kind: 'paragraph',
      text: 'That is the difference from a virtual machine (VM). A VM emulates hardware and boots a complete guest operating system with its own kernel.',
    },
    {
      kind: 'list',
      items: [
        'Start-up: a container starts as fast as its process; a VM has to boot.',
        'Weight: a container adds almost nothing to the process; every VM carries a whole operating system in memory and on disk, so far fewer fit on one host.',
        'Isolation: a VM has its own kernel behind a hypervisor, a stronger wall. Containers share one kernel, so a kernel flaw concerns all of them.',
        'Kernel: a container cannot choose its kernel, load kernel modules or run a program built for another operating system. A VM can.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Because a Linux container needs a Linux kernel, Docker Desktop on macOS and Windows quietly runs a lightweight Linux virtual machine and puts the containers inside it. The `docker` command you type still runs on your own system; the containers share the kernel of that hidden VM. In practice the two are combined everywhere: cloud servers are VMs that each run many containers.',
    },
    {
      kind: 'paragraph',
      text: 'The files a container starts from come from an image. An image is a read-only package made of two parts: a stack of file system layers, where each layer holds the files that one build step added, changed or deleted, and a configuration that records how to start the application (default command, working directory, environment variables, user). Layers are identified by a digest of their content, so a layer that several images have in common is downloaded and stored once.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TB
  subgraph one[Container one]
    W1[Writable layer of container one]
  end
  subgraph two[Container two]
    W2[Writable layer of container two]
  end
  subgraph image[Image: read-only, shared by both]
    L3[Layer 3: application files]
    L2[Layer 2: libraries]
    L1[Layer 1: base file system]
    L3 --> L2 --> L1
  end
  W1 --> L3
  W2 --> L3`,
      caption:
        'Two containers started from one image. Each has its own thin writable layer on top; underneath, both read the same three read-only image layers, which exist on disk once.',
    },
    {
      kind: 'paragraph',
      text: 'When a container is created, Docker adds one thin writable layer on top of the image layers. Reads fall through to the image; every write lands in the writable layer. If the container changes a file that comes from the image, the file is first copied up into the writable layer and the copy is changed. This is called copy-on-write. The image never changes, which is why a hundred containers can share it, and why a change made inside one container is invisible to all the others.',
    },
    {
      kind: 'paragraph',
      text: 'Three words are easy to mix up. An image is the template. A container is one running (or stopped) instance of it, with its own writable layer, name and settings. A registry is a server that stores images so they can be pushed from one machine and pulled on another; Docker Hub is the default one. A registry never runs anything.',
    },
    {
      kind: 'diagram',
      mermaid: `stateDiagram-v2
  [*] --> Created: docker create
  Created --> Running: docker start
  Running --> Paused: docker pause
  Paused --> Running: docker unpause
  Running --> Exited: main process ends or docker stop
  Exited --> Running: docker start
  Created --> [*]: docker rm
  Exited --> [*]: docker rm`,
      caption:
        'The life of a container: created, then running; from running it can be paused and resumed, or its main process ends and it is exited; an exited container can be started again; removing a created or exited container deletes it for good.',
    },
    {
      kind: 'paragraph',
      text: 'A container lives exactly as long as its main process. `docker create` makes the container without starting anything (state created); `docker start` runs the main process (running); `docker run` does both. `docker pause` freezes the processes in memory and `docker unpause` lets them continue. When the main process ends, by itself or because of `docker stop`, the container is exited: no process, but the container still exists, with its writable layer, and `docker start` runs it again. Only `docker rm` deletes it, and then the writable layer is gone for good.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Removing a container deletes everything it wrote to its writable layer and every setting that was given when it was created. What survives is what lives outside the container: the image, named volumes and directories mounted from the host. Data you care about must never exist only in the writable layer.',
    },
    {
      kind: 'paragraph',
      text: 'Docker made containers popular, but the formats are open standards of the Open Container Initiative (OCI), a Linux Foundation project. Three specifications matter: the image specification (what an image is: a manifest, a configuration and layers), the distribution specification (the registry API for pushing and pulling) and the runtime specification (how to run a container from an unpacked image, called a file system bundle). Because tools agree on these, an image built with Docker can be stored in any standard registry and run by another runtime, for example by containerd on a Kubernetes node.',
    },
    {
      kind: 'paragraph',
      text: 'Docker Engine itself is a chain of programs. The `docker` command is a client: it turns what you type into a request to an API. The daemon, `dockerd`, is the background service that receives the request and manages images, containers, networks and volumes. It hands the container lifecycle to containerd, and containerd calls a small runtime, by default runc, which asks the kernel for the namespaces and cgroups and starts the process.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'PracStack cannot run containers for you. Install Docker Desktop or Docker Engine and type the commands of the worked examples on your own machine: watching a file disappear with its container teaches more than reading about it.',
    },
  ],
  concepts: [
    {
      term: 'Namespaces',
      text: 'A kernel feature that gives a process a private view of one kind of resource: process IDs, network, mounts, host name, users. Inside a new PID namespace the first process is number 1 and nothing outside is visible, although the host sees the same process under an ordinary ID. Namespaces decide what a container can see.',
    },
    {
      term: 'Control groups (cgroups)',
      text: 'A kernel feature that accounts for and limits the resources of a group of processes: memory, CPU, disk and more. Cgroups decide how much a container can use. They hide nothing, and without a limit a container may use everything the host has.',
    },
    {
      term: 'Shared kernel',
      text: 'An image contains user-space files only: programs, libraries, configuration. It never contains a kernel. A container based on an Ubuntu image on a Fedora host is Ubuntu files running on the Fedora kernel, and `uname -r` inside it reports the kernel of the host.',
    },
    {
      term: 'Image layers and configuration',
      text: 'An image is an ordered stack of read-only layers plus a configuration with the defaults for starting it. Layers are content-addressed and shared between images and containers, so ten images on the same base store that base once.',
    },
    {
      term: 'Writable container layer and copy-on-write',
      text: 'Each container gets its own thin layer for changes. New files are written there; a file from the image is copied up on its first modification and changed in the copy. The layer belongs to one container and is deleted with it.',
    },
    {
      term: 'Registry',
      text: 'A service that stores and distributes images. `docker pull` downloads from it, `docker push` uploads to it, and `docker run` pulls automatically when an image is missing locally. Containers are never stored in a registry.',
    },
    {
      term: 'Container states',
      text: 'Created (exists, nothing started), running, paused (processes frozen, memory kept), exited (main process ended, container kept). `docker ps` lists running containers and `docker ps -a` lists all. A removed container is not a state: it no longer exists.',
    },
    {
      term: 'OCI specifications',
      text: 'The image, distribution and runtime specifications of the Open Container Initiative. They are the reason images are not tied to Docker: build tools, registries and runtimes from different vendors exchange the same images, and a low-level runtime can be replaced by another that follows the runtime specification.',
    },
    {
      term: 'Client, daemon, containerd, runc',
      text: 'The `docker` client sends API requests; `dockerd` manages Docker objects; containerd supervises containers; runc creates them. If the client reports that it cannot connect to the daemon, the service is not running or not reachable, whatever images are stored.',
    },
  ],
  examples: [
    {
      title: 'One process, seen from inside and from outside',
      goal: 'Show on a Linux host that a container is a host process with a private view, running on the host kernel.',
      code: text(`$ docker run -d --name ticker alpine:3.21 sleep 900
$ docker exec ticker ps
PID   USER     TIME  COMMAND
    1 root      0:00 sleep 900
    7 root      0:00 ps
$ pgrep -a sleep
21877 sleep 900
$ docker exec ticker uname -r
6.11.0-13-generic
$ uname -r
6.11.0-13-generic`),
      steps: [
        '`docker run -d` starts a container whose main process is `sleep 900`, in the background.',
        'Inside the container, `ps` sees two processes, and `sleep` is number 1: the container has its own PID namespace.',
        'On the host, `pgrep` finds the very same `sleep` under process ID 21877. The container is not hidden from the host; the host is hidden from the container.',
        'Both `uname -r` calls print the same version, because there is only one kernel. On macOS or Windows the container would report the kernel of the Docker Desktop virtual machine instead.',
      ],
    },
    {
      title: 'Two containers, one image',
      goal: 'See that containers share image layers but not their changes, and what that costs on disk.',
      code: text(`$ docker run -d --name left nginx:1.27
$ docker run -d --name right nginx:1.27
$ docker exec left sh -c 'echo hello > /usr/share/nginx/html/hello.txt'
$ docker exec right ls /usr/share/nginx/html
50x.html
index.html
$ docker ps -s --format 'table {{.Names}}\\t{{.Size}}'
NAMES     SIZE
right     1.09kB (virtual 192MB)
left      1.1kB (virtual 192MB)`),
      steps: [
        'Both containers are created from the same image, so they read the same layers.',
        'The file written in `left` goes to the writable layer of `left`. `right` lists only the two files that come from the image.',
        'With `-s`, the first size is the writable layer of each container and the virtual size adds the shared image data. The two containers together use about 192 MB plus two kilobytes, not 384 MB.',
        'A third container from this image would again cost only its own writable layer.',
      ],
    },
    {
      title: 'Stop keeps, remove deletes',
      goal: 'Follow one file through stop, start and remove.',
      code: text(`$ docker run -d --name scratch alpine:3.21 sleep 900
$ docker exec scratch sh -c 'echo kept > /root/memo.txt'
$ docker stop scratch
$ docker ps -a --format 'table {{.Names}}\\t{{.Status}}'
NAMES     STATUS
scratch   Exited (137) 3 seconds ago
$ docker start scratch
$ docker exec scratch cat /root/memo.txt
kept
$ docker rm -f scratch
$ docker run -d --name scratch alpine:3.21 sleep 900
$ docker exec scratch cat /root/memo.txt
cat: can't open '/root/memo.txt': No such file or directory`),
      steps: [
        'The memo is written to the writable layer of the container.',
        '`docker stop` ends the main process. The container is exited but still listed by `docker ps -a`, and it still owns its writable layer.',
        '`docker start` runs the same container again, and the memo is there.',
        '`docker rm -f` deletes the container. The next `docker run` uses the same name, but it is a new container with a new, empty writable layer on the unchanged image, so the memo is gone.',
      ],
    },
    {
      title: 'Looking inside an image',
      goal: 'See the two parts of an image: layers and configuration.',
      code: text(`$ docker image inspect --format '{{len .RootFS.Layers}}' nginx:1.27
7
$ docker image inspect --format '{{json .Config.Cmd}}' nginx:1.27
["nginx","-g","daemon off;"]
$ docker image inspect --format '{{json .Config.ExposedPorts}}' nginx:1.27
{"80/tcp":{}}`),
      steps: [
        '`docker image inspect` prints the stored description of an image as JSON; `--format` picks one field.',
        'The first command counts the file system layers (the number can differ for the version you pull).',
        'The other two read the configuration: the default command that a container runs when you give none, and the port the image documents.',
        'Nothing here is running. An image is data at rest until a container is created from it.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Treating a container as a small virtual machine',
      text: 'Learners expect a container to boot, to have its own kernel, or to keep running like a server after its program ends. A container is its main process: when that process exits, the container is exited, and the kernel is always the one of the host. If you need another kernel, kernel modules or another operating system, you need a virtual machine.',
    },
    {
      title: 'Keeping data in the writable layer',
      text: 'A database started without a volume appears to work for weeks, until the container is removed for an upgrade and the data goes with it. The writable layer is scratch space tied to one container. Put data in a volume and pass configuration in from outside, so that the container can be thrown away and recreated at any time.',
    },
    {
      title: 'Expecting changes in a container to change the image',
      text: 'Installing a tool with `docker exec` or editing a file inside a running container changes that one container only. New containers from the image start without the change, because image layers are read-only. A lasting change belongs in the image, which means building a new image.',
    },
    {
      title: 'Adding up image and container sizes',
      text: 'Ten containers from a 200 MB image do not use 2 GB, and two images on the same base do not store the base twice. Shared layers exist once. Only the writable layers and the layers that differ are extra.',
    },
    {
      title: 'Believing that images only run with Docker',
      text: 'People speak of Docker images, but what Docker builds is an OCI image. Any registry and any runtime that follow the OCI specifications can store and run it without Docker being installed. Docker is one implementation, and its own engine delegates to containerd and runc.',
    },
  ],
  patterns: [
    {
      title: 'What containers are good at, and what they are not',
      text: 'Containers shine for stateless services that are replicated and replaced often, for short jobs that run and exit, and for pinning a tool chain so that a laptop, a CI system and a server run identical files. They are a poor fit when the workload needs its own kernel or strong isolation from untrusted neighbors, and they need extra care (volumes) for anything that stores data.',
    },
  ],
  docs: [
    doc('Docker overview', 'https://docs.docker.com/get-started/docker-overview/'),
    doc(
      'What is a container?',
      'https://docs.docker.com/get-started/docker-concepts/the-basics/what-is-a-container/',
    ),
    doc(
      'Storage drivers: images, layers and copy-on-write',
      'https://docs.docker.com/engine/storage/drivers/',
    ),
    doc(
      'Alternative container runtimes',
      'https://docs.docker.com/engine/daemon/alternative-runtimes/',
    ),
    doc('About the Open Container Initiative', 'https://opencontainers.org/about/overview/'),
  ],
};

const cliLesson: LessonSource = {
  skillId: 'dkr-cli',
  version: 1,
  versions: VERSIONS,
  summary:
    'The everyday Docker commands: starting containers with `docker run` and its common options, looking at them with `ps`, `logs`, `exec` and `inspect`, stopping and removing them, choosing a restart policy, and cleaning up what is no longer used.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Almost everything starts with `docker run`. Its shape is `docker run [OPTIONS] IMAGE [COMMAND]`. Options for Docker come before the image name. Anything after the image name is the command for the container and replaces the default command stored in the image. An option typed after the image is therefore not an option at all: it is handed to the program in the container.',
    },
    {
      kind: 'paragraph',
      text: '`docker run` creates a new container and starts it. If the image is not on your machine, Docker first tells you that it cannot find the image locally and pulls it from the registry; if a local copy exists it is used as it is, without looking for a newer one. Each `docker run` makes a new container, so running it three times leaves three containers.',
    },
    {
      kind: 'list',
      items: [
        '`-d` (detached): run in the background, print the container ID and return. Without it the terminal stays attached to the output of the container.',
        '`-i` keeps standard input open and `-t` allocates a terminal; together, `-it`, they give an interactive session such as a shell.',
        '`--name NAME`: a name for later commands. Names are unique on a host; without the option Docker invents one.',
        '`--rm`: delete the container, with its writable layer and its captured output, as soon as it exits.',
        '`-p HOST_PORT:CONTAINER_PORT`: publish a port. The host side comes first. `-p 127.0.0.1:HOST_PORT:CONTAINER_PORT` binds it to one host address; with no address, all host addresses listen.',
        '`-e NAME=value`: set an environment variable. `-e NAME` alone copies the value from the shell that runs `docker`. `--env-file FILE` reads one variable per line.',
        '`-v SOURCE:PATH_IN_CONTAINER`: mount a volume or a host directory into the container; a trailing `:ro` makes it read-only. Volumes have their own lesson.',
        '`--restart POLICY`: what Docker does when the container exits or the daemon starts.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'A container does not inherit the environment of your shell. It starts with the variables of its image plus what `-e` and `--env-file` add, and nothing else. In an env file, a line `NAME=value` sets a value, a line that begins with `#` is a comment, and a line with a bare name takes the value from your shell, exactly like `-e NAME`.',
    },
    {
      kind: 'paragraph',
      text: 'Once containers exist, a few commands show what they are doing. `docker ps` lists running containers; `docker ps -a` lists all of them, including created and exited ones. The STATUS column shows the state and, for an exited container, the exit code of the main process in parentheses: 0 means success, anything else an error. The PORTS column shows a published port with an arrow, such as `0.0.0.0:8088->80/tcp`; a port without an arrow is only documented by the image and is not reachable from the host.',
    },
    {
      kind: 'paragraph',
      text: 'Docker records what the main process writes to standard output and standard error. `docker logs NAME` prints that record, also for a detached or an exited container, and `docker logs -f NAME` keeps following new lines. `docker inspect NAME` prints the complete configuration and state as JSON, and `--format` extracts single fields. `docker images` lists the images stored locally; images are separate objects, and removing a container never removes its image.',
    },
    {
      kind: 'paragraph',
      text: 'Two commands connect you to a running container, and they are very different. `docker exec` starts an additional process inside it, for example `docker exec -it NAME sh` for a shell; when that process ends, the container carries on. `docker attach` starts nothing: it connects your terminal to the main process itself, so what you type, including Ctrl-C, goes to the application. To look around, use `exec`.',
    },
    {
      kind: 'paragraph',
      text: 'To end a container, `docker stop` sends SIGTERM to the main process, a signal that a program can catch in order to finish its work. If the process is still alive after a grace period, 10 seconds by default for Linux containers and adjustable with `-t SECONDS`, Docker sends SIGKILL, which cannot be caught. `docker kill` skips the polite part and sends SIGKILL at once (or another signal chosen with `-s`). Either way the container is then exited, not gone. `docker rm` removes an exited container, and `docker rm -f` kills and removes a running one.',
    },
    {
      kind: 'paragraph',
      text: 'A restart policy tells the daemon when to start a container again without you. The default is `no`. With `on-failure`, optionally written `on-failure:N` to limit the attempts, a container is restarted when it exits with a non-zero code. With `always` it is restarted whenever it exits, and it is started when the daemon starts, even if you had stopped it by hand. `unless-stopped` is the same, except that a container which was stopped stays stopped when the daemon comes back. Under every policy a manual `docker stop` is respected for the moment: the container is not started again right away.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TD
  D[Docker daemon starts, for example after a reboot] --> P{Restart policy of the container}
  P -->|no| N[Not started]
  P -->|always| A[Started, even if it had been stopped by hand]
  P -->|unless-stopped| U{Was it stopped before the daemon went down?}
  U -->|yes| S[Stays stopped]
  U -->|no| R[Started]`,
      caption:
        'What happens to a container when the daemon starts: with policy no it is not started; with always it is started even after a manual stop; with unless-stopped it is started only if it had not been stopped before.',
    },
    {
      kind: 'paragraph',
      text: 'Nothing is cleaned up automatically. Exited containers keep their writable layers, and old images stay on disk. `docker system df` reports how much space images, containers, volumes and build cache use and how much could be reclaimed. `docker container prune` removes all stopped containers. `docker image prune` removes dangling images, meaning images without a tag that no container refers to; with `-a` it removes every image that no container uses. `docker system prune` combines stopped containers, unused networks, dangling images and unused build cache; `-a` extends it to all unused images, and `--volumes` adds anonymous volumes. Named volumes are not pruned by it.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Nothing in this lesson runs in the browser. Open a terminal on your own machine and type every command of the worked examples, then change one option at a time and predict the result before pressing Enter.',
    },
  ],
  concepts: [
    {
      term: 'Foreground, detached and interactive',
      text: 'In the foreground (the default) your terminal shows the output of the container and is occupied until the container ends. Detached (`-d`) returns at once and you read the output with `docker logs`. Interactive (`-it`) also connects your keyboard and a terminal. A shell started without `-i` has no input, so it ends immediately and the container exits.',
    },
    {
      term: 'Port publishing',
      text: 'A container has its own network view, so a server inside it is not reachable from the host until a port is published with `-p`. The mapping is fixed when the container is created: to change it, remove the container and run a new one. One host port can be published only once per address, while many containers can listen on the same port inside.',
    },
    {
      term: 'Environment variables',
      text: 'The standard way to configure a container at start. `-e` sets one variable, `--env-file` many. Variables belong to the container, not to the image, so a new container needs them again.',
    },
    {
      term: 'exec versus attach',
      text: '`exec` runs a new command next to the main process and needs a running container; the command is not repeated if the container restarts. `attach` connects to the main process and opens no shell. For a stopped container, use `docker logs`, or start it first.',
    },
    {
      term: 'stop versus kill',
      text: '`stop` is SIGTERM, a grace period, then SIGKILL. `kill` is SIGKILL immediately by default. A program that is killed cannot save anything, and its exit status is 137 (128 plus signal number 9). Prefer `stop`, and give a slow program more time with `-t`.',
    },
    {
      term: 'Restart policies',
      text: '`no`, `on-failure`, `always` and `unless-stopped`. A policy keeps a container, so it cannot be combined with `--rm`: Docker rejects the command. Choose `on-failure` for jobs that should end when they succeed, and `unless-stopped` for services that should survive crashes and reboots but respect a deliberate stop.',
    },
    {
      term: 'Dangling and unused images',
      text: 'A dangling image has no tag and is not used by any container; rebuilding under the same tag leaves the previous image dangling. An unused image may well have a tag: nothing runs from it. The prune commands treat the two differently, which is why `-a` exists.',
    },
  ],
  examples: [
    {
      title: 'A web server in the background',
      goal: 'Start nginx detached, publish it on a host port, and check on it.',
      code: text(`$ docker run -d --name hello-web -p 8088:80 nginx:1.27
Unable to find image 'nginx:1.27' locally
1.27: Pulling from library/nginx
(layers are downloaded)
Status: Downloaded newer image for nginx:1.27
f2a1c0d9e8b7a6f5e4d3c2b1a0f9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a2f1
$ docker ps --format 'table {{.Names}}\\t{{.Status}}\\t{{.Ports}}'
NAMES       STATUS         PORTS
hello-web   Up 9 seconds   0.0.0.0:8088->80/tcp, [::]:8088->80/tcp
$ curl -s -o /dev/null -w '%{http_code}\\n' http://localhost:8088
200
$ docker logs hello-web`),
      steps: [
        'The image is not present, so Docker pulls it, then creates and starts the container. The long value is the container ID that `-d` prints.',
        '`-p 8088:80` forwards port 8088 of the host to port 80 of the container. The PORTS column confirms it with an arrow, on all IPv4 and IPv6 addresses of the host.',
        'The request to `localhost:8088` is answered by nginx inside the container.',
        '`docker logs` prints what nginx wrote, including the request just made. Add `-f` to keep watching.',
      ],
    },
    {
      title: 'A throwaway shell, and a shell in a running container',
      goal: 'Use `-it` and `--rm` for experiments, and `exec` to look inside something that is already running.',
      code: text(`$ docker run -it --rm --name sandbox alpine:3.21 sh
/ # cat /etc/alpine-release
3.21.2
/ # exit
$ docker ps -a --format '{{.Names}}'
hello-web
$ docker exec -it hello-web sh
# ls /usr/share/nginx/html
50x.html  index.html
# exit
$ docker ps --format '{{.Names}}: {{.Status}}'
hello-web: Up 4 minutes`),
      steps: [
        'The first command starts a new container whose main process is an interactive shell. Leaving the shell ends the main process, the container exits, and `--rm` deletes it: `docker ps -a` no longer lists `sandbox`.',
        '`docker exec -it hello-web sh` starts a second process, a shell, inside the web server container.',
        'Leaving that shell ends only the shell. The main process, nginx, was never touched, and the container is still up.',
      ],
    },
    {
      title: 'Passing configuration',
      goal: 'Set variables with an env file and with `-e`.',
      code: text(`$ cat local.env
# values for my laptop
GREETING=hei
PLANET
$ export PLANET=mars
$ export SECRET_PLAN=none
$ docker run --rm --env-file local.env -e MOOD=calm alpine:3.21 printenv GREETING PLANET MOOD SECRET_PLAN
hei
mars
calm`),
      steps: [
        'The comment line is ignored. `GREETING` gets the value written in the file.',
        '`PLANET` has no value in the file, so Docker copies the value from the shell, where it was exported.',
        '`MOOD` is added by `-e`.',
        '`SECRET_PLAN` is exported in the shell but named nowhere on the command line, so the container does not have it and `printenv` prints nothing for it.',
      ],
    },
    {
      title: 'Stop, remove, clean up',
      goal: 'End the web server politely and reclaim the disk space.',
      code: text(`$ docker stop hello-web
hello-web
$ docker ps -a --format 'table {{.Names}}\\t{{.Status}}'
NAMES       STATUS
hello-web   Exited (0) 5 seconds ago
$ docker rm hello-web
hello-web
$ docker system df
TYPE            TOTAL     ACTIVE    SIZE      RECLAIMABLE
Images          2         0         199.9MB   199.9MB (100%)
Containers      0         0         0B        0B
Local Volumes   0         0         0B        0B
Build Cache     0         0         0B        0B
$ docker image prune -a`),
      steps: [
        'nginx handles SIGTERM, so it shuts down at once and exits with code 0. A program that ignores the signal would take the whole grace period and show `Exited (137)`.',
        'The exited container still exists and still holds the name `hello-web` until `docker rm`.',
        '`docker system df` shows two images that no container uses. They have tags, so a plain `docker image prune` would keep them.',
        '`docker image prune -a` asks for confirmation and then removes every image without a container.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Reading `-p` backwards, or leaving it out',
      text: 'The host port is first: `-p 8088:80` means port 8088 outside and port 80 inside. A container started without `-p` is not reachable from the host, even though `docker ps` shows a port such as `80/tcp`, and a port cannot be added to an existing container. Remove it and run it again with the option.',
    },
    {
      title: 'Putting options after the image name',
      text: 'In `docker run nginx:1.27 -d`, the `-d` is passed to the container as its command instead of detaching. Everything that configures Docker goes between `run` and the image.',
    },
    {
      title: 'Expecting the container to see the variables of the shell',
      text: 'Exporting a variable and then running a container does not pass it on. Name it with `-e NAME`, give it a value with `-e NAME=value`, or list it in an env file.',
    },
    {
      title: 'Using `docker attach` to look around',
      text: 'Attach connects to the main process. There is no shell, and Ctrl-C is delivered to the application, which usually stops the container. Use `docker exec -it NAME sh` to explore and `docker logs -f NAME` to watch output.',
    },
    {
      title: 'Forgetting that stopped containers still exist',
      text: 'A stopped container keeps its name, its writable layer and its logs. Running `docker run --name` with the same name again fails because the name is taken: start the old container with `docker start`, or remove it first. The opposite trap is `--rm` on a job whose output you need later: once the container is deleted, `docker logs` has nothing to show.',
    },
  ],
  api: [
    {
      name: 'docker run',
      signature: 'docker run [OPTIONS] IMAGE [COMMAND]',
      summary: 'Create and start a new container, pulling the image if needed.',
    },
    {
      name: 'docker ps',
      signature: 'docker ps [-a]',
      summary: 'List running containers; `-a` includes stopped ones.',
    },
    {
      name: 'docker logs',
      signature: 'docker logs [-f] CONTAINER',
      summary: 'Print the recorded output of the main process; `-f` follows it.',
    },
    {
      name: 'docker exec',
      signature: 'docker exec [-it] CONTAINER COMMAND',
      summary: 'Run an additional command in a running container.',
    },
    {
      name: 'docker stop / docker kill',
      signature: 'docker stop [-t SECONDS] CONTAINER',
      summary: 'SIGTERM, then SIGKILL after the grace period; `kill` sends SIGKILL at once.',
    },
    {
      name: 'docker rm',
      signature: 'docker rm [-f] CONTAINER',
      summary: 'Delete a stopped container; `-f` also kills a running one.',
    },
    {
      name: 'docker inspect',
      signature: "docker inspect [--format '...'] NAME",
      summary: 'Print configuration and state as JSON, or selected fields.',
    },
    {
      name: 'docker system df / prune',
      signature: 'docker system prune [-a] [--volumes]',
      summary: 'Report disk usage; remove stopped containers, unused networks, images and cache.',
    },
  ],
  docs: [
    doc(
      'docker container run reference',
      'https://docs.docker.com/reference/cli/docker/container/run/',
    ),
    doc('Running containers', 'https://docs.docker.com/engine/containers/run/'),
    doc(
      'Start containers automatically (restart policies)',
      'https://docs.docker.com/engine/containers/start-containers-automatically/',
    ),
    doc('Publishing ports', 'https://docs.docker.com/engine/network/port-publishing/'),
    doc(
      'docker container stop reference',
      'https://docs.docker.com/reference/cli/docker/container/stop/',
    ),
    doc('Prune unused Docker objects', 'https://docs.docker.com/engine/manage-resources/pruning/'),
  ],
};

export const fundamentalsLessons: readonly LessonSource[] = [containersImagesLesson, cliLesson];
