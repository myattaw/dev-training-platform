import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Container fundamentals: what containers and images are (dkr-containers-images)
 * and running containers with the Docker CLI (dkr-cli). Commands and output are
 * shown as text; nothing runs, so every key is reviewed by hand against the
 * Docker documentation (Docker Engine and Docker Desktop as of December 2026).
 */

// ------------------------------------------------------------------ dkr-containers-images
const containersImages: readonly QuestionSource[] = [
  ...scenarioFamily(
    'dkr-containers-images-what-is',
    1,
    'Look at where the program shows up and under which process ID. What does that say about what a container is made of?',
    [
      {
        key: 'host-process',
        question:
          'On a Linux server a container is started and the host process list is searched. What does the result show about containers?',
        code: plain(`$ docker run -d --name webfront nginx:1.27
8c1f0a6d3b7e5f4a9d2c1b0e7f6a5d4c3b2a1908f7e6d5c4b3a2918070605f4e
$ pgrep -a nginx
4127 nginx: master process nginx -g daemon off;
4183 nginx: worker process`),
        correct: 'A container is an ordinary process of the host, started with extra isolation',
        wrong: [
          'A container is a small virtual machine whose processes the host lists as guests',
          'A container copies its programs onto the host, where they are installed and run',
          'A container is a stored file system, and `pgrep` is reading the names in its files',
        ],
        why: 'The nginx processes appear in the process list of the host because they are host processes: the kernel that runs them is the kernel of the host. What makes them a container is the isolation the kernel applies to them (their own view of processes, network and files). No guest operating system is booted, nothing is installed on the host, and `pgrep` lists running processes, not files.',
      },
      {
        key: 'pid-namespace',
        difficulty: 2,
        question:
          'The host of this session runs hundreds of processes. Why does the command inside the container list only itself, as process 1?',
        code: plain(`$ docker run --rm alpine:3.20 ps
PID   USER     TIME  COMMAND
    1 root      0:00 ps`),
        correct: 'The container has its own PID namespace, so it sees only its own processes',
        wrong: [
          'The container booted its own kernel, which has started only this one process',
          'A cgroup limits the container to one process, so the others were not started',
          'The `ps` in the image is a reduced version that prints one line of output',
        ],
        why: 'Namespaces give a process its own view of a kernel resource. In a new PID namespace the first process is number 1 and processes outside the namespace are invisible, although on the host the same process has an ordinary, much higher ID. There is no second kernel. Cgroups meter and limit resources such as memory and CPU; they do not hide processes. The `ps` program is not the reason: it prints whatever the kernel shows it.',
      },
      {
        key: 'namespace-vs-cgroup',
        difficulty: 4,
        question:
          'Two containers run on one host. `search` cannot see any process of `thumbs`, yet when `thumbs` converts a large batch it uses every CPU core and `search` answers slowly. Neither container was started with resource options. Which statement explains both observations?',
        code: plain(`$ docker run -d --name thumbs pixelforge/thumbnailer:4.2
$ docker run -d --name search pixelforge/search-api:1.9
$ docker exec search ps
PID   USER     TIME  COMMAND
    1 app       0:03 search-api
   14 app       0:00 ps`),
        correct:
          'Namespaces limit what `search` can see; with no cgroup limit, `thumbs` may use all host CPU',
        wrong: [
          'Namespaces give each container its own CPU cores, so the slowdown must be a network fault',
          'Cgroups hide the processes of `thumbs`; namespaces should have capped its share of the CPU',
          'Each container runs its own kernel, so `thumbs` cannot influence how `search` is scheduled',
        ],
        why: 'The two mechanisms do different jobs. Namespaces isolate what a process can see (process IDs, network interfaces, mounts, host name), which is why `ps` in `search` lists only its own processes. Control groups (cgroups) account for and limit what a group of processes can use. Both containers are scheduled by the one host kernel, and without a limit a container may use as much CPU as the host has. Mixing up the two roles, or assuming separate kernels, explains neither observation.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-containers-images-kernel',
    2,
    'An image brings files. Ask which kernel is actually executing the process.',
    [
      {
        key: 'same-kernel',
        question:
          'The first command runs on a Linux host, the second in a container on that host. Why do both print the same version?',
        code: plain(`$ uname -r
6.8.0-51-generic
$ docker run --rm alpine:3.20 uname -r
6.8.0-51-generic`),
        correct: 'Containers have no kernel of their own; they run on the kernel of the host',
        wrong: [
          'The Alpine image ships that kernel version, which happens to match the host',
          'Docker copies the kernel of the host into every image when it is pulled',
          'The `--rm` flag makes the command run on the host instead of in a container',
        ],
        why: '`uname -r` asks the running kernel for its version. A container is a process on the host kernel, so the answer is the version of the host, whatever distribution the image is based on. An image contains user-space files (programs, libraries, configuration), not a kernel, and Docker adds none. `--rm` only removes the container after it exits.',
      },
      {
        key: 'desktop-vm',
        difficulty: 3,
        question:
          'A developer runs these two commands in a terminal on a Mac with Docker Desktop. What explains the second result?',
        code: plain(`$ uname -s
Darwin
$ docker run --rm alpine:3.20 uname -s
Linux`),
        correct: 'Docker Desktop runs Linux containers inside a small Linux virtual machine',
        wrong: [
          'The macOS kernel offers Linux namespaces and cgroups and reports itself as Linux',
          'The Alpine image contains a Linux kernel that is started for each new container',
          'The command was sent to a Linux server at the registry and executed over there',
        ],
        why: 'A Linux container needs a Linux kernel. macOS and Windows do not provide Linux namespaces and cgroups, so Docker Desktop manages a lightweight Linux virtual machine, runs the Docker daemon in it, and the containers share the kernel of that machine. The `docker` command in the terminal is only the client. Images still carry no kernel, and a registry stores images; it does not run them.',
      },
      {
        key: 'older-host-kernel',
        difficulty: 4,
        question:
          'The image in this session is based on Ubuntu 24.04, a release that is normally installed with a 6.8 kernel. Why does the program complain about the kernel anyway?',
        code: plain(`$ uname -r
4.18.0-553.el8.x86_64
$ docker run --rm fluxmeter/collector:7.0
collector: fatal: this build requires Linux kernel 5.10 or newer
$ docker run --rm fluxmeter/collector:7.0 cat /etc/os-release | head -1
PRETTY_NAME="Ubuntu 24.04.1 LTS"`),
        correct:
          'The image supplies only user-space files; the process runs on the 4.18 host kernel',
        wrong: [
          'The 6.8 kernel in the image could not boot because the container was started without `-it`',
          'Docker emulates the older kernel for compatibility until the image is rebuilt on this host',
          'The writable container layer hides the newer kernel of the image until the container restarts',
        ],
        why: 'The Ubuntu files in the image are libraries, tools and configuration. The kernel is never part of an image: every system call of the container is served by the kernel of the host, here 4.18. A program that needs a newer kernel feature needs a newer host (or a virtual machine with its own kernel). Nothing is booted or emulated, and layers hold files, not kernels.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-containers-images-vm',
    1,
    'Compare what each one brings along: a whole operating system, or only the application and its files.',
    [
      {
        key: 'difference',
        question:
          'Which statement describes the main difference between a virtual machine and a container?',
        correct:
          'A virtual machine boots its own kernel; a container shares the kernel of its host',
        wrong: [
          'A virtual machine shares the kernel of its host; a container boots its own kernel',
          'A virtual machine is built from an image; a container is installed from a package',
          'A virtual machine isolates only files; a container isolates files, memory and CPU',
        ],
        why: 'A virtual machine emulates hardware and runs a complete guest operating system with its own kernel, which is why it takes longer to start and uses more memory, and also why its isolation is stronger. A container is a process on the host kernel with an isolated view of the system, so it starts about as fast as the process itself. Both can be created from images, and both isolate more than files.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-containers-images-vm-select',
    3,
    'Follow the kernel: who boots one, who shares one, and what that means for startup time and for the strength of the boundary.',
    [
      {
        key: 'statements',
        question:
          'A team compares running a service in a virtual machine with running it in a container on a Linux host. Which statements are correct?',
        right: [
          'The container starts faster because no guest operating system has to boot',
          'A kernel vulnerability on the host matters more to containers, which all share that kernel',
        ],
        wrong: [
          'The container image must contain a kernel that matches the version of the host',
          'The virtual machine uses less memory because it does not need its own kernel',
          'The container can run a Windows program as long as its image is based on Windows files',
        ],
        why: 'Starting a container means starting a process with isolation applied, so there is no boot. The price of sharing is that all containers depend on one kernel: a flaw in it can affect every container, while a virtual machine has its own kernel behind a hypervisor and is isolated more strongly. Images never contain a kernel, a virtual machine needs more memory because it runs a whole operating system, and a Windows program needs a Windows kernel, which a Linux host does not have.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-containers-images-layers',
    2,
    'An image is a stack of layers, each identified by its content. What can Docker do when it already has a layer?',
    [
      {
        key: 'already-exists',
        question:
          'A second image of the same product is pulled. Why are two of the three layers reported as already existing?',
        code: plain(`$ docker pull tallyworks/reports:2.0
2.0: Pulling from tallyworks/reports
c6a83fedfae6: Already exists
4f4fb700ef54: Already exists
9d1b2c3e4f5a: Pull complete
Digest: sha256:3b1e5a0c9d8f7e6a5b4c3d2e1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a
Status: Downloaded newer image for tallyworks/reports:2.0
docker.io/tallyworks/reports:2.0`),
        correct: 'Another local image uses the same layers, and identical layers are stored once',
        wrong: [
          'The registry refused those layers, and the image will run without their files',
          'Those layers belong to a running container, so they cannot be replaced right now',
          'The same tag was pulled before, and Docker downloads only one layer per pull',
        ],
        why: 'An image is an ordered stack of read-only layers, and a layer is identified by a digest of its content. Images built on the same base have the same lower layers, so Docker downloads and stores them once and shares them. Nothing was refused or left out, running containers do not block a pull, and the status line says a newer image was downloaded, so this tag was not present before.',
      },
      {
        key: 'config',
        difficulty: 3,
        question:
          'Nobody passes a command when this image is run, yet the container starts `node server.js` in `/srv/app`. Where do those settings come from?',
        code: plain(`$ docker image inspect --format '{{json .Config.Cmd}}' parcelhub/tracker:5.4
["node","server.js"]
$ docker image inspect --format '{{.Config.WorkingDir}}' parcelhub/tracker:5.4
/srv/app
$ docker run -d parcelhub/tracker:5.4`),
        correct: 'From the configuration stored in the image next to its file system layers',
        wrong: [
          'From the registry, which is asked for the start command each time a container starts',
          'From a script in the top layer that Docker locates by scanning the files of the image',
          'From the Docker daemon, which chooses a start command based on the files it recognizes',
        ],
        why: 'An image is more than files. Besides its layers it holds a configuration: the default command, the working directory, environment variables, the user and similar settings. `docker run` uses those defaults unless the command line overrides them. The registry is not contacted when a local image is started, and neither Docker nor the daemon guesses a command from the files.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-containers-images-writable-layer',
    3,
    'Image layers are read-only and shared. Where can a running container put a change, and who else can see that place?',
    [
      {
        key: 'two-containers',
        difficulty: 2,
        question:
          'Two containers are started from one image and a file is written in the first. Why does the second not have it?',
        code: plain(`$ docker run -d --name desk-a inkwell/notes:1.3
$ docker run -d --name desk-b inkwell/notes:1.3
$ docker exec desk-a sh -c 'echo draft > /tmp/note.txt'
$ docker exec desk-b cat /tmp/note.txt
cat: can't open '/tmp/note.txt': No such file or directory`),
        correct: 'Each container has its own writable layer on top of the shared image layers',
        wrong: [
          'Files written with `docker exec` are discarded as soon as the command returns',
          'The image was changed, and `desk-b` will see the file after it is restarted',
          'The first container holds a lock on `/tmp` until it has been stopped or removed',
        ],
        why: 'The image layers are read-only and shared by both containers. Everything a container writes goes into a thin writable layer that belongs to that container alone, so `desk-b` never sees what `desk-a` wrote. The file does exist in `desk-a` and stays there until that container is removed. A container can never change its image, and there is no locking between containers.',
      },
      {
        key: 'copy-on-write',
        question:
          'The file edited here comes from a read-only layer of the image. What happens when the container changes it?',
        code: plain(`$ docker run -d --name edge nginx:1.27
$ docker exec edge sed -i 's/worker_connections  1024/worker_connections  4096/' /etc/nginx/nginx.conf
$ docker run --rm nginx:1.27 grep worker_connections /etc/nginx/nginx.conf
    worker_connections  1024;`),
        correct:
          'The file is copied into the writable layer of `edge` and changed there; the image is untouched',
        wrong: [
          'The edit is written into the image layer, and only containers that already exist keep 1024',
          'The edit is refused because the layer is read-only, so both containers still read 1024',
          'The edit creates a new image layer, which the next `docker pull` sends to the registry',
        ],
        why: 'This is copy-on-write. The first time a container modifies a file that lives in an image layer, the storage driver copies the file up into the writable layer of that container and applies the change to the copy. The container then sees its own version, while the image layer and every other container, like the second one in the session, keep the original. Writes are not refused, the image never changes, and a pull only downloads.',
      },
      {
        key: 'size-column',
        difficulty: 4,
        question:
          'Three containers run from one image. A colleague adds the virtual sizes and concludes that the containers occupy about 576 MB of disk. What do they really occupy, approximately?',
        code: plain(`$ docker ps -s --format 'table {{.Names}}\\t{{.Image}}\\t{{.Size}}'
NAMES     IMAGE                 SIZE
shop-1    cartwheel/shop:2.8    1.2MB (virtual 192MB)
shop-2    cartwheel/shop:2.8    0B (virtual 191MB)
shop-3    cartwheel/shop:2.8    3.1MB (virtual 194MB)`),
        correct: 'About 195 MB: the image layers once, plus the three small writable layers',
        wrong: [
          'About 576 MB: every container holds a full private copy of the image layers',
          'About 4 MB: image layers live in the registry and take no space on this host',
          'About 384 MB: the first container shares the image, and the other two copy it',
        ],
        why: 'The first number is the size of the writable layer of each container; the virtual size adds the read-only image data that the container uses. Because all three containers share the same image layers, that data (about 191 MB) is on disk once, and only the writable layers (1.2 MB, 0 B and 3.1 MB) are extra. Adding virtual sizes counts the shared layers three times. The layers of a pulled image are stored locally, not in the registry.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-containers-images-lifecycle',
    3,
    'A container is tied to its main process. Follow that process: has it been started, is it running, has it ended?',
    [
      {
        key: 'exited',
        difficulty: 1,
        question: 'What does the status of this container tell you?',
        code: plain(`$ docker ps -a
CONTAINER ID   IMAGE                 COMMAND             CREATED          STATUS                     PORTS     NAMES
5d2e8f1a0b3c   harborline/etl:0.9    "python load.py"    12 minutes ago   Exited (0) 9 minutes ago             nightly-load`),
        correct: 'Its main process has ended, but the container still exists on the host',
        wrong: [
          'Its main process is suspended and continues when the container is resumed',
          'It has been removed, and the line stays visible until the daemon restarts',
          'It was created but never started, so its command has not been run so far',
        ],
        why: 'A container in the exited state has a main process that finished, here with exit code 0. The container itself (its writable layer, its settings and its captured output) remains until someone removes it, and it can be started again. A suspended container is shown as paused, a removed container is no longer listed at all, and a container that was never started is shown as created.',
      },
      {
        key: 'created',
        difficulty: 2,
        question: 'What is the situation after the first command of this session?',
        code: plain(`$ docker create --name importer harborline/importer:2.2
e41b7c9a5d3f20186a7b4c5d9e8f0a1b2c3d4e5f60718293a4b5c6d7e8f9a0b1
$ docker ps -a --format 'table {{.Names}}\\t{{.Status}}'
NAMES      STATUS
importer   Created`),
        correct: 'The container and its writable layer exist, but no process has been started',
        wrong: [
          'The image has been downloaded, and a container will exist after `docker run`',
          'The process is running in the background until `docker start` attaches to it',
          'The process ran once to check the image and exited before it was listed',
        ],
        why: '`docker create` prepares a container from an image: it gets an ID, a name, its settings and a writable layer, and its state is created. No process runs until `docker start importer`. `docker run` is the two steps in one, create and start. Nothing has been executed yet, so there is no background process and no earlier run.',
      },
      {
        key: 'main-process-ends',
        question:
          'A developer expects a long-running container, but `docker ps` lists nothing. What happened?',
        code: plain(`$ docker run -d --name greeter alpine:3.20 echo ready
0f9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a29180716f5e4d3c2b1a09f8e7d6c
$ docker ps
CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES
$ docker ps -a --format 'table {{.Names}}\\t{{.Status}}'
NAMES     STATUS
greeter   Exited (0) 4 seconds ago`),
        correct:
          'The main process, `echo`, finished at once, and a container runs only as long as it',
        wrong: [
          'The `-d` flag starts the container paused, and it waits for a `docker start` command',
          'The Alpine image is too small to keep a container alive without an extra service',
          'The daemon stopped the container because nothing was attached to its output stream',
        ],
        why: 'A container is running exactly as long as its main process is. `echo ready` prints one line and exits with code 0, so the container moves to exited immediately; `-d` only decides whether the terminal stays attached. A container that should keep running needs a main process that keeps running, such as a server. The size of the image and whether anything is attached play no part.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-containers-images-lifecycle-select',
    3,
    'For each state ask two things: is a process running, and does the container (with its writable layer) still exist?',
    [
      {
        key: 'states',
        question:
          'The listing shows three containers in different states. Which statements about them are correct?',
        code: plain(`$ docker ps -a --format 'table {{.Names}}\\t{{.Status}}'
NAMES      STATUS
indexer    Up 6 minutes (Paused)
mailer     Exited (0) 2 hours ago
reporter   Created`),
        right: [
          '`indexer` keeps its processes and their memory; they are suspended until `docker unpause`',
          '`mailer` still has the files it wrote to its writable layer and can be started again',
        ],
        wrong: [
          '`mailer` will be deleted by the daemon once it has been in this state for a day',
          '`reporter` ran its command once and is waiting to be removed from the host',
          '`indexer` lost its writable layer when it was paused and gets a new one on resume',
        ],
        why: 'Pausing suspends every process of a container without ending it: memory and files stay, and `docker unpause` lets the processes continue. An exited container has no process, but it still exists with its writable layer and can be started again with `docker start`. Docker does not delete stopped containers on its own (unless they were started with `--rm`), a created container has never run anything, and pausing does not touch the writable layer.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-containers-images-removal',
    3,
    'Separate three places: the image, the writable layer of one container, and storage that lives outside the container.',
    [
      {
        key: 'data-gone',
        question:
          'The image in this session declares no volumes and keeps its data under `/var/lib/ledger`. After the last command the application starts with an empty ledger. Why?',
        code: plain(`$ docker run -d --name ledger tallyworks/ledger-db:3.1
$ docker exec ledger ledgerctl import /seed/accounts.csv
imported 1840 rows
$ docker rm -f ledger
ledger
$ docker run -d --name ledger tallyworks/ledger-db:3.1`),
        correct:
          'The rows were in the writable layer of the old container, which `docker rm` deleted',
        wrong: [
          'The rows are in the image now, and the new container needs a restart to load them',
          'The rows were kept, but a container that reuses a name starts with its files hidden',
          'The rows are stored by the daemon and return once the old container ID is started',
        ],
        why: 'Without a volume, everything a container writes goes to its writable layer, and that layer is deleted together with the container. The second `docker run` creates a brand-new container from the unchanged image: same name, new ID, new empty writable layer. Containers never write into their image, nothing is hidden, and a removed container cannot be started again. Data that must outlive a container belongs in a volume.',
      },
      {
        key: 'timeline',
        difficulty: 5,
        question:
          'The image in this session sets no environment variables and declares no volumes. Which description of the container that the last command starts is correct?',
        code: plain(`$ docker run -d --name vault -e MODE=batch -v vault-data:/data coinstack/vault:6.0
$ docker exec vault sh -c 'echo a > /data/a.txt; echo b > /srv/b.txt'
$ docker stop vault
$ docker start vault
$ docker exec vault sh -c 'echo c > /srv/c.txt'
$ docker rm -f vault
$ docker run -d --name vault -v vault-data:/data coinstack/vault:6.0`),
        correct:
          '`/data/a.txt` exists, `/srv/b.txt` and `/srv/c.txt` do not, and `MODE` is not set',
        wrong: [
          '`/data/a.txt` and `/srv/b.txt` exist, `/srv/c.txt` does not, and `MODE` is not set',
          '`/data/a.txt` exists, `/srv/b.txt` and `/srv/c.txt` do not, and `MODE` is `batch`',
          '`/data/a.txt`, `/srv/b.txt` and `/srv/c.txt` all exist, and `MODE` is not set',
        ],
        why: 'Three kinds of state are involved. The named volume `vault-data` lives outside any container, so `a.txt` is there for the new container that mounts it. `/srv` is in the writable layer: `b.txt` survived the stop and start, because stopping keeps the container, but both files were deleted with the container by `docker rm`. `-e MODE=batch` was a setting of the old container, not of the image, and the new command does not repeat it. Reusing the name does not bring back the old container.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-containers-images-removal-select',
    4,
    'Removing a container removes what belongs to that one container, and nothing that other containers could also use.',
    [
      {
        key: 'what-is-lost',
        question:
          'The container below is removed with `docker rm -f courier`. Which things are gone afterwards?',
        code: plain(`$ docker run -d --name courier -e QUEUE=express \\
    -v courier-spool:/var/spool/courier \\
    -v /srv/courier/config:/etc/courier:ro \\
    parcelhub/courier:8.1
$ docker exec courier sh -c 'date > /var/tmp/last-run'`),
        right: [
          'The file `/var/tmp/last-run`, which was written to the writable layer of the container',
          'The setting `QUEUE=express`, which belonged to this container and not to the image',
        ],
        wrong: [
          'The files under `/var/spool/courier`, which were stored in the volume `courier-spool`',
          'The image `parcelhub/courier:8.1`, because no other container on the host is using it',
          'The files under `/srv/courier/config` on the host, which were mounted into the container',
        ],
        why: 'Removing a container deletes the container: its writable layer (and with it `/var/tmp/last-run`) and its own settings, such as the environment variable given with `-e`. Storage that exists outside the container stays: the named volume keeps its files, and the host directory mounted with `-v` is ordinary host data. The image is never removed by `docker rm`, used or not; a new container can be started from it at once.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-containers-images-terms',
    1,
    'One is a template, one is a running instance of it, and one is where templates are stored and fetched from.',
    [
      {
        key: 'count',
        question: 'After these commands succeed, how many images and how many containers exist?',
        code: plain(`$ docker pull redis:7
$ docker run -d --name cache-a redis:7
$ docker run -d --name cache-b redis:7`),
        correct: 'One image and two containers that were both created from it',
        wrong: [
          'Two images and two containers, one image for each container',
          'One image and one container that is listed under two names',
          'Three images, since every command stores a copy of `redis:7`',
        ],
        why: 'An image is a read-only template; a container is one instance created from it. `docker pull` stored the image once, and each `docker run` created a separate container with its own ID, name and writable layer on top of the same shared image layers. Starting a container does not copy the image, and two `docker run` commands never yield one container.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-containers-images-terms-select',
    2,
    'Ask of each statement whether it describes storing a template, a template itself, or a running instance.',
    [
      {
        key: 'roles',
        question:
          'A newcomer writes down what they believe about the command below. Which of their statements are correct?',
        code: plain(`$ docker run -d --name storefront registry.example.com/shop/storefront:4.7`),
        right: [
          'The registry stores the image and hands it out; the container runs on this machine',
          'The image stays unchanged, however many files the running container writes',
        ],
        wrong: [
          'The registry runs the container, and this machine only displays its output',
          'The container must be pushed to the registry before it is allowed to start',
          'The image is used up by this container, so a second one needs another pull',
        ],
        why: 'A registry is a service that stores images and lets clients push and pull them; it runs nothing. The daemon on the local machine pulls the image if it is missing and starts the container there. An image is read-only: containers write to their own writable layers, so any number of containers can be started from one image without changing or consuming it. Containers are not pushed; images are.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-containers-images-oci',
    3,
    'The Open Container Initiative publishes three specifications: one for the image format, one for running a container, one for the registry protocol. Which one is involved here?',
    [
      {
        key: 'interchangeable',
        question:
          'An image is built and pushed with Docker on a laptop. A cluster node that has containerd and runc installed, but not Docker, pulls and runs it without any conversion. What makes this possible?',
        code: plain(`laptop $ docker build -t registry.example.com/fleet/dispatch:1.6 .
laptop $ docker push registry.example.com/fleet/dispatch:1.6

node   (containerd and runc installed, no Docker)
       pulls registry.example.com/fleet/dispatch:1.6 and starts a container from it`),
        correct:
          'Both sides follow the open OCI standards for the image format and the registry API',
        wrong: [
          'The registry converts the image into the format of each client during the pull',
          'The image includes a copy of Docker Engine that the node starts before the container',
          'The node contacts the Docker daemon on the laptop, which runs the image for it',
        ],
        why: 'The Open Container Initiative defines vendor-neutral specifications. The image specification fixes how an image is described (a manifest, a configuration and layers), and the distribution specification fixes the registry API used to push and pull. Any tool that implements them can exchange images with any other, so an image built by Docker runs under containerd. No conversion happens, no engine travels inside an image, and the laptop is not involved at run time.',
      },
      {
        key: 'runtime-swap',
        difficulty: 5,
        question:
          'An operations team configures its hosts to start containers with a different low-level runtime in place of runc. Images, registries and the `docker` commands that developers use stay exactly the same. Which specification makes this exchange possible, and what does it cover?',
        code: plain(`docker CLI  ->  dockerd  ->  containerd  ->  runc            (before)
docker CLI  ->  dockerd  ->  containerd  ->  other runtime   (after)`),
        correct:
          'The OCI runtime specification: how to run a container from an unpacked file system bundle and its configuration',
        wrong: [
          'The OCI image specification: how the manifest, the configuration and the layers of an image are laid out',
          'The OCI distribution specification: how a client pushes and pulls the content of images over HTTP',
          'The Docker Engine API: how the client asks the daemon to create, start and stop containers',
        ],
        why: 'The piece being exchanged is the program that actually creates the container. By the time it is called, containerd has already pulled the image and unpacked it; the runtime receives a file system bundle plus a configuration and must run it as the OCI runtime specification describes. Any runtime that implements that specification can replace runc. The image specification describes the stored image and the distribution specification the registry protocol, both of which sit earlier in the chain, and the Engine API is the unchanged conversation between client and daemon.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-containers-images-oci-select',
    4,
    'Match each specification to one job: describing an image, running a container, or moving images to and from a registry.',
    [
      {
        key: 'specs',
        question:
          'A team documents why it can build with one tool, store images in any standard registry and run them with another tool. Which statements about the Open Container Initiative (OCI) specifications are correct?',
        code: plain(`build tool  --(image)-->  registry  --(image)-->  runtime on the server
   Docker                 any OCI registry        containerd + runc`),
        right: [
          'The distribution specification standardizes the registry API used to push and pull images',
          'The runtime specification describes how to run a container from an unpacked file system bundle',
        ],
        wrong: [
          'The image specification defines the instructions that may be written in a Dockerfile',
          'The runtime specification defines how a client signs in to a private registry',
          'The specifications are owned by Docker and can be implemented by Docker Engine only',
        ],
        why: 'The OCI is an open project under the Linux Foundation with three specifications. The image specification describes an image (manifest, configuration, layers), the distribution specification describes the registry API, and the runtime specification describes how a runtime such as runc runs an unpacked bundle. A Dockerfile is the input format of a build tool, not part of the standard; signing in to registries belongs to distribution; and because the standards are vendor-neutral, many tools implement them.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-containers-images-components',
    2,
    'The `docker` command does not run containers itself. Who receives its requests?',
    [
      {
        key: 'client-daemon',
        question:
          'On a Linux host the `docker` program is installed and on the path, but every command ends like this. What is wrong?',
        code: plain(`$ docker ps
Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?`),
        correct:
          'The `docker` command is only a client; the daemon it sends requests to is not reachable',
        wrong: [
          'The `docker` command found no running containers, which it reports as a lost connection',
          'The registry is offline, so the client cannot download the list of containers from it',
          'The `docker` command needs an image to be pulled before it can list any containers',
        ],
        why: 'Docker is a client-server system. The `docker` command line program only sends requests to an API; the daemon (`dockerd`) is the long-running service that manages images, containers, networks and volumes. If the daemon is stopped, or the client is not allowed to reach its socket, no command can work. An empty list would just be a header line, and neither a registry nor a pulled image is needed to list containers.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-containers-images-components-select',
    3,
    'Follow one `docker run` down the chain: who takes the request, who manages the container, and who asks the kernel to create it?',
    [
      {
        key: 'chain',
        question:
          'The diagram shows the programs involved when a developer starts a container with Docker Engine. Which statements about their roles are correct?',
        code: plain(
          `docker (CLI)  --API request-->  dockerd  -->  containerd  -->  runc  -->  container process`,
        ),
        right: [
          'runc sets up the namespaces and cgroups and starts the container process',
          'The `docker` CLI turns the command into an API request to the daemon',
        ],
        wrong: [
          'containerd reads the Dockerfile and decides which registry to push to',
          'runc downloads the image layers from the registry before each start',
          'dockerd runs inside each container and reports back to the CLI',
          'The `docker` CLI creates the container and then informs the daemon',
        ],
        why: 'The CLI is a client that sends API requests. The daemon, `dockerd`, receives them and manages Docker objects; it hands the container lifecycle to containerd, which in turn calls a low-level runtime, by default runc, to ask the kernel for namespaces and cgroups and start the process. Pulling is done before runc is involved, a Dockerfile matters only at build time, and the daemon runs once on the host, not inside containers.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-containers-images-fit',
    3,
    'A container packages an application with its files and shares the host kernel. Which need does that not cover?',
    [
      {
        key: 'poor-fit',
        question:
          'A team plans to move four workloads to Linux containers on Linux hosts. Which one is a poor fit?',
        code: plain(`A  stateless HTTP API, 12 replicas, scaled up and down during the day
B  nightly report job that runs for ten minutes and then exits
C  packet-capture appliance that loads its own kernel module and needs a custom kernel build
D  build tool chain pinned to exact compiler versions for the CI system`),
        correct:
          'Workload C, because a container cannot bring a kernel or kernel modules of its own',
        wrong: [
          'Workload A, because replicas started from one image would overwrite the files of each other',
          'Workload B, because a container must contain a process that keeps running all of the time',
          'Workload D, because an image cannot hold tools in versions that differ from those of the host',
        ],
        why: 'Containers share the kernel of the host. A workload that needs its own kernel build or loads kernel modules needs a virtual machine (or a dedicated host). The others are what containers are good at: identical, quickly started replicas that each get their own writable layer, short jobs that run to completion and exit, and tool chains whose exact user-space versions are frozen in an image regardless of what the host has installed.',
      },
      {
        key: 'stateful-plan',
        difficulty: 5,
        question:
          'The plan below loses the ledger and the tuning at every upgrade. The image declares no volumes. Which change keeps both while the container stays disposable, so that an upgrade is still a removal followed by a start from the newer image?',
        code: plain(`Service:  ledger-db
Start:    docker run -d --name ledger-db tallyworks/ledger-db:3.1
Data:     written to /var/lib/ledger inside the container
Tuning:   /etc/ledger/ledger.conf edited through docker exec after the first start
Upgrade:  docker rm -f ledger-db, then docker run with the newer image tag`),
        correct:
          'Mount a named volume at `/var/lib/ledger` and supply the tuning from outside when the container starts',
        wrong: [
          'Upgrade with `docker stop` and `docker start` only, so that the writable layer is never deleted',
          'Pause the container before it is removed, so that its memory and files carry over to the next one',
          'Push the running container to the registry before each upgrade and pull it back onto the new image',
        ],
        why: 'Both the data and the hand-edited configuration live in the writable layer, which disappears with the container. Putting the data in a volume and passing configuration in from outside (a mounted file or environment variables) makes the container replaceable. Stopping and starting does keep the writable layer, but it restarts the same container from the same image, so it cannot upgrade anything. Pausing preserves nothing beyond the life of the container, and a registry stores images, not running containers.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-containers-images-fit-select',
    4,
    'Think about what an image fixes (the files an application needs) and what a container does not have (its own kernel, permanent storage).',
    [
      {
        key: 'claims',
        question:
          'An architect lists expected benefits of moving this service to containers. Which expectations are justified?',
        code: plain(`Service:      quote-engine (Linux, Python 3.13, system library libxslt)
Today:        installed by hand on 3 servers; versions drift between them
Complaints:   "works on my machine", slow setup of new servers, 2 services per server at most`),
        right: [
          'The same image, with the interpreter and libraries inside, runs on a laptop, in CI and on the servers',
          'More services fit on one server than with one virtual machine each, because no guest systems run',
        ],
        wrong: [
          'Data that the service writes inside its container is kept safe when the container is replaced',
          'The service is isolated from its neighbors as strongly as it would be in a separate virtual machine',
          'The image can also be started unchanged as a native macOS process on the laptops of developers',
        ],
        why: 'An image freezes the application with its runtime and libraries, so every environment runs the same files, and containers add little overhead because they share one kernel instead of booting an operating system each. The other expectations are the classic misreadings: the writable layer is deleted with its container, a shared kernel is a weaker boundary than a hypervisor, and a Linux image needs a Linux kernel, which on a Mac is provided by a virtual machine and not by macOS itself.',
      },
    ],
  ),
];

// ------------------------------------------------------------------ dkr-cli
const cli: readonly QuestionSource[] = [
  ...scenarioFamily(
    'dkr-cli-run-reading',
    2,
    'Read the command left to right: options for Docker come before the image name, and whatever follows the image is for the container.',
    [
      {
        key: 'detached-name',
        difficulty: 1,
        question: 'What does this command do when the image `redis:7` is already stored locally?',
        code: plain(`$ docker run -d --name cache redis:7`),
        correct:
          'It starts a container named `cache` in the background and prints the ID of the container',
        wrong: [
          'It starts a container named `cache`, shows its output and waits until the server ends',
          'It downloads the image `redis:7` under the local name `cache` and starts nothing yet',
          'It starts a container named `cache` and deletes that container as soon as it has exited',
        ],
        why: '`docker run` creates and starts a container from an image. `-d` (detached) runs it in the background: the command prints the full container ID and returns. `--name` gives the container a name to use in later commands; without it Docker invents one. Without `-d` the terminal would stay attached to the output, downloading alone is `docker pull`, and automatic deletion needs `--rm`.',
      },
      {
        key: 'first-run-pull',
        question:
          'The first lines printed by this command are shown. What is Docker doing before the container starts?',
        code: plain(`$ docker run -d --name board -p 3000:3000 kanbanly/board:2.4
Unable to find image 'kanbanly/board:2.4' locally
2.4: Pulling from kanbanly/board
4abcf2066143: Pull complete
7d98d813d54f: Pull complete`),
        correct:
          'The image is not on this machine yet, so it is being pulled from the registry first',
        wrong: [
          'The image is missing from the registry, so Docker is building it from its source code',
          'The container has failed to start, and Docker is downloading a replacement container',
          'The image is present but outdated, so Docker is updating it to the latest version',
        ],
        why: '`docker run` needs the image locally. By default it pulls the image when it is missing and otherwise uses the local copy without checking for updates. Here the image was not found, so its layers are downloaded from the registry (Docker Hub when the name contains no registry host), and then the container is created and started. Docker never builds an image as part of `docker run`, and containers are not downloaded.',
      },
      {
        key: 'command-override',
        question:
          'The default command of the `alpine:3.20` image is a shell. What runs in the container started here?',
        code: plain(`$ docker run --rm alpine:3.20 cat /etc/alpine-release
3.20.3`),
        correct: 'Only `cat /etc/alpine-release`, which replaces the default command of the image',
        wrong: [
          'The default shell first, and then `cat /etc/alpine-release` as its second command',
          'The default shell on the host, which reads the file through a mount of the image',
          'Only the default shell; the words after the image name are options for Docker',
        ],
        why: 'Everything after the image name is the command for the container, and it replaces the default command stored in the image. So the main process is `cat`: it prints the file and exits, the container exits with it, and `--rm` removes the container. Options for Docker itself must come before the image name, and nothing in this command runs on the host.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-modes',
    2,
    'Decide what the terminal is connected to: nothing (detached), only the output, or input and output with a terminal device.',
    [
      {
        key: 'foreground',
        question:
          'After this command the terminal shows the log lines of the web server and accepts no further commands. The developer wants the prompt back while the server keeps running. Which command achieves that from the start?',
        code: plain(`$ docker run --name docs -p 8080:80 nginx:1.27
/docker-entrypoint.sh: Configuration complete; ready for start up
2026/12/14 09:12:44 [notice] 1#1: start worker processes`),
        correct: '`docker run -d --name docs -p 8080:80 nginx:1.27`',
        wrong: [
          '`docker run -it --name docs -p 8080:80 nginx:1.27`',
          '`docker run --rm --name docs -p 8080:80 nginx:1.27`',
          '`docker run --name docs -p 8080:80 nginx:1.27 -d`',
        ],
        why: 'By default `docker run` stays in the foreground, attached to the output of the container. `-d` starts the container detached and returns the prompt at once; the output is then read with `docker logs`. `-it` attaches input and a terminal as well, which occupies the terminal even more. `--rm` only removes the container when it exits. A `-d` written after the image name is passed to the container as its command, not to Docker.',
      },
      {
        key: 'no-stdin',
        difficulty: 3,
        question:
          'The first command returns immediately and leaves an exited container; the second gives a shell prompt inside the container. Why does the first one end at once?',
        code: plain(`$ docker run --name box-a alpine:3.20 sh
$ docker ps -a --format 'table {{.Names}}\\t{{.Status}}'
NAMES     STATUS
box-a     Exited (0) 2 seconds ago
$ docker run -it --name box-b alpine:3.20 sh
/ #`),
        correct:
          'Without `-i` the shell has no input to read, so it finishes and the container exits',
        wrong: [
          'Without `-t` Docker runs the shell on the host, and no container process is started',
          'Without `-it` the image is only checked, and its default command is never executed',
          'Without `-d` a container may not outlive the `docker run` command that created it',
        ],
        why: 'A shell reads commands from standard input. Without `-i` the standard input of the container is closed, so `sh` sees the end of its input at once, exits with code 0, and the container exits with its main process. `-i` keeps standard input open and `-t` allocates a terminal, which together give an interactive prompt. The shell did run in a container in both cases, and `-d` is unrelated to how long a container may live.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-rm-flag',
    3,
    '`--rm` deletes the container the moment it exits. What else disappears with a container, and which other option assumes the container stays around?',
    [
      {
        key: 'restart-conflict',
        question:
          'A developer wants a throwaway container that also comes back after a crash and writes the command below. What happens?',
        code: plain(`$ docker run -d --rm --restart always --name relay signalbox/relay:1.1`),
        correct: 'Docker rejects the command: `--rm` and a restart policy cannot be combined',
        wrong: [
          'The container restarts after a crash and is removed once it is stopped by hand',
          'The container is removed after its first exit, and the restart policy is ignored',
          'The container restarts after a crash, and `--rm` applies to its image instead',
        ],
        why: 'The two options contradict each other: `--rm` asks Docker to delete the container as soon as it exits, while a restart policy asks Docker to start that same container again after an exit. Docker reports an error about conflicting options and creates nothing. The developer has to choose: a disposable container with `--rm`, or a kept container with a restart policy that is removed explicitly later.',
      },
      {
        key: 'logs-gone',
        difficulty: 4,
        question:
          'A job fails during the night. In the morning the developer wants to read what it printed. Why does that not work, and what would have kept the output?',
        code: plain(`$ docker run -d --rm --name nightly-sync harborline/sync:3.3
b7a6c5d4e3f2019182a3b4c5d6e7f8091a2b3c4d5e6f708192a3b4c5d6e7f809

(next morning)
$ docker logs nightly-sync
Error response from daemon: No such container: nightly-sync`),
        correct:
          'The exited container was deleted by `--rm` along with its output; without `--rm` `docker logs` would still work',
        wrong: [
          'Output of detached containers is never stored; the job would have had to run in the foreground to be read',
          'The output exists, but `docker logs` reads running containers only; `docker logs -f` would show it',
          'The output moved to the image when the job ended; `docker logs harborline/sync:3.3` would show it',
        ],
        why: 'Docker captures what the main process writes to standard output and standard error, also for detached containers, and `docker logs` shows it for running and for exited containers. That record belongs to the container, so it is gone when the container is removed, which `--rm` does immediately after the exit. Leaving `--rm` off keeps the exited container and its output until `docker rm`. `-f` only follows new output, and images hold no logs.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-ports',
    3,
    'In `-p` the host side comes first and the container side last. An optional address in front says which host address listens.',
    [
      {
        key: 'host-container',
        difficulty: 2,
        question:
          'The web server in this container listens on port 80. Which address does the developer open in a browser on the same machine?',
        code: plain(`$ docker run -d --name docs -p 8080:80 nginx:1.27`),
        correct: '`http://localhost:8080`',
        wrong: ['`http://localhost:80`', '`http://docs:80`', '`http://localhost:8080:80`'],
        why: 'The form is `-p HOST_PORT:CONTAINER_PORT`. Port 8080 of the host is forwarded to port 80 of the container, so the browser uses 8080. Port 80 of the host is not involved at all. The container name is not a host name that the machine of the developer can resolve, and a URL has only one port.',
      },
      {
        key: 'loopback',
        question:
          'The database is reachable from the machine that runs Docker, but a teammate on the same network cannot connect to port 5432 of that machine. No firewall is involved. Why?',
        code: plain(`$ docker run -d --name devdb -p 127.0.0.1:5432:5432 -e POSTGRES_PASSWORD=example postgres:17
$ docker ps --format 'table {{.Names}}\\t{{.Ports}}'
NAMES     PORTS
devdb     127.0.0.1:5432->5432/tcp`),
        correct:
          'The port is published on the loopback address only, which other machines cannot reach',
        wrong: [
          'The port is published for the container network only, which starts at the address 127.0.0.1',
          'The order is reversed: the first 5432 is the container port, so nothing listens on the host',
          'Published ports accept connections from the Docker host only, whatever address is given',
        ],
        why: 'An address in front of the ports (`IP:HOST_PORT:CONTAINER_PORT`) binds the published port to that host address. `127.0.0.1` is the loopback interface, reachable only from the machine itself, which is a sensible choice for a development database. Without an address Docker publishes on all host addresses, and then other machines can connect. The order of the ports is correct, and `127.0.0.1` is not a container network.',
      },
      {
        key: 'not-published',
        difficulty: 4,
        question:
          'The server in the container listens on port 80, and `curl http://localhost:80` on the host is refused. What is the cause, and what fixes it?',
        code: plain(`$ docker run -d --name landing nginx:1.27
$ docker ps
CONTAINER ID   IMAGE        COMMAND                  CREATED         STATUS         PORTS     NAMES
a3c9e1f07b2d   nginx:1.27   "/docker-entrypoint.…"   2 minutes ago   Up 2 minutes   80/tcp    landing`),
        correct:
          'No port was published; remove the container and run it again with a `-p` option such as `-p 8080:80`',
        wrong: [
          'The port is published on port 80 already; the server needs `docker restart landing` to accept connections',
          'No port was published; add one to the running container with `docker exec landing -p 8080:80`',
          'The port is published on a random host port; `docker logs landing` shows which port was chosen',
        ],
        why: 'A published port is shown with an arrow, for example `0.0.0.0:8080->80/tcp`. The plain `80/tcp` here only says that the image documents port 80; nothing on the host forwards to it. Ports are fixed when a container is created, so the fix is a new container with `-p`. `docker exec` runs a program inside a container and has no such option, a restart does not change the settings, and no random port was assigned.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-env',
    3,
    'A container starts with the environment of its image plus what `docker run` adds. What does the shell that typed the command contribute?',
    [
      {
        key: 'set-variable',
        difficulty: 1,
        question: 'What does the second command of this session print, and why?',
        code: plain(`$ docker run -d --name api -e LOG_LEVEL=debug parcelhub/api:2.0
$ docker exec api printenv LOG_LEVEL`),
        correct: '`debug`, because `-e` set the variable for the processes of the container',
        wrong: [
          'Nothing, because `-e` sets the variable for the `docker` client only',
          '`LOG_LEVEL=debug`, because `-e` renames the container to that text',
          'An error, because variables can be set only while an image is built',
        ],
        why: '`-e NAME=value` adds an environment variable to the container. Its main process and anything started later with `docker exec` see it, so `printenv LOG_LEVEL` prints the value `debug`. The option does not affect the client or the name of the container, and it is the usual way to configure a container at start without rebuilding the image.',
      },
      {
        key: 'not-inherited',
        question:
          'A developer exports a variable in the shell and expects the container to see it, but the second command prints nothing. Which command passes the value of the shell into the container?',
        code: plain(`$ export REGION=eu-north
$ docker run --rm alpine:3.20 printenv REGION
$`),
        correct: '`docker run --rm -e REGION alpine:3.20 printenv REGION`',
        wrong: [
          '`docker run --rm alpine:3.20 printenv REGION -e REGION`',
          '`docker run --rm -it alpine:3.20 printenv REGION`',
          '`REGION=eu-north docker run --rm alpine:3.20 printenv REGION`',
        ],
        why: 'A container does not inherit the environment of the shell that runs `docker`. `-e REGION` without a value tells Docker to copy the current value of that variable from the environment of the client into the container (writing `-e REGION=eu-north` would work too). An `-e` after the image name is an argument of the container command, `-it` changes only how the terminal is attached, and setting the variable for the `docker` process alone is exactly the situation that already failed.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-cli-env-file-select',
    4,
    'Go through the file line by line: a comment, a line with a value, a line with a name only. Then look at what the shell has exported.',
    [
      {
        key: 'which-variables',
        question:
          'The file `app.env` and the session are shown. Which statements about the environment of the container are correct?',
        code: plain(`$ cat app.env
# settings for local runs
DB_HOST=db.internal
CACHE_TTL=300
API_TOKEN

$ export API_TOKEN=t0k3n-example
$ export EDITOR=vim
$ docker run -d --name worker --env-file app.env fleetops/worker:1.4`),
        right: [
          '`DB_HOST` is `db.internal` and `CACHE_TTL` is `300`, as written in the file',
          '`API_TOKEN` is `t0k3n-example`, taken from the shell that ran `docker run`',
        ],
        wrong: [
          '`EDITOR` is `vim`, because exported variables of the shell are passed along',
          '`API_TOKEN` is an empty string, because the file gives the name without a value',
          'A variable named `#` holds the text of the first line as its description',
        ],
        why: '`--env-file` reads one variable per line. `NAME=value` sets a value, a line that starts with `#` is a comment and is ignored, and a line with only a name takes the value from the environment of the client, here the exported `API_TOKEN`. Nothing else from the shell is passed: `EDITOR` is not in the file and was not given with `-e`, so the container does not have it.',
      },
    ],
  ),
  ...scenarioFamily('dkr-cli-ps', 1, 'Check which containers the plain listing leaves out.', [
    {
      key: 'all',
      question:
        'A container was started a minute ago, but the first listing is empty. What does the second listing show about `docker ps`?',
      code: plain(`$ docker ps
CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES
$ docker ps -a
CONTAINER ID   IMAGE               COMMAND           CREATED              STATUS                      PORTS     NAMES
9b8a7c6d5e4f   fleetops/seed:1.0   "seed --once"     About a minute ago   Exited (0) 50 seconds ago             seeder`),
      correct: 'Plain `docker ps` lists running containers only; `-a` adds the stopped ones',
      wrong: [
        'Plain `docker ps` lists named containers only; `-a` adds the anonymous ones',
        'Plain `docker ps` lists containers of the last minute; `-a` adds older ones',
        'Plain `docker ps` lists the containers of this terminal; `-a` adds all users',
      ],
      why: '`docker ps` shows running containers. The `seeder` container finished its work and is in the exited state, so it appears only with `-a` (all), which also lists created, exited and paused containers. Every container has a name, age plays no part, and the daemon keeps one list of containers regardless of which terminal started them.',
    },
  ]),
  ...selectFamily(
    'dkr-cli-ps-select',
    2,
    'Read each row: the STATUS column gives the state and, for a finished container, the exit code; the PORTS column shows an arrow for a published port.',
    [
      {
        key: 'reading',
        question: 'Which statements about the three containers does this listing support?',
        code: plain(`$ docker ps -a
CONTAINER ID   IMAGE                COMMAND                  CREATED        STATUS                     PORTS                                     NAMES
1a2b3c4d5e6f   nginx:1.27           "/docker-entrypoint.…"   3 hours ago    Up 3 hours                 0.0.0.0:8080->80/tcp, [::]:8080->80/tcp   site
2b3c4d5e6f70   fleetops/mail:2.2    "mailer --queue out"     3 hours ago    Exited (1) 5 minutes ago                                             mailer
3c4d5e6f7081   redis:7              "docker-entrypoint.s…"   3 hours ago    Up 3 hours                 6379/tcp                                  cache`),
        right: [
          'The main process of `mailer` ended with an error code, and the container still exists',
          'Port 8080 of the host is forwarded to port 80 of `site` on all host addresses',
        ],
        wrong: [
          'Port 6379 of the host is forwarded to port 6379 of the container `cache`',
          'The container `mailer` was removed five minutes ago and is no longer on the host',
          'The container `site` restarted one time, three hours after it had been created',
        ],
        why: '`Exited (1)` means the main process ended with exit code 1, a failure; the container remains until it is removed, which is why `-a` still lists it. `0.0.0.0:8080->80/tcp` and its IPv6 twin show a port published on all host addresses. `6379/tcp` without an arrow is a port the image documents, not a published one. `Up 3 hours` next to `3 hours ago` shows a container that has been running since it was created.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-logs',
    2,
    'A detached container still writes to standard output and standard error. Who collects that, and how do you keep watching it?',
    [
      {
        key: 'follow',
        question:
          'A detached container is running. The developer wants to see what it has printed so far and then keep watching new lines as they appear. Which command does that?',
        code: plain(`$ docker run -d --name ingest fleetops/ingest:5.0
c0d1e2f3a4b5968778695a4b3c2d1e0f9a8b7c6d5e4f30219182a3b4c5d6e7f8`),
        correct: '`docker logs -f ingest`',
        wrong: ['`docker ps -a ingest`', '`docker inspect ingest`', '`docker exec ingest logs`'],
        why: 'Docker records what the main process writes to standard output and standard error. `docker logs ingest` prints that record, and `-f` (follow) keeps the command open and streams new lines until it is interrupted, which does not stop the container. `docker ps` lists containers, `docker inspect` prints configuration and state as JSON, and `docker exec ingest logs` would try to run a program called `logs` inside the container.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-exec-attach',
    4,
    'One command starts a new process next to the main one; the other connects your terminal to the main process itself.',
    [
      {
        key: 'attach-ctrl-c',
        question:
          'A developer wanted to look around inside a running web server container, pressed Ctrl-C to get out, and found the container stopped. What happened, and which command should have been used?',
        code: plain(`$ docker run -d --name portal nginx:1.27
$ docker attach portal
^C
$ docker ps -a --format 'table {{.Names}}\\t{{.Status}}'
NAMES     STATUS
portal    Exited (0) 3 seconds ago`),
        correct:
          'The terminal was connected to the main process, which received the interrupt; `docker exec -it portal sh` opens a separate shell',
        wrong: [
          'The terminal opened a second shell whose exit always stops the container; `docker logs -f portal` opens a safer shell',
          'The terminal was connected to the daemon, which shut down; `docker start -it portal` reconnects without that risk',
          'The terminal was connected to the main process, which is how it must be; `docker attach -d portal` detaches afterwards',
        ],
        why: '`docker attach` connects the terminal to the standard streams of the main process of the container. It starts no shell, and by default it forwards signals, so Ctrl-C reached nginx, which shut down, and the container exited with it. `docker exec` starts an additional process, here a shell, in the running container; leaving that shell does not affect the main process. `docker logs` shows output only, and `-d` is not an option of `attach`.',
      },
      {
        key: 'debug-plan',
        difficulty: 5,
        question:
          'A production container misbehaves. An engineer must read a file that the application generated at `/var/run/orders/state.json` inside this very container. The service must not be interrupted, and nothing may be left behind afterwards. Which command fits all three conditions?',
        code: plain(`$ docker ps --format 'table {{.Names}}\\t{{.Image}}\\t{{.Status}}'
NAMES     IMAGE                   STATUS
orders    cartwheel/orders:9.2    Up 6 days`),
        correct: '`docker exec orders cat /var/run/orders/state.json`',
        wrong: [
          '`docker run --rm cartwheel/orders:9.2 cat /var/run/orders/state.json`',
          '`docker attach orders` followed by typing the `cat` command',
          '`docker stop orders` followed by `docker logs orders`',
        ],
        why: 'The file was generated at run time, so it lives in the writable layer of the container `orders`. `docker exec` runs `cat` as an extra process inside that container, reads the file and ends; the service keeps running and nothing new remains. `docker run --rm` on the same image leaves nothing behind either, but it creates a different container with a fresh writable layer in which the file does not exist. `attach` connects to the application itself and gives no shell, and stopping the container interrupts the service; logs do not contain the file.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-cli-exec-select',
    3,
    'Ask of each statement which process is involved: the main process of the container, or an additional one.',
    [
      {
        key: 'statements',
        question:
          'A container `queue` is running. Which statements about `docker exec` and `docker attach` are correct?',
        code: plain(`$ docker exec -it queue sh
$ docker attach queue`),
        right: [
          '`docker exec` starts an additional process in the container, next to the main process',
          '`docker attach` connects the terminal to the input and output of the main process',
        ],
        wrong: [
          '`docker exec` works on an exited container, which it starts again when needed',
          '`docker attach` opens a new shell, so the image must contain a shell program',
          'A process started by `docker exec` is started again whenever the container restarts',
        ],
        why: '`docker exec` runs a new command inside a container that is already running; it needs the main process to be alive and it is not repeated when the container restarts. `docker attach` starts nothing: it connects the terminal to the standard streams of the main process, whatever that process is. To look at a stopped container, read its logs or start it first.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-stop-kill',
    2,
    'One command asks first and forces later; the other forces at once. Which signal can a program react to?',
    [
      {
        key: 'stop-sequence',
        question:
          'What does Docker do to the main process of a Linux container when this command is run with its default settings?',
        code: plain(`$ docker stop portal`),
        correct:
          'It sends SIGTERM, waits up to 10 seconds, and sends SIGKILL if the process still runs',
        wrong: [
          'It sends SIGKILL immediately, waits 10 seconds, and then removes the stopped container',
          'It sends SIGSTOP, which suspends the process until `docker start` lets it continue',
          'It sends SIGTERM once and waits for as long as the process needs to finish its work',
        ],
        why: '`docker stop` is the polite way to end a container. The main process receives SIGTERM, a signal a program can handle to finish requests and close files. If it is still running after the grace period (10 seconds by default for Linux containers, changeable with `-t`), Docker sends SIGKILL, which cannot be handled. The container is not removed: it is in the exited state afterwards. Suspending is what `docker pause` does.',
      },
      {
        key: 'slow-stop',
        difficulty: 4,
        question:
          'Stopping this container always takes ten seconds, and the application never writes its usual shutdown message. What happened during those ten seconds?',
        code: plain(`$ time docker stop batcher
batcher

real    0m10.312s
user    0m0.021s
sys     0m0.015s
$ docker ps -a --format 'table {{.Names}}\\t{{.Status}}'
NAMES     STATUS
batcher   Exited (137) 4 seconds ago`),
        correct:
          'The process did not react to SIGTERM, so Docker waited out the grace period and then sent SIGKILL',
        wrong: [
          'The process handled SIGTERM and needed the ten seconds to save its work before it ended normally',
          'The daemon waited ten seconds before it sent SIGTERM, so that open connections could be closed first',
          'The process was paused for ten seconds so that Docker could copy its writable layer to a safe place',
        ],
        why: 'A stop that lasts exactly the default grace period and ends with status 137 (128 plus signal 9, SIGKILL) means the main process never exited on SIGTERM: it ignored the signal or never received it. Docker then killed it, which is why no shutdown message was written. A process that handles SIGTERM usually ends sooner and with its own exit code. Docker does not delay the first signal, and stopping does not copy any layer.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-cli-stop-select',
    3,
    'Compare the first signal each command sends, and whether the container still exists afterwards.',
    [
      {
        key: 'stop-vs-kill',
        question:
          'A database container must be shut down. Which statements about the two commands below are correct?',
        code: plain(`$ docker stop -t 30 ledger-db
$ docker kill ledger-db`),
        right: [
          'The first gives the process up to 30 seconds to end after SIGTERM before it is killed',
          'The second sends SIGKILL at once by default, so the process cannot shut down cleanly',
        ],
        wrong: [
          'The second also removes the container and its writable layer from the host',
          'The first removes the container if it has not ended within the 30 seconds',
          'Both leave the container paused, and `docker unpause` resumes the process',
        ],
        why: '`docker stop` sends SIGTERM (or the stop signal configured for the container) and escalates to SIGKILL only after the grace period, here raised to 30 seconds with `-t`. `docker kill` sends SIGKILL immediately unless another signal is chosen with `-s`; the process gets no chance to flush data. Neither command removes anything: the container ends up exited and keeps its writable layer until `docker rm`. Pausing is a different operation.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-rm',
    3,
    'Stopping ends the process; the container itself, with its name, stays until it is removed.',
    [
      {
        key: 'name-conflict',
        question:
          'The last command is refused with an error saying that the name is already in use by a container. Why, and what are the ways forward?',
        code: plain(`$ docker run -d --name cache redis:7
$ docker stop cache
cache
$ docker run -d --name cache redis:7`),
        correct:
          'The stopped container still exists and owns the name; `docker start cache` reuses it, or `docker rm cache` frees the name',
        wrong: [
          'The image can back one container only; `docker pull redis:7` again creates a second copy for the new container',
          'The stopped container is still shutting down; the same command succeeds once the grace period has passed',
          'The name belongs to the image from now on; `docker image prune` releases it for use by a new container',
        ],
        why: '`docker stop` ends the process but keeps the container, and container names are unique on a host. A second `docker run --name cache` tries to create another container with the same name. Either start the existing one again with `docker start cache`, or remove it with `docker rm cache` and run a new one. An image can back any number of containers, the stop has completed, and names belong to containers, not images.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-images',
    3,
    'Containers and images are separate objects with separate commands. What does removing one do to the other?',
    [
      {
        key: 'image-stays',
        question:
          'After this session a developer is surprised that `docker images` still lists `kanbanly/board` with the tag `2.4` and its full size. Why is it still there?',
        code: plain(`$ docker run -d --name board kanbanly/board:2.4
$ docker stop board
board
$ docker rm board
board
$ docker ps -a
CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES`),
        correct: 'Removing a container does not remove its image, which stays in local storage',
        wrong: [
          'The container is removed for real only after the daemon has been restarted',
          'The listing shows the images of the registry, not those stored on this host',
          'Stopping first turned the container into an image that is listed in its place',
        ],
        why: '`docker images` lists the images stored on the local machine. `docker rm` deletes a container, meaning its writable layer and settings; the image it was created from is a separate object and remains, ready for the next `docker run` without a new download. Images are removed with their own commands, such as `docker image prune`. The container is really gone, the listing is local, and containers do not turn into images.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-cli-inspect-select',
    3,
    'The output is the stored record of the container: read the state fields one by one and take them literally.',
    [
      {
        key: 'state',
        question:
          'Part of the output of `docker inspect` for a container is shown. Which statements does it support?',
        code: plain(`$ docker inspect --format '{{json .State}}' exporter
{"Status":"exited","Running":false,"Paused":false,"Restarting":false,"OOMKilled":false,"Dead":false,"Pid":0,"ExitCode":2,"Error":"","StartedAt":"2026-12-14T07:00:02.118273645Z","FinishedAt":"2026-12-14T07:00:41.907518302Z"}
$ docker inspect --format '{{.Config.Image}}' exporter
harborline/exporter:1.8`),
        right: [
          'The main process ran for under a minute and ended with exit code 2',
          'The container was created from the image `harborline/exporter:1.8`',
        ],
        wrong: [
          'The container is paused and continues after `docker unpause`',
          'The container was ended by the kernel for using too much memory',
          'The container has been removed and only its record is left',
        ],
        why: '`docker inspect` prints the full configuration and state of an object as JSON, and `--format` selects parts of it. Here the status is exited, the start and finish times are about 40 seconds apart, and the exit code is 2. `Paused` and `OOMKilled` are both false, so neither of those explanations applies, and a removed container cannot be inspected at all. `.Config.Image` is the image name the container was created from.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-restart',
    4,
    'For each policy ask three things: what happens after a crash, after a manual `docker stop`, and when the daemon starts again.',
    [
      {
        key: 'on-failure',
        difficulty: 3,
        question:
          'A conversion job is started as shown. On one day it exits with code 0 after finishing its work; on another day it crashes with code 1. What does Docker do in the two cases?',
        code: plain(`$ docker run -d --name convert --restart on-failure:3 pixelforge/convert:2.0`),
        correct: 'Code 0: it stays exited. Code 1: it is restarted, at most three times',
        wrong: [
          'Code 0: it is restarted three times. Code 1: it stays exited for inspection',
          'Code 0: it is restarted. Code 1: it is restarted, at most three times',
          'Code 0: it stays exited. Code 1: it stays exited after three seconds',
        ],
        why: 'The `on-failure` policy restarts a container only when its main process exits with a non-zero code, which signals an error. A clean exit with code 0 leaves the container exited, which suits a job that should run to completion. The optional number limits the restart attempts, here to three. Restarting on every exit, including code 0, is what `always` and `unless-stopped` do, and without any option (the default `no`) nothing is ever restarted.',
      },
      {
        key: 'always-after-stop',
        question:
          'An operator stops this container for maintenance and leaves it stopped. Later the Docker daemon is restarted. In which state is the container afterwards, and what would have kept it stopped?',
        code: plain(`$ docker run -d --name gateway --restart always signalbox/gateway:3.5
$ docker stop gateway
gateway
$ sudo systemctl restart docker`),
        correct:
          'Running: `always` starts it again when the daemon starts; `unless-stopped` would have left it stopped',
        wrong: [
          'Exited: a manual stop switches `always` off for good; `unless-stopped` behaves the same way',
          'Running: every container is started when the daemon starts; only `docker rm` prevents that',
          'Exited: `always` reacts to crashes only; `on-failure` is needed for it to start with the daemon',
        ],
        why: 'With `always`, a manual stop is respected only until the daemon restarts (or the container is started by hand); at daemon start the container is started again. `unless-stopped` behaves like `always` except in exactly this case: a container that was stopped stays stopped after a daemon restart. Containers with the default policy `no` are not started with the daemon, and `on-failure` reacts to non-zero exit codes, not to daemon starts.',
      },
      {
        key: 'choose-policy',
        difficulty: 5,
        question:
          'A team runs a metrics collector with the requirements below. Which restart policy meets all of them?',
        code: plain(`1. If the process ends for any reason, including exit code 0, start it again.
2. After the host reboots and the Docker daemon starts, the collector runs again by itself.
3. If an operator stopped it with docker stop before the reboot, it stays stopped after the reboot.`),
        correct: '`--restart unless-stopped`',
        wrong: ['`--restart always`', '`--restart on-failure`', '`--restart no`'],
        why: '`unless-stopped` restarts the container whenever it exits and starts it with the daemon, but a container that had been stopped is left stopped when the daemon comes back, which is requirement 3. `always` meets the first two requirements and breaks the third: it starts a manually stopped container again at daemon start. `on-failure` ignores a clean exit with code 0, which breaks requirement 1, and `no`, the default, never restarts anything.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-cli-restart-select',
    4,
    'A manual stop is remembered by one policy and forgotten by another once the daemon starts again.',
    [
      {
        key: 'after-reboot',
        question:
          'The table shows five containers, the restart policy of each, and its state just before the host is rebooted. The Docker daemon starts automatically at boot. Which containers are running after the reboot?',
        code: plain(`NAME       RESTART POLICY    STATE BEFORE THE REBOOT
proxy      always            stopped by an operator with docker stop
billing    unless-stopped    running
search     unless-stopped    stopped by an operator with docker stop
reports    no                running
archive    no                exited with code 0 last week`),
        right: ['`proxy`', '`billing`'],
        wrong: ['`search`', '`reports`', '`archive`'],
        why: 'When the daemon starts, it starts containers whose policy is `always`, even if they had been stopped by hand, so `proxy` runs. With `unless-stopped`, a container that was running comes back (`billing`), while one that had been stopped stays stopped (`search`). The default policy `no` never starts a container automatically: `reports` was ended by the reboot and stays exited, and `archive` remains exited as before.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-cli-cleanup',
    4,
    'Each prune command has a default scope and options that widen it. Check which objects count as unused, and which only as dangling.',
    [
      {
        key: 'image-prune',
        difficulty: 3,
        question:
          'A host has no containers at all. It stores three tagged images that are no longer needed and two untagged images left over from rebuilds. What does the command below remove?',
        code: plain(`$ docker image prune
WARNING! This will remove all dangling images.
Are you sure you want to continue? [y/N] y`),
        correct: 'Only the two untagged images; the tagged ones need `docker image prune -a`',
        wrong: [
          'All five images, since no container on the host is using any of them',
          'Only the three tagged images, since untagged images cannot be removed',
          'No image at all; the command reports the reclaimable space and stops',
        ],
        why: 'Without options `docker image prune` removes dangling images: images that have no tag and are not referenced by any container, typically what a rebuild leaves behind when a tag moves to the new image. A tagged image is kept even when nothing uses it. Adding `-a` removes every image that no container references. The command does delete after the confirmation; reporting space is the job of `docker system df`.',
      },
      {
        key: 'system-df',
        question:
          'A developer ran `docker container prune` and `docker image prune` and then looked at the disk usage below. Which command frees most of the space that is still reclaimable?',
        code: plain(`$ docker system df
TYPE            TOTAL     ACTIVE    SIZE      RECLAIMABLE
Images          14        2         6.12GB    5.37GB (87%)
Containers      2         2         48MB      0B (0%)
Local Volumes   3         2         310MB     22MB (7%)
Build Cache     0         0         0B        0B`),
        correct: '`docker image prune -a`, which also removes tagged images that no container uses',
        wrong: [
          '`docker container prune -f`, which also removes the two containers that are running',
          '`docker image prune -f`, which removes the same images without asking for confirmation',
          '`docker system df -v`, which removes the objects that it lists in its detailed view',
        ],
        why: '`docker system df` summarizes disk usage by type. Twelve of fourteen images are not used by a container and account for 5.37 GB, yet a plain `docker image prune` already ran: it removes only dangling images, so the remaining unused images are tagged. `docker image prune -a` removes them. `container prune` never touches running containers, `-f` only skips the question, and `docker system df -v` is a report that deletes nothing.',
      },
      {
        key: 'system-prune-scope',
        difficulty: 5,
        question:
          'Before a demo a developer frees disk space with the last command. Which description of the result is correct?',
        code: plain(`$ docker ps -a --format 'table {{.Names}}\\t{{.Image}}\\t{{.Status}}'
NAMES     IMAGE                 STATUS
demo-db   tallyworks/db:3.1     Exited (0) 2 days ago
$ docker inspect --format '{{range .Mounts}}{{.Type}} {{.Name}} {{end}}' demo-db
volume demo-data
$ docker images --format '{{.Repository}}:{{.Tag}}'
tallyworks/db:3.1
tallyworks/demo-api:rc1
$ docker system prune -a --volumes -f`),
        correct:
          'The container `demo-db` and both images are removed; the named volume `demo-data` is kept',
        wrong: [
          'The container `demo-db`, both images and the named volume `demo-data` are all removed',
          'The container `demo-db` is removed; both images are kept because each of them has a tag',
          'The image `tallyworks/demo-api:rc1` is removed; `demo-db` and its image are kept as in use',
        ],
        why: '`docker system prune` removes stopped containers, unused networks, dangling images and unused build cache. The stopped `demo-db` therefore goes, with its writable layer. `-a` widens the image cleanup to every image that no container uses, which after that removal means both images, tags or not. `--volumes` adds anonymous volumes only, so the named volume `demo-data` survives with its data. A stopped container does not protect itself or its image from this command.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-cli-cleanup-select',
    3,
    'Think of what the command treats as unused by default, and which kinds of object it leaves alone unless an option is added.',
    [
      {
        key: 'system-prune-default',
        question:
          'A developer runs the command below without any options and confirms. Which of these objects does it remove?',
        code: plain(`$ docker system prune`),
        right: [
          'A container that exited yesterday and was never removed',
          'An untagged image that an earlier rebuild left behind',
        ],
        wrong: [
          'A tagged image that no container has used for a month',
          'A named volume that no container currently mounts',
          'A container that has been paused since this morning',
        ],
        why: 'By default `docker system prune` removes stopped containers, networks that no container uses, dangling images and unused build cache. Tagged images are removed only with `-a`, however long they have been unused. Volumes are left alone unless `--volumes` is added, and even then only anonymous ones are pruned, because deleting a volume destroys data. A paused container is not stopped: its processes still exist, so it is not touched.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-cli-run-select',
    4,
    'Take the options one at a time and translate each: name, restart policy, port, variable, mount, image.',
    [
      {
        key: 'full-command',
        question: 'Which statements about the container started by this command are correct?',
        code: plain(`$ docker run -d --name storefront \\
    --restart unless-stopped \\
    -p 127.0.0.1:8080:80 \\
    -e TZ=UTC \\
    -v ./site:/usr/share/nginx/html:ro \\
    nginx:1.27`),
        right: [
          'Only programs on the Docker host itself can connect to it, through port 8080',
          'The directory `site` of the host appears in the container, which cannot write to it',
        ],
        wrong: [
          'The container is removed automatically when the web server process exits',
          'Port 8080 of the container is reachable through port 80 of the host',
          'The variable `TZ` is set on the host for the time the container runs',
          'The container stays exited after a crash until someone starts it again',
        ],
        why: '`-p 127.0.0.1:8080:80` publishes container port 80 on port 8080 of the loopback address, so only the host itself can connect. `-v ./site:/usr/share/nginx/html:ro` mounts the host directory at that path, and `ro` makes the mount read-only. Nothing removes the container (that would be `--rm`), the ports are host first and container second, `-e` sets a variable inside the container, and `unless-stopped` does restart the container after a crash.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const fundamentalsQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'dkr-containers-images': containersImages,
  'dkr-cli': cli,
};
