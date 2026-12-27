import type { LessonSource } from '@pracstack/content-model';
import { doc, text, yaml } from '../helpers';

const VERSIONS =
  'Docker Engine, Docker Desktop and Docker Compose (Compose Specification) as of December 2026';

const networkingLesson: LessonSource = {
  skillId: 'dkr-networking',
  version: 1,
  versions: VERSIONS,
  summary:
    'How a container gets a network of its own, how containers find each other by name on a user-defined network, how a port is published to the host, and which network driver fits which requirement.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Every container starts with its own network namespace: its own interfaces, its own IP address, its own routing table and its own loopback interface. From inside, the container looks like a small separate machine. That one fact explains most networking surprises. `localhost` inside a container is that container, not your laptop and not the container next to it. A process in one container reaches a process in another the way two machines do: over a network that both are connected to, using an address and a port.',
    },
    {
      kind: 'paragraph',
      text: 'Docker connects containers through networks, and each network is created by a driver. The driver you will use nearly all the time is `bridge`: a private, software-defined network inside one Docker host. Containers attached to the same bridge network can reach every port of each other. Containers can also open connections to the outside world, because the host forwards their traffic and rewrites the source address to its own (masquerading, a form of network address translation). Nothing outside the host can open a connection to a container, until you publish a port.',
    },
    {
      kind: 'paragraph',
      text: 'There are two kinds of bridge network, and the difference matters. The default bridge network, listed as `bridge` by `docker network ls`, is where a container lands when `docker run` has no `--network` option. Containers on it can reach each other by IP address only. A user-defined bridge network is one you create with `docker network create`. On it, Docker runs an embedded DNS server (containers see it at `127.0.0.11`) that resolves each container name, and any alias, to the current IP address of that container. It also isolates better: only containers you attach to it can talk to each other, while the default bridge is shared by every container that named no network.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  browser([Browser on the host])
  subgraph host [Docker host]
    port["Published port 127.0.0.1:8080"]
    subgraph net [User-defined bridge network booknet]
      api["catalog-api listens on 3000"]
      db[("catalog-db listens on 5432")]
    end
  end
  browser -->|localhost:8080| port
  port -->|container port 3000| api
  api -->|catalog-db:5432| db`,
      caption:
        'A browser on the host connects to localhost port 8080, a port that Docker published on the loopback address of the host. Docker forwards that traffic to port 3000 of the container catalog-api. Inside the user-defined bridge network booknet, catalog-api connects to the database by container name and container port, catalog-db:5432. The database has no published port and cannot be reached from the host or from other machines.',
    },
    {
      kind: 'paragraph',
      text: 'Publishing is the door from the host into a container. `docker run -p 8080:3000` asks Docker to listen on port 8080 of the host and forward connections to port 3000 of the container; the order is always host first, container second. Without an address the host port listens on all interfaces, so other machines on your network can connect. Put an address in front, `-p 127.0.0.1:8080:3000`, and only the host itself can. `-p 3000` with a single number publishes container port 3000 on a random free host port, and `/udp` at the end selects UDP instead of the default TCP.',
    },
    {
      kind: 'list',
      items: [
        '`bridge`: a private network on one host. The default driver, and the right choice for containers that work together on one machine.',
        '`host`: the container uses the network stack of the host directly. No isolation, no IP address of its own, and port mappings are ignored.',
        '`none`: the container has a loopback interface and nothing else. For jobs that must not talk to anything.',
        '`overlay`: one network across several Docker hosts, used with Swarm mode. Recognize it; you do not need it on a single machine.',
        '`macvlan`: each container gets its own MAC address on a physical interface and appears as a device on the physical network. Linux hosts only.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Run the commands in this lesson on your own machine. Create a network, start two small containers on it, and use `docker exec` to ping one from the other by name; then try the same on the default bridge. Seeing a name resolve in one case and fail in the other teaches more than reading about it.',
    },
  ],
  concepts: [
    {
      term: 'The default bridge network',
      text: 'The network every container joins when no `--network` is given. It provides outgoing access and connectivity by IP address between its containers, but no name resolution (the old `--link` option that added names is legacy). Because all otherwise unconfigured containers share it, unrelated applications can reach each other there. Treat it as a convenience for a single throwaway container, not as the place for an application.',
    },
    {
      term: 'User-defined bridge networks and DNS',
      text: "`docker network create booknet` makes a bridge network of your own, with a subnet that Docker picks. Start containers with `--network booknet` and each one is registered in Docker's DNS under its container name. An application then uses a stable name such as `catalog-db` instead of an IP address that changes whenever the container is recreated. `docker network ls` lists networks, `docker network inspect booknet` shows the subnet and the attached containers, and `docker network rm` deletes a network that has no containers.",
    },
    {
      term: 'Several networks for one container',
      text: 'A container can be attached to more than one network, like a machine with two network cards. Repeat `--network` when creating it, or attach a running container with `docker network connect <network> <container>` (and detach with `docker network disconnect`). This is how you build tiers: a reverse proxy and an application share a front network, the application and the database share a back network, and the proxy has no path to the database at all.',
    },
    {
      term: 'Container port versus host port',
      text: 'A container port is the port the process listens on inside the container. A host port exists only when you publish, and it belongs to the host. Traffic between containers on a shared network never passes through the host port: it goes to the container name and the container port. The published port is for clients outside the Docker network, such as your browser. A database that only other containers use needs no published port at all.',
    },
    {
      term: '`EXPOSE` and `-P`',
      text: '`EXPOSE 3000` in a Dockerfile is documentation stored in the image: it says which port the application listens on. It opens and publishes nothing. `docker run -P` (capital P, `--publish-all`) reads that list and publishes every exposed port on a random high host port; `docker port <container>` shows the result. `-p` (lowercase) works whether or not the image has an `EXPOSE` line, as long as something really listens on the container port.',
    },
    {
      term: 'The `host` driver',
      text: '`--network host` removes the network isolation between container and host. The container gets no IP address; a process that binds port 80 binds port 80 of the host, so there is nothing to map and `-p` and `-P` are discarded with a warning. It is useful when a container must handle a large range of ports or needs the best network performance. It is native to Docker Engine on Linux. Docker Desktop supports it from version 4.34, as a feature you must enable in the settings, and only for Linux containers.',
    },
    {
      term: 'The `none` driver',
      text: '`--network none` creates the network namespace and leaves it empty apart from the loopback device. The container cannot reach other containers, the host or the internet, and nothing can reach it. Use it for work that processes local data and must be unable to send it anywhere.',
    },
    {
      term: 'Reaching a service on the host',
      text: 'Sometimes the container must call something that runs directly on the host, for example a development server you started outside Docker. `localhost` will not do, since it points back at the container. Docker Desktop provides the name `host.docker.internal`, which resolves to the host from inside any container. Plain Docker Engine on Linux does not define that name; add it yourself with `--add-host host.docker.internal=host-gateway`, where the special value `host-gateway` stands for the address of the host. The service on the host must listen on an address the container can reach, not only on the loopback address of the host.',
    },
  ],
  examples: [
    {
      title: 'Two containers that find each other by name',
      goal: 'Run a database and an API so that the API reaches the database without knowing its IP address.',
      code: text(`$ docker network create booknet
$ docker run -d --name catalog-db --network booknet \\
    -e POSTGRES_PASSWORD=example postgres:17
$ docker run -d --name catalog-api --network booknet \\
    -e DB_HOST=catalog-db -e DB_PORT=5432 catalog-api:1.0
$ docker exec catalog-api getent hosts catalog-db
# prints the current IP address of catalog-db on booknet`),
      steps: [
        '`docker network create` prints the ID of the new network. With no `-d` option the driver is `bridge`.',
        'Both containers join `booknet`, so Docker registers the names `catalog-db` and `catalog-api` in its DNS for that network.',
        'The API is configured with the container name and the container port 5432. No `-p` appears for the database: traffic inside the network needs no published port.',
        'Recreate `catalog-db` and its IP address may change; the name keeps working. On the default bridge the lookup in the last line would fail.',
      ],
    },
    {
      title: 'Publishing a port three ways',
      goal: 'Make a web server reachable from the host, and understand who else can reach it.',
      code: text(`$ docker run -d --name site-a -p 8080:80 nginx:1.29
$ docker run -d --name site-b -p 127.0.0.1:8081:80 nginx:1.29
$ docker run -d --name site-c -P nginx:1.29
$ docker port site-c
# prints a line such as: 80/tcp -> 0.0.0.0:<random host port>`),
      steps: [
        '`site-a` answers on port 8080 of every interface of the host: your browser at `localhost:8080`, and also other machines that can reach your computer.',
        '`site-b` binds the host port on the loopback address only. The browser on the host can open `localhost:8081`; other machines cannot connect.',
        '`site-c` uses `-P`. The nginx image declares `EXPOSE 80`, so Docker publishes container port 80 on a random host port, which `docker port` reveals.',
        'All three containers listen on port 80 internally without conflict, because each has its own network namespace. Only host ports must be unique.',
      ],
    },
    {
      title: 'A front network and a back network',
      goal: 'Let a proxy reach the application, and the application reach the database, while the proxy cannot reach the database.',
      code: text(`$ docker network create web-tier
$ docker network create data-tier
$ docker run -d --name lb --network web-tier -p 443:8443 lb:1
$ docker run -d --name svc --network web-tier svc:1
$ docker network connect data-tier svc
$ docker run -d --name store --network data-tier -e POSTGRES_PASSWORD=example postgres:17
$ docker network inspect data-tier
# the Containers section lists svc and store, each with its address`),
      steps: [
        '`lb` and `svc` share `web-tier`; `lb` forwards requests to `svc` by name.',
        '`docker network connect` gives the running `svc` container a second interface, on `data-tier`, where it resolves `store`.',
        '`lb` is not on `data-tier`. From `lb`, the name `store` does not resolve and the address of `store` is unreachable: two bridge networks are isolated from each other.',
        'Only `lb` has a published port. A request from outside enters at host port 443 and can travel only along the path the networks allow.',
      ],
    },
    {
      title: 'Calling a development server on the host',
      goal: 'Let a container call a service that runs directly on the host on port 9000.',
      code: text(`# Docker Desktop: the name exists already
$ docker run --rm curlimages/curl -s http://host.docker.internal:9000/ping

# Docker Engine on Linux: define the name for this container
$ docker run --rm --add-host host.docker.internal=host-gateway \\
    curlimages/curl -s http://host.docker.internal:9000/ping`),
      steps: [
        'Inside the container, `localhost:9000` would be port 9000 of the container, where nothing listens.',
        'Docker Desktop resolves `host.docker.internal` to the host for every container.',
        "On Linux without Docker Desktop, `--add-host` writes an entry into the container's hosts file; `host-gateway` is replaced by the address through which the container reaches the host.",
        'The same command line now works in both environments, which is why teams add the `--add-host` form to shared scripts.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Using `localhost` to reach another container',
      text: 'A setting such as `DB_HOST=localhost` works when everything runs on your laptop without Docker, and fails in a container with "connection refused", because the loopback interface belongs to the container itself. Put both containers on one user-defined network and use the name of the other container.',
      wrong: text(
        `docker run -d --name catalog-api --network booknet -e DB_HOST=localhost catalog-api:1.0`,
      ),
      right: text(
        `docker run -d --name catalog-api --network booknet -e DB_HOST=catalog-db catalog-api:1.0`,
      ),
    },
    {
      title: 'Using the published host port between containers',
      text: 'When a database is started with `-p 15432:5432`, it is tempting to configure the API with port 15432. That port exists on the host. Inside the network the database still listens on 5432, so the API must use `catalog-db:5432`. The two numbers answer two different questions: how the host gets in, and where the process listens.',
    },
    {
      title: 'Expecting `EXPOSE` to open a port',
      text: 'An image with `EXPOSE 3000` started without `-p` or `-P` is not reachable from the host. `EXPOSE` informs; `-p` publishes. The reverse misunderstanding is as common: you do not need `EXPOSE` for `-p` to work.',
    },
    {
      title: 'An application that listens on `127.0.0.1` inside the container',
      text: 'Many development servers bind the loopback address by default. In a container that means "only this container", so a correctly published port still gives no answer: forwarded traffic arrives on the container\'s network interface, not on its loopback. Configure the application to listen on `0.0.0.0`, all interfaces of the container, and control who may connect on the host side with the address in `-p`.',
    },
    {
      title: 'Publishing a database to the whole network',
      text: '`-p 5432:5432` binds every interface of the host, so anyone who can reach your machine can try to log in to the database. If only other containers use it, publish nothing. If you need it from tools on your own machine, publish on `127.0.0.1` only.',
    },
  ],
  docs: [
    doc('Docker: networking overview', 'https://docs.docker.com/engine/network/'),
    doc('Docker: bridge network driver', 'https://docs.docker.com/engine/network/drivers/bridge/'),
    doc(
      'Docker: port publishing and mapping',
      'https://docs.docker.com/engine/network/port-publishing/',
    ),
    doc('Docker: host network driver', 'https://docs.docker.com/engine/network/drivers/host/'),
    doc(
      'Docker Desktop: networking how-tos',
      'https://docs.docker.com/desktop/features/networking/networking-how-tos/',
    ),
  ],
};

