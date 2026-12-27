import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../helpers';

/*
 * Lessons for "Security and operations": container security and
 * troubleshooting. Commands and output are shown as text; nothing is run by
 * the build. Names and values differ from the question bank on purpose.
 */

const VERSIONS = 'Docker Engine 28 and later, Docker Compose v2, as of December 2026';

export const productionLessons: readonly LessonSource[] = [
  {
    skillId: 'dkr-security',
    version: 1,
    versions: VERSIONS,
    summary:
      'How to run a container so that a break-in stays small: no root, few privileges, no secrets in the image, limits on resources, and no doors to the host.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'A container is not a small virtual machine. A virtual machine boots its own kernel on virtual hardware; a container is a set of ordinary host processes that the kernel keeps apart with namespaces (what a process can see) and control groups (what it can use). All containers on a host share that one kernel. The isolation is good, but it is thinner than a virtual machine, and a mistake in how a container is started can remove it entirely. Container security is therefore mostly about least privilege: give the process exactly what it needs, so that an attacker who takes over the application finds little to work with.',
      },
      {
        kind: 'paragraph',
        text: 'Start with the user. Unless the image says otherwise, the process in a container runs as root, uid 0. On a default Docker Engine that is the same uid 0 as on the host: user ids are not translated. Root in a container is held back only by the other mechanisms in this lesson, and every one that is switched off brings it closer to root on the host. So the first habit is a `USER` instruction near the end of the Dockerfile, with a numeric id, after the steps that need root. For an image you cannot change, `docker run --user 10001:10001` does the same at run time.',
      },
      {
        kind: 'paragraph',
        text: 'Two engine features change what root means. User namespace remapping (`userns-remap` in the daemon configuration) maps uid 0 in a container to an unprivileged range of ids on the host, so an escaped process is nobody there; the daemon itself still runs as root. Rootless mode goes further and runs the daemon and the containers as an ordinary user, so even a flaw in the daemon yields only that user. Both have limits (for example, a remapped container cannot share the host network namespace), which is why they complement a non-root `USER` and do not replace it.',
      },
      {
        kind: 'paragraph',
        text: 'Next, privileges. Linux splits the power of root into capabilities, such as `CHOWN` (change file owners), `NET_BIND_SERVICE` (bind ports below 1024) or `SYS_ADMIN` (a very broad one). Docker gives a container a short default list and withholds the rest. You can go further: `--cap-drop ALL` removes everything, and `--cap-add` returns the one or two a program really needs. The opposite is `--privileged`: every capability, every host device, and the default seccomp and AppArmor or SELinux confinement switched off. A privileged container is not a sandbox. When something "only works with --privileged", find the single capability or device it needs instead (`--cap-add`, `--device`).',
      },
      {
        kind: 'list',
        items: [
          '`--security-opt no-new-privileges=true`: processes can never gain more rights than their parent, so setuid programs such as `su` stop working as a ladder to root.',
          'Seccomp: a filter on system calls. Docker applies a default profile that refuses a few dozen risky calls; `seccomp=unconfined` removes it.',
          'AppArmor and SELinux: kernel security modules that restrict what a program may access. Docker applies a default profile (`docker-default` for AppArmor) where the host supports one.',
          '`--read-only`: the root file system of the container cannot be written. Add `--tmpfs /tmp` or a volume for the few paths that must be writable.',
        ],
      },
      {
        kind: 'note',
        tone: 'warning',
        text: 'Mounting `/var/run/docker.sock` into a container gives it the full API of the daemon, which runs as root. It can start a privileged container with the host file system mounted, so it is root on the host. A read-only mount of the socket does not change that.',
      },
      {
        kind: 'paragraph',
        text: 'Secrets need the same care. Anything that enters an image stays in it: a file in a layer survives a later `rm`, an `ENV` value is stored in the image configuration, and a build argument is shown by `docker history`. During a build, use a BuildKit secret mount, which exists only while one `RUN` executes. At run time, deliver secrets as files: with Compose `secrets`, or through the secret store of your orchestrator. Environment variables are the weakest run-time option, because every process inherits them and `docker inspect` shows them.',
      },
      {
        kind: 'paragraph',
        text: 'Finally, limit the blast radius. A container has no resource limits by default, so set `--memory`, `--cpus` and `--pids-limit` to keep one runaway or hostile container from starving the host. Publish only the ports that outsiders need; `-p 8080:80` listens on every host interface, while `-p 127.0.0.1:8080:80` is reachable from the host alone, and containers on one network need no published ports to talk to each other. And keep images patched: start from a trusted, minimal base with a specific version, scan it for known vulnerabilities, and rebuild regularly, because an image never updates itself.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Run the commands in this lesson on your own machine. Start a container with and without each flag and try the forbidden action: write a file under `--read-only`, run `id`, read `/run/secrets`. Reading about a restriction is not a substitute for watching it refuse you.',
      },
    ],
    concepts: [
      {
        term: 'Shared kernel',
        text: 'Every container on a host makes its system calls to the same kernel. A kernel vulnerability, or a container allowed to load modules or touch devices, affects the host and its neighbors. A virtual machine has its own kernel, which is why it is the stronger boundary for workloads that do not trust each other.',
      },
      {
        term: 'Non-root user',
        text: '`USER` in the Dockerfile sets the user for later `RUN` instructions and for the container process; `--user` overrides it at run time. A numeric id works even when the image has no matching account. Files the process must write need to be owned by that id.',
      },
      {
        term: 'Rootless mode and user namespace remapping',
        text: 'Remapping translates container uid 0 to an unprivileged host id while the daemon stays root. Rootless mode runs the daemon itself as an unprivileged user inside a user namespace. Remapping can be turned off for one container with `--userns=host`, which gives that container real root again.',
      },
      {
        term: 'Capabilities and `--privileged`',
        text: 'Capabilities are the pieces of root. Docker grants a default set; `--cap-drop` and `--cap-add` adjust it, and `ALL` is accepted by both. `--privileged` grants everything and removes the default confinement, so it belongs only to tools that manage the host itself.',
      },
      {
        term: '`no-new-privileges`, seccomp, AppArmor and SELinux',
        text: 'Layers that apply even to root in the container: one blocks privilege gain through setuid programs, one filters system calls, the others restrict access to files and other resources. Leave the defaults on, add `no-new-privileges`, and treat any instruction to set a profile to `unconfined` with suspicion.',
      },
      {
        term: 'Read-only root file system',
        text: 'With `--read-only`, an attacker cannot replace binaries, drop scripts or edit configuration in the container. Mounts are separate: a tmpfs (in memory, gone when the container stops) or a volume gives the application the few writable paths it needs.',
      },
      {
        term: 'Build secrets and run-time secrets',
        text: 'A build secret is passed with `docker build --secret id=...` and used with `RUN --mount=type=secret,id=...`; by default it appears as the file `/run/secrets/<id>` for that instruction only. A run-time secret in Compose is defined under the top-level `secrets` element and granted to each service that lists it, where it is mounted at `/run/secrets/<name>`.',
      },
      {
        term: 'Limits, ports and patched images',
        text: '`--memory` and `--cpus` are hard ceilings and `--pids-limit` caps the number of processes. A port published without an address is open on all host interfaces. A vulnerability scan (for example `docker scout cves`) compares the packages in an image with a database of known vulnerabilities; it finds what is known today, so scan again and rebuild on a current base.',
      },
    ],
    examples: [
      {
        title: 'Hardening one docker run command',
        goal: 'Run a small web service so that a compromise of the application gives the attacker as little as possible.',
        code: text(`$ docker run -d --name kiosk \\
    --user 10020:10020 \\
    --read-only --tmpfs /tmp \\
    --cap-drop ALL \\
    --security-opt no-new-privileges=true \\
    --memory 256m --cpus 0.5 --pids-limit 100 \\
    -p 127.0.0.1:8088:8080 \\
    kiosk-web:1.4

$ docker exec kiosk id -u
10020
$ docker exec kiosk touch /srv/app/x
touch: /srv/app/x: Read-only file system`),
        steps: [
          '`--user` makes the process an unprivileged id, so it is not root even inside the container.',
          '`--read-only` freezes everything that came from the image; `--tmpfs /tmp` gives the application an in-memory scratch directory, which is all it writes.',
          '`--cap-drop ALL` removes the default capabilities. A service on port 8080 that runs as an ordinary user needs none of them.',
          '`no-new-privileges` makes any setuid program in the image harmless, and the three limits cap memory, CPU time and the number of processes.',
          'The port is bound to the loopback address of the host, because only a reverse proxy on the same host talks to this service.',
        ],
      },
      {
        title: 'A token that is needed only during the build',
        goal: 'Install private packages during `docker build` without leaving the registry token in the image.',
        code: text(`# Dockerfile
FROM python:3.13-slim
WORKDIR /srv/app
COPY requirements.txt .
RUN --mount=type=secret,id=pip_token \\
    PIP_INDEX_URL="https://ci:$(cat /run/secrets/pip_token)@pkgs.example.com/simple" \\
    pip install --no-cache-dir -r requirements.txt
COPY . .
USER 10020
CMD ["python", "main.py"]

$ docker build --secret id=pip_token,src=$HOME/.config/pip_token -t kiosk-jobs:2.0 .
$ docker history --no-trunc kiosk-jobs:2.0 | grep -c "$(cat $HOME/.config/pip_token)"
0`),
        steps: [
          'The secret is given to the builder on the command line by id, with the file it comes from. It is not part of the build context.',
          'Inside the one `RUN` that names it, the secret is a file under `/run/secrets`. The variable is set for that command only and never by `ENV`.',
          'When the instruction ends, the mount is gone. The layer contains the installed packages and nothing of the token.',
          'The last command searches the build history for the token and counts zero lines. With `ARG` and `--build-arg`, the same search would find it.',
        ],
      },
      {
        title: 'A database password as a Compose secret',
        goal: 'Give a database and the one service that uses it a password, without putting it in an image, in the Compose file or in an environment variable.',
        code: yaml(`services:
  catalog:
    image: catalog-api:3.0
    environment:
      DB_PASSWORD_FILE: /run/secrets/catalog_db
    secrets:
      - catalog_db
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD_FILE: /run/secrets/catalog_db
    secrets:
      - catalog_db
  mailer:
    image: catalog-mailer:3.0

secrets:
  catalog_db:
    file: ./secrets/catalog_db.txt`),
        steps: [
          'The top-level `secrets` element says where the value comes from: a file next to the Compose file that is kept out of version control.',
          'Each service that needs the secret lists it. `catalog` and `db` get the file `/run/secrets/catalog_db`; `mailer` lists nothing and gets nothing.',
          'The environment variables hold only the path. Many official images accept a variable ending in `_FILE` for this purpose, and your own code can read the file the same way.',
          '`db` publishes no port. `catalog` reaches it by the name `db` on the network that Compose creates for the application.',
        ],
      },
      {
        title: 'Finding the one capability a tool needs',
        goal: 'A time-synchronization container fails without `--privileged`. Give it what it needs and nothing more.',
        code: text(`$ docker run --rm clock-sync:1.1
adjtimex: Operation not permitted

$ docker run --rm --cap-drop ALL --cap-add SYS_TIME clock-sync:1.1
clock offset corrected by 0.012 s`),
        steps: [
          'The error is a permission error from the kernel although the process is root: a sign that a capability is missing, not a file permission.',
          'Setting the system clock is the capability `SYS_TIME`, which is not in the default set.',
          'Dropping everything and adding that one capability lets the tool work, while it still cannot load kernel modules, reach host devices or change the network.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Deleting a secret in a later layer',
        text: 'Copying a key into the image, using it and removing it in a following `RUN` leaves the key in the layer that the `COPY` created. Layers are never rewritten, and anyone with the image can extract them. Use a secret mount or an SSH mount so that the key never enters a layer.',
      },
      {
        title: 'Reaching for `--privileged` to make an error go away',
        text: 'It works because it removes every protection at once. The container then has all capabilities and all host devices. Find the one thing that is missing: a capability (`--cap-add`), a device (`--device`) or a writable path.',
      },
      {
        title: 'Treating the Docker socket as a harmless convenience',
        text: 'Monitoring tools, build agents and dashboards often ask for the socket. Whoever controls such a container controls the daemon, and through it the host. Give the socket only to software you would run as root on the host, and prefer tools that do not need it.',
      },
      {
        title: 'Publishing a port "just for testing"',
        text: '`-p 6379:6379` on a server with a public address exposes the service to the internet, on all interfaces. If only the host needs it, bind it to `127.0.0.1`; if only other containers need it, do not publish it at all.',
      },
      {
        title: 'Believing an image stays secure once it has passed a scan',
        text: 'The image does not change, but the list of known vulnerabilities grows daily. A base pinned to a digest is never updated until you move the pin. Scan on a schedule, update the base, and rebuild.',
      },
    ],
    patterns: [
      {
        title: 'A default profile for services',
        text: 'Teams often agree on one baseline for every service and require a written reason for each exception: non-root user, read-only root file system with tmpfs, all capabilities dropped, `no-new-privileges`, memory, CPU and process limits, no socket, no privileged mode. In Compose the same settings are `user`, `read_only`, `tmpfs`, `cap_drop`, `security_opt`, `mem_limit`, `cpus` and `pids_limit`.',
      },
    ],
    docs: [
      doc('Docker Engine security', 'https://docs.docker.com/engine/security/'),
      doc('Rootless mode', 'https://docs.docker.com/engine/security/rootless/'),
      doc(
        'Isolate containers with a user namespace',
        'https://docs.docker.com/engine/security/userns-remap/',
      ),
      doc(
        'Running containers: runtime privilege and capabilities',
        'https://docs.docker.com/engine/containers/run/',
      ),
      doc('Seccomp security profiles', 'https://docs.docker.com/engine/security/seccomp/'),
      doc('Build secrets', 'https://docs.docker.com/build/building/secrets/'),
      doc('Secrets in Compose', 'https://docs.docker.com/compose/how-tos/use-secrets/'),
      doc(
        'Resource constraints',
        'https://docs.docker.com/engine/containers/resource_constraints/',
      ),
      doc('Port publishing', 'https://docs.docker.com/engine/network/port-publishing/'),
      doc('Docker Scout', 'https://docs.docker.com/scout/'),
    ],
  },
  {
    skillId: 'dkr-troubleshooting',
    version: 1,
    versions: VERSIONS,
    summary:
      'A method for finding out why a container stopped, restarts, is slow or cannot be reached: read its status, its logs and its recorded state before changing anything.',
    introduction: [
      {
        kind: 'paragraph',
        text: 'Most container problems are diagnosed with four steps, in this order: status, logs, inspect, reproduce. Docker keeps a surprising amount of evidence about a container, even after it has stopped, as long as it has not been removed. The usual mistake is to restart or recreate first and so throw the evidence away.',
      },
      {
        kind: 'paragraph',
        text: 'Status. `docker ps` shows running containers only; `docker ps -a` shows all of them. The STATUS column reads, for example, `Up 2 hours`, `Exited (1) 5 minutes ago` or `Created` (never started), and adds the health in parentheses when a health check is defined. The number after `Exited` is the exit code of the main process, and it is the first clue.',
      },
      {
        kind: 'list',
        items: [
          '`0`: the main process ended and reported success. Not a crash; often a job that finished, or a server that put itself in the background.',
          '`1` and other small numbers: the application ended with an error of its own. The meaning is defined by the application; read its logs.',
          '`125`: `docker run` itself failed, for example because of an unknown option. No application code ran.',
          '`126`: the container command exists but cannot be invoked, typically a missing execute permission.',
          '`127`: the container command cannot be found.',
          '`137`: 128 + 9, ended by `SIGKILL`. Either the kernel killed it for memory, or a stop timed out, or someone ran `docker kill`.',
          '`143`: 128 + 15, ended by `SIGTERM`: the process was asked to stop and ended on the signal without setting an exit code of its own.',
        ],
      },
      {
        kind: 'paragraph',
        text: 'Logs. `docker logs NAME` prints what the container wrote to standard output and standard error. `--tail 50` limits it to the last lines, `--since 10m` to recent entries, `-t` adds timestamps and `-f` keeps following. Only those two streams of the main process are captured: an application that writes to a log file inside the container shows nothing here.',
      },
      {
        kind: 'paragraph',
        text: 'Inspect. `docker inspect NAME` returns everything the daemon knows as JSON. The useful parts are `State` (status, `ExitCode`, `OOMKilled`, start and finish times, and `Health` with the output of recent checks), `RestartCount`, `Mounts` (what is mounted where), `NetworkSettings` (addresses and published ports) and `HostConfig` (limits and the restart policy). `--format` takes a Go template to print one field, such as `{{.State.ExitCode}}`.',
      },
      {
        kind: 'paragraph',
        text: 'For a container that is running, three more commands help. `docker stats` shows live CPU and memory use against the limit, `docker top NAME` lists its processes, and `docker events` replays what the daemon recorded: `kill` with the signal, `die` with the exit code, `oom`, `health_status` and more.',
      },
      {
        kind: 'paragraph',
        text: 'Reproduce. If the evidence is not enough, look inside. `docker exec -it NAME sh` opens a shell in a running container. For a container that exits at once, start a new one from the same image with the entrypoint replaced: `docker run --rm -it --entrypoint sh IMAGE`, then run the real command by hand and watch it fail.',
      },
      {
        kind: 'note',
        tone: 'tip',
        text: 'Try this on your own machine: run a container that exits with a chosen code, one that is killed by a tiny memory limit, and one with a failing health check, and read `docker ps -a`, `docker logs` and `docker inspect` for each. The patterns are easy to recognize once you have produced them yourself.',
      },
    ],
    concepts: [
      {
        term: 'The main process is the container',
        text: 'A container runs as long as its main process, PID 1, runs. If that process ends, or starts a background copy of itself and returns, the container stops, whatever else was running. Servers must run in the foreground.',
      },
      {
        term: 'Restart policies',
        text: '`--restart` takes `no` (the default), `on-failure[:max]` (restart after a non-zero exit code), `always` and `unless-stopped`. A container you stop by hand stays stopped until the daemon restarts, when `always` starts it again and `unless-stopped` does not. A policy can hide a crash: the container always looks up, while `RestartCount` climbs and the start time is always seconds ago.',
      },
      {
        term: 'Memory limits and the out-of-memory kill',
        text: 'With `--memory`, a container whose processes need more than the limit has one of them killed by the kernel: exit code 137, `OOMKilled` true in the state, and usually no last words in the log. `docker stats` shows use against the limit beforehand. A restart policy is not a fix; the limit and the real need of the program have to agree.',
        code: json(`{
  "State": {
    "Status": "exited",
    "OOMKilled": true,
    "ExitCode": 137,
    "FinishedAt": "2026-12-18T02:11:03.441Z"
  },
  "RestartCount": 0
}`),
      },
      {
        term: 'Health checks',
        text: '`HEALTHCHECK` defines a command that Docker runs inside the container: exit code 0 means healthy, 1 unhealthy. Options are `--interval` (default 30s), `--timeout` (30s), `--retries` (3), `--start-period` (0s) and `--start-interval` (5s). The status begins as `starting`, becomes `healthy` on success and `unhealthy` after that many consecutive failures; failures during the start period are not counted. The Docker Engine only reports the status. It does not restart an unhealthy container; an orchestrator or a Compose dependency condition acts on it.',
      },
      {
        term: 'Stopping: signals and the grace period',
        text: '`docker stop` sends a signal to PID 1, `SIGTERM` unless the image sets `STOPSIGNAL` or the container was created with `--stop-signal`, waits for a grace period (ten seconds by default on Linux, changed with `docker stop --timeout` or `--stop-timeout`) and then sends `SIGKILL`. A program that handles the signal can finish requests and exit cleanly; one that never receives it is cut off.',
      },
      {
        term: 'Who is PID 1',
        text: 'The shell form (`ENTRYPOINT node app.js`) runs the command under `/bin/sh -c`, so the shell is PID 1 and the program does not receive the stop signal. The exec form (`ENTRYPOINT ["node", "app.js"]`) makes the program PID 1, and a wrapper script should end with `exec` for the same reason. PID 1 is also special to the kernel: it is not ended by a signal it has no handler for. `--init` runs a small init as PID 1 that forwards signals and reaps ended child processes.',
      },
      {
        term: 'Common errors and their evidence',
        text: '"port is already allocated": the host port is taken by another container or process. "exec format error": the image was built for another CPU architecture. "permission denied" on a bind mount: the host directory is not writable for the user id of the process. A service that answers inside the container but not through its published port usually listens on `127.0.0.1` instead of `0.0.0.0`. "no space left on device": check `docker system df`.',
      },
    ],
    examples: [
      {
        title: 'From an exited container to its cause',
        goal: 'A worker stopped overnight. Find out why without restarting it.',
        code: text(`$ docker ps -a --filter name=thumbs --format '{{.Names}}  {{.Status}}'
thumbs  Exited (137) 3 hours ago

$ docker logs --tail 2 -t thumbs
2026-12-18T02:10:44.120Z processing batch 811 (640 images)
2026-12-18T02:10:57.903Z processing batch 812 (2210 images)

$ docker inspect --format '{{.State.OOMKilled}} {{.HostConfig.Memory}}' thumbs
true 134217728`),
        steps: [
          'Status first: exit code 137 means the process was ended by `SIGKILL`. That alone does not say who sent it.',
          'The log simply stops in the middle of a large batch, with no error and no shutdown message, which fits a kill.',
          'The state settles it: `OOMKilled` is true and the limit is 134217728 bytes, 128 MB. The big batch needed more memory than the container may use.',
          'The fix is a decision, not a restart: process smaller batches, or raise `--memory` to what the work needs.',
        ],
      },
      {
        title: 'A health check that tolerates a slow start',
        goal: 'Report a service as unhealthy when it stops answering, but give it time to warm up first.',
        code: text(`# Dockerfile
FROM eclipse-temurin:21-jre
COPY app.jar /opt/app.jar
HEALTHCHECK --interval=15s --timeout=2s --retries=2 --start-period=90s \\
  CMD ["java", "-cp", "/opt/app.jar", "tools.Ping", "http://localhost:9000/live"]
ENTRYPOINT ["java", "-jar", "/opt/app.jar"]

$ docker inspect --format '{{.State.Health.Status}}' bookings
starting
$ docker inspect --format '{{.State.Health.Status}}' bookings    # two minutes later
healthy`),
        steps: [
          'The check is a command that runs inside the container, so it uses a program the image already contains instead of assuming that `curl` is installed.',
          'During the first 90 seconds, failed checks are ignored. The first success makes the container healthy, also before the period ends.',
          'After that, two consecutive failures 15 seconds apart mark it unhealthy, so a real failure shows within about half a minute.',
          'On a plain Docker Engine nothing else happens: the status is visible in `docker ps` and in events, and something else has to act on it.',
        ],
      },
      {
        title: 'Making a container stop cleanly',
        goal: 'A service takes ten seconds to stop and loses in-flight work. Make `docker stop` reach the application.',
        code: text(`# before: start.sh
#!/bin/sh
./wait-for-db.sh
python worker.py

$ time docker stop payouts        # about 10 seconds
$ docker inspect --format '{{.State.ExitCode}}' payouts
137

# after: start.sh
#!/bin/sh
./wait-for-db.sh
exec python worker.py

$ time docker stop payouts        # under 1 second
$ docker inspect --format '{{.State.ExitCode}}' payouts
0`),
        steps: [
          'Ten seconds and code 137 together are the signature of a stop that timed out: `SIGTERM` was sent, nothing reacted, `SIGKILL` followed.',
          'The script was PID 1 and started Python as a child. The shell received the signal and did not pass it on.',
          '`exec` replaces the shell with the Python process, which becomes PID 1 and receives `SIGTERM` itself.',
          'The worker handles the signal, finishes its current item and exits with code 0. If it needed longer than ten seconds, the grace period would have to grow as well.',
        ],
      },
      {
        title: 'Up, published, and still unreachable',
        goal: 'A container is running and its port is published, but requests from the host fail.',
        code: text(`$ docker ps --filter name=wiki --format '{{.Ports}}'
0.0.0.0:8085->5000/tcp, [::]:8085->5000/tcp

$ docker logs --tail 1 wiki
 * Running on http://127.0.0.1:5000

$ docker exec wiki python -c "import urllib.request as u; print(u.urlopen('http://127.0.0.1:5000/').status)"
200`),
        steps: [
          'The PORTS column shows that publishing is in place: host port 8085 goes to container port 5000.',
          'The application answers from inside the container, so it is alive and on the expected port.',
          'Its own log gives the cause: it listens on `127.0.0.1`, the loopback interface of the container. Traffic from the host arrives on another interface.',
          'Start the server on `0.0.0.0` (all interfaces of the container). Whether the host port is open to the world is decided separately, by the address in `-p`.',
        ],
      },
    ],
    mistakes: [
      {
        title: 'Removing the container before reading it',
        text: '`docker rm`, `--rm` and recreating with Compose delete the logs and the recorded state. While you are investigating, keep the stopped container, and read `docker ps -a`, `docker logs` and `docker inspect` first.',
      },
      {
        title: 'Reading every 137 as "out of memory"',
        text: 'Code 137 says `SIGKILL`, not why. Check `OOMKilled` in the state and look at `docker events`: a `kill` with signal 15 followed some seconds later by signal 9 is a stop that timed out, which is a shutdown problem and has nothing to do with memory.',
      },
      {
        title: 'Using a restart policy as the fix',
        text: '`--restart always` turns a crash into a loop that looks like uptime. Users see errors, dashboards see a running container. Watch `RestartCount`, and treat a rising number as an incident.',
      },
      {
        title: 'Expecting Docker to restart an unhealthy container',
        text: 'A health check changes a status. Restart policies react to the main process exiting, and a hung process has not exited. If a hang should lead to a restart, either the program must exit when it detects the problem, or an orchestrator must act on the health status.',
      },
      {
        title: 'Starting the server through a shell',
        text: 'A shell-form `ENTRYPOINT` or `CMD`, or a script that does not `exec` its last command, puts a shell between Docker and the application. Stops become slow and abrupt. Use the exec form and `exec`, and add `--init` when the program is not written to be PID 1.',
      },
    ],
    patterns: [
      {
        title: 'When the disk fills up',
        text: 'Builds and pulls fail with "no space left on device" when the Docker data directory is full. `docker system df` shows how much images, containers, volumes and build cache use and how much is reclaimable. `docker system prune` removes stopped containers, unused networks, dangling images and unused build cache; unused images that still have a tag need `-a`, and volumes are never removed unless you ask.',
        code: text(`$ docker system df
TYPE            TOTAL     ACTIVE    SIZE      RECLAIMABLE
Images          17        4         9.6GB     6.1GB (63%)
Containers      6         4         212MB     180MB (84%)
Local Volumes   3         3         2.4GB     0B (0%)
Build Cache     88        0         5.3GB     5.3GB`),
      },
    ],
    docs: [
      doc('Running containers: exit status', 'https://docs.docker.com/engine/containers/run/'),
      doc('docker container logs', 'https://docs.docker.com/reference/cli/docker/container/logs/'),
      doc('docker inspect', 'https://docs.docker.com/reference/cli/docker/inspect/'),
      doc('docker system events', 'https://docs.docker.com/reference/cli/docker/system/events/'),
      doc(
        'docker container stats',
        'https://docs.docker.com/reference/cli/docker/container/stats/',
      ),
      doc(
        'Dockerfile reference: HEALTHCHECK, STOPSIGNAL and ENTRYPOINT',
        'https://docs.docker.com/reference/dockerfile/',
      ),
      doc(
        'Start containers automatically',
        'https://docs.docker.com/engine/containers/start-containers-automatically/',
      ),
      doc('docker container stop', 'https://docs.docker.com/reference/cli/docker/container/stop/'),
      doc(
        'Resource constraints',
        'https://docs.docker.com/engine/containers/resource_constraints/',
      ),
      doc('View container logs', 'https://docs.docker.com/engine/logging/'),
      doc('docker system df', 'https://docs.docker.com/reference/cli/docker/system/df/'),
    ],
  },
];
