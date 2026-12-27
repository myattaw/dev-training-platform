import type { QuestionSource } from '@pracstack/content-model';
import { plain, yaml } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Networking, storage and Compose: how containers reach each other and the
 * host, where their data lives, and how a Compose file describes a whole
 * application. Artifacts (commands with described output, Compose files) are
 * shown as text; nothing is run, so every key is reviewed by hand against the
 * Docker documentation.
 */

const networking: readonly QuestionSource[] = [
  ...scenarioFamily(
    'dkr-networking-network-ls',
    1,
    'Three networks exist before you create any. Which one is used when `docker run` names none?',
    [
      {
        key: 'default-attachment',
        question:
          'The output below is from a fresh Docker Engine installation on Linux. A container is then started with `docker run -d redis:8`, without a `--network` option. Which network is it attached to?',
        code: plain(`$ docker network ls
NETWORK ID     NAME      DRIVER    SCOPE
3f1c9a7d2b10   bridge    bridge    local
9b2e4c6f8a31   host      host      local
c7d5e3a1f094   none      null      local`),
        correct: 'The network named `bridge`, which is the default bridge network',
        wrong: [
          'The network named `host`, so it shares the network stack of the host',
          'The network named `none`, until a network is connected to it by hand',
          'A new network that Docker creates and names after the container',
        ],
        why: 'A container started without `--network` joins the default bridge network, listed as `bridge`. It gets its own IP address there and can make outgoing connections. The `host` and `none` networks are only used when they are requested with `--network host` or `--network none`, and Docker does not create a network per container.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-default-bridge-dns',
    3,
    'Which kind of network runs a DNS service that knows container names, and which kind does not?',
    [
      {
        key: 'ping-by-name',
        question:
          'Both containers below are running, yet the last command fails. What is the cause?',
        code: plain(`$ docker run -d --name cart-cache redis:8
$ docker run -d --name cart-api cart-api:2.1
$ docker exec cart-api ping -c 1 cart-cache
# fails: the name cart-cache cannot be resolved`),
        correct:
          'Both containers are on the default bridge network, which does not resolve container names',
        wrong: [
          'The Redis container publishes no port, so other containers cannot reach it at all',
          'Container names are only resolvable after `docker network inspect` has been run once',
          'The two containers were placed on two different default networks, one for each image',
        ],
        why: 'Neither command names a network, so both containers join the default bridge. There they can reach each other by IP address, but Docker provides no name resolution between them. On a user-defined bridge network the embedded DNS server resolves container names. Publishing a port is about access from outside the host and has no effect on name resolution, and there is one default bridge, not one per image.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-user-defined',
    1,
    'On a network you created yourself, what does Docker register for each container?',
    [
      {
        key: 'create-and-run',
        question:
          'After the commands below, which host name should the application in `ledger-api` use to open a connection to the database container?',
        code: plain(`$ docker network create shopnet
$ docker run -d --name ledger-db --network shopnet -e POSTGRES_PASSWORD=example postgres:17
$ docker run -d --name ledger-api --network shopnet ledger-api:1.4`),
        correct: '`ledger-db`, the name of the database container',
        wrong: [
          '`shopnet`, the name of the network both containers joined',
          '`localhost`, because both containers run on the same host',
          '`postgres`, the name of the image the database runs from',
        ],
        why: "On a user-defined bridge network Docker runs a DNS service that resolves each container name to that container's current IP address, so `ledger-db` is the stable address of the database. The network name is not a host name, `localhost` inside `ledger-api` is `ledger-api` itself, and the image name plays no part in name resolution.",
      },
      {
        key: 'isolation',
        difficulty: 4,
        question:
          'The commands below ran without errors. From inside `billing-api`, a connection to `audit-db:5432` fails, and so does a connection to the IP address of `audit-db`. Why?',
        code: plain(`$ docker network create billing-net
$ docker network create audit-net
$ docker run -d --name billing-api --network billing-net billing-api:3.0
$ docker run -d --name audit-db --network audit-net -e POSTGRES_PASSWORD=example postgres:17`),
        correct:
          'The containers are on different bridge networks, and Docker isolates those from each other',
        wrong: [
          'The database publishes no port, and containers on one network need a published port',
          'Name resolution works across networks, but the database must first be restarted',
          'User-defined networks carry only DNS traffic until a subnet is assigned by hand',
        ],
        why: 'A user-defined bridge network is a scope: only containers attached to the same network can talk to each other, by name or by IP address. `billing-api` and `audit-db` share no network, so the name does not resolve and the address is not routable from there. Containers that do share a network reach every port of each other without publishing, and a subnet is assigned automatically when a network is created.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-connect',
    3,
    'A container can have more than one network interface. Which command adds one without recreating the container?',
    [
      {
        key: 'second-network',
        question:
          'The running container `gateway` is attached to the network `edge` only. It must also reach `orders-db`, which is attached to the network `backplane` only, and `gateway` must not be recreated. Which command achieves that?',
        code: plain(`$ docker ps --format '{{.Names}}: {{.Networks}}'
gateway: edge
orders-db: backplane`),
        correct: '`docker network connect backplane gateway`',
        wrong: [
          '`docker network create --attach gateway backplane`',
          '`docker run --network backplane --name gateway gateway:5`',
          '`docker network inspect backplane --add gateway`',
        ],
        why: '`docker network connect <network> <container>` attaches a running container to an additional user-defined network; `gateway` then has an interface on both networks and resolves `orders-db` on `backplane`. `docker network create` makes networks and has no option to attach containers, `docker run` would start a second container (and fail on the duplicate name), and `inspect` only reads.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-publish',
    2,
    'In `-p A:B`, one number belongs to the host and one to the container. Which is which?',
    [
      {
        key: 'host-container-order',
        difficulty: 1,
        question:
          'The web server in the container below listens on port 80. Which address does a browser on the Docker host use to reach it?',
        code: plain(`$ docker run -d --name docs-site -p 8088:80 nginx:1.29`),
        correct: '`http://localhost:8088`',
        wrong: ['`http://localhost:80`', '`http://docs-site:8088`', '`http://docs-site:80`'],
        why: 'The form is `-p <host port>:<container port>`: port 8088 on the host is forwarded to port 80 in the container, so the browser uses `localhost:8088`. Nothing listens on host port 80 because of this command, and the container name `docs-site` is only resolvable by other containers on a user-defined network, not by the host.',
      },
      {
        key: 'loopback-bind',
        difficulty: 3,
        question:
          'A developer runs a database for local work on a laptop that is connected to an office network. Tools on the laptop must reach it on port 5432, but other machines on the office network must not. Which `-p` value meets that?',
        code: plain(
          `$ docker run -d --name dev-db -e POSTGRES_PASSWORD=example -p <value> postgres:17`,
        ),
        correct: '`127.0.0.1:5432:5432`',
        wrong: ['`5432:5432`', '`0.0.0.0:5432:5432`', '`5432:127.0.0.1:5432`'],
        why: 'A publish value may start with a host IP address: `127.0.0.1:5432:5432` binds the host port on the loopback address only, so only the laptop itself can connect. `5432:5432` and `0.0.0.0:5432:5432` listen on every host interface, which makes the database reachable from the office network. The last value is not a valid order: the address comes first.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-expose-vs-publish',
    3,
    'One of the two is documentation inside the image; the other creates a mapping on the host. Which does what?',
    [
      {
        key: 'expose-only',
        difficulty: 2,
        question:
          'The image `quote-api` is built from the Dockerfile fragment below and started with the command shown. A request from the host to `http://localhost:8080` fails. Why?',
        code: plain(`# Dockerfile (fragment)
EXPOSE 8080
CMD ["node", "server.js"]

$ docker run -d --name quote-api quote-api:1.0`),
        correct: '`EXPOSE` only documents the port; nothing was published with `-p` or `-P`',
        wrong: [
          '`EXPOSE` must name the host port too, in the form `EXPOSE 8080:8080`',
          '`EXPOSE` publishes on a random host port, which must be looked up first',
          '`EXPOSE` takes effect only when the container runs in the foreground',
        ],
        why: '`EXPOSE` records in the image which port the application listens on. It is information for whoever runs the container and does not publish anything. The port becomes reachable from the host only when `docker run` publishes it with `-p 8080:8080` or with `-P`. `EXPOSE` has no host-port form, and it is `-P`, not `EXPOSE` on its own, that picks random host ports.',
      },
      {
        key: 'publish-all',
        question:
          'The image `report-svc` declares `EXPOSE 8080` and `EXPOSE 9090`. What does the command below publish?',
        code: plain(`$ docker run -d --name report-svc -P report-svc:2.3`),
        correct: 'Both exposed ports, each on a host port that Docker picks at random',
        wrong: [
          'Both exposed ports, each on the host port with the same number',
          'Only the first exposed port, on a host port that Docker picks at random',
          'Nothing, because `-P` needs a list of ports just as `-p` does',
        ],
        why: '`-P` (`--publish-all`) publishes every port the image marks with `EXPOSE`, and binds each one to a random high port on the host. `docker port report-svc` shows which host ports were chosen. To choose the host port yourself you use `-p`. `-P` takes no arguments and is not limited to the first port.',
      },
      {
        key: 'p-without-expose',
        difficulty: 4,
        question:
          'The Dockerfile of `stream-relay` has no `EXPOSE` instruction; its process listens on port 7000 on all interfaces. A teammate claims the command below cannot work until `EXPOSE 7000` is added and the image is rebuilt. What actually happens?',
        code: plain(`$ docker run -d --name stream-relay -p 9000:7000 stream-relay:0.9`),
        correct: 'Host port 9000 is forwarded to container port 7000; `-p` does not need `EXPOSE`',
        wrong: [
          'The container starts, but the mapping is dropped because port 7000 is not exposed',
          'The command is rejected with an error that names the missing `EXPOSE` instruction',
          'Host port 7000 is forwarded to container port 9000, the port `-p` exposes for it',
        ],
        why: 'Publishing works regardless of `EXPOSE`: `-p 9000:7000` maps host port 9000 to container port 7000 whether or not the image documents that port. What matters is that a process in the container listens on 7000. `EXPOSE` is still worth adding as documentation and so that `-P` can find the port, but it is not a precondition, and the order is host first, container second.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-localhost',
    2,
    'Each container has its own loopback interface. Whose `localhost` is the process looking at?',
    [
      {
        key: 'own-loopback',
        question:
          'Both containers below run on the same user-defined network. The API logs that the connection to its database was refused. What is wrong?',
        code: plain(`$ docker run -d --name inv-db --network stocknet -e POSTGRES_PASSWORD=example postgres:17
$ docker run -d --name inv-api --network stocknet -e DB_HOST=localhost -e DB_PORT=5432 inv-api:4.2`),
        correct: 'Inside `inv-api`, `localhost` is `inv-api` itself; `DB_HOST` should be `inv-db`',
        wrong: [
          'Inside `inv-api`, `localhost` is the Docker host; the database needs `-p 5432:5432`',
          'The variable is right, but `DB_PORT` must be the host port Docker assigned',
          'The variable is right, but a container may connect only after `docker network connect`',
        ],
        why: 'Every container has its own network namespace with its own loopback interface, so `localhost` in `inv-api` means that container, where no database listens. On the shared user-defined network the database is reachable as `inv-db` on its container port 5432. No port needs to be published for traffic between containers, and both containers already joined the network at start.',
      },
      {
        key: 'bind-loopback',
        difficulty: 4,
        question:
          'The port is published correctly, but requests from the host to `http://localhost:5000` fail. The container log is shown below. Which change fixes the problem?',
        code: plain(`$ docker run -d --name notes-api -p 5000:5000 notes-api:1.7
$ docker logs notes-api
Listening on http://127.0.0.1:5000`),
        correct: 'Make the application listen on `0.0.0.0` instead of `127.0.0.1`',
        wrong: [
          'Publish the port as `127.0.0.1:5000:5000` so that both sides use loopback',
          'Add `EXPOSE 5000` to the Dockerfile so that the mapping is activated',
          'Start the container with `--network none` so that loopback is shared',
        ],
        why: 'Published traffic arrives at the container on its network interface, not on its loopback. A process bound to `127.0.0.1` inside the container accepts connections only from within that container, so the forwarded requests find nobody listening. Binding to `0.0.0.0` (all interfaces of the container) fixes it. A host address in `-p` restricts the host side only, `EXPOSE` activates nothing, and `none` removes the network altogether.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-host-access',
    3,
    'The service runs on the host, outside every container network. Which name points at the host, and where does that name exist?',
    [
      {
        key: 'desktop',
        question:
          'On Docker Desktop, a developer runs a mock payment server directly on the laptop on port 4000, not in a container. The container below must call it. Which value for `PAYMENTS_URL` works?',
        code: plain(
          `$ docker run -d --name checkout -e PAYMENTS_URL=<value> -p 3000:3000 checkout:dev`,
        ),
        correct: '`http://host.docker.internal:4000`',
        wrong: ['`http://localhost:4000`', '`http://checkout:4000`', '`http://0.0.0.0:4000`'],
        why: "Docker Desktop provides the DNS name `host.docker.internal`, which resolves from inside containers to the host machine. `localhost` inside the container is the container itself, `checkout` is the container's own name, and `0.0.0.0` is a bind address for listening, not a destination that leads to the host.",
      },
      {
        key: 'linux-engine',
        difficulty: 5,
        question:
          'On a Linux server with Docker Engine (no Docker Desktop), the worker below must call a service that runs directly on the host and listens on port 4000 on all host interfaces. The worker must also keep resolving the container `queue` by name. Inside the worker, the request fails as shown. Which change meets both requirements?',
        code: plain(`$ docker run -d --name sync-worker --network corenet sync-worker:2.0
$ docker exec sync-worker curl -s http://host.docker.internal:4000/health
# fails: curl reports that it could not resolve host.docker.internal`),
        correct: 'Add `--add-host host.docker.internal=host-gateway` to the `docker run` command',
        wrong: [
          'Replace `--network corenet` with `--network host` and call `localhost:4000`',
          'Add `-p 4000:4000` to the `docker run` command and call `localhost:4000`',
          'Add `--expose 4000` to the `docker run` command and call `localhost:4000`',
        ],
        why: "Docker Desktop resolves `host.docker.internal` automatically; plain Docker Engine on Linux does not. `--add-host host.docker.internal=host-gateway` writes a hosts entry that maps the name to the host's gateway address, and the worker stays on `corenet`, so `queue` still resolves. Host networking would reach the service through `localhost` but takes the worker off `corenet` and its name resolution. `-p` and `--expose` concern ports of the container, not a service on the host.",
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-service-port',
    3,
    'A published port is the way in from the host. Does traffic between two containers on one network pass through it?',
    [
      {
        key: 'internal-port',
        question:
          'The API container below connects to the database container over their shared network. Which address must the API use?',
        code: plain(`$ docker network create stocknet
$ docker run -d --name stock-db --network stocknet -p 6543:5432 -e POSTGRES_PASSWORD=example postgres:17
$ docker run -d --name stock-api --network stocknet stock-api:3.1`),
        correct: '`stock-db:5432`',
        wrong: ['`stock-db:6543`', '`localhost:6543`', '`localhost:5432`'],
        why: 'Between containers on the same network, the destination is the container name and the port the process listens on inside the container: `stock-db:5432`. The published port 6543 exists on the host and is for clients outside the Docker network. `localhost` inside `stock-api` is `stock-api` itself, with either port.',
      },
      {
        key: 'no-publish-needed',
        difficulty: 4,
        question:
          'A security review notes that the database below is reachable from other machines on port 5432. Only `tickets-api`, a container on the same network, uses the database. Which change closes the port to other machines and keeps the API working?',
        code: plain(`$ docker run -d --name tickets-db --network helpdesk -p 5432:5432 -e POSTGRES_PASSWORD=example postgres:17
$ docker run -d --name tickets-api --network helpdesk -p 443:8443 tickets-api:6.0`),
        correct: 'Recreate `tickets-db` without `-p`; the API reaches it over the shared network',
        wrong: [
          'Recreate `tickets-db` with `-p 5432`; a single number keeps the port internal',
          'Recreate `tickets-db` with `--network none`; the API then uses the host port',
          'Recreate `tickets-api` without `-p`; the database port is opened by the API',
        ],
        why: "Containers on the same user-defined network can reach every port of each other, so the database needs no published port at all for `tickets-api` to connect to `tickets-db:5432`. Removing `-p` removes the mapping on the host. `-p 5432` alone still publishes container port 5432, on a random host port. `--network none` cuts the database off from the API, and the API's own mapping has nothing to do with the database port.",
      },
      {
        key: 'two-clients',
        difficulty: 5,
        question:
          'The database below has two clients: the container `survey-api` on the same network, and a graphical SQL tool that runs directly on the Docker host. Which pair of addresses is correct?',
        code: plain(`$ docker run -d --name survey-db --network pollnet -p 127.0.0.1:15432:5432 -e POSTGRES_PASSWORD=example postgres:17
$ docker run -d --name survey-api --network pollnet survey-api:1.2`),
        correct: 'The API uses `survey-db:5432`; the SQL tool uses `localhost:15432`',
        wrong: [
          'The API uses `survey-db:15432`; the SQL tool uses `localhost:5432`',
          'The API uses `localhost:15432`; the SQL tool uses `survey-db:5432`',
          'The API uses `survey-db:15432`; the SQL tool uses `localhost:15432`',
        ],
        why: 'Each client uses the address that exists where it runs. The API is on `pollnet`, where Docker resolves `survey-db` and the database listens on its container port 5432. The SQL tool runs on the host, which knows nothing of container names; it uses the published mapping, host port 15432 on the loopback address. The host port means nothing inside the network, and the container port is not open on the host.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-host-driver',
    4,
    'With the `host` driver the container has no network namespace of its own. What is left for a port mapping to translate?',
    [
      {
        key: 'ports-ignored',
        question:
          'On a Linux host, the command below prints the warning shown. On which host port does the web server, which listens on port 80, accept connections?',
        code: plain(`$ docker run -d --name edge-proxy --network host -p 8080:80 nginx:1.29
WARNING: Published ports are discarded when using host network mode`),
        correct: 'On port 80, because the container uses the network stack of the host directly',
        wrong: [
          'On port 8080, because the warning concerns only ports without a mapping',
          'On ports 80 and 8080, because host mode adds to the published ports',
          'On no port, because discarding the mapping leaves the server unreachable',
        ],
        why: "With `--network host` the container shares the host's network namespace and gets no IP address of its own. A process that binds port 80 binds port 80 of the host. There is nothing to map, so `-p` is ignored with a warning and port 8080 is never opened. The trade-off is that network isolation from the host is gone and two such containers cannot both bind the same port.",
      },
      {
        key: 'desktop-support',
        question:
          'A teammate who uses Docker Desktop asks whether the command below, which works on the Linux build server, can work on Docker Desktop at all. Which answer is accurate?',
        code: plain(`$ docker run --rm --network host metrics-probe:1.1`),
        correct: 'Yes, from version 4.34 on, once host networking is enabled in the settings',
        wrong: [
          'Yes, on every version, because host networking is on by default there',
          'No, the `host` driver exists only in Docker Engine installed on Linux',
          'Yes, but only if every port is also published with `-p` on the command',
        ],
        why: 'The `host` driver is native to Docker Engine on Linux. Docker Desktop supports it from version 4.34 as an opt-in feature that must be switched on in the settings (Resources, Network), and only for Linux containers. It is not on by default, and published ports are never combined with host mode: they are discarded.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-none-driver',
    2,
    'Read the driver name literally. Which interface does every network namespace still have?',
    [
      {
        key: 'loopback-only',
        question:
          'A batch job that converts files must not be able to send data anywhere. It is started as shown. Which network interfaces does the container have?',
        code: plain(`$ docker run --rm --network none -v reports:/work convert-job:3.3`),
        correct:
          'Only the loopback interface, so it can reach neither other containers nor the internet',
        wrong: [
          'The loopback interface and one interface on the default bridge without a gateway',
          'The interfaces of the host, because `none` means no separate network namespace',
          'One interface on a private network that only allows outgoing connections',
        ],
        why: '`--network none` gives the container its own network namespace with nothing in it but the loopback device. No bridge interface is created, so nothing outside the container is reachable in either direction; the mounted volume is unaffected. Sharing the interfaces of the host is what `--network host` does, the opposite choice.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-driver-choice',
    3,
    'Start from the requirement: one host or several, a private subnet or the physical network?',
    [
      {
        key: 'multi-host',
        difficulty: 2,
        question:
          'Three servers each run a Docker daemon and form a swarm. Containers on different servers must talk to each other over one Docker network. Which driver fills the blank?',
        code: plain(`$ docker network create -d <driver> --attachable meshnet`),
        correct: '`overlay`',
        wrong: ['`bridge`', '`host`', '`macvlan`'],
        why: "An `overlay` network spans several Docker daemon hosts and lets containers on different hosts communicate as if they were on one network; it relies on Swarm mode to connect the hosts. A `bridge` network exists on a single host, `host` removes the container's own network stack, and `macvlan` attaches containers to the physical network rather than building a network across daemons.",
      },
      {
        key: 'physical-lan',
        question:
          'A legacy monitoring appliance, now packaged as a container on a Linux host, must appear on the office network as a device of its own, with its own MAC address and an IP address from the office subnet. Which driver fills the blank?',
        code: plain(`$ docker network create -d <driver> \\
    --subnet 192.0.2.0/24 --gateway 192.0.2.1 \\
    -o parent=eth0 office-lan`),
        correct: '`macvlan`',
        wrong: ['`overlay`', '`bridge`', '`none`'],
        why: "The `macvlan` driver gives each container a MAC address on a physical interface of the host (`parent=eth0`), so the container looks like a separate machine on the physical network. A `bridge` network puts containers on a private subnet behind the host's address, `overlay` connects several Docker hosts, and `none` gives the container no network.",
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-networking-inspect',
    3,
    'The output lists who is attached to this network. Is the container that has the problem among them?',
    [
      {
        key: 'containers-section',
        question:
          'The running container `report-ui` cannot resolve the name `ledger-db`. What does the abridged output below show about the cause?',
        code: plain(`$ docker network inspect shopnet
[
  {
    "Name": "shopnet",
    "Driver": "bridge",
    "IPAM": { "Config": [{ "Subnet": "172.19.0.0/16", "Gateway": "172.19.0.1" }] },
    "Containers": {
      "5c1e...": { "Name": "ledger-api", "IPv4Address": "172.19.0.3/16" },
      "a94f...": { "Name": "ledger-db", "IPv4Address": "172.19.0.2/16" }
    }
  }
]`),
        correct: '`report-ui` is not attached to `shopnet`, so it cannot see `ledger-db`',
        wrong: [
          '`ledger-db` has no published port, so its name is hidden from `report-ui`',
          'The driver is `bridge`, and bridge networks never resolve container names',
          'The subnet is full, so `report-ui` was given no address on `shopnet`',
        ],
        why: 'The `Containers` section lists every container attached to the network: `ledger-api` and `ledger-db`, but not `report-ui`. Names resolve only between containers on the same user-defined network, so `docker network connect shopnet report-ui` is the fix. Published ports do not affect name resolution, a user-defined bridge network does resolve names, and a /16 subnet with two addresses in use is far from full.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-networking-bridge-differences',
    3,
    'Compare what Docker does for a network you created with what it does for the network every container joins by default.',
    [
      {
        key: 'user-defined-advantages',
        question:
          'A team moves its containers from the default bridge network to the network created below. Which statements describe what changes?',
        code: plain(`$ docker network create labnet
$ docker run -d --name lab-api --network labnet lab-api:1.0
$ docker run -d --name lab-db --network labnet -e POSTGRES_PASSWORD=example postgres:17`),
        right: [
          'The containers can now resolve each other by container name',
          'Unrelated containers started without `--network` can no longer reach them',
        ],
        wrong: [
          'Every container port is now published on the host automatically',
          'The containers can now talk to containers on other Docker hosts',
          'The containers now share the IP address of the Docker host',
        ],
        why: "A user-defined bridge network adds automatic DNS resolution between its containers and better isolation: only containers attached to `labnet` can communicate with them, whereas everything started without `--network` shares the default bridge. Publishing still requires `-p`, a bridge network exists on one host only (several hosts need `overlay`), and each container keeps its own IP address on the network's subnet.",
      },
    ],
  ),
  ...selectFamily(
    'dkr-networking-outbound',
    2,
    'Separate two directions: connections the container opens, and connections others try to open to the container.',
    [
      {
        key: 'unpublished-container',
        question:
          'The container below is on the default bridge network and publishes no port. The host has internet access. Which statements are true?',
        code: plain(`$ docker run -d --name feed-fetcher feed-fetcher:2.4`),
        right: [
          'It can open connections to servers on the internet through the host',
          'Other machines on the network cannot open connections to its ports',
        ],
        wrong: [
          'It cannot reach the internet until one of its ports is published',
          'Other machines can reach its ports at the IP address of the host',
          'It can resolve other containers on the default bridge by name',
        ],
        why: 'Containers on a bridge network can make outgoing connections by default: the host masquerades their traffic behind its own address. Incoming access from outside the host exists only for published ports, and none is published here. Publishing is not a precondition for outgoing traffic, and the default bridge offers no name resolution between containers.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-networking-publish-forms',
    3,
    'Read each mapping as address, host port, container port and protocol, and note what is left to a default.',
    [
      {
        key: 'two-mappings',
        question: 'Which statements about the two port mappings in the command below are true?',
        code: plain(`$ docker run -d --name mail-sandbox \\
    -p 127.0.0.1:8025:25 \\
    -p 9000:9000/udp \\
    mail-sandbox:1.5`),
        right: [
          'Host port 8025 accepts connections only from the Docker host itself',
          'The mapping for port 9000 forwards UDP traffic and no TCP traffic',
        ],
        wrong: [
          'Container port 8025 is forwarded to port 25 on the Docker host',
          'Both mappings listen on every network interface of the Docker host',
          'The mapping for port 9000 forwards both TCP and UDP traffic',
        ],
        why: 'The first mapping names a host address: host port 8025 is bound on `127.0.0.1` only and forwards to container port 25, so other machines cannot use it. The second has no address, so it listens on all host interfaces, and `/udp` makes it a UDP mapping; TCP is the default only when no protocol is given, and one `-p` covers one protocol. The host port always comes before the container port.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-networking-driver-facts',
    3,
    'Each driver answers one question: private subnet on one host, no isolation, nothing at all, several hosts, or the physical network.',
    [
      {
        key: 'match-descriptions',
        question:
          'A colleague annotated the commands below with a description of each driver. Which descriptions are correct?',
        code: plain(`$ docker network create -d overlay mesh      # note A
$ docker network create -d macvlan -o parent=eth0 --subnet 192.0.2.0/24 lan   # note B
$ docker run --network none batch:1         # note C
$ docker run --network host probe:1         # note D
$ docker network create -d bridge appnet    # note E`),
        right: [
          'Note A: connects containers that run on several Docker hosts',
          'Note B: containers appear as devices on the physical network',
        ],
        wrong: [
          'Note C: removes the isolation between container and host',
          'Note D: gives the container a private IP address behind NAT',
          'Note E: requires Swarm mode before containers can attach',
        ],
        why: "`overlay` builds one network across several Docker daemon hosts, and `macvlan` assigns each container a MAC address on a physical interface so that it appears directly on that network. `none` is the opposite of note C: it leaves only loopback. `host` gives the container no address of its own; it uses the host's stack. A `bridge` network is the ordinary single-host network and needs no Swarm mode.",
      },
    ],
  ),
  ...selectFamily(
    'dkr-networking-reachability',
    4,
    'For each connection, ask two things: do both ends share a network, and is the port a container port or a published host port?',
    [
      {
        key: 'front-back',
        question:
          'After the commands below, which connections succeed? Each service listens on the port in its name: the proxy on 8443, the application on 3000, the database on 5432.',
        code: plain(`$ docker network create front
$ docker network create back
$ docker run -d --name proxy --network front -p 443:8443 proxy:2
$ docker run -d --name app --network front app:7
$ docker network connect back app
$ docker run -d --name db --network back -e POSTGRES_PASSWORD=example postgres:17`),
        right: ['From `proxy` to `app:3000`', 'From `app` to `db:5432`'],
        wrong: [
          'From `proxy` to `db:5432`',
          'From the Docker host to `localhost:5432`',
          'From the Docker host to `localhost:3000`',
          'From `db` to `proxy:8443`',
        ],
        why: '`proxy` and `app` share `front`, and `app` and `db` share `back`, so those two connections work by container name and container port. `proxy` and `db` share no network, in either direction, so the names do not resolve and the traffic is blocked. From the host, only published ports are reachable through `localhost`: that is port 443, which forwards to the proxy; ports 3000 and 5432 were never published.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-networking-host-mode-facts',
    4,
    'The container borrows the network namespace of the host. What follows for addresses, ports and Docker DNS?',
    [
      {
        key: 'linux-host-mode',
        question:
          'On a Linux host, the exporter below listens on port 9100. Which statements about this container are true?',
        code: plain(`$ docker run -d --name edge-metrics --network host exporter:2.8`),
        right: [
          'It has no IP address of its own and listens on port 9100 of the host',
          'A second container started the same way cannot also bind port 9100',
        ],
        wrong: [
          'It is reachable from other machines only after `-p 9100:9100` is added',
          'Containers on a user-defined network can resolve the name `edge-metrics`',
          'It keeps a private network namespace and only shares the loopback device',
        ],
        why: "In host mode the container uses the host's network namespace: no address is allocated to it, and its process binds host port 9100 directly, so a second process cannot bind the same port. Port mappings do not apply and are discarded. The container is attached to no user-defined network, so Docker's DNS does not publish its name there, and nothing about its networking is private.",
      },
    ],
  ),
  ...selectFamily(
    'dkr-networking-name-resolution-fix',
    5,
    'Name resolution needs a user-defined network that both containers are attached to. Which changes create exactly that?',
    [
      {
        key: 'web-to-api',
        question:
          'Inside `web`, requests to `http://api:3000` fail because the name `api` does not resolve. The website must stay reachable on host port 8080. Which changes, each on its own, make the name resolve?',
        code: plain(`$ docker network create corenet
$ docker run -d --name api --network corenet api:5.1
$ docker run -d --name web -p 8080:80 web:5.1`),
        right: [
          'Run `docker network connect corenet web`',
          'Recreate `web` with `--network corenet -p 8080:80`',
        ],
        wrong: [
          'Run `docker network connect bridge api`',
          'Recreate `api` with `-p 3000:3000` added',
          'Add `EXPOSE 3000` to the image of `api` and recreate it',
          'Recreate `web` with `--network host` and without `-p`',
        ],
        why: "`web` was started without `--network`, so it sits on the default bridge and shares no network with `api`. Connecting it to `corenet`, or recreating it on `corenet` with its port mapping kept, puts both containers on one user-defined network, where `api` resolves. Attaching `api` to the default bridge gives a shared network without name resolution. Publishing or exposing port 3000 does not create a DNS name, and host mode gives `web` no access to Docker's DNS and moves the site to host port 80.",
      },
    ],
  ),
];

const storage: readonly QuestionSource[] = [
  ...scenarioFamily(
    'dkr-storage-writable-layer',
    1,
    'Files written outside any mount go to a layer that belongs to one container. When does that layer cease to exist?',
    [
      {
        key: 'removed',
        question:
          'No volume or bind mount is used in the commands below. What does the last command print about `/data/notes.txt`?',
        code: plain(`$ docker run --name scratchpad alpine:3.22 sh -c 'mkdir /data && echo draft > /data/notes.txt'
$ docker rm scratchpad
$ docker run --name scratchpad alpine:3.22 cat /data/notes.txt`),
        correct: 'An error that the file does not exist: it was removed with the first container',
        wrong: [
          'The word `draft`: files of a removed container are kept for the next one',
          'The word `draft`: the file was saved into the `alpine:3.22` image',
          'An empty line: the file is kept, but its contents are cleared on removal',
        ],
        why: "Without a mount, files are written to the container's writable layer, which sits on top of the read-only image layers and belongs to that one container. `docker rm` deletes the layer. The second container is a new one with a fresh, empty writable layer on the same image, so the file is not there. Running a container never changes its image.",
      },
      {
        key: 'stop-start',
        difficulty: 2,
        question:
          'A long-running container wrote `/var/cache/app/index.bin` to its writable layer; no mount is involved. It is then stopped and started again as shown. Is the file still there?',
        code: plain(`$ docker stop indexer
$ docker start indexer
$ docker exec indexer ls /var/cache/app`),
        correct: 'Yes: the writable layer is kept until the container itself is removed',
        wrong: [
          'No: stopping a container discards everything written since it started',
          'No: `docker start` creates a fresh container from the original image',
          'Yes: Docker moved the file into an anonymous volume when it stopped',
        ],
        why: 'Stopping a container ends its process but keeps the container, including its writable layer; `docker start` runs the same container again with the same files. The data is lost only when the container is removed (`docker rm`), or replaced by a new one, which is what happens on every `docker run`. Docker does not move files into volumes on its own.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-mount-type-choice',
    2,
    'Ask who manages the location (Docker, you, or nobody because it is memory) and how long the data must live.',
    [
      {
        key: 'db-data',
        question:
          'The database files of the container below must survive when the container is removed and recreated with a newer image. The files do not need to be edited from the host. Which option belongs in the blank?',
        code: plain(
          `$ docker run -d --name crm-db -e POSTGRES_PASSWORD=example <option> postgres:17`,
        ),
        correct: '`-v crm-data:/var/lib/postgresql/data` (a named volume)',
        wrong: [
          '`--tmpfs /var/lib/postgresql/data` (a tmpfs mount)',
          '`-v /var/lib/postgresql/data` (an anonymous volume)',
          '`--read-only` (a read-only root file system)',
        ],
        why: 'A named volume is storage that Docker manages outside any container: `crm-data` outlives the container, and a new container that mounts the same name finds the same files. A tmpfs mount lives in memory and is gone when the container stops. An anonymous volume also survives, but a recreated container gets a new one, so the data is not found again. `--read-only` stores nothing.',
      },
      {
        key: 'live-code',
        question:
          'During development, a change saved in the editor on the host must be visible inside the running container at once, without rebuilding the image. The source code is in the current directory. Which option belongs in the blank?',
        code: plain(`$ docker run -d --name blog-dev -p 4000:4000 <option> blog-dev:latest`),
        correct: '`-v "$(pwd)":/app` (a bind mount of the project directory)',
        wrong: [
          '`-v blog-src:/app` (a named volume for the project files)',
          '`--tmpfs /app` (a tmpfs mount for the project files)',
          '`-v /app` (an anonymous volume for the project files)',
        ],
        why: 'A bind mount makes a host directory appear inside the container: both sides see the same files, so an edit on the host is there immediately. A named or anonymous volume is managed by Docker in its own storage area and is not the project directory the editor works in, and a tmpfs mount is empty memory that hides the application files.',
      },
      {
        key: 'secret-scratch',
        difficulty: 3,
        question:
          "A container on a Linux host writes short-lived session tokens to `/run/tokens`. They must never be written to the disk of the host or to the container's writable layer, and they must be gone as soon as the container stops. Which option belongs in the blank?",
        code: plain(`$ docker run -d --name auth-proxy <option> auth-proxy:3.4`),
        correct: '`--tmpfs /run/tokens`',
        wrong: ['`-v /run/tokens`', '`-v tokens:/run/tokens:ro`', '`-v /tmp/tokens:/run/tokens`'],
        why: 'A tmpfs mount keeps its files in the memory of the host, outside the writable layer, and it is removed when the container stops. An anonymous volume and a bind mount both store files on the disk of the host, where they remain after the container stops. A read-only named volume would also be on disk, and the container could not write the tokens to it.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-named-vs-anonymous',
    3,
    'A volume without a name still exists after its container is gone. How would a new container find it?',
    [
      {
        key: 'identify',
        difficulty: 1,
        question:
          'Two containers were started, one with `-v /var/lib/cache` and one with `-v ledger-data:/var/lib/ledger`. Which line of the output below is the anonymous volume?',
        code: plain(`$ docker volume ls
DRIVER    VOLUME NAME
local     7d0c3fb1a94e52c6d8f07a3b9e1c5d24f6a8b0c7e9d1f3a5b7c9e0d2f4a6b8c1
local     ledger-data`),
        correct: 'The first line: a volume created without a name gets a random identifier',
        wrong: [
          'The second line: `ledger-data` is the name Docker derived from the path',
          'Neither line: anonymous volumes are never listed by `docker volume ls`',
          'Both lines: every volume is anonymous until it is given a label',
        ],
        why: 'When `-v` names only a container path, Docker creates an anonymous volume and gives it a long random identifier, which is what the first line shows. `ledger-data` is the name chosen in `-v ledger-data:/var/lib/ledger`. Anonymous volumes are ordinary volumes: they are listed, and they stay until they are removed.',
      },
      {
        key: 'new-each-time',
        question:
          'The container below stores uploads in `/srv/uploads`. It is removed and started again with the identical command. Which statement about the uploads is correct?',
        code: plain(`$ docker run -d --name media-store -v /srv/uploads media-store:1.9
$ docker rm -f media-store
$ docker run -d --name media-store -v /srv/uploads media-store:1.9`),
        correct: 'The new container gets a new, empty anonymous volume; the old one is left unused',
        wrong: [
          'The new container reuses the old volume, because the container name is the same',
          'The new container reuses the old volume, because the mount path is the same',
          'The old volume was deleted by `docker rm -f`, and no new one is created',
        ],
        why: 'An anonymous volume is not tied to a name or a path that a later container could look up: each `docker run` with `-v /srv/uploads` creates another volume. The first one still exists (plain `docker rm` does not delete volumes) but nothing mounts it. To find the same data again, give the volume a name, as in `-v uploads:/srv/uploads`.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-v-syntax',
    3,
    'Look at the field before the first colon: is it a path or a name? And what does `-v` do when a path is missing on the host?',
    [
      {
        key: 'three-forms',
        difficulty: 1,
        question: 'Which of the mounts in the command below is a bind mount?',
        code: plain(`$ docker run -d --name report-gen \\
    -v reports:/srv/reports \\
    -v /srv/incoming:/srv/in \\
    -v /srv/work \\
    report-gen:2.0`),
        correct: '`-v /srv/incoming:/srv/in`, whose first field is a path on the host',
        wrong: [
          '`-v reports:/srv/reports`, whose first field is a directory name',
          '`-v /srv/work`, whose only field is a path on the host',
          'No mount in this command, because a bind mount requires `--mount`',
        ],
        why: 'With `-v`, the first field decides the type. A path (`/srv/incoming`) is a host directory, which makes a bind mount. A plain name (`reports`) is a named volume. A single field is a path inside the container and creates an anonymous volume there. Both `-v` and `--mount` can express bind mounts.',
      },
      {
        key: 'dir-instead-of-file',
        difficulty: 4,
        question:
          'The file `/opt/acme/app.toml` does not exist on the host when the command below runs. The container starts, and the application then reports that its configuration is not a file. What did Docker do?',
        code: plain(
          `$ docker run -d --name acme-app -v /opt/acme/app.toml:/etc/acme/app.toml acme-app:8.2`,
        ),
        correct: 'It created a directory named `app.toml` on the host and mounted that directory',
        wrong: [
          'It created an empty file named `app.toml` on the host and mounted that file',
          'It created a named volume called `app.toml` and mounted it at the path',
          'It skipped the mount and started the container with the file from the image',
        ],
        why: 'When the host path of a `-v` bind mount does not exist, Docker creates it, and always as a directory. The container therefore finds a directory at `/etc/acme/app.toml`. A path that starts with `/` is never taken for a volume name, and the mount is not skipped. With `--mount type=bind`, the same command would fail with an error instead, which is easier to notice.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-mount-syntax',
    3,
    '`--mount` spells everything out as key=value pairs, and it is stricter than `-v` about a source that is not there.',
    [
      {
        key: 'mount-errors',
        question:
          'The directory `/opt/acme/conf` does not exist on the host. What happens when the command below is run?',
        code: plain(`$ docker run -d --name acme-conf \\
    --mount type=bind,src=/opt/acme/conf,dst=/etc/acme \\
    acme-app:8.2`),
        correct: 'Docker reports that the bind source path does not exist; no container starts',
        wrong: [
          'Docker creates `/opt/acme/conf` as an empty directory and starts the container',
          'Docker creates a named volume called `conf` and starts the container',
          'Docker starts the container and leaves `/etc/acme` as it is in the image',
        ],
        why: '`--mount type=bind` requires the source to exist and fails with an error when it does not, unless the option `bind-create-src` is added. Creating the missing directory silently is the behavior of `-v`. A bind mount never turns into a volume, and Docker does not start a container while ignoring a mount it was asked for.',
      },
      {
        key: 'readonly-mount',
        difficulty: 2,
        question:
          'What happens when a process in the container below tries to create a file in `/etc/nginx/conf.d`?',
        code: plain(`$ docker run -d --name web-edge \\
    --mount type=bind,src=/srv/web/conf,dst=/etc/nginx/conf.d,readonly \\
    nginx:1.29`),
        correct: 'The write fails with a read-only file system error; the host files are untouched',
        wrong: [
          'The write succeeds in the container but is not passed on to the host directory',
          'The write succeeds, and the file appears in `/srv/web/conf` with read-only mode',
          'The container is stopped by Docker, because it broke the rule of the mount',
        ],
        why: 'The `readonly` option (or `ro`; `:ro` with `-v`) mounts the directory so that the container can read it but not change it: a write is refused by the kernel with a read-only file system error. Nothing is buffered inside the container, the host directory stays as it is, and Docker does not stop a container for a failed write.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-populate',
    3,
    'An empty volume and a host directory behave differently when they are mounted over a directory that the image already fills.',
    [
      {
        key: 'empty-volume-copy',
        question:
          'The image `acme/site:1.0` contains HTML pages in `/usr/share/nginx/html`. The volume `sitefiles` does not exist before the command below. What does the web server serve?',
        code: plain(
          `$ docker run -d --name site -p 8080:80 -v sitefiles:/usr/share/nginx/html acme/site:1.0`,
        ),
        correct: 'The pages from the image, which Docker copied into the new, empty volume',
        wrong: [
          'Nothing, because the new, empty volume hides the pages from the image',
          'The pages from the image, which stay in the image while the volume is unused',
          'Nothing, because a volume must be created with `docker volume create` first',
        ],
        why: 'Docker creates the missing volume, and because it is empty and the image has files at the mount path, those files are copied into the volume before the container starts. The server then serves them from the volume, and other containers that mount `sitefiles` see them too. This copy happens only for empty volumes, and creating the volume beforehand is optional.',
      },
      {
        key: 'bind-hides',
        question:
          'The image `acme/site:1.0` contains HTML pages in `/usr/share/nginx/html`. The directory `public` exists in the current directory on the host and is empty. What does the web server serve?',
        code: plain(
          `$ docker run -d --name site -p 8080:80 -v "$(pwd)/public":/usr/share/nginx/html acme/site:1.0`,
        ),
        correct: 'Nothing: the empty host directory hides the pages that are in the image',
        wrong: [
          'The pages from the image, which Docker copied into the `public` directory',
          'The pages from the image, because an empty source directory is ignored',
          'Nothing: the image pages were deleted when the host directory was mounted',
        ],
        why: "A bind mount shows the host directory exactly as it is and obscures whatever the image has at that path. Nothing is copied into a bind mount, so the empty `public` directory makes the server's document root empty. The image itself is unchanged: a container started without the mount serves the pages again. Copying image content is a property of empty volumes only.",
      },
      {
        key: 'second-run-stale',
        difficulty: 5,
        question:
          'Image `acme/site:2.0` contains redesigned pages in `/usr/share/nginx/html`. After the commands below, which pages does the web server serve?',
        code: plain(`$ docker run -d --name site -p 8080:80 -v sitefiles:/usr/share/nginx/html acme/site:1.0
$ docker rm -f site
$ docker run -d --name site -p 8080:80 -v sitefiles:/usr/share/nginx/html acme/site:2.0`),
        correct: 'The 1.0 pages: the volume already has content, so it hides the 2.0 directory',
        wrong: [
          'The 2.0 pages: image files are copied into the volume at every container start',
          'A mix: 2.0 files replace files of the same name, and other 1.0 files remain',
          'The 2.0 pages: `docker rm -f` emptied the volume when the container was removed',
        ],
        why: 'The first run filled the empty volume with the 1.0 pages. A named volume survives `docker rm -f`, so the second run mounts a volume that is not empty. Docker copies image content only into an empty volume; otherwise the mount obscures the image directory, and the 2.0 pages stay hidden. This is why application files that ship in the image should not sit under a persistent volume.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-volume-commands',
    3,
    'Docker manages volumes as objects of their own. What counts as "unused", and which unused volumes does a cleanup touch by default?',
    [
      {
        key: 'inspect-mountpoint',
        question:
          'On Docker Desktop for Mac, a developer runs the command below and then looks for the directory in Finder, but it does not exist on the Mac. What explains this?',
        code: plain(`$ docker volume inspect ledger-data
[
  {
    "Driver": "local",
    "Mountpoint": "/var/lib/docker/volumes/ledger-data/_data",
    "Name": "ledger-data",
    "Scope": "local"
  }
]`),
        correct: 'The path is inside the Linux virtual machine in which the Docker daemon runs',
        wrong: [
          'The path is created only while a container that mounts the volume is running',
          'The path is a placeholder, because Docker Desktop keeps volumes in memory',
          'The path belongs to an image layer, since the volume has not been used yet',
        ],
        why: "`Mountpoint` is where the volume's data lives on the machine that runs the Docker daemon. On Linux that is the host itself; with Docker Desktop the daemon runs inside a Linux virtual machine, so the path is not on the Mac's file system. Volumes are meant to be accessed by mounting them into a container, not by going to that directory. They are stored on disk and exist whether or not a container is running.",
      },
      {
        key: 'prune-default',
        difficulty: 4,
        question:
          'No container, running or stopped, uses either volume listed below. The developer runs `docker volume prune` and confirms the prompt. Which volumes are removed?',
        code: plain(`$ docker volume ls
DRIVER    VOLUME NAME
local     0a4d9c2e7b1f6835d0c4a9e2b7f1638d5c0a4e9b2f7d1c6835a0d4c9e2b7f163
local     old-reports`),
        correct: 'Only the anonymous volume; `old-reports` needs `docker volume prune -a`',
        wrong: [
          'Both volumes, because neither one is used by any container',
          'Only `old-reports`, because anonymous volumes are removed with containers',
          'Neither volume, because prune removes only volumes of running containers',
        ],
        why: 'By default `docker volume prune` removes unused anonymous volumes only. Unused named volumes are kept, since a name suggests data somebody meant to keep; adding `-a` (`--all`) includes them. "Unused" means not referenced by any container, including stopped ones. Anonymous volumes are not removed together with their container unless `docker rm -v` or `--rm` is used.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-remove-flags',
    3,
    'The `-v` flag of a removal command reaches some volumes and deliberately spares others. Which kind is which?',
    [
      {
        key: 'rm-v',
        question: 'Which volumes are deleted by the last command below?',
        code: plain(`$ docker run -d --name thumb-worker -v thumb-cache:/cache -v /scratch thumb-worker:1.3
$ docker stop thumb-worker
$ docker rm -v thumb-worker`),
        correct: 'The anonymous volume at `/scratch`; the named volume `thumb-cache` stays',
        wrong: [
          'The named volume `thumb-cache`; the anonymous volume at `/scratch` stays',
          'Both volumes, because `-v` removes every volume of the container',
          'Neither volume, because volumes are only removed by `docker volume rm`',
        ],
        why: '`docker rm -v` removes the container together with the anonymous volumes associated with it. A volume that was given a name is never removed this way: `thumb-cache` remains and can be mounted by the next container. Without `-v`, the anonymous volume would be left behind as well, unused.',
      },
      {
        key: 'compose-down-v',
        difficulty: 4,
        question:
          'The application below has been running for a week. A developer runs `docker compose down -v` in its directory. What is deleted besides the containers and the network?',
        code: yaml(`services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./seed:/docker-entrypoint-initdb.d:ro

volumes:
  pgdata:`),
        correct: 'The named volume `pgdata` with the database; the `./seed` directory is kept',
        wrong: [
          'The `./seed` directory on the host; the named volume `pgdata` is kept',
          'Both the named volume `pgdata` and the `./seed` directory on the host',
          'Nothing more: `-v` only prints the volumes that `down` would leave',
        ],
        why: "`docker compose down` removes containers and networks and keeps volumes. With `-v` (`--volumes`) it also removes the named volumes declared in the file's `volumes` section and anonymous volumes attached to the containers, so a week of database content is gone. A bind mount is a host directory that Docker does not own: `./seed` is never deleted. Volumes marked `external` are not removed either.",
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-share',
    2,
    'One volume can be mounted by several containers at once, and each mount carries its own access mode.',
    [
      {
        key: 'two-containers',
        question:
          'The two containers below run at the same time. The first writes `/var/log/app/today.log`. Where can the second read that file?',
        code: plain(`$ docker run -d --name order-svc -v applogs:/var/log/app order-svc:4.0
$ docker run -d --name log-shipper -v applogs:/input:ro log-shipper:2.2`),
        correct: 'At `/input/today.log`, because both containers mount the volume `applogs`',
        wrong: [
          'At `/var/log/app/today.log`, because a volume keeps the path of its first mount',
          'Nowhere, because a volume can be mounted by one container at a time',
          'Nowhere, because `:ro` hides files that another container has written',
        ],
        why: 'A volume can be mounted into several containers simultaneously, each at its own path. The file that `order-svc` writes into the volume at `/var/log/app` appears in `log-shipper` under its mount point `/input`. The volume has no path of its own inside containers, and `:ro` only stops `log-shipper` from writing; it still sees everything in the volume.',
      },
      {
        key: 'ro-volume-shared',
        difficulty: 4,
        question:
          'A static site generator and a web server share a volume as shown. During a security review, someone asks what an attacker who takes over the web server process could do to the generated pages. Which answer is correct?',
        code: plain(`$ docker run -d --name site-builder -v pages:/out site-builder:5.1
$ docker run -d --name site-server -p 8080:80 -v pages:/usr/share/nginx/html:ro nginx:1.29`),
        correct: "Read them, but not change them: the server's mount of the volume is read-only",
        wrong: [
          'Change them, because a volume that one container writes is writable for all',
          'Neither read nor change them, because `:ro` blocks access after startup',
          'Change them inside the server only, as writes go to a private copy',
        ],
        why: 'The access mode belongs to each mount, not to the volume. `site-builder` mounts `pages` read-write and keeps publishing new files, while `site-server` mounts the same volume with `:ro`: it sees every file but any write is refused. There is no private copy; both containers look at the same data. This is a common way to limit what a compromised front-end container can damage.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-backup',
    4,
    'A volume is reached by mounting it. Follow each `-v` of the helper container: which one is the volume, which one is the host directory?',
    [
      {
        key: 'backup-command',
        question: 'What is the result of the command below?',
        code: plain(`$ docker run --rm \\
    -v ledger-data:/source:ro \\
    -v "$(pwd)":/backup \\
    alpine:3.22 tar czf /backup/ledger.tgz -C /source .`),
        correct:
          "An archive of the volume's files in the current host directory; the helper container is removed",
        wrong: [
          'An archive of the current host directory inside the volume; the helper container is removed',
          "An archive of the volume's files inside the helper container, which is kept for download",
          'A second volume named `backup` that holds a compressed copy of `ledger-data`',
        ],
        why: 'The temporary container mounts the volume read-only at `/source` and the current host directory at `/backup`. `tar` packs everything under `/source` into `/backup/ledger.tgz`, which is a file in the host directory because of the bind mount. `--rm` deletes the helper container when `tar` exits; the volume is unchanged. `"$(pwd)"` is a path, so no volume named `backup` is involved.',
      },
      {
        key: 'restore',
        difficulty: 5,
        question:
          'The archive `ledger.tgz` in the current directory was made from the contents of a volume. Which of the commands below restores it into the new volume `ledger-restore`?',
        code: plain(`# A
$ docker run --rm -v ledger-restore:/target -v "$(pwd)":/backup alpine:3.22 tar xzf /backup/ledger.tgz -C /target

# B
$ docker run --rm -v ledger-restore:/target:ro -v "$(pwd)":/backup alpine:3.22 tar xzf /backup/ledger.tgz -C /target

# C
$ docker cp ledger.tgz ledger-restore:/

# D
$ docker volume create ledger-restore && tar xzf ledger.tgz -C ledger-restore`),
        correct: 'Command A',
        wrong: ['Command B', 'Command C', 'Command D'],
        why: 'Command A starts a temporary container with the new volume mounted read-write at `/target` (Docker creates the volume) and the host directory at `/backup`, and unpacks the archive into the volume. B mounts the volume read-only, so `tar` cannot write. `docker cp` copies to and from containers, and `ledger-restore` is a volume, not a container. D runs `tar` on the host against a local directory name; a volume is not a directory in the current folder.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-permissions',
    4,
    'A bind mount shows the host files with their numeric owner and mode. Which user ID is the container process running as?',
    [
      {
        key: 'uid-mismatch',
        question:
          'On a Linux host, the container below cannot save files to its bind mount. What is the cause?',
        code: plain(`$ ls -ldn /srv/acme/uploads
drwxr-xr-x 2 1000 1000 4096 Dec  3 09:14 /srv/acme/uploads
$ docker run -d --name uploader --user 1001:1001 -v /srv/acme/uploads:/data uploader:2.2
$ docker logs uploader
open /data/img-001.png: permission denied`),
        correct:
          'The directory is writable only by its owner, UID 1000, and the process runs as UID 1001',
        wrong: [
          'A bind mount is read-only for the container unless `:rw` is added to the `-v` value',
          'The directory is owned by a host user, and containers can write only to volumes',
          'The process has a user ID above 1000, and Docker allows writes only below that',
        ],
        why: 'A bind mount does not translate ownership: the container sees the host directory with its numeric owner (1000) and mode (`drwxr-xr-x`, writable by the owner only). The process runs as UID 1001, which is neither the owner nor root, so the kernel refuses the write. Running the container with `--user 1000:1000`, or changing the owner or mode of the directory on the host, resolves it. Bind mounts are read-write by default.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-storage-tmpfs',
    3,
    'This mount lives in memory and belongs to one running container. What ends its life?',
    [
      {
        key: 'after-restart',
        question:
          'The container below writes session files to `/run/session`. It is stopped and started again. What is in `/run/session` afterwards?',
        code: plain(`$ docker run -d --name kiosk --tmpfs /run/session kiosk:1.4
$ docker stop kiosk
$ docker start kiosk
$ docker exec kiosk ls /run/session`),
        correct: 'Nothing: a tmpfs mount is removed when the container stops',
        wrong: [
          'The session files: a tmpfs mount is kept until the container is removed',
          'The session files: Docker wrote them to the writable layer when it stopped',
          'Nothing: `docker start` always resets every mount of a container',
        ],
        why: 'A tmpfs mount exists in the memory of the host only while the container runs. When the container stops, the mount and its files are gone; the restarted container gets a new, empty tmpfs at the same path. That is the difference from the writable layer, which survives a stop and start. Volumes and bind mounts are not reset by `docker start`.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-storage-survives',
    3,
    'For each location, name what it is: writable layer, volume, host directory or memory.',
    [
      {
        key: 'recreate',
        question:
          'The container below writes files in four places and is then force-removed and started again with the same command. Which files does the new container still find?',
        code: plain(`$ docker run -d --name tracker \\
    -v tracker-data:/var/lib/tracker \\
    -v /srv/tracker/conf:/etc/tracker \\
    --tmpfs /run/tracker \\
    tracker:3.0
# the process writes files to /var/lib/tracker, /etc/tracker, /run/tracker and /tmp/export
$ docker rm -f tracker`),
        right: [
          'The files in `/var/lib/tracker`, which are in the named volume',
          'The files in `/etc/tracker`, which are in the host directory',
        ],
        wrong: [
          'The files in `/run/tracker`, which are in the tmpfs mount',
          'The files in `/tmp/export`, which are in the writable layer',
          'Packages that were installed by hand in the first container',
        ],
        why: 'Data outlives a container only when it is stored outside it. The named volume `tracker-data` and the bind-mounted host directory both remain and are mounted again by the new container. The tmpfs mount lived in memory and ended with the container, and `/tmp/export` as well as hand-installed packages were in the writable layer, which `docker rm` deletes.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-storage-volume-vs-bind',
    2,
    'One is storage that Docker manages; the other is a path that you manage. What follows from that?',
    [
      {
        key: 'volume-advantages',
        question:
          'A team replaces the first command below with the second for its database. Which statements describe what the named volume gives them?',
        code: plain(`$ docker run -d --name hr-db -e POSTGRES_PASSWORD=example -v /home/dana/hr-db:/var/lib/postgresql/data postgres:17
$ docker run -d --name hr-db -e POSTGRES_PASSWORD=example -v hr-data:/var/lib/postgresql/data postgres:17`),
        right: [
          'The command no longer depends on a directory layout of one particular host',
          'The data can be listed, inspected and removed with `docker volume` commands',
        ],
        wrong: [
          'The data is kept in memory, which makes the database faster',
          'The data is deleted automatically when the container is removed',
          'The data files can be edited in place from any editor on the host',
        ],
        why: 'A named volume is created and stored by Docker, so the same command works on any host, and the volume is an object that `docker volume ls`, `inspect` and `rm` manage. It is still on disk, and it is not deleted with the container; that persistence is the point. Editing the files directly from the host is what a bind mount offers; volume data should be reached through a container.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-storage-bind-considerations',
    2,
    'A bind mount is a live view of a host directory. What can the container do to it, and what does the command now rely on?',
    [
      {
        key: 'bind-facts',
        question: 'Which statements about the mount in the command below are true?',
        code: plain(`$ docker run -d --name intake -v /srv/acme/inbox:/data intake:1.6`),
        right: [
          'A process in the container can change and delete host files under `/srv/acme/inbox`',
          'On a host without the directory `/srv/acme/inbox`, the container sees an empty `/data`',
        ],
        wrong: [
          'Docker copies the directory into the container once, so later host changes are not seen',
          'The mount appears in the output of `docker volume ls` under the name `inbox`',
          'Removing the container with `docker rm -v` also deletes `/srv/acme/inbox` on the host',
        ],
        why: 'A bind mount gives the container direct, read-write access to the host directory by default, so container processes can modify or delete those host files; `:ro` prevents that. The command also depends on the host: where the path is missing, `-v` creates an empty directory. Nothing is copied (both sides see the same files live), a bind mount is not a volume object, and Docker never deletes a bind-mounted host directory.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-storage-mount-flag',
    3,
    'Translate the key=value pairs one by one into the three colon-separated fields of `-v`.',
    [
      {
        key: 'volume-mount',
        question:
          'The volume `ledger-data` does not exist yet. Which statements about the command below are true?',
        code: plain(`$ docker run -d --name ledger-view \\
    --mount type=volume,src=ledger-data,dst=/var/lib/ledger,readonly \\
    ledger-view:1.1`),
        right: [
          'It mounts the same way as `-v ledger-data:/var/lib/ledger:ro`',
          'Docker creates the volume `ledger-data` when the container is created',
        ],
        wrong: [
          'It fails, because `--mount` never creates what its source names',
          'It mounts a host directory named `ledger-data` from the current directory',
          'It is invalid, because the `type` key must come last in the list',
        ],
        why: '`--mount type=volume,src=...,dst=...,readonly` is the explicit spelling of `-v name:path:ro`. For volumes, both flags create a missing volume automatically; the strictness of `--mount` about a missing source applies to bind mounts. `type=volume` rules out a host directory, and the order of the keys is not significant.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-storage-tmpfs-facts',
    3,
    'Think about where the bytes are, and who else could possibly see them.',
    [
      {
        key: 'tmpfs-properties',
        question:
          'On a Linux host, which statements about `/app/cache` in the container below are true?',
        code: plain(`$ docker run -d --name render-farm --tmpfs /app/cache render-farm:6.0`),
        right: [
          'Its files are held in the memory of the host, not in the writable layer',
          'It cannot be shared with a second container the way a volume can',
        ],
        wrong: [
          'Its files are still there after `docker stop` followed by `docker start`',
          'It is listed by `docker volume ls` with a random identifier as its name',
          'Its files are copied to the image when the container is removed',
        ],
        why: "A tmpfs mount stores files in host memory, outside the container's writable layer, and that memory use counts toward the container's memory limit. It belongs to one container and cannot be shared between containers. It disappears when the container stops, it is not a volume object, and nothing a container writes is ever copied into its image.",
      },
    ],
  ),
  ...selectFamily(
    'dkr-storage-cleanup',
    4,
    'First decide which volumes count as unused, then recall what each command removes by default.',
    [
      {
        key: 'remove-named',
        question:
          'Given the output below, which commands remove the volume `metrics-data`? Assume any confirmation prompt is answered with yes.',
        code: plain(`$ docker volume ls
DRIVER    VOLUME NAME
local     2b9e6d0a4c8f1735e9b2d6a0c4f8137e5b9d2a6c0f4e8b1735d9a2e6c0b4f813
local     ledger-data
local     metrics-data
$ docker ps -a --format '{{.Names}}: {{.Mounts}}'
ledger-db: ledger-data`),
        right: ['`docker volume rm metrics-data`', '`docker volume prune -a`'],
        wrong: [
          '`docker volume prune`',
          '`docker rm -v metrics-data`',
          '`docker volume inspect metrics-data`',
        ],
        why: 'No container references `metrics-data`, so it is unused and `docker volume rm` deletes it. `docker volume prune -a` removes all unused volumes, named ones included (here also the anonymous one), while `ledger-data` is protected because a container uses it. Plain `docker volume prune` removes only unused anonymous volumes. `docker rm` removes containers, not volumes, and `inspect` only reads.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-storage-dev-setup',
    5,
    'Two mounts are stacked: a host directory at `/app` and a volume at a path inside it. Work out what each one shows and where its data lives.',
    [
      {
        key: 'node-modules',
        question:
          'The image `web-dev` ran `npm ci` in `/app` when it was built. The project directory on the host contains the source code but no `node_modules` directory. Which statements about the container below are true?',
        code: plain(`$ docker run -d --name web-dev -p 3000:3000 \\
    -v "$(pwd)":/app \\
    -v /app/node_modules \\
    web-dev:latest`),
        right: [
          'Source files edited on the host change in `/app` without rebuilding the image',
          '`/app/node_modules` holds the modules that were installed in the image',
        ],
        wrong: [
          "The image's files in `/app` are merged with the files of the host directory",
          'The installed modules are copied into the project directory on the host',
          'Running `docker rm web-dev` later also deletes the anonymous volume',
        ],
        why: "The bind mount replaces `/app` with the live project directory, which hides everything the image had there, including its `node_modules`; nothing is merged. The anonymous volume mounted at `/app/node_modules` is new and empty, so Docker fills it from the image's directory at that path, and it sits on top of the bind mount. The modules therefore live in the volume, not on the host, and plain `docker rm` leaves that volume behind; `docker rm -v` removes it.",
      },
    ],
  ),
];

const compose: readonly QuestionSource[] = [
  ...scenarioFamily(
    'dkr-compose-file-basics',
    1,
    'Each entry under `services` becomes a container; Compose also creates what those containers need to talk and to store data.',
    [
      {
        key: 'services-count',
        question:
          'The file below is the `compose.yaml` of a project. What does `docker compose up -d` create?',
        code: yaml(`services:
  api:
    image: acme/todo-api:2.4
    ports:
      - "8080:3000"
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example
    volumes:
      - tododata:/var/lib/postgresql/data

volumes:
  tododata:`),
        correct: 'Two containers, one network that both join, and the volume `tododata`',
        wrong: [
          'One container that runs both images, and the volume `tododata`',
          'Two containers on the default bridge network, and no volume',
          'Two containers, a separate network for each, and the volume `tododata`',
        ],
        why: 'Compose starts one container per service, creates a project network that every service joins by default, and creates the named volumes declared at the top level. A container runs one image, so two services mean two containers. The project gets its own user-defined network instead of the default bridge, which is why services can find each other by name, and a single network is shared rather than one per service.',
      },
      {
        key: 'file-name',
        question:
          'A project directory contains the files listed below. `docker compose up -d` is run there without a `-f` option. Which file does Compose use?',
        code: plain(`$ ls
Dockerfile  compose.yaml  docker-compose.yml  src`),
        correct: '`compose.yaml`, the preferred name, which takes priority over the older one',
        wrong: [
          '`docker-compose.yml`, the older name, which takes priority for compatibility',
          'Both files, merged, with `docker-compose.yml` overriding `compose.yaml`',
          'Neither file, because two candidates force you to choose one with `-f`',
        ],
        why: 'The default Compose file is `compose.yaml` (or `compose.yml`) in the working directory. The names `docker-compose.yaml` and `docker-compose.yml` are still accepted for backward compatibility, but when both kinds exist Compose prefers the canonical `compose.yaml`. The file that Compose merges automatically is `compose.override.yaml`, not the legacy name.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-image-vs-build',
    2,
    '`image` names something to pull; `build` names a directory with a Dockerfile. When is an existing image built again?',
    [
      {
        key: 'build-context',
        question:
          'Neither image exists on the machine yet. What does the first `docker compose up -d` do for the two services below?',
        code: yaml(`services:
  api:
    build: ./api
  cache:
    image: redis:8`),
        correct: 'It builds an image for `api` from the Dockerfile in `./api` and pulls `redis:8`',
        wrong: [
          'It pulls an image named `./api` from the registry and pulls `redis:8`',
          'It builds both images, looking for a Dockerfile named after each service',
          'It pulls `redis:8` and waits for `docker compose build` before starting `api`',
        ],
        why: "`build: ./api` gives a build context: Compose builds the service's image from the Dockerfile in that directory, relative to the Compose file. `image: redis:8` names a ready-made image, which is pulled when it is not present locally. `up` builds a missing image by itself; a separate `docker compose build` is optional.",
      },
      {
        key: 'up-build',
        difficulty: 3,
        question:
          'The service `api` uses `build: ./api`. A developer changes the source code in `./api` and runs `docker compose up -d`, but the container still runs the old code, because the image already exists. Which command rebuilds the image and replaces the container?',
        code: plain(`$ docker compose up -d
# reports that the api container is already running; nothing is rebuilt`),
        correct: '`docker compose up -d --build`',
        wrong: [
          '`docker compose restart api`',
          '`docker compose up -d --force-recreate`',
          '`docker compose stop api`, then `docker compose start api`',
        ],
        why: '`up --build` builds the images before starting containers; because the image changed, Compose then recreates the container from it. `restart`, and `stop` followed by `start`, run the same container again with the same image. `--force-recreate` makes a new container but from the image that already exists, so the old code would still run.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-ports',
    2,
    'The left side of a `ports` entry belongs to the host and can be bound once. What do other services on the project network use?',
    [
      {
        key: 'service-to-service',
        question:
          'In the application below, which value of `DATABASE_URL` lets the `api` container connect to the database?',
        code: yaml(`services:
  api:
    image: acme/poll-api:1.3
    environment:
      DATABASE_URL: <value>
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example
    ports:
      - "5433:5432"`),
        correct: '`postgres://db:5432/polls`',
        wrong: [
          '`postgres://db:5433/polls`',
          '`postgres://localhost:5433/polls`',
          '`postgres://localhost:5432/polls`',
        ],
        why: 'Services on the project network reach each other by service name and container port: `db:5432`. The published host port 5433 is for clients outside the network, such as a tool on the host connecting to `localhost:5433`. Inside the `api` container, `localhost` is that container itself, with either port.',
      },
      {
        key: 'scale-fixed-port',
        difficulty: 4,
        question:
          'The command `docker compose up -d --scale web=3` starts one replica of the service below; the other two fail to start because host port 8080 is already in use. Which change lets all three run?',
        code: yaml(`services:
  web:
    image: acme/shop-web:4.1
    ports:
      - "8080:80"`),
        correct: 'Change the entry to `"80"`, so that each replica gets a host port of its own',
        wrong: [
          'Change the entry to `"8080:80/tcp"`, so that the replicas share the host port',
          'Add `restart: always`, so that the failed replicas retry until the port is free',
          'Add `scale: 3` to the service, so that Compose balances port 8080 itself',
        ],
        why: 'A host port can be bound by one container only, so a fixed `8080:80` mapping fits a single replica. With only the container port given, Docker assigns each replica a free host port (shown by `docker compose port`); the usual alternative is to publish nothing and put a proxy in front. Naming the protocol changes nothing, restarting cannot free the port, and `scale` only sets the default number of replicas.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-env',
    3,
    'Separate two jobs: values that end up inside the container, and values that are substituted into the Compose file.',
    [
      {
        key: 'environment-wins',
        question:
          'With the two files below, which values does the `api` container see for `LOG_LEVEL` and `CACHE_TTL`?',
        code: plain(`# api.env
LOG_LEVEL=debug
CACHE_TTL=60

# compose.yaml
services:
  api:
    image: acme/poll-api:1.3
    env_file: ./api.env
    environment:
      LOG_LEVEL: warn`),
        correct: '`LOG_LEVEL=warn` and `CACHE_TTL=60`',
        wrong: [
          '`LOG_LEVEL=debug` and `CACHE_TTL=60`',
          '`LOG_LEVEL=warn` and no `CACHE_TTL`',
          '`LOG_LEVEL=debug` and no `CACHE_TTL`',
        ],
        why: 'Both `env_file` and `environment` set variables in the container, and they are combined. When the same variable appears in both, the value under `environment` takes precedence, so `LOG_LEVEL` is `warn`. `CACHE_TTL` appears only in the file and is passed through unchanged; using `environment` does not discard the rest of the file.',
      },
      {
        key: 'dotenv-not-injected',
        difficulty: 4,
        question:
          'The mailer application reads `MAIL_API_KEY` from its environment and reports that it is missing. Given the session below, what is the cause?',
        code: plain(`$ cat .env
MAIL_API_KEY=k-test-123
$ cat compose.yaml
services:
  mailer:
    image: acme/mailer:1.6
$ docker compose up -d
$ docker compose exec mailer printenv MAIL_API_KEY
# prints nothing`),
        correct:
          '`.env` only supplies values for `${...}` in the Compose file; the service passes nothing on',
        wrong: [
          '`.env` is read only when it is named with `--env-file` on the command line',
          '`.env` values reach a container only after `docker compose restart` is run',
          '`.env` is read, but `exec` hides variables whose names contain `KEY`',
        ],
        why: "The `.env` file next to the Compose file is loaded automatically, but its purpose is interpolation: filling in `${VARIABLE}` references in the file. A variable reaches a container only through the service's `environment` or `env_file` attribute, for example `environment: [MAIL_API_KEY]` or `MAIL_API_KEY: ${MAIL_API_KEY}`. Restarting changes nothing, and `exec` hides no variables.",
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-interpolation',
    3,
    'Compose replaces `${...}` before it does anything else. Which sources does it read, and what do `:-` and `-` each test?',
    [
      {
        key: 'default-value',
        question:
          '`WEB_PORT` is set neither in the shell nor in an `.env` file. On which host port is the service below published?',
        code: yaml(`services:
  web:
    image: acme/shop-web:4.1
    ports:
      - "\${WEB_PORT:-8080}:80"`),
        correct: 'On port 8080, the default written after `:-`',
        wrong: [
          'On a random port, because the variable is empty',
          'On no port, because Compose stops with an error',
          'On port 80, because the host part is dropped',
        ],
        why: '`${WEB_PORT:-8080}` means: the value of `WEB_PORT` if it is set and not empty, otherwise `8080`. Since the variable is unset, the entry becomes `8080:80`. An error for a missing variable is what `${WEB_PORT:?message}` produces, and a variable without a default would be replaced by an empty string with a warning.',
      },
      {
        key: 'config-check',
        difficulty: 2,
        question:
          'Before starting anything, a developer wants to see the final configuration: all Compose files merged and every variable replaced by its value. Which command prints that?',
        code: plain(`$ cat .env
TAG=2.7
$ grep image compose.yaml
    image: acme/shop-web:\${TAG}`),
        correct: '`docker compose config`',
        wrong: ['`docker compose ps`', '`docker compose logs`', '`docker compose top`'],
        why: '`docker compose config` parses the Compose files, merges them, resolves variables and prints the resulting model, here with `image: acme/shop-web:2.7`. It starts nothing, which makes it the first check when a file does not behave as expected. `ps` lists containers, `logs` shows their output, and `top` shows their processes; all three concern containers that already exist.',
      },
      {
        key: 'empty-vs-unset',
        difficulty: 5,
        question:
          'The `.env` file of the project contains the single line `TAG=`, and `TAG` is not set in the shell. Which image references result for the two services below?',
        code: yaml(`services:
  web:
    image: acme/web:\${TAG:-stable}
  worker:
    image: acme/worker:\${TAG-stable}`),
        correct: '`acme/web:stable`, and `acme/worker:` with an empty tag, which is invalid',
        wrong: [
          '`acme/web:stable` and `acme/worker:stable`, since `TAG` has no value',
          '`acme/web:` and `acme/worker:`, since `TAG` is set and defaults are skipped',
          '`acme/web:` with an empty tag, which is invalid, and `acme/worker:stable`',
        ],
        why: '`TAG=` sets the variable to an empty string. `${TAG:-stable}` uses the default when the variable is unset or empty, so `web` gets `stable`. `${TAG-stable}`, without the colon, uses the default only when the variable is unset; here it is set, so the empty value is substituted and the reference ends in a bare colon. The colon is the whole difference.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-depends-on',
    3,
    'A container that has started is not yet a service that answers. What exactly does Compose wait for?',
    [
      {
        key: 'short-syntax',
        question:
          'On a clean start of the application below, `api` sometimes exits with "connection refused" from the database, although `db` is always created first. Why?',
        code: yaml(`services:
  api:
    image: acme/poll-api:1.3
    depends_on:
      - db
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example`),
        correct: 'The short form waits until the `db` container has started, not until it is ready',
        wrong: [
          'The short form only sets the shutdown order and has no effect at startup',
          'The list form needs `links` as well before any startup order applies',
          'The `db` service has no `ports` entry, so `api` cannot connect at all',
        ],
        why: '`depends_on` with a plain list makes Compose start `db` before `api`, but "started" means the container is running, and PostgreSQL needs a few more seconds before it accepts connections. To wait for readiness, give `db` a `healthcheck` and use the long form with `condition: service_healthy`. Services reach each other without `ports`, and `links` is a legacy option.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-restart',
    2,
    'Compare the policies on two events: the process exits by itself, and an operator stops the service.',
    [
      {
        key: 'unless-stopped',
        question:
          'The service below must come back whenever its process exits, with any exit code. But once an operator has stopped it with `docker compose stop`, it must stay stopped, even after the Docker daemon restarts. Which value fills the blank?',
        code: yaml(`services:
  notifier:
    image: acme/notifier:2.2
    restart: <value>`),
        correct: '`unless-stopped`',
        wrong: ['`always`', '`on-failure`', '`"no"`'],
        why: '`unless-stopped` restarts the container regardless of its exit code, but a container that was stopped on purpose is not started again, not even when the daemon restarts. `always` behaves the same until the daemon restarts, when it brings a manually stopped container back. `on-failure` ignores a clean exit with code 0, and `"no"`, the default, never restarts.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-profiles',
    2,
    'A service with `profiles` is optional. What switches it on: a flag, or naming it yourself?',
    [
      {
        key: 'default-up',
        question: 'Which services does a plain `docker compose up -d` start from the file below?',
        code: yaml(`services:
  api:
    image: acme/poll-api:1.3
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example
  dbadmin:
    image: adminer:5
    profiles: [debug]
    ports:
      - "127.0.0.1:8081:8080"`),
        correct: '`api` and `db`; `dbadmin` starts only when the `debug` profile is enabled',
        wrong: [
          'All three; `profiles` only labels services for `docker compose ps`',
          'Only `dbadmin`; services without a profile must be named on the command',
          'None; a file that uses profiles needs `--profile` on every command',
        ],
        why: 'Services without a `profiles` attribute are always enabled. A service that lists profiles is started only when one of them is active, for example with `docker compose --profile debug up -d` or `COMPOSE_PROFILES=debug`. This keeps optional tooling in the same file without starting it for everyone.',
      },
      {
        key: 'run-targeted',
        difficulty: 4,
        question:
          'With the file below, `docker compose up -d` has started `api` and `db`. A developer then runs `docker compose run --rm migrate`, without `--profile`. What happens?',
        code: yaml(`services:
  api:
    image: acme/poll-api:1.3
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example
  migrate:
    image: acme/poll-api:1.3
    command: ["npm", "run", "migrate"]
    depends_on: [db]
    profiles: [tools]
  seed:
    image: acme/poll-api:1.3
    command: ["npm", "run", "seed"]
    profiles: [tools]`),
        correct: 'The migration runs: naming a service on the command line activates it',
        wrong: [
          'It fails: the `tools` profile is not enabled, so `migrate` is unknown',
          'The migration runs, and `seed` runs too, since it shares the profile',
          'Nothing runs: a service with a profile is skipped without a message',
        ],
        why: 'When a service with profiles is targeted explicitly, as with `docker compose run migrate`, Compose runs it without the profile having to be enabled, together with its `depends_on` services (here `db`, already running). Other services in the same profile, such as `seed`, are not started unless they are targeted as well or the profile is enabled.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-override',
    3,
    'Which files does Compose read, in which order, and how does a later file combine with an earlier one for a single value and for a list?',
    [
      {
        key: 'auto-merge',
        question:
          'Both files below are in the project directory. After `docker compose up -d`, which environment variables does the `api` container have from these files?',
        code: plain(`# compose.yaml
services:
  api:
    image: acme/poll-api:1.3
    environment:
      LOG_LEVEL: info
      REGION: eu

# compose.override.yaml
services:
  api:
    environment:
      LOG_LEVEL: debug`),
        correct: '`LOG_LEVEL=debug` and `REGION=eu`',
        wrong: [
          '`LOG_LEVEL=debug` only, because the override replaces the whole block',
          '`LOG_LEVEL=info` and `REGION=eu`, because the override needs `-f`',
          'None, because defining `api` in two files is reported as an error',
        ],
        why: 'Without `-f`, Compose reads `compose.yaml` and, if present, `compose.override.yaml`, and merges them. `environment` entries are merged by variable name, with the later file winning: `LOG_LEVEL` becomes `debug` and `REGION` is kept. An override file may contain just the fragments that differ; repeating a service there is how overriding works.',
      },
      {
        key: 'explicit-f',
        difficulty: 4,
        question:
          'The project directory contains the three files below. Which statement describes the `api` container after `docker compose -f compose.yaml -f compose.prod.yaml up -d`?',
        code: plain(`# compose.yaml
services:
  api:
    image: acme/poll-api:1.3
    environment:
      LOG_LEVEL: info

# compose.override.yaml
services:
  api:
    environment:
      LOG_LEVEL: debug
    ports:
      - "9229:9229"

# compose.prod.yaml
services:
  api:
    environment:
      LOG_LEVEL: warn`),
        correct: '`LOG_LEVEL` is `warn`, and port 9229 is not published',
        wrong: [
          '`LOG_LEVEL` is `warn`, and port 9229 is published',
          '`LOG_LEVEL` is `debug`, and port 9229 is published',
          '`LOG_LEVEL` is `info`, and port 9229 is not published',
        ],
        why: 'When files are listed with `-f`, Compose uses exactly those files, in that order, and no longer picks up `compose.override.yaml` on its own. The later file overrides the earlier one, so `LOG_LEVEL` is `warn`, and the debug port from the development override is not part of the configuration. This is how one base file serves several environments.',
      },
      {
        key: 'single-value-and-list',
        difficulty: 5,
        question:
          'Both files below are in the project directory, and `docker compose up -d` is run without `-f`. Which image runs, and which host ports are published?',
        code: plain(`# compose.yaml
services:
  web:
    image: acme/web:1.8
    ports:
      - "8080:80"

# compose.override.yaml
services:
  web:
    image: acme/web:dev
    ports:
      - "9229:9229"`),
        correct: 'Image `acme/web:dev`; ports 8080 and 9229 are both published',
        wrong: [
          'Image `acme/web:dev`; only port 9229 is published',
          'Image `acme/web:1.8`; ports 8080 and 9229 are both published',
          'Image `acme/web:1.8`; only port 8080 is published',
        ],
        why: 'The merge rule depends on the kind of attribute. A single-value attribute such as `image` is replaced by the later file, so the image is `acme/web:dev`. A multi-value attribute such as `ports` is concatenated, so the base mapping stays and the debug mapping is added. An override file therefore cannot remove a published port by listing other ports.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-lifecycle',
    2,
    'One command only halts the containers; the other removes them. What does each leave behind?',
    [
      {
        key: 'down-vs-stop',
        question:
          'At the end of the day a developer wants to halt the application and continue tomorrow with the very same containers, including files they wrote outside any volume. Which command should be used tonight?',
        code: plain(`$ docker compose ps
NAME         IMAGE               COMMAND                  SERVICE   CREATED       STATUS       PORTS
quiz-api-1   acme/quiz-api:3.2   "node server.js"         api       6 hours ago   Up 6 hours   0.0.0.0:8080->3000/tcp
quiz-db-1    postgres:17         "docker-entrypoint.s…"   db        6 hours ago   Up 6 hours   5432/tcp`),
        correct: '`docker compose stop`',
        wrong: [
          '`docker compose down`',
          '`docker compose down -v`',
          '`docker compose down --rmi all`',
        ],
        why: "`docker compose stop` stops the containers without removing them; `docker compose start` runs the same containers again, with their writable layers intact. Every form of `down` removes the containers and the project network, so tomorrow's `up` would create new containers. `-v` would also delete the named volumes, and `--rmi all` the images.",
      },
      {
        key: 'down-keeps-volume',
        difficulty: 3,
        question:
          'The application below has stored customer records in its database. A developer runs `docker compose down` and, a minute later, `docker compose up -d`. Are the records still there?',
        code: yaml(`services:
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example
    volumes:
      - crmdata:/var/lib/postgresql/data

volumes:
  crmdata:`),
        correct: 'Yes: `down` keeps the named volume, and the new container mounts it again',
        wrong: [
          'No: `down` removes everything that `up` created, volumes included',
          'No: the new container gets a new, empty volume with the same name',
          'Yes: `down` only stops the container, which is then started again',
        ],
        why: '`docker compose down` removes the containers and the network but not named volumes, unless `-v` is added. On the next `up`, Compose finds the existing volume `crmdata` and mounts it into the new `db` container, so the records are intact. The container itself is a new one: `down` removes containers, where `stop` would only have stopped them.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-commands',
    3,
    'Does the command work on a container that is already running, or does it create a new one from the service definition?',
    [
      {
        key: 'logs-follow',
        difficulty: 1,
        question: 'What does the command below do in a project with the services `api` and `db`?',
        code: plain(`$ docker compose logs -f api`),
        correct: 'It shows the output of the `api` service and keeps printing new lines',
        wrong: [
          'It shows the output of both services once and then returns',
          'It writes the output of the `api` service to a file named `-f`',
          'It restarts the `api` service and shows its startup messages',
        ],
        why: '`docker compose logs` displays what the service containers wrote to standard output and standard error. A service name limits it to that service, and `-f` (`--follow`) keeps the stream open so that new lines appear as they are written, until you press Ctrl+C. The command reads only: it restarts nothing and creates no file.',
      },
      {
        key: 'exec-vs-run',
        question:
          'A developer wants a shell inside the `api` container that is already running, to look at a temporary file that this container wrote. Which command gives that?',
        code: plain(`$ docker compose ps
NAME               IMAGE               COMMAND            SERVICE   CREATED       STATUS       PORTS
storefront-api-1   acme/shop-api:2.0   "node server.js"   api       2 hours ago   Up 2 hours   0.0.0.0:8080->3000/tcp`),
        correct: '`docker compose exec api sh`',
        wrong: [
          '`docker compose run api sh`',
          '`docker compose start api`',
          '`docker compose attach api`',
        ],
        why: "`docker compose exec` runs an additional command in the running container of a service and allocates a terminal by default, so `sh` is an interactive shell that sees that container's files. `run` creates a new container from the service definition, which would not contain the temporary file. `start` starts stopped containers, and `attach` connects to the main process, not to a shell.",
      },
      {
        key: 'run-no-ports',
        difficulty: 4,
        question:
          'The service `api` below is running after `docker compose up -d`. A developer then runs `docker compose run --rm api npm test`. Does the new container fail because host port 3000 is taken?',
        code: yaml(`services:
  api:
    build: .
    ports:
      - "3000:3000"`),
        correct: "No: `run` does not publish the service's ports unless `--service-ports` is given",
        wrong: [
          'Yes: every container of the service claims host port 3000 when it starts',
          'No: `run` executes the command inside the container that is already running',
          'No: Compose stops the running container for as long as the command takes',
        ],
        why: "`docker compose run` starts a new, one-off container with the service's configuration, with two differences: the given command replaces the service's command, and the `ports` of the service are not published, precisely to avoid collisions with the running service. `--service-ports` or `-p` opts in. Running inside the existing container is what `exec` does.",
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-project-name',
    3,
    'Compose prefixes what it creates with the project name. Where does that name come from, and which source wins?',
    [
      {
        key: 'default-name',
        question:
          'The file below is `/home/dana/storefront/compose.yaml`, and `docker compose up -d` is run in that directory with no project name set anywhere. Which names do the network and the containers get?',
        code: yaml(`services:
  api:
    image: acme/shop-api:2.0
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example`),
        correct:
          'Network `storefront_default`; containers `storefront-api-1` and `storefront-db-1`',
        wrong: [
          'Network `default`; containers `api` and `db`, exactly as in the file',
          'Network `compose_default`; containers `compose-api-1` and `compose-db-1`',
          'Network `bridge`; containers `dana-api-1` and `dana-db-1`',
        ],
        why: 'Without an explicit name, the project is named after the directory that contains the Compose file: `storefront`. The default network is `<project>_default`, and containers are named from project, service and an index. The service names `api` and `db` are still what the containers use to find each other on that network.',
      },
      {
        key: 'precedence',
        difficulty: 4,
        question:
          'The session below takes place in the directory `storefront`. What is the name of the default network that Compose creates?',
        code: plain(`$ head -n 1 compose.yaml
name: shop
$ export COMPOSE_PROJECT_NAME=staging
$ docker compose -p demo up -d`),
        correct: '`demo_default`',
        wrong: ['`shop_default`', '`staging_default`', '`storefront_default`'],
        why: 'The project name is taken from the first source that sets it, in this order: the `-p` flag, the `COMPOSE_PROJECT_NAME` environment variable, the top-level `name` in the Compose file, and finally the directory name. Here `-p demo` wins. Because the name prefixes containers, networks and volumes, a different `-p` value runs a second, separate copy of the same file.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-compose-networks',
    4,
    'A service that lists networks joins those and nothing else. Which networks do the two ends have in common?',
    [
      {
        key: 'custom-isolation',
        question:
          'An attacker gains control of the `proxy` container below and tries to open a connection to `db:5432`. What happens?',
        code: yaml(`services:
  proxy:
    image: acme/edge:2
    ports:
      - "443:8443"
    networks: [front]
  app:
    image: acme/app:7
    networks: [front, back]
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example
    networks: [back]

networks:
  front:
  back:`),
        correct: 'It fails: `proxy` and `db` share no network, so the name does not even resolve',
        wrong: [
          'It succeeds: services of one project always share the default network too',
          'It succeeds: `app` passes traffic along between its two networks',
          'It fails for one reason only: `db` has no `ports` entry for 5432',
        ],
        why: "A service that lists `networks` is attached to exactly those networks and not to the project's default network. `proxy` is on `front` and `db` on `back`; with no network in common there is neither name resolution nor a route. `app` is on both but is not a router. Services that do share a network need no `ports` entry to talk to each other.",
      },
    ],
  ),
  ...selectFamily(
    'dkr-compose-read-file',
    2,
    'Go through the file key by key: where does the image come from, which host address is bound, and which name leads to the other service?',
    [
      {
        key: 'web-and-cache',
        question: 'Which statements about the application defined below are true?',
        code: yaml(`services:
  web:
    build: .
    ports:
      - "127.0.0.1:8000:8000"
    environment:
      REDIS_URL: redis://cache:6379
    depends_on:
      - cache
    restart: unless-stopped
  cache:
    image: redis:8`),
        right: [
          'The image for `web` is built from a Dockerfile next to the Compose file',
          '`web` is reachable at `localhost:8000` on the host, but not from other machines',
        ],
        wrong: [
          '`cache` is reachable at `localhost:6379` on the host',
          '`web` reaches Redis through a port that is published on the host',
          'Compose starts the `web` container before the `cache` container',
        ],
        why: "`build: .` builds the image from the Dockerfile in the Compose file's directory, and `127.0.0.1:8000:8000` publishes the port on the loopback address of the host only. `cache` has no `ports` entry, so nothing is published for it; `web` reaches it over the project network by service name and container port. `depends_on` starts `cache` first.",
      },
    ],
  ),
  ...selectFamily(
    'dkr-compose-legacy',
    2,
    'Older projects show an earlier file name, an extra top-level key and a differently spelled command. Which of them still matter?',
    [
      {
        key: 'old-readme',
        question:
          'A developer inherits the project below and uses a current Docker installation. Which statements are true?',
        code: plain(`$ cat docker-compose.yml
version: "3.8"
services:
  site:
    image: nginx:1.29

$ cat README.md
Start the site with: docker-compose up -d`),
        right: [
          'Current Compose still loads a file that is named `docker-compose.yml`',
          'The `version` line is obsolete: Compose warns about it and ignores the value',
        ],
        wrong: [
          'The file must be renamed to `compose.yaml` before current Compose reads it',
          'The `version` value selects which Compose features the file may use',
          'The current command is still spelled `docker-compose`, with a hyphen',
        ],
        why: 'The legacy file names remain supported for backward compatibility, although `compose.yaml` is preferred for new projects. The top-level `version` belonged to the old file formats; current Compose always validates against the latest Compose Specification, prints a warning that the key is obsolete and ignores it. The current command is `docker compose`, with a space; `docker-compose` was the original Python tool.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-compose-down-removes',
    3,
    'Sort the items by who created them and whether they hold data that Compose is careful with.',
    [
      {
        key: 'plain-down',
        question:
          'The application below is running in a project named `quiz`. Which of the following does a plain `docker compose down` remove?',
        code: yaml(`services:
  api:
    build: .
    ports:
      - "8080:3000"
  db:
    image: postgres:17
    environment:
      POSTGRES_PASSWORD: example
    volumes:
      - quizdata:/var/lib/postgresql/data
      - ./seed:/docker-entrypoint-initdb.d:ro

volumes:
  quizdata:`),
        right: ['The containers of `api` and `db`', 'The network `quiz_default`'],
        wrong: [
          'The named volume `quizdata`',
          'The image that was built for `api`',
          'The host directory `./seed`',
        ],
        why: 'By default `down` stops and removes the service containers and the networks Compose created, here the default network `quiz_default`. Named volumes stay unless `-v` is given, images stay unless `--rmi` is given, and a bind-mounted host directory is never deleted by Compose. That default makes `down` followed by `up` safe for data kept in named volumes.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-compose-override-files',
    3,
    'Without `-f` Compose looks for two specific file names. With `-f` it uses the list you give, and order matters.',
    [
      {
        key: 'three-files',
        question:
          'A project directory contains the Compose files listed below. Which statements are true?',
        code: plain(`$ ls *.yaml
compose.override.yaml  compose.prod.yaml  compose.yaml`),
        right: [
          '`docker compose up -d` merges `compose.yaml` and `compose.override.yaml`',
          '`docker compose -f compose.yaml -f compose.prod.yaml up -d` leaves out `compose.override.yaml`',
        ],
        wrong: [
          '`docker compose up -d` merges all three files in alphabetical order',
          'With `-f`, the first file listed overrides the files that follow it',
          'An override file is valid only if it repeats every service in full',
        ],
        why: 'With no `-f`, Compose reads `compose.yaml` plus the optional `compose.override.yaml` and nothing else. With `-f`, only the listed files are used, merged in the given order, each later file overriding or adding to the earlier ones; `compose.prod.yaml` takes part only when it is listed. Override files may be fragments that contain just what differs.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-compose-healthcheck',
    4,
    'Find who runs the test command and where, and which service is waiting on its result.',
    [
      {
        key: 'cache-healthy',
        question: 'Which statements about the startup of the application below are true?',
        code: yaml(`services:
  api:
    image: acme/quiz-api:3.2
    depends_on:
      cache:
        condition: service_healthy
  cache:
    image: redis:8
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 3s
      retries: 5`),
        right: [
          'Compose starts `api` only after the health check of `cache` has passed',
          'The command `redis-cli ping` is executed inside the `cache` container',
        ],
        wrong: [
          'Compose runs `redis-cli ping` on the host against a published port',
          '`interval: 5s` is the time Compose waits before it starts `api`',
          'The short form `depends_on: [cache]` would wait in the same way',
        ],
        why: "A `healthcheck` is a command that runs inside the service's own container at the given interval; when it succeeds, the container is reported as healthy. `condition: service_healthy` makes Compose hold back `api` until then. `interval` is the time between checks, not a startup delay, nothing is run on the host, and the short form of `depends_on` waits only for the container to start.",
      },
    ],
  ),
  ...selectFamily(
    'dkr-compose-env-sources',
    4,
    'Only two service attributes put variables into a container. Everything else feeds the Compose file or the build.',
    [
      {
        key: 'db-host',
        question:
          'The application in the service below reads `DB_HOST` from its environment. Which additions, each on its own, set `DB_HOST` in the container?',
        code: yaml(`services:
  api:
    image: acme/quiz-api:3.2`),
        right: [
          'Under `api`: `environment:` with the entry `DB_HOST: db`',
          'Under `api`: `env_file: ./api.env`, where that file contains `DB_HOST=db`',
        ],
        wrong: [
          'A file `.env` next to `compose.yaml` that contains `DB_HOST=db`',
          'Running `export DB_HOST=db` in the shell before `docker compose up -d`',
          'Under `api`: `build:` with `args:` containing `DB_HOST: db`',
        ],
        why: "A variable enters a container through the service's `environment` attribute or through a file named by `env_file`. The `.env` file and the shell environment are sources for interpolating `${...}` in the Compose file; on their own they set nothing in a container. Build arguments exist only while an image is being built, and this service does not build one.",
      },
    ],
  ),
  ...selectFamily(
    'dkr-compose-scale',
    5,
    'Replicas of a service are identical containers. Which two settings in the file can exist only once on a host?',
    [
      {
        key: 'three-replicas',
        question:
          '`docker compose up -d --scale web=3` must run three replicas of the service below. Which two changes are both needed?',
        code: yaml(`services:
  web:
    image: acme/shop-web:4.1
    container_name: shop-web
    ports:
      - "8080:80"
    restart: unless-stopped`),
        right: ['Remove the `container_name` line', 'Replace `"8080:80"` with `"80"`'],
        wrong: [
          'Change `restart` to `always`',
          'Add `scale: 3` below `restart`',
          'Rename the service to `web-1`',
          'Add `depends_on: [web]`',
        ],
        why: 'Container names are unique on a host, so Compose refuses to scale a service that fixes `container_name`; without it the replicas are numbered automatically. A fixed host port can be bound by one container only, so the mapping must leave the host port to Docker (or be dropped in favor of a proxy). The restart policy, a `scale` default, the service name and a dependency do not remove either conflict.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const multiContainerQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'dkr-networking': networking,
  'dkr-storage': storage,
  'dkr-compose': compose,
};