const storageLesson: LessonSource = {
  skillId: 'dkr-storage',
  version: 1,
  versions: VERSIONS,
  summary:
    'Where a container keeps its files, why they vanish with the container, and how volumes, bind mounts and tmpfs mounts store data outside it so that it can be kept, shared and backed up.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'An image is a stack of read-only layers. When Docker creates a container it adds one thin writable layer on top, and every file the container creates or changes ends up there. That layer belongs to exactly one container. It survives `docker stop` and `docker start`, because those keep the container. It is deleted by `docker rm`, and since replacing a container (for a new image version, a changed option, or simply another `docker run`) means removing the old one, anything stored only in the writable layer is lost on the first upgrade.',
    },
    {
      kind: 'paragraph',
      text: 'Data that must outlive the container therefore has to be stored outside it and mounted in. A mount makes storage from somewhere else appear at a path inside the container; the process just sees a directory. Docker offers three kinds for everyday work, and they differ in where the bytes live and who manages that place.',
    },
    {
      kind: 'list',
      items: [
        'Volume: storage that Docker creates and manages in its own area on the host. It has a life of its own, independent of any container. A named volume has a name you chose; an anonymous volume gets a long random identifier.',
        'Bind mount: a file or directory of the host, at a path you chose, shown inside the container. Host and container see the same files at the same moment.',
        'tmpfs mount: a piece of host memory. Nothing is written to disk, and the contents are gone when the container stops. Linux only.',
      ],
    },
    {
      kind: 'diagram',
      mermaid: `flowchart TB
  subgraph c [Container file system]
    wl["Writable layer: deleted with the container"]
    v["/var/lib/app is a named volume"]
    b["/app/src is a bind mount"]
    t["/run/cache is a tmpfs mount"]
  end
  v --> vs[("Storage managed by Docker")]
  b --> hd["Host directory that you chose"]
  t --> mem["Memory of the host"]`,
      caption:
        'A container file system with four places to write. Files in the writable layer are deleted together with the container. The path /var/lib/app is a named volume, kept in storage that Docker manages. The path /app/src is a bind mount of a host directory that you chose. The path /run/cache is a tmpfs mount held in the memory of the host.',
    },
    {
      kind: 'paragraph',
      text: 'Two flags create mounts. The short one is `-v` (`--volume`) with up to three fields separated by colons: source, container path, options. If the source is a name, as in `-v notes-data:/var/lib/notes`, you get a named volume. If it is a path, as in `-v /srv/notes/conf:/etc/notes` or `-v "$(pwd)":/app`, you get a bind mount. With a single field, `-v /var/lib/notes`, you get an anonymous volume at that container path. The long flag is `--mount` with key=value pairs, for example `--mount type=volume,src=notes-data,dst=/var/lib/notes`; `type` can be `volume`, `bind` or `tmpfs`, and the order of the keys does not matter. Add `:ro` to `-v`, or `readonly` to `--mount`, and the container can read the mount but not write to it.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'The two flags treat a missing bind source differently. `-v /host/path:/container/path` silently creates `/host/path` on the host when it does not exist, always as a directory, even if you meant a file. `--mount type=bind` stops with an error instead. A typo in a path therefore goes unnoticed with `-v` and is caught by `--mount`.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Try this on your own machine: start a container with a named volume, write a file into the mounted directory, remove the container, start a new one with the same volume and look for the file. Then repeat without the volume. Run `docker volume ls` and `docker volume inspect` along the way. Doing it once makes the rule stick.',
    },
  ],
  concepts: [
    {
      term: 'Named volumes',
      text: 'A named volume is the default answer for application data such as database files. Docker creates it on first use (or explicitly with `docker volume create`), and any later container that mounts the same name finds the same data. Because Docker manages the location, the same command works on every machine. Manage volumes with `docker volume ls`, `docker volume inspect <name>` and `docker volume rm <name>`; a volume that a container still references, running or stopped, cannot be removed.',
    },
    {
      term: 'Anonymous volumes',
      text: 'A volume created without a name, by `-v /some/path` or by a `VOLUME` instruction in an image. It keeps data out of the writable layer and it does survive the container, but a new container has no name by which to find it and simply gets another one. Anonymous volumes therefore pile up unnoticed. They are removed with their container only when you ask: `docker rm -v`, or `--rm` on `docker run`.',
    },
    {
      term: 'Bind mounts',
      text: 'A bind mount is right when the host must see or edit the files: source code during development, a configuration file you maintain, build output you want back on the host. The price is a dependency on the host. The path must exist there, processes in the container can change or delete host files unless the mount is read-only, and on a remote daemon the path refers to the machine that runs the daemon, not to your terminal.',
    },
    {
      term: 'tmpfs mounts',
      text: '`--tmpfs /run/cache` (or `--mount type=tmpfs,dst=/run/cache`) gives the container a directory backed by memory. Use it for scratch data that should be fast and must not persist, such as temporary credentials. It cannot be shared between containers, it ends when the container stops, and what you store in it counts toward the memory limit of the container.',
    },
    {
      term: 'Where volume data lives',
      text: '`docker volume inspect` shows a `Mountpoint` such as `/var/lib/docker/volumes/notes-data/_data`. That path is on the machine that runs the Docker daemon. On a Linux server it is the host itself. With Docker Desktop the daemon runs inside a Linux virtual machine, so you will not find the path on your Mac or Windows file system. Either way, do not work on that directory directly; reach volume data by mounting the volume into a container.',
    },
    {
      term: 'Populating an empty volume',
      text: 'When an empty volume is mounted over a directory that already contains files in the image, Docker first copies those files into the volume. That is how a database image can ship an initial directory structure. It happens only while the volume is empty. A volume that already has content, and every bind mount whatever it contains, simply hides the image directory underneath; nothing is copied and nothing is merged.',
    },
    {
      term: 'Sharing a volume',
      text: 'Several containers can mount the same volume at the same time, each at its own path and with its own access mode. A typical pair is a writer that mounts it read-write and a reader that mounts it with `:ro`. The data is one set of files, not a copy per container, so the applications must cope with concurrent access themselves.',
    },
    {
      term: 'Ownership and permissions on bind mounts',
      text: 'On Linux a bind mount passes files through unchanged, including their numeric owner and their permission bits. Names do not matter, numbers do: if the process in the container runs as user ID 1001 and the host directory is writable only by user ID 1000, writes fail with "permission denied". The other way round, a container that runs as root creates root-owned files in your project directory. Running the container with `--user "$(id -u):$(id -g)"`, or adjusting ownership on the host, lines the numbers up.',
    },
  ],
  examples: [
    {
      title: 'Data that survives a new container',
      goal: 'Keep database files across the replacement of the container.',
      code: text(`$ docker run -d --name notes-db -e POSTGRES_PASSWORD=example \\
    -v notes-data:/var/lib/postgresql/data postgres:17
$ docker volume ls
# lists a volume named notes-data with the driver local
$ docker rm -f notes-db
$ docker run -d --name notes-db -e POSTGRES_PASSWORD=example \\
    -v notes-data:/var/lib/postgresql/data postgres:17`),
      steps: [
        "The volume `notes-data` does not exist at first; Docker creates it and, because it is empty, copies the image's initial content of the data directory into it.",
        'The database writes its files into the volume, not into the writable layer.',
        '`docker rm -f` removes the container and its writable layer. A named volume is never removed along with a container.',
        'The second container mounts the same volume and finds the existing database. This is also how you upgrade: same volume, newer image.',
      ],
    },
    {
      title: 'A development container with live code',
      goal: 'Edit code on the host and run it in a container without rebuilding.',
      code: text(`$ cd ~/projects/weather
$ docker run --rm -it -p 5173:5173 \\
    --mount type=bind,src="$(pwd)",dst=/workspace \\
    --mount type=bind,src="$(pwd)"/settings.dev.toml,dst=/etc/weather/settings.toml,readonly \\
    weather-dev:latest`),
      steps: [
        'The first mount shows the project directory at `/workspace`. Saving a file in your editor changes it in the container at once, so a watching dev server reloads.',
        'Whatever the image had in `/workspace` is hidden by the mount. If the image installed dependencies there, they are no longer visible; that is the usual reason dependency directories get a volume of their own.',
        'The second mount is a single file, read-only: the application can read its settings but cannot overwrite your file.',
        'Because `--mount` is used, a missing `settings.dev.toml` produces an error. With `-v`, Docker would have created a directory of that name and the application would have failed in a confusing way.',
      ],
    },
    {
      title: 'Backing up and restoring a volume',
      goal: 'Copy the contents of a volume into an archive on the host, and later into a fresh volume.',
      code: text(`# back up
$ docker run --rm \\
    -v notes-data:/from:ro \\
    -v "$(pwd)":/to \\
    busybox:1.37 tar cf /to/notes-data.tar -C /from .

# restore into a new volume
$ docker run --rm \\
    -v notes-copy:/into \\
    -v "$(pwd)":/to \\
    busybox:1.37 tar xf /to/notes-data.tar -C /into`),
      steps: [
        'A volume is only reachable through a container, so a short-lived helper container does the work. `--rm` removes it when the command ends.',
        'The helper mounts the volume read-only at `/from` and the current host directory at `/to`. The archive written to `/to` appears in your current directory.',
        'For the restore, the new volume `notes-copy` is created by being named, mounted read-write, and filled by unpacking the archive.',
        "Stop the application that writes to the volume before a backup, or use the database's own dump tool, so that the copy is consistent.",
      ],
    },
    {
      title: 'Cleaning up',
      goal: 'See which removal command touches which storage.',
      code: text(`$ docker run -d --name tmp-job -v job-out:/out -v /work busybox:1.37 sleep 600
$ docker rm -f -v tmp-job
# the anonymous volume for /work is deleted; job-out remains
$ docker volume prune
# asks for confirmation, then removes unused anonymous volumes only
$ docker volume prune -a
# also removes unused named volumes, such as job-out`),
      steps: [
        '`docker rm -v` deletes the anonymous volumes of the container it removes. Named volumes are left alone.',
        '`docker volume prune` removes volumes that no container references, but by default only anonymous ones.',
        '`-a` extends the prune to unused named volumes. Read the list before you confirm: this is how data gets deleted by accident.',
        'With Compose, `docker compose down` keeps volumes, and `docker compose down -v` deletes the named volumes declared in the file as well as anonymous ones. Bind-mounted host directories are never deleted by Docker.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Keeping data in the container',
      text: 'A database started without a volume works perfectly until the container is replaced, and then the data is gone. If losing a directory would hurt, it needs a named volume from the first day. Check with `docker inspect <container>` and look at the `Mounts` section.',
      wrong: text(`docker run -d --name notes-db -e POSTGRES_PASSWORD=example postgres:17`),
      right: text(
        `docker run -d --name notes-db -e POSTGRES_PASSWORD=example -v notes-data:/var/lib/postgresql/data postgres:17`,
      ),
    },
    {
      title: 'Expecting a new image to update files under a volume',
      text: 'Files are copied from the image into a volume only once, while the volume is empty. If application files live under a path that is also a persistent volume, a newer image changes nothing you can see: the old files in the volume keep hiding the new ones. Keep application code in the image and only data in the volume.',
    },
    {
      title: 'Mounting an empty host directory over files the image needs',
      text: 'A bind mount replaces what the image has at that path, and it copies nothing. Mounting an empty or incomplete host directory over the application directory makes the application files disappear from the container. Mount exactly the directories you mean to supply from the host.',
    },
    {
      title: 'Believing `docker rm -v` or `prune` cleans everything, or nothing',
      text: 'Each command has a precise scope. `docker rm -v` removes anonymous volumes of that container, never named ones. `docker volume prune` removes unused anonymous volumes, and named ones only with `-a`. `docker compose down -v` removes the named volumes of the project. Know which one you are typing, especially on a machine that holds real data.',
    },
    {
      title: 'Ignoring user IDs on bind mounts',
      text: 'A "permission denied" on a bind mount is rarely a Docker problem. Compare the numeric owner of the host directory (`ls -ln`) with the user the container runs as (`docker exec <container> id`). When they differ and the mode does not allow others to write, the kernel refuses, exactly as it would without containers.',
    },
  ],
  docs: [
    doc('Docker: storage overview', 'https://docs.docker.com/engine/storage/'),
    doc('Docker: volumes', 'https://docs.docker.com/engine/storage/volumes/'),
    doc('Docker: bind mounts', 'https://docs.docker.com/engine/storage/bind-mounts/'),
    doc('Docker: tmpfs mounts', 'https://docs.docker.com/engine/storage/tmpfs/'),
    doc(
      'Docker CLI: docker volume prune',
      'https://docs.docker.com/reference/cli/docker/volume/prune/',
    ),
  ],
};

const composeLesson: LessonSource = {
  skillId: 'dkr-compose',
  version: 1,
  versions: VERSIONS,
  summary:
    'How a Compose file describes a multi-container application (services, networks, volumes and configuration) and how the `docker compose` commands start it, inspect it, adapt it per environment and take it down.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Starting an application of three containers by hand means a network, a volume and three long `docker run` commands, typed in the right order every time. Docker Compose replaces that with one file. The Compose file describes the desired application: which containers, from which images, with which ports, variables, volumes and networks. One command, `docker compose up`, compares that description with what exists and creates or updates whatever is needed.',
    },
    {
      kind: 'paragraph',
      text: 'The file is called `compose.yaml` and lives in the project directory. It has a few top-level keys. `services` is required: each entry is one service, which means one container definition (and possibly several identical containers of it). `volumes` declares named volumes, and `networks` declares networks beyond the default one. A service names either an `image` to pull or a `build` directory that contains a Dockerfile, plus settings that mirror the `docker run` flags you know: `ports`, `environment`, `volumes`, `command`, `restart`.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  user([Browser on the host])
  subgraph proj [Project bookclub: network bookclub_default]
    web["web: nginx, publishes 8080 to 80"]
    api["api: built from ./api"]
    db[("db: postgres")]
  end
  vol[("Volume bookclub_dbdata")]
  user -->|localhost:8080| web
  web -->|api:3000| api
  api -->|db:5432| db
  db --- vol`,
      caption:
        'A Compose project named bookclub with three services on the project network bookclub_default. The browser on the host reaches the web service through the published port 8080. The web service calls the api service at api port 3000, and the api service calls the database at db port 5432, both by service name. The database stores its files in the named volume bookclub_dbdata.',
    },
    {
      kind: 'paragraph',
      text: 'Everything Compose creates belongs to a project, and the project has a name: by default the name of the directory that holds the Compose file. The name prefixes containers (`bookclub-api-1`), the default network (`bookclub_default`) and volumes. Compose creates that default network for you as a user-defined bridge network and attaches every service to it, so services reach each other by service name and container port, for example `db:5432`. A `ports` entry is only needed for access from the host, and it is written like `-p`: `"8080:80"`, in quotes, host first.',
    },
    {
      kind: 'paragraph',
      text: 'You will meet older projects with a file named `docker-compose.yml`, a first line such as `version: "3.8"`, and instructions that say `docker-compose up` with a hyphen. Those belong to the first generation of the tool. Current Compose is the `docker compose` subcommand; it still reads the old file name, treats the top-level `version` as obsolete (it prints a warning and ignores the value), and always applies the current Compose Specification. Write new files as `compose.yaml` without `version`.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Type the first worked example into a directory on your own machine and run it. Then run `docker compose ps`, `docker compose logs -f`, `docker compose exec` and `docker compose down`, and watch with `docker ps`, `docker network ls` and `docker volume ls` what appears and disappears. Compose is learned by starting and stopping things.',
    },
  ],
  concepts: [
    {
      term: '`image` and `build`',
      text: '`image: postgres:17` uses a ready-made image and pulls it when it is missing. `build: ./api` builds the image from the Dockerfile in that directory. `docker compose up` builds an image that does not exist yet, but it does not rebuild one that does: after changing the source, run `docker compose up -d --build` (or `docker compose build` first). Restarting a service never rebuilds its image.',
    },
    {
      term: 'Environment variables and interpolation',
      text: 'Two different mechanisms share the word "environment". Variables for the container come from the service: `environment` lists them inline, and `env_file` names a file of `KEY=value` lines; when both set the same variable, `environment` wins. Interpolation is separate: Compose replaces `${NAME}` anywhere in the Compose file before using it, taking the value from your shell or else from a file named `.env` in the project directory. The shell beats `.env`. A value in `.env` does not reach a container unless the service passes it on. Useful forms are `${NAME:-default}` (default when unset or empty), `${NAME-default}` (default only when unset) and `${NAME:?message}` (stop with an error). Write `$$` for a literal dollar sign.',
    },
    {
      term: '`depends_on` and health checks',
      text: 'The short form, `depends_on: [db]`, sets the order: `db` is started before the dependent service and removed after it. It waits only until the container has started, which is earlier than the moment the database accepts connections. For real readiness, give the dependency a `healthcheck` (a command run inside its container every `interval`, with `timeout`, `retries` and optionally `start_period`) and use the long form with `condition: service_healthy`. Compose then starts the dependent service only once the check has passed. The other conditions are `service_started` and `service_completed_successfully`, the latter for one-off setup tasks.',
    },
    {
      term: 'Restart policies',
      text: '`restart` tells Docker what to do when the container exits. `"no"` is the default. `on-failure` restarts after a non-zero exit code. `always` restarts in every case and also brings the container back when the Docker daemon starts, even if you had stopped it by hand. `unless-stopped` is like `always` except that a container you stopped stays stopped.',
    },
    {
      term: 'Profiles',
      text: 'A service with `profiles: [debug]` is optional: a plain `docker compose up` skips it. It is started when the profile is enabled, with `docker compose --profile debug up -d` or the variable `COMPOSE_PROFILES`, or when you name the service yourself, as in `docker compose run <service>`. Services without `profiles` always run. This keeps admin tools and one-off jobs in the same file without starting them for everyone.',
    },
    {
      term: 'Several files and the override file',
      text: 'With no `-f` option Compose reads `compose.yaml` and, if it exists, `compose.override.yaml`, and merges the second into the first. That is the usual home of development-only settings. With `-f` you choose the files yourself, and then only those are read, in order: `docker compose -f compose.yaml -f compose.prod.yaml up -d`. Later files win. Single values such as `image` are replaced, lists such as `ports` are added together, and maps such as `environment` are merged by key. `docker compose config` prints the merged result with all variables filled in; use it whenever a file surprises you.',
    },
    {
      term: 'Up, stop and down',
      text: '`docker compose up -d` creates and starts everything in the background and, on later runs, recreates only the services whose configuration or image changed. `docker compose stop` stops the containers and keeps them; `docker compose start` runs them again. `docker compose down` stops and removes the containers and the networks. It keeps named volumes, so your data survives a `down` and the next `up`. `docker compose down -v` also removes the named volumes declared in the file, and with them the data.',
    },
    {
      term: 'Scaling and project names',
      text: '`docker compose up -d --scale api=3` runs three identical containers of one service. Two settings prevent that, because they can exist only once on a host: a fixed host port such as `"8080:80"` and a fixed `container_name`. Publish only the container port (Docker then picks a free host port for each replica) or put a proxy in front. To run a second, independent copy of the whole application, change the project name: `docker compose -p bookclub-test up -d`. The order of precedence is the `-p` flag, then the `COMPOSE_PROJECT_NAME` variable, then a top-level `name` in the file, then the directory name.',
    },
  ],
  examples: [
    {
      title: 'A complete Compose file',
      goal: 'Describe a web front end, an API built from source and a database, with the data kept in a volume.',
      code: yaml(`services:
  web:
    image: nginx:1.29
    ports:
      - "8080:80"
    depends_on:
      - api
  api:
    build: ./api
    environment:
      DATABASE_URL: postgres://club:\${DB_PASSWORD}@db:5432/club
    depends_on:
      db:
        condition: service_healthy
    restart: unless-stopped
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: club
      POSTGRES_PASSWORD: \${DB_PASSWORD}
      POSTGRES_DB: club
    volumes:
      - dbdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U club -d club"]
      interval: 5s
      timeout: 3s
      retries: 10

volumes:
  dbdata:`),
      steps: [
        'In a directory named `bookclub`, `docker compose up -d` creates the network `bookclub_default`, the volume for `dbdata`, and three containers.',
        'Only `web` publishes a port. `api` and `db` are reachable inside the network by their service names; the connection string uses `db:5432`.',
        '`${DB_PASSWORD}` is filled in from the shell or from a `.env` file containing `DB_PASSWORD=...`. The value reaches the containers because the services list it under `environment`.',
        'The health check runs `pg_isready` inside the `db` container every five seconds. `api` is started only after it succeeds; `web` uses the short form and merely waits for `api` to start.',
        'The top-level `volumes` entry declares the named volume that `db` mounts. An empty entry is enough: the defaults of Docker are used, and the real volume is named after the project.',
      ],
    },
    {
      title: 'One base file, two environments',
      goal: 'Add development conveniences without editing the main file, and leave them out in production.',
      code: text(`# compose.override.yaml (read automatically next to compose.yaml)
services:
  api:
    environment:
      LOG_FORMAT: pretty
    ports:
      - "127.0.0.1:9230:9230"
    volumes:
      - ./api/src:/app/src

# compose.prod.yaml (used only when named with -f)
services:
  api:
    image: registry.example.com/bookclub/api:2.4.0
    restart: always`),
      steps: [
        'A developer runs `docker compose up -d`. Compose merges `compose.yaml` with the override file: `api` gains a variable, a debugger port on the loopback address and a bind mount for live code.',
        'The merge adds `LOG_FORMAT` to the existing `environment` map and keeps `DATABASE_URL`.',
        'On the server the command is `docker compose -f compose.yaml -f compose.prod.yaml up -d`. The override file is not read, so no debugger port and no bind mount exist there.',
        'In the production file `restart` replaces the base value because it is a single value. `docker compose -f compose.yaml -f compose.prod.yaml config` shows the final result before anything is started.',
      ],
    },
    {
      title: 'Working with a running project',
      goal: 'Inspect, enter and extend a running application, and then remove it.',
      code: text(`$ docker compose ps
# one line per container of this project: name, service, status, ports
$ docker compose logs -f api
# follows the output of the api service until Ctrl+C
$ docker compose exec db psql -U club
# opens psql inside the running db container
$ docker compose run --rm api npm test
# starts a new one-off api container for the tests, then removes it
$ docker compose down
# removes the containers and the network; the dbdata volume remains`),
      steps: [
        '`ps` and `logs` are scoped to the project: you see these services, not every container on the machine.',
        '`exec` runs a command in a container that is already running, with a terminal by default.',
        "`run` creates a new container from the service definition with a different command. It starts the services the target depends on, and it does not publish the service's `ports`, so it cannot collide with the running service.",
        '`down` leaves named volumes in place. A following `up -d` creates fresh containers that find the same database. Only `down -v` deletes the data.',
      ],
    },
    {
      title: 'An optional tool behind a profile',
      goal: 'Keep a database admin tool in the file without starting it every time.',
      code: yaml(`services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: \${DB_PASSWORD:?set DB_PASSWORD first}
  dbtool:
    image: adminer:5
    profiles: [tools]
    ports:
      - "127.0.0.1:\${DBTOOL_PORT:-8081}:8080"
    depends_on:
      - db`),
      steps: [
        '`docker compose up -d` starts `db` only, because `dbtool` belongs to the profile `tools`.',
        '`docker compose --profile tools up -d` starts both. The published port defaults to 8081 unless `DBTOOL_PORT` is set in the shell or in `.env`.',
        'If `DB_PASSWORD` is missing or empty, Compose stops with the message after `:?` and starts nothing, which beats a database with an empty password.',
        'To take everything down again, including the profiled service, pass the profile to `down` as well: `docker compose --profile tools down`.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Connecting to another service through `localhost` or the host port',
      text: 'Inside the project network a service is addressed by its service name and container port. `localhost` is the calling container, and the left-hand number of a `ports` entry exists only on the host. With `ports: ["5433:5432"]` on `db`, other services still use `db:5432`; only tools on your machine use `localhost:5433`.',
    },
    {
      title: 'Assuming `depends_on` waits until a service is ready',
      text: 'The short form waits for the container to start, nothing more. An application that connects immediately may fail while the database is still initializing. Add a `healthcheck` to the dependency and `condition: service_healthy` to the dependent service, and make the application retry anyway, since a database can also restart later.',
      wrong: yaml(`services:
  api:
    build: ./api
    depends_on:
      - db`),
      right: yaml(`services:
  api:
    build: ./api
    depends_on:
      db:
        condition: service_healthy`),
    },
    {
      title: 'Expecting `.env` to set variables in containers',
      text: 'The `.env` file feeds interpolation of the Compose file. A line `API_TOKEN=abc` there does nothing for a service that never mentions the variable. Pass it explicitly, with `environment: [API_TOKEN]`, with `API_TOKEN: ${API_TOKEN}`, or by naming a file under `env_file`.',
    },
    {
      title: 'Running `down -v` to "restart cleanly"',
      text: '`docker compose down -v` deletes the named volumes of the project, which usually means the database. For a restart use `docker compose restart`, or `down` followed by `up -d`. Reserve `-v` for the moment you really want to start from empty data.',
    },
    {
      title: 'Editing code and running `up` without `--build`',
      text: 'For a service with `build`, `docker compose up -d` reuses the image that exists. The container keeps running the old code and Compose reports that nothing changed. Use `docker compose up -d --build`, or mount the source with a bind mount during development so that no rebuild is needed.',
    },
  ],
  docs: [
    doc(
      'Docker Compose: how Compose works',
      'https://docs.docker.com/compose/intro/compose-application-model/',
    ),
    doc('Compose file reference', 'https://docs.docker.com/reference/compose-file/'),
    doc('Docker Compose: networking', 'https://docs.docker.com/compose/how-tos/networking/'),
    doc(
      'Docker Compose: control startup order',
      'https://docs.docker.com/compose/how-tos/startup-order/',
    ),
    doc(
      'Docker Compose: variable interpolation',
      'https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/',
    ),
    doc(
      'Docker Compose: merge Compose files',
      'https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/',
    ),
  ],
};

export const multiContainerLessons: readonly LessonSource[] = [
  networkingLesson,
  storageLesson,
  composeLesson,
];
