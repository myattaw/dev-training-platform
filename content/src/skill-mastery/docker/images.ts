import type { QuestionSource } from '@pracstack/content-model';
import { plain } from '../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Building images: writing Dockerfiles, building them efficiently (layer
 * cache, multi-stage builds, base images, cache and secret mounts), and naming
 * and sharing them (tags, digests, registries, multi-platform images and the
 * image supply chain). Artifacts are shown as text; nothing is built or run,
 * so every key is reviewed by hand against the Docker documentation.
 */

const REGISTRY = 'registry.harborline.example';

const dockerfile: readonly QuestionSource[] = [
  ...scenarioFamily(
    'dkr-dockerfile-from',
    1,
    'A stage starts from whatever `FROM` names, and a variable is only visible where it is in scope. Which scope is each line in?',
    [
      {
        key: 'scratch',
        question:
          'A statically linked binary is packaged with the Dockerfile below. What does the first line mean?',
        code: plain(`FROM scratch
COPY tidewatch /tidewatch
ENTRYPOINT ["/tidewatch"]`),
        correct: 'The image starts empty, so the copied binary becomes its first layer',
        wrong: [
          'The smallest official Linux distribution is pulled as the base image',
          'The image from the previous build is reused as the starting point',
          'The files of the host operating system are used as the base image',
        ],
        why: '`scratch` is a reserved name for an empty starting point: it cannot be pulled or run, and the next instruction creates the first file system layer. That suits a binary with no runtime dependencies. It is not a distribution, it has nothing to do with earlier builds, and a build never takes its base from the host.',
      },
      {
        key: 'arg-before-from',
        difficulty: 4,
        question:
          'The image below is built with `docker build -t report-runner:7 .` and no build arguments. What does the file `/etc/build-info` contain?',
        code: plain(`ARG RUNTIME_TAG=3.13-slim
FROM python:\${RUNTIME_TAG}
RUN echo "runtime tag: \${RUNTIME_TAG}" > /etc/build-info`),
        correct: 'The text `runtime tag: ` with nothing after it, as the argument is out of scope',
        wrong: [
          'The text `runtime tag: 3.13-slim`, as an argument is in scope for the whole file',
          'Nothing, as the build stops because `ARG` may not come before `FROM`',
          'The text `runtime tag: ${RUNTIME_TAG}`, as `RUN` never expands variables',
        ],
        why: 'An `ARG` declared before the first `FROM` lives outside every build stage: it can be used in `FROM` lines, which is why the base image resolves, but not after them. Inside the stage the shell sees an unset variable and prints nothing. Declaring `ARG RUNTIME_TAG` again after `FROM`, without a value, brings the default into the stage. `ARG` before `FROM` is allowed, and a shell-form `RUN` does expand variables.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-dockerfile-run-workdir',
    2,
    'Each `RUN` starts a fresh shell in the current working directory of the image. What sets that directory?',
    [
      {
        key: 'workdir-relative',
        question: 'Where does the file `render.js` end up in the image built from this Dockerfile?',
        code: plain(`FROM node:22-slim
WORKDIR /srv
WORKDIR reports
COPY render.js .`),
        correct: 'At `/srv/reports/render.js`, in a directory that `WORKDIR` created',
        wrong: [
          'At `/reports/render.js`, because the second `WORKDIR` replaces the first',
          'At `/srv/render.js`, because a relative `WORKDIR` is ignored',
          'Nowhere, because the build fails when `/srv/reports` does not exist',
        ],
        why: 'A relative `WORKDIR` is resolved against the previous one, so the working directory becomes `/srv/reports`, and `WORKDIR` creates a directory that does not exist yet. The destination `.` of `COPY` is that working directory. Only an absolute path would replace the earlier value.',
      },
      {
        key: 'run-cd',
        difficulty: 3,
        question:
          'What does the file `/tmp/where.txt` contain in the image built from this Dockerfile?',
        code: plain(`FROM debian:12-slim
RUN mkdir -p /opt/tool && cd /opt/tool
RUN pwd > /tmp/where.txt`),
        correct: 'A single `/`, because the `cd` ended with the shell of the first `RUN`',
        wrong: [
          'The path `/opt/tool`, because a `cd` carries over to the following steps',
          'The path `/tmp`, because `RUN` starts in the directory it writes to',
          'Nothing, because the build fails when `pwd` runs without a `WORKDIR`',
        ],
        why: 'Every `RUN` instruction starts its own shell process in the working directory of the image, which is `/` when no `WORKDIR` was set. A `cd` changes only the shell it runs in and is gone when that step ends. `WORKDIR /opt/tool` is the instruction that changes the directory for the steps that follow and for the container.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-dockerfile-copy-add-select',
    3,
    '`COPY` does one thing. For each `ADD` line, ask which of its extra abilities applies to that kind of source.',
    [
      {
        key: 'archives',
        question:
          'A Dockerfile contains the three lines below. Which statements about them are correct?',
        code: plain(`ADD https://downloads.tidewatch.example/agent-2.4.tar.gz /opt/
ADD vendor/charts.tar.gz /opt/charts/
COPY vendor/charts.tar.gz /opt/backup/`),
        right: [
          'The first line downloads the archive and stores it without unpacking it',
          'The second line unpacks the local archive into `/opt/charts/`',
          'The third line stores the archive as a single file in `/opt/backup/`',
        ],
        wrong: [
          'The first line fails, because only `COPY` is able to fetch from a URL',
          'The third line unpacks the archive, because `COPY` treats archives like `ADD`',
          'The second line needs network access to fetch the archive from the registry',
        ],
        why: '`ADD` has two abilities that `COPY` lacks: it can fetch a URL, and it unpacks a local tar archive into the destination. An archive that comes from a URL is not unpacked by default. `COPY` copies files from the build context as they are and never unpacks or downloads, which is why it is the instruction to prefer for plain files. A local path is read from the build context, not from the network.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-dockerfile-env-arg',
    3,
    'One of the two exists only while the image is built; the other is stored in the image and handed to every container.',
    [
      {
        key: 'runtime-visible',
        question:
          'The image below is built with `docker build --build-arg BUILD_ID=412 -t parcel-tracker:412 .` and started with `docker run --rm parcel-tracker:412`. What does the container print?',
        code: plain(`FROM node:22-slim
ARG BUILD_ID=dev
ENV LOG_LEVEL=info
CMD ["node", "-e", "console.log(process.env.BUILD_ID, process.env.LOG_LEVEL)"]`),
        correct: '`undefined info`',
        wrong: ['`412 info`', '`dev info`', '`412 undefined`'],
        why: 'An `ARG` is a build-time variable: it is available to the instructions of its stage while the image is built and is not placed in the environment of a container. An `ENV` value is stored in the image configuration and set for every container. So the process finds `LOG_LEVEL` and no `BUILD_ID` at all, neither the value passed on the command line nor the default.',
      },
      {
        key: 'arg-to-env',
        difficulty: 4,
        question:
          'A pipeline builds an image with the command below, and the running application must be able to read the commit from the environment variable `GIT_SHA`. Which Dockerfile change achieves that?',
        code: plain(
          `docker build --build-arg GIT_SHA=9f3c2ab -t ${REGISTRY}/kitchen/menu-api:9f3c2ab .`,
        ),
        correct: 'Declare `ARG GIT_SHA` and then `ENV GIT_SHA=${GIT_SHA}` in the same stage',
        wrong: [
          'Declare `ARG GIT_SHA` only, since build arguments stay set in the container',
          'Declare `ENV GIT_SHA` only, since `--build-arg` also fills in `ENV` values',
          'Declare `ARG GIT_SHA` before `FROM`, since that scope reaches the container',
        ],
        why: 'A value given with `--build-arg` reaches the build only through an `ARG` of that name, and an `ARG` ends with the build. Copying it into an `ENV` stores the value in the image, so every container has it. `--build-arg` does not set `ENV` values, and an `ARG` before `FROM` is usable only in `FROM` lines, which is the narrowest scope of all.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-dockerfile-env-arg-select',
    4,
    'Sort each variable by when it exists: during the build, in the container, or both. Then check who is allowed to change it at that moment.',
    [
      {
        key: 'build-and-run',
        question:
          'The image below is built with `docker build --build-arg NPM_REGISTRY=https://npm.harborline.example -t intake-ui:5 .` and started with `docker run -e NODE_ENV=staging intake-ui:5`. Which statements are correct?',
        code: plain(`FROM node:22-slim
ARG NPM_REGISTRY=https://registry.npmjs.org
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm config set registry \${NPM_REGISTRY} && npm ci
COPY . .
CMD ["node", "server.js"]`),
        right: [
          'The `RUN` step installs from the registry given on the build command line',
          'The process in the container sees `NODE_ENV` with the value `staging`',
        ],
        wrong: [
          'The process in the container sees `NPM_REGISTRY` in its environment',
          'The `RUN` step cannot read `NODE_ENV`, because `ENV` applies only at run time',
          'Passing `-e NPM_REGISTRY` to `docker run` changes where the image installed from',
        ],
        why: '`--build-arg` overrides the default of the `ARG`, and the `RUN` step that follows uses that value. `ENV` sets a default that is available to later build steps and to containers, and `docker run -e` overrides it for one container. The `ARG` is gone once the build ends, and nothing passed to `docker run` can reach back into a build that already happened.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-dockerfile-expose',
    1,
    'Ask who reads this instruction: the network stack of the host, or a person and a flag of `docker run`?',
    [
      {
        key: 'documentation',
        question:
          'The image below is started with `docker run -d menu-api:1.4`. What does the `EXPOSE` line do?',
        code: plain(`FROM node:22-slim
WORKDIR /app
COPY dist ./dist
EXPOSE 8080
CMD ["node", "dist/server.js"]`),
        correct: 'It records that the application listens on port 8080 and publishes nothing',
        wrong: [
          'It publishes port 8080 of the container on port 8080 of the host',
          'It makes the application listen on port 8080 instead of its own default',
          'It blocks every container port other than 8080 from being published',
        ],
        why: '`EXPOSE` is documentation stored in the image: it tells people and tools which port the application is expected to listen on. Publishing happens only with `-p` or `-P` on `docker run`. The instruction does not configure the application, and it does not restrict which ports can be published later.',
      },
      {
        key: 'publish-all',
        difficulty: 3,
        question:
          'An image whose Dockerfile contains `EXPOSE 8080` is started with the command below. Which ports are published on the host?',
        code: plain(`docker run -d -P menu-api:1.4`),
        correct: 'Container port 8080, on a host port that Docker chooses',
        wrong: [
          'Container port 8080, on the host port with the same number',
          'No port at all, because `-P` needs a port number as its value',
          'Every port the process opens, whether it was exposed or not',
        ],
        why: 'Upper-case `-P` publishes all ports that the image marks as exposed, each on a host port picked by Docker from a high range; `docker port` shows which one. Lower-case `-p` is the flag that takes an explicit host and container port. Ports that are not exposed are not published by `-P`.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-dockerfile-user',
    3,
    '`USER` applies to everything after it: the following build steps as well as the process of the container.',
    [
      {
        key: 'install-after-user',
        question:
          'The build of the Dockerfile below fails in the last step with a permission error from the package manager. Which change fixes it and still runs the application without root?',
        code: plain(`FROM python:3.13-slim
RUN useradd --create-home --uid 10001 courier
USER courier
RUN apt-get update && apt-get install -y --no-install-recommends libpq5
CMD ["python", "-m", "courier"]`),
        correct: 'Move the `RUN apt-get` step above the `USER courier` line',
        wrong: [
          'Add `sudo` in front of both `apt-get` commands in the last step',
          'Replace `USER courier` with `ENV USER=courier` so that root stays active',
          'Move the `USER courier` line to the very top, directly above `FROM`',
        ],
        why: 'After `USER courier`, later `RUN` steps run as that unprivileged user, and installing system packages needs root. Doing the root work first and switching user afterwards keeps the container process unprivileged. `sudo` is not installed in the base image and is discouraged in images, an environment variable named `USER` changes no identity, and no instruction other than `ARG` may precede `FROM`.',
      },
      {
        key: 'run-user-flag',
        difficulty: 2,
        question:
          'The image below is tagged `ledger-id:1` and started with `docker run --rm --user root ledger-id:1`. What does the container print?',
        code: plain(`FROM alpine:3.21
RUN adduser -D -u 10001 ledger
USER ledger
CMD ["id", "-un"]`),
        correct: '`root`, because the flag overrides the user set in the image',
        wrong: [
          '`ledger`, because the `USER` instruction cannot be overridden',
          '`10001`, because the user is stored in the image as a number',
          'An error, because an image with `USER` refuses the `--user` flag',
        ],
        why: '`USER` sets the default user of the image, and `docker run --user` (short `-u`) replaces that default for one container. Without the flag the command would print `ledger`. This is why `USER` is a sensible default and not a security boundary: whoever starts the container decides.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-dockerfile-entrypoint-cmd',
    4,
    'Write down the entry point, then decide what is appended to it: the default from `CMD`, the arguments of `docker run`, or nothing.',
    [
      {
        key: 'cmd-replaced',
        difficulty: 2,
        question:
          'The image below is tagged `greeter:1` and started with `docker run --rm greeter:1 date`. What runs in the container?',
        code: plain(`FROM alpine:3.21
CMD ["echo", "ready"]`),
        correct: '`date`, which replaces the whole default command',
        wrong: [
          '`echo ready date`, with the argument added at the end',
          '`echo date`, with the argument replacing only `ready`',
          '`echo ready`, because `CMD` ignores arguments of `docker run`',
        ],
        why: 'Without an `ENTRYPOINT`, `CMD` is the complete default command, and anything written after the image name in `docker run` replaces it entirely. Arguments are appended only when the image defines an `ENTRYPOINT`; then `CMD` holds the default arguments instead of the command.',
      },
      {
        key: 'shell-entrypoint',
        question:
          'The image below is tagged `returns-worker:3` and started with `docker run returns-worker:3 --queue refunds`. Which command does the container run?',
        code: plain(`FROM node:22-slim
WORKDIR /app
COPY worker.js .
ENTRYPOINT node worker.js
CMD ["--queue", "returns"]`),
        correct: '`/bin/sh -c "node worker.js"`, without any queue argument',
        wrong: [
          '`node worker.js --queue refunds`, with the run arguments appended',
          '`node worker.js --queue returns`, with the default arguments kept',
          '`/bin/sh -c "node worker.js --queue refunds"`, inside a shell',
        ],
        why: 'A shell-form `ENTRYPOINT` is run as `/bin/sh -c` with the line as one string, and in that form both `CMD` and the arguments of `docker run` are ignored. The worker therefore starts with no queue argument at all. Writing the entry point in exec form, `ENTRYPOINT ["node", "worker.js"]`, is what makes `CMD` and run arguments get appended.',
      },
      {
        key: 'entrypoint-flag',
        question:
          'The image below is tagged `parcel-tracker:2.1`. A developer starts it with `docker run --rm -it --entrypoint sh parcel-tracker:2.1`. What runs in the container?',
        code: plain(`FROM node:22-slim
WORKDIR /app
COPY dist ./dist
ENTRYPOINT ["node", "dist/server.js"]
CMD ["--port", "3000"]`),
        correct: '`sh` with no arguments, since the default `CMD` is dropped as well',
        wrong: [
          '`sh --port 3000`, since `CMD` still supplies the default arguments',
          '`node dist/server.js sh`, since the flag value is passed as an argument',
          '`sh -c "node dist/server.js --port 3000"`, since the flag wraps the command',
        ],
        why: '`--entrypoint` replaces the entry point of the image for one container and also clears the default command of the image, so nothing from `CMD` is appended. Arguments for the new entry point are written after the image name. This is the usual way to get a shell in an image whose entry point is the application.',
      },
      {
        key: 'shell-cmd-appended',
        difficulty: 5,
        question:
          'A developer wants `--port 9000` to be the default arguments of the entry point and writes the Dockerfile below. The container is started with `docker run ledger-api:3.8`. Which command runs?',
        code: plain(`FROM python:3.13-slim
WORKDIR /srv
COPY ledger ./ledger
ENTRYPOINT ["python", "-m", "ledger"]
CMD --port 9000`),
        correct: '`python -m ledger /bin/sh -c "--port 9000"`',
        wrong: [
          '`python -m ledger --port 9000`',
          '`/bin/sh -c "python -m ledger --port 9000"`',
          '`python -m ledger`, because a shell-form `CMD` is ignored',
        ],
        why: 'A `CMD` in shell form is stored as `/bin/sh -c` followed by the line, and with an exec-form `ENTRYPOINT` those three words are appended as arguments. The application receives `/bin/sh`, `-c` and `--port 9000` as its arguments, which is not what was meant. Default arguments must be written in exec form: `CMD ["--port", "9000"]`. A shell-form `CMD` is ignored only when the `ENTRYPOINT` is in shell form.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-dockerfile-entrypoint-select',
    3,
    'The entry point stays unless a flag replaces it. Only one part of the command line is swapped by what follows the image name.',
    [
      {
        key: 'ping',
        question:
          'The image below is tagged `net-probe:2`. Which statements about starting it are correct?',
        code: plain(`FROM alpine:3.21
ENTRYPOINT ["ping", "-c", "3"]
CMD ["localhost"]`),
        right: [
          '`docker run net-probe:2` runs `ping -c 3 localhost`',
          '`docker run net-probe:2 db.internal` runs `ping -c 3 db.internal`',
        ],
        wrong: [
          '`docker run net-probe:2 db.internal` runs `ping -c 3 localhost db.internal`',
          '`docker run net-probe:2 sh` opens a shell in place of running `ping`',
          '`docker run -e CMD=db.internal net-probe:2` runs `ping -c 3 db.internal`',
        ],
        why: 'With an exec-form `ENTRYPOINT`, `CMD` supplies default arguments. Whatever follows the image name replaces `CMD` as a whole and is appended to the entry point, so `sh` would be handed to `ping` as a host name. Defaults and run arguments are never merged, and an environment variable named `CMD` has no meaning to Docker.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-dockerfile-forms',
    3,
    'Exec form starts the program directly. Shell form puts `/bin/sh -c` in front. Which process is then number 1, and who expands variables?',
    [
      {
        key: 'no-expansion',
        question: 'What does a container started from the image below print?',
        code: plain(`FROM alpine:3.21
ENV GREETING=hello
CMD ["echo", "$GREETING"]`),
        correct: 'The literal text `$GREETING`, because no shell is involved',
        wrong: [
          'The word `hello`, because `ENV` values are substituted in `CMD`',
          'An empty line, because the variable is unset at run time',
          'Nothing, because the build rejects a variable inside a JSON array',
        ],
        why: 'The exec form runs the program directly with the listed arguments. Expanding `$GREETING` is the work of a shell, and none is started, so `echo` receives the text as written. The variable is set in the container; to use it, write the shell form or call a shell explicitly, as in `CMD ["sh", "-c", "echo $GREETING"]`.',
      },
      {
        key: 'stop-timeout',
        difficulty: 4,
        question:
          'The container `intake` takes the full stop timeout on `docker stop intake`, and the worker never runs its shutdown handler for `SIGTERM`. The evidence is below. Which change fixes it?',
        code: plain(`# Last line of the Dockerfile
ENTRYPOINT python -m intake.worker

# Processes in the running container (abridged)
PID 1   /bin/sh -c python -m intake.worker
PID 7   python -m intake.worker`),
        correct:
          'Write the instruction in exec form: `ENTRYPOINT ["python", "-m", "intake.worker"]`',
        wrong: [
          'Add `STOPSIGNAL SIGKILL` so that the worker receives the signal directly',
          'Add an `EXPOSE` line so that the stop signal can reach the worker process',
          'Move the line to a shell-form `CMD` so that the worker becomes the first process',
        ],
        why: '`docker stop` sends the stop signal to process 1. In shell form that is `/bin/sh`, which does not pass the signal on, so the worker never hears of it and is killed when the timeout ends. In exec form the worker itself is process 1 and receives `SIGTERM`. `SIGKILL` cannot be handled at all, ports have nothing to do with signals, and a shell-form `CMD` has the same shell in front.',
      },
      {
        key: 'single-quotes',
        difficulty: 4,
        question:
          'A developer writes the last line of a Dockerfile as below. What happens when the image is built and a container is started?',
        code: plain(`CMD ['node', 'server.js']`),
        correct:
          'The build succeeds, and the container fails when a shell tries to run the bracketed text',
        wrong: [
          'The build fails with a syntax error that points at the `CMD` line',
          'The build succeeds, and the container runs `node server.js` directly',
          'The build succeeds, and the container runs `node server.js` through a shell',
        ],
        why: "The exec form is a JSON array, and JSON strings need double quotes. A line that is not valid JSON is treated as shell form, so the default command becomes `/bin/sh -c` with the text `['node', 'server.js']`, which the shell cannot run as a command. The mistake shows up only when a container starts, which is why it is worth knowing.",
      },
      {
        key: 'wrapper-script',
        difficulty: 5,
        question:
          'An image uses the exec-form `ENTRYPOINT ["./docker-entrypoint.sh"]` with the script below. The server handles `SIGTERM` correctly when started by hand, yet `docker stop` always waits for the full timeout. Which change makes the container stop promptly?',
        code: plain(`#!/bin/sh
# docker-entrypoint.sh
export DATABASE_URL="$(cat /run/config/db-url)"
node dist/server.js`),
        correct: 'Start the server with `exec node dist/server.js` so that it replaces the shell',
        wrong: [
          'Write the `ENTRYPOINT` in shell form so that `/bin/sh` forwards the signal',
          'Move `node dist/server.js` into `CMD` and leave the script as it is',
          'Add `USER node` so that the server is allowed to receive the signal',
        ],
        why: 'The exec form makes the script process 1, but the script then starts the server as a child and waits, so the shell receives the signal and the server does not. `exec` replaces the shell with the server, which becomes process 1. A shell-form entry point adds a second shell, a `CMD` would only be passed to a script that never reads its arguments, and the user plays no part in signal delivery.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-dockerfile-forms-select',
    3,
    'For each variant, name the first process of the container and say whether anything expands `$PORT`.',
    [
      {
        key: 'two-variants',
        question:
          'Two variants of the last line of a Dockerfile are shown below. Which statements are correct?',
        code: plain(`# Variant A
CMD ["gunicorn", "--bind", "0.0.0.0:8000", "intake.wsgi"]

# Variant B
CMD gunicorn --bind 0.0.0.0:$PORT intake.wsgi`),
        right: [
          'In variant A the server is started directly, with no shell in between',
          'In variant B a shell expands `$PORT` before the server is started',
        ],
        wrong: [
          'In variant A `docker stop` cannot signal the server, as no shell forwards it',
          'In variant B the build fails, as `CMD` accepts only a JSON array',
          'In both variants `/bin/sh` is the first process of the container',
        ],
        why: 'Variant A is the exec form: the program is process 1 and receives signals itself. Variant B is the shell form: the line is handed to `/bin/sh -c`, which expands variables and is the process that the stop signal is sent to. Both forms are valid; the exec form is preferred for the main process, and a shell is added on purpose when expansion is needed.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-dockerfile-build-command',
    1,
    'The last argument of `docker build` is not the Dockerfile. What is it, and what may `COPY` read from?',
    [
      {
        key: 'dot',
        question: 'In the command below, what does the final `.` stand for?',
        code: plain(`docker build -t menu-api:1.4 .`),
        correct: 'The build context: the directory whose files the build is able to copy',
        wrong: [
          'The output directory in which the finished image file is written',
          'The path of the Dockerfile, which may have any other file name',
          'The current registry, to which the image is pushed after the build',
        ],
        why: 'The positional argument is the build context, here the current directory. Its files are what `COPY` and `ADD` can read, and by default the Dockerfile is the file named `Dockerfile` at its root. The image is stored in the local image store under the name given with `-t`; a build writes no image file to the directory and pushes nothing.',
      },
      {
        key: 'outside-context',
        difficulty: 4,
        question:
          'The build below fails because the `COPY` source cannot be found, although the file exists on disk. Which change lets the image include the file?',
        code: plain(`$ ls
service/  shared/
$ docker build -t intake-worker:8 ./service

# service/Dockerfile (excerpt)
COPY ../shared/logging.conf /etc/intake/logging.conf`),
        correct:
          'Build with `.` as the context and `-f service/Dockerfile`, and adjust the `COPY` paths',
        wrong: [
          'Replace `COPY` with `ADD`, which is allowed to read paths above the context',
          'Write the source of `COPY` as an absolute path on the build machine',
          'List `../shared` in `.dockerignore` so that the builder includes that directory',
        ],
        why: 'Only files inside the build context are available to the build, and `./service` leaves `shared` outside. Choosing the parent directory as the context makes both directories available, and `-f` points at the Dockerfile, which no longer sits at the context root. `COPY` sources are then written relative to the context, such as `shared/logging.conf`. `ADD` obeys the same limit, host paths are not visible to the builder, and `.dockerignore` can only remove files.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-dockerfile-context-select',
    3,
    '`-f` chooses the file with the instructions. The positional argument chooses the files those instructions can see.',
    [
      {
        key: 'file-flag',
        question:
          'A project is built with the command below from its root directory. Which statements are correct?',
        code: plain(`$ ls
ops/  src/  package.json
$ ls ops
api.Dockerfile
$ docker build -f ops/api.Dockerfile -t tidewatch-api:0.9 .`),
        right: [
          'A line `COPY package.json ./` finds the file in the project root',
          'A line `COPY src ./src` works, since subdirectories belong to the context',
        ],
        wrong: [
          'A line `COPY package.json ./` fails, since paths start at the `ops` directory',
          'The image is named `api`, after the Dockerfile, until it is tagged again',
          'A line `COPY ../notes.txt ./` can reach a file above the project root',
        ],
        why: 'The context is the directory given as the positional argument, here the project root with everything below it, and `COPY` sources are relative to it wherever the Dockerfile is stored. `-f` only says which file holds the instructions. The name of the image comes from `-t`, and nothing above the context root can be copied.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-dockerfile-metadata',
    1,
    'Some instructions add no files. What do they record, and who uses that record later?',
    [
      {
        key: 'label',
        question: 'What does the `LABEL` line in this Dockerfile add to the image?',
        code: plain(`FROM nginx:1.27
LABEL org.opencontainers.image.source="https://git.harborline.example/kitchen/menu-site"
COPY public /usr/share/nginx/html`),
        correct: 'A key and value stored as metadata, which `docker image inspect` shows',
        wrong: [
          'A second tag under which the image is able to be pulled and pushed',
          'An environment variable that the web server reads when it starts',
          'A link that makes the build download the sources from that address',
        ],
        why: '`LABEL` attaches key-value metadata to the image, such as where its source lives or who maintains it. Tools and people read labels; the container does not get them as environment variables, and they do not name the image or fetch anything. Tags come from `docker build -t` and `docker tag`.',
      },
      {
        key: 'volume',
        difficulty: 2,
        question:
          'The image below is started with `docker run -d ledger-db:2`, without any mount flag. What happens to the files the process writes under `/var/lib/ledger`?',
        code: plain(`FROM debian:12-slim
COPY ledgerd /usr/local/bin/ledgerd
VOLUME /var/lib/ledger
CMD ["ledgerd", "--data", "/var/lib/ledger"]`),
        correct: 'They go to an anonymous volume that Docker creates for that path',
        wrong: [
          'They go to the directory `/var/lib/ledger` of the host machine',
          'They are refused, because the path is read-only until `-v` is given',
          'They go to memory only and are lost when the process exits',
        ],
        why: '`VOLUME` marks a path as a mount point for externally stored data. When a container starts without a mount for that path, Docker creates an anonymous volume and mounts it there, so the data is kept outside the writable layer of the container. It does not bind a host directory, and it makes nothing read-only or memory-backed.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-dockerfile-instructions-select',
    2,
    'Separate the lines that put files into the image from the lines that only record how containers should be started.',
    [
      {
        key: 'files-or-metadata',
        question:
          'Which of the lines in the Dockerfile below add files to the file system of the image?',
        code: plain(`FROM python:3.13-slim
ENV PYTHONUNBUFFERED=1
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
EXPOSE 8000
CMD ["python", "-m", "intake"]`),
        right: [
          'The line `COPY requirements.txt .`',
          'The line `RUN pip install --no-cache-dir -r requirements.txt`',
        ],
        wrong: [
          'The line `ENV PYTHONUNBUFFERED=1`',
          'The line `EXPOSE 8000`',
          'The line `CMD ["python", "-m", "intake"]`',
        ],
        why: '`COPY` brings a file from the build context into the image, and `RUN` executes a command and keeps the file changes it made, here the installed packages. `ENV`, `EXPOSE` and `CMD` change only the configuration of the image: the default environment, the documented port and the default command. They add no content to the file system.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-dockerfile-read-select',
    4,
    'Go through the file line by line and note four things: the labels, the user, the working directory and the full default command.',
    [
      {
        key: 'java-service',
        question:
          'The image below is built with `docker build --build-arg APP_VERSION=3.8.1 -t ledger:3.8.1 .`. Which statements are correct?',
        code: plain(`FROM eclipse-temurin:21-jre
ARG APP_VERSION=0.0.0
LABEL version=\${APP_VERSION}
WORKDIR /opt/ledger
COPY build/libs/ledger.jar app.jar
RUN useradd --system --uid 10001 ledger
USER ledger
EXPOSE 8443
ENTRYPOINT ["java", "-jar", "app.jar"]
CMD ["--profile=prod"]`),
        right: [
          'The image carries the label `version` with the value `3.8.1`',
          'The Java process runs as `ledger` with `/opt/ledger` as its working directory',
        ],
        wrong: [
          'The Java process can read `APP_VERSION` from its environment',
          '`docker run ledger:3.8.1 --profile=test` passes both profile arguments to Java',
          'Port 8443 can be reached from the host as soon as a container starts',
        ],
        why: 'The build argument is expanded in the `LABEL` line, so the value is stored as metadata, but an `ARG` is not an environment variable of the container. `USER` and `WORKDIR` set the user and directory of the main process. Arguments after the image name replace `CMD`, so only `--profile=test` is passed, and `EXPOSE` publishes nothing without `-p` or `-P`.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-dockerfile-default-command',
    5,
    'A child image inherits the start configuration of its base. Which instruction of the child changes more than its own value?',
    [
      {
        key: 'entrypoint-resets-cmd',
        question:
          'The base image `tidewatch-base:4` ends with the two lines shown first. A second Dockerfile builds on it. What runs when a container is started from the second image without arguments?',
        code: plain(`# Last lines of the Dockerfile of tidewatch-base:4
ENTRYPOINT ["tidewatch"]
CMD ["--station", "all"]

# Dockerfile of the second image
FROM tidewatch-base:4
ENTRYPOINT ["tidewatch", "--json"]`),
        correct: '`tidewatch --json`, because the inherited `CMD` is reset',
        wrong: [
          '`tidewatch --json --station all`, because `CMD` is inherited',
          '`tidewatch --station all`, because the base entry point wins',
          '`tidewatch tidewatch --json`, because entry points are chained',
        ],
        why: 'An image inherits `ENTRYPOINT` and `CMD` from its base. Setting `ENTRYPOINT` in the child replaces the inherited entry point and also resets a `CMD` that came from the base image to empty, so that defaults written for another entry point are not passed by accident. To keep the default arguments, the child has to state `CMD` again after its `ENTRYPOINT`.',
      },
    ],
  ),
];

const buildOptimization: readonly QuestionSource[] = [
  ...scenarioFamily(
    'dkr-build-optimization-cache-rules',
    2,
    'The builder walks the steps in order and asks of each: same instruction, same inputs? The first "no" decides the rest.',
    [
      {
        key: 'cached-marker',
        difficulty: 1,
        question:
          'A second build of an unchanged project prints the lines below (abridged). What does `CACHED` say about a step?',
        code: plain(`=> CACHED [2/4] WORKDIR /srv
=> CACHED [3/4] COPY requirements.txt .
=> CACHED [4/4] RUN pip install -r requirements.txt`),
        correct: 'The step was not executed; the layer from an earlier build was reused',
        wrong: [
          'The step was executed, and its result was stored for the next build',
          'The step was skipped, and its files are missing from the new image',
          'The step was downloaded from the registry in place of being built',
        ],
        why: 'When an instruction and its inputs are the same as in an earlier build, the builder reuses the stored layer and does not run the step again. The image still contains the result of that step. A step that ran would be shown with its duration, and nothing here comes from a registry.',
      },
      {
        key: 'downstream',
        question:
          'A developer adds one dependency to `requirements.txt` and changes nothing else. Which steps of the Dockerfile below are executed again in the next build?',
        code: plain(`FROM python:3.13-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY intake ./intake
CMD ["python", "-m", "intake"]`),
        correct: 'The `COPY requirements.txt` step and every step that comes after it',
        wrong: [
          'The `COPY requirements.txt` and `RUN pip install` steps, and nothing after them',
          'The `RUN pip install` step only, because it is the one that installs packages',
          'Every step from `FROM` on, because any change starts the build from the top',
        ],
        why: 'The changed file invalidates the first step that reads it, and once one step is rebuilt every later step is rebuilt as well, because each layer is built on top of the previous one. That includes `COPY intake`, although its own files are unchanged. Steps before the change, `FROM` and `WORKDIR`, are reused from the cache.',
      },
      {
        key: 'stale-index',
        difficulty: 4,
        question:
          'The Dockerfile below built fine for months. Today a developer adds `jq` to the install line, and the build fails because the package server no longer has the package versions that the step asks for. What is the cause?',
        code: plain(`FROM debian:12-slim
RUN apt-get update
RUN apt-get install -y --no-install-recommends curl ca-certificates jq`),
        correct:
          'The `apt-get update` layer was reused from the cache, so the package index is months old',
        wrong: [
          'The `apt-get install` layer was reused from the cache, so `jq` was never requested',
          'The base image tag was moved, so both `RUN` steps ran against a new release',
          'The package index is refreshed only when the build is started with `--pull`',
        ],
        why: 'For a `RUN` step the builder compares the command text, not what the command would fetch today. `RUN apt-get update` has not changed, so its old layer with an old index is reused, while the edited install line runs fresh against that stale index. Putting update and install in one `RUN` makes any change to the package list refresh the index too. `--pull` concerns the base image only.',
      },
      {
        key: 'build-arg-position',
        difficulty: 5,
        question:
          'A pipeline passes `--build-arg GIT_SHA=<commit>` on every build of the Dockerfile below. `npm ci` runs again on every build, even when neither manifest changed. Which change keeps the dependency layer cached and still records the commit?',
        code: plain(`FROM node:22-slim
ARG GIT_SHA
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build
LABEL revision=\${GIT_SHA}`),
        correct: 'Move `ARG GIT_SHA` below the last `RUN`, directly above the `LABEL` line',
        wrong: [
          'Replace `ARG GIT_SHA` with `ENV GIT_SHA` so that the value stays out of the cache',
          'List `package-lock.json` in `.dockerignore` so that a commit cannot alter it',
          'Split `npm ci` into two `RUN` steps so that only the second one is rebuilt',
        ],
        why: 'A build argument counts as an input of every `RUN` that follows its declaration, because the value is in the environment of those steps. A new commit ID therefore misses the cache at `RUN npm ci`, the first step that uses it, and at everything below. Declared just above the `LABEL`, the argument affects only that cheap last step. An `ENV` with a changing value invalidates in the same way, and the other two options do not touch the cause.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-build-optimization-cache-select',
    3,
    'For each event, ask whether it changes the text of an instruction or a file that an instruction at or above `RUN npm ci` reads.',
    [
      {
        key: 'npm-layer',
        question:
          'Which of these events cause the `RUN npm ci` step of the Dockerfile below to be executed again in the next build on the same builder?',
        code: plain(`FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY src ./src
CMD ["node", "src/server.js"]`),
        right: [
          'A dependency version is changed in `package-lock.json`',
          'The first line is edited to name a different base image tag',
        ],
        wrong: [
          'A source file under `src` is edited and saved',
          'A newer version of a dependency is published to the package registry',
          'The image is built under another name with a different `-t` value',
        ],
        why: 'The step is rebuilt when its own text changes or when a step above it is rebuilt: a changed lock file invalidates the `COPY` before it, and a different base image changes the very first step. Files copied after it do not matter to it. The builder does not look at what the command would download today, and the tag given to the result is not an input of any step.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-build-optimization-ordering',
    3,
    'Sort the steps by how often their inputs change. Which step sits above a slow one although it changes more often?',
    [
      {
        key: 'system-packages-late',
        question:
          'Every edit to the source code makes the build below reinstall `ffmpeg`, which takes minutes. Which change avoids that with the same resulting image?',
        code: plain(`FROM python:3.13-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY . .
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg \\
    && rm -rf /var/lib/apt/lists/*
CMD ["python", "-m", "clipper"]`),
        correct: 'Move the `RUN apt-get` step up, above the `COPY requirements.txt` line',
        wrong: [
          'Split the `RUN apt-get` step into separate update and install steps',
          'Move the `COPY . .` line up, above the `COPY requirements.txt` line',
          'Add `--no-cache` to the build so that no stale layer can be reused',
        ],
        why: 'The system package step does not depend on the source code, yet it sits below `COPY . .`, which changes with every edit and invalidates everything after it. Placed near the top, it is rebuilt only when its own line or the base image changes. Splitting it reintroduces a stale package index, copying the source earlier invalidates even more, and `--no-cache` reruns every step every time.',
      },
      {
        key: 'version-file',
        difficulty: 4,
        question:
          'The team already copies the manifest before the source, yet `pip install` runs on every commit. The file `VERSION` is rewritten by the release script on each commit; `requirements.txt` rarely changes. What should change?',
        code: plain(`FROM python:3.13-slim
WORKDIR /srv
COPY requirements.txt VERSION ./
RUN pip install --no-cache-dir -r requirements.txt
COPY intake ./intake
CMD ["python", "-m", "intake"]`),
        correct: 'Copy `VERSION` in a separate `COPY` line placed below the `RUN pip install` step',
        wrong: [
          'Copy `VERSION` first in the same line, since the first source decides the cache',
          'Add `VERSION` to `.dockerignore` and keep the `COPY` line unchanged',
          'Add `--mount=type=cache` to the `RUN` step so that the step counts as unchanged',
        ],
        why: 'A `COPY` step is invalidated when any of its source files changes, and the step after it follows. With `VERSION` in the same line as the manifest, every commit rebuilds the install. Copied after the install, the file invalidates only the cheap steps below. The order of sources within one line is irrelevant, ignoring the file would make the `COPY` fail, and a cache mount speeds up a rerun without preventing it.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-build-optimization-run-layers',
    3,
    'A layer records what one step added or changed. Can a later layer make an earlier one smaller?',
    [
      {
        key: 'history-sizes',
        difficulty: 2,
        question:
          'A developer added a cleanup step to shrink an image and then looked at the layer sizes below (abridged, newest first). What do they show about the 19 MB of package lists?',
        code: plain(`CREATED BY                                              SIZE
RUN rm -rf /var/lib/apt/lists/*                         0B
RUN apt-get install -y --no-install-recommends gdal-bin 61MB
RUN apt-get update                                      19MB`),
        correct: 'They are still stored in the image, in the layer of the `apt-get update` step',
        wrong: [
          'They were removed from the image, as the size of 0B in the first row confirms',
          'They were moved into the 61MB layer when the packages were installed',
          'They are kept on the build machine only and are not part of the image',
        ],
        why: 'Each `RUN` produces its own layer, and layers are only ever added. Deleting files in a later step hides them from the final file system but leaves the earlier layer as large as it was, so the image still carries the 19 MB. Update, install and cleanup have to happen in one `RUN` for the lists never to be stored in any layer.',
      },
      {
        key: 'compiler-left-behind',
        question:
          'The image built from the Dockerfile below still contains the full weight of the compiler toolchain. Which change produces an image without it?',
        code: plain(`FROM debian:12-slim
RUN apt-get update && apt-get install -y build-essential
COPY . /src
RUN make -C /src install
RUN apt-get purge -y build-essential && rm -rf /var/lib/apt/lists/*
CMD ["geo-index"]`),
        correct:
          'Compile in an earlier stage and copy only the installed program into the final stage',
        wrong: [
          'Start the build with `--no-cache` so that the purged files are not restored',
          'List the directories of the compiler in `.dockerignore` before building',
          'Run the purge in `CMD` so that it happens when the container starts',
        ],
        why: 'The purge runs in a later layer, so the layer that installed the toolchain is still part of the image. A multi-stage build keeps the toolchain in a stage that is never shipped: the final stage starts from a clean base and receives just the build result. The cache is not what keeps the files, `.dockerignore` filters the build context and not the image, and a purge at start changes only the writable layer of one container.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-build-optimization-dockerignore',
    1,
    'The file is applied before the build starts, to the directory that is sent to the builder. When two lines match a path, which one counts?',
    [
      {
        key: 'purpose',
        question:
          'A project has the `.dockerignore` file below in the root of its build context. What is its effect on `docker build`?',
        code: plain(`node_modules
.git
*.log`),
        correct: 'Matching paths are left out of the build context, so the build cannot copy them',
        wrong: [
          'Matching paths are deleted from the image after the last build step',
          'Matching paths are left out of the image when it is pushed to a registry',
          'Matching paths are excluded from the layer cache but still copied',
        ],
        why: 'A `.dockerignore` file filters the build context before it is handed to the builder. Excluded files are never transferred, cannot be picked up by `COPY . .`, and cannot invalidate a layer when they change. The file does not alter an image that has been built, and it has no role in pushing.',
      },
      {
        key: 'env-file',
        difficulty: 2,
        question:
          'A security scan finds database credentials in a published image. The project directory and Dockerfile are shown below, and there is no `.dockerignore` file. Which change keeps the credentials out of future images?',
        code: plain(`$ ls -a
.env  .git  Dockerfile  package.json  package-lock.json  src

# Dockerfile (excerpt)
COPY . .
RUN npm ci --omit=dev`),
        correct:
          'Add a `.dockerignore` file that lists `.env`, so the file never reaches the builder',
        wrong: [
          'Add `RUN rm .env` as the last step, so the file is gone from the final layer',
          'Add `ENV` lines with the same values, so the file is no longer needed',
          'Rename the file to `.env.local`, since Docker skips files with that suffix',
        ],
        why: '`COPY . .` copies everything in the build context, hidden files included. Excluding `.env` in `.dockerignore` keeps it out of the context, so no layer can contain it. Deleting it in a later step leaves it in the `COPY` layer, `ENV` stores the values in the image configuration for anyone to read, and Docker has no built-in list of skipped file names. The credentials belong in the run-time configuration.',
      },
      {
        key: 'last-match',
        difficulty: 4,
        question:
          'A team wants every Markdown file in the context root excluded except the public README files, and wants `README-internal.md` excluded too. With the `.dockerignore` file below, is `README-internal.md` sent to the builder?',
        code: plain(`*.md
README-internal.md
!README*.md`),
        correct: 'Yes: the last line that matches is the exception, and it includes the file again',
        wrong: [
          'No: an exact file name takes precedence over any line with a wildcard',
          'No: an exclusion wins over an exception whenever both match a path',
          'Yes: a line that starts with `!` turns the whole file into an allow list',
        ],
        why: 'For each path, the last line of `.dockerignore` that matches it decides. `README-internal.md` matches all three lines, and the last one is the exception `!README*.md`, so the file is included. Moving the `README-internal.md` line to the end excludes it as intended. There is no precedence by specificity, and exceptions do not change how the other lines work.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-build-optimization-dockerignore-select',
    2,
    'Which entries does the build recreate or never need, and which does it read?',
    [
      {
        key: 'node-project',
        question:
          'The Dockerfile of a Node.js project contains `COPY . .` followed by `RUN npm ci` and `RUN npm run build`. Which entries of the directory below belong in `.dockerignore`?',
        code: plain(`$ ls -a
.git  Dockerfile  node_modules  package.json  package-lock.json  src`),
        right: ['The `node_modules` directory', 'The `.git` directory'],
        wrong: ['The `package-lock.json` file', 'The `package.json` file', 'The `src` directory'],
        why: 'The local `node_modules` directory is recreated by `npm ci` inside the image and was installed for the developer machine, and the Git history is not needed to build or run the application. Both are large and change often, so sending them slows every build and invalidates the cache. The two manifests and the source are exactly what the build reads.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-build-optimization-multi-stage',
    3,
    'Draw the stages and the arrows between them: `FROM <stage>` and `COPY --from`. Which stages does the requested one need?',
    [
      {
        key: 'target',
        question:
          'The Dockerfile below is built with `docker build --target test -t menu-api:test .`. What does the build produce?',
        code: plain(`FROM node:22 AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS test
COPY . .
RUN npm test

FROM node:22-slim AS runtime
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY src ./src
CMD ["node", "src/server.js"]`),
        correct: 'An image of the `test` stage; the `runtime` stage is not built',
        wrong: [
          'An image of the `runtime` stage, built after the tests have passed',
          'Two images, one for the `test` stage and one for the `runtime` stage',
          'An image of the `deps` stage only, since `test` adds no `CMD` of its own',
        ],
        why: '`--target` names the stage that becomes the result: the build runs that stage and the stages it depends on, here `deps`, and stops there. The tagged image is the `test` stage with the source and the test run. Stages after the target are not built, and a stage does not need a `CMD` to become an image.',
      },
      {
        key: 'numeric-index',
        difficulty: 4,
        question:
          'A developer inserted the first two lines into a working Dockerfile, shown below. The build now fails because `/out/geo` is not found by the last `COPY`. Why?',
        code: plain(`FROM alpine:3.21 AS certs
RUN apk add --no-cache ca-certificates

FROM golang:1.24
WORKDIR /src
COPY . .
RUN go build -o /out/geo ./cmd/geo

FROM scratch
COPY --from=0 /out/geo /geo
ENTRYPOINT ["/geo"]`),
        correct: 'Stage number 0 is now the `certs` stage, which holds no such file',
        wrong: [
          'A `scratch` stage cannot receive files from a stage that has a shell',
          'The unnamed stage is skipped, because a build runs named stages only',
          'The `go build` output is discarded when the next `FROM` line starts',
        ],
        why: 'Stages are numbered from 0 in the order of their `FROM` lines. Inserting a stage at the top shifted the Go stage to number 1, so `--from=0` now reads from the Alpine stage. Naming the stage (`FROM golang:1.24 AS build`) and copying with `--from=build` keeps the reference valid when stages are added or reordered. Files of a stage stay available to later stages.',
      },
      {
        key: 'skipped-tests',
        difficulty: 5,
        question:
          'A team expects a failing test to break the build of the Dockerfile below. Yet `docker build -t parcel-tracker:2.2 .` succeeds, and its log shows no `npm test` step at all, although a test is failing. What explains this, and what makes the tests gate the image?',
        code: plain(`FROM node:22 AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM deps AS test
COPY . .
RUN npm test

FROM node:22-slim AS runtime
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY src ./src
CMD ["node", "src/server.js"]`),
        correct:
          'Only stages that the final stage depends on are built; run a build with `--target test` first',
        wrong: [
          'A failing `RUN` fails the build only in the final stage; move `npm test` into `runtime`',
          'The test step ran from the cache without output; add `--progress=plain` to see it fail',
          'Stages are built in the background; add `--pull` so that the build waits for them',
        ],
        why: 'The builder works out which stages the target needs. `runtime` copies from `deps` and never refers to `test`, so the test stage is not built at all and cannot fail anything. Building the `test` stage explicitly in the pipeline, before the final image, makes a failing test stop the release. A failing `RUN` fails the build in any stage that is built, and neither output mode nor `--pull` changes which stages are needed.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-build-optimization-multi-stage-select',
    3,
    'Only the last stage becomes the image, and it contains its base plus what it copied or ran itself.',
    [
      {
        key: 'java',
        question:
          'Which statements about the image produced by `docker build -t ledger:3.9 .` from the Dockerfile below are correct?',
        code: plain(`FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /work
ENV MAVEN_OPTS=-Xmx1g
COPY pom.xml .
COPY src ./src
RUN mvn -q package

FROM eclipse-temurin:21-jre
COPY --from=build /work/target/ledger.jar /opt/ledger.jar
ENTRYPOINT ["java", "-jar", "/opt/ledger.jar"]`),
        right: [
          'It contains the Java runtime base image and the packaged jar file',
          'It contains neither Maven nor the files under `src`',
        ],
        wrong: [
          'It has `MAVEN_OPTS` set, because `ENV` values carry over to later stages',
          'Its `docker history` lists the `RUN mvn -q package` step as a layer',
          'It can be built only after the `build` stage was pushed to a registry',
        ],
        why: 'The final stage starts from the runtime image named in its own `FROM` and receives one file through `COPY --from`. Build tools, sources, environment variables and layers of the `build` stage stay behind, because a stage shares nothing with another stage unless it copies it or is based on it. Stages are built locally in one build; no push is involved.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-build-optimization-base-image',
    3,
    'A smaller base ships fewer programs and libraries. Which of the things that were left out does this application or this team still need?',
    [
      {
        key: 'slim',
        difficulty: 2,
        question:
          'A service written in pure Python needs no compiler and no extra system packages at run time. The team wants a smaller image than today and wants to stay on a Debian-based image. Which base fits, given the variants below?',
        code: plain(`python:3.13         Debian with compilers and many common development packages
python:3.13-slim    Debian with only the packages needed to run Python
python:3.13-alpine  Alpine Linux with Python, built against the musl C library`),
        correct: '`python:3.13-slim`',
        wrong: ['`python:3.13`', '`python:3.13-alpine`', '`scratch`'],
        why: 'The slim variant keeps the same Debian base and C library and leaves out compilers and development packages that this service does not use, so the image is smaller with little risk. The full variant is the largest, the Alpine variant changes the distribution and the C library, and `scratch` is empty: it has no Python interpreter at all.',
      },
      {
        key: 'musl',
        difficulty: 4,
        question:
          'To shrink an image, a developer changes the final stage from `debian:12-slim` to `alpine:3.21`. The binary is dynamically linked against the GNU C library (glibc). The container now fails at start with a "not found" error for `/usr/local/bin/geo`, although the file is in the image. Why?',
        code: plain(`FROM golang:1.24 AS build
WORKDIR /src
COPY . .
RUN go build -o /out/geo ./cmd/geo

FROM alpine:3.21
COPY --from=build /out/geo /usr/local/bin/geo
ENTRYPOINT ["/usr/local/bin/geo"]`),
        correct:
          'Alpine ships the musl C library, so the glibc loader the binary asks for is absent',
        wrong: [
          'Alpine has no shell, so an exec-form `ENTRYPOINT` cannot start a program',
          '`COPY --from` drops the execute permission when the base images differ',
          'Alpine stores programs under `/bin` only, so the path is not searched',
        ],
        why: 'A dynamically linked program needs the C library and loader it was built against. The build stage is Debian-based and uses glibc; Alpine uses musl, so the loader named inside the binary does not exist and the kernel reports the program as not found. Building a static binary, building on Alpine, or keeping a glibc base fixes it. Alpine has a shell, permissions survive the copy, and an absolute path needs no search.',
      },
      {
        key: 'distroless',
        question:
          'After moving the final stage to a distroless base image, the application runs, but the command below fails because the executable `sh` is not found. What explains it?',
        code: plain(`$ docker exec -it ledger-api sh`),
        correct: 'A distroless image leaves out shells and package managers on purpose',
        wrong: [
          'A distroless image forbids `docker exec` unless the container is privileged',
          'A distroless image names its shell `bash`, so `sh` has to be installed first',
          'A distroless image removes its shell when the container has started',
        ],
        why: 'Distroless images contain the application and its runtime dependencies and omit shells, package managers and general utilities. That reduces size and what an attacker could use, at the price of harder debugging: there is nothing to exec into. Debugging then uses separate tooling or a debug variant of the image. `docker exec` itself works; it just has no shell to start.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-build-optimization-base-image-select',
    4,
    'A digest names content. What does the build gain from that, and what does it stop receiving?',
    [
      {
        key: 'digest-pin',
        question:
          'A Dockerfile starts with the line below, where the digest is the one the team tested. Which statements are correct?',
        code: plain(`# python:3.13-slim as of the last review
FROM python@sha256:5c1e7a...`),
        right: [
          'Every build uses exactly the same base image until the digest is edited',
          'Fixes published later under `3.13-slim` are not picked up until the digest is edited',
        ],
        wrong: [
          'The digest follows the tag, so the newest `3.13-slim` is used on each build',
          'The build fails as soon as a newer `3.13-slim` image is published',
          'The digest makes the base image smaller, since unused layers are left out',
        ],
        why: 'A digest identifies one exact image, so builds are repeatable no matter what happens to the tag. The price is that security fixes released under the tag do not arrive on their own: someone, or an update tool, has to change the digest. A digest never follows a tag, an old digest keeps working when newer images appear, and pinning has no effect on size.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-build-optimization-cache-mount-select',
    3,
    'A cache mount is a directory of the builder that is attached to one step. Ask where it lives and when the step itself runs.',
    [
      {
        key: 'pip',
        question:
          'A Dockerfile contains the step below. Which statements about the cache mount are correct?',
        code: plain(`RUN --mount=type=cache,target=/root/.cache/pip \\
    pip install -r requirements.txt`),
        right: [
          'When the step runs again, packages downloaded by earlier builds can be reused',
          'The contents of `/root/.cache/pip` are not stored in the image layer',
        ],
        wrong: [
          'The step is skipped while the directory exists, even if `requirements.txt` changed',
          'The directory is pushed to the registry together with the image',
          'The directory is mounted into containers that are started from the image',
        ],
        why: 'A cache mount is a directory kept by the builder and attached to this one step. It survives between builds, so a rerun of the step finds earlier downloads, and it is not part of the layer the step produces. Whether the step runs is still decided by the normal cache rules, and the directory exists only during the build: it is neither pushed nor present in containers.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-build-optimization-cache-mount',
    4,
    'What does the layer of this step contain when it is finished, and what would the proposed addition do to the next build?',
    [
      {
        key: 'needless-cleanup',
        question:
          'A reviewer asks for `&& npm cache clean --force` at the end of the step below, to keep the download cache out of the image. What is the right response?',
        code: plain(`RUN --mount=type=cache,target=/root/.npm \\
    npm ci --omit=dev`),
        correct:
          'Decline: the mounted directory is never part of the layer, and emptying it slows the next build',
        wrong: [
          'Accept: a cache mount is written to the layer unless the step deletes it',
          'Accept: the directory is kept out of the image but would be pushed without the cleanup',
          'Decline: the directory is read-only during the step, so the cleanup would fail',
        ],
        why: 'Files written to a cache mount land in the builder cache, not in the layer of the step, so there is nothing to clean for the sake of image size. Deleting the contents throws away exactly what the mount is for: the next run of the step would download everything again. A cache mount is writable by default, and nothing in it is ever pushed with the image.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-build-optimization-secrets',
    3,
    'Follow the secret: which layer or which piece of image metadata has seen its value by the end of the build?',
    [
      {
        key: 'build-arg-token',
        difficulty: 2,
        question:
          'The image built from the excerpt below is pushed to a registry that the whole company can pull from. The build passed the token with `--build-arg NPM_TOKEN=...`. Who can obtain the token?',
        code: plain(`ARG NPM_TOKEN
RUN echo "//npm.harborline.example/:_authToken=\${NPM_TOKEN}" > .npmrc \\
    && npm ci \\
    && rm .npmrc`),
        correct:
          'Anyone who can pull the image, since build arguments show up in the image history',
        wrong: [
          'Nobody, since the `.npmrc` file is deleted within the same `RUN` step',
          'Nobody, since an `ARG` value is discarded when the build has finished',
          'Only people who can start a container, since it is in the environment',
        ],
        why: 'Deleting `.npmrc` in the same step keeps the file out of the layer, but the value of a build argument is recorded with the steps that used it and can be read with `docker history`. An `ARG` is not in the environment of containers, yet it is not secret either. Build-time secrets belong in a secret mount, which leaves no trace in the image.',
      },
      {
        key: 'copied-key',
        question:
          'A reviewer is told that the private key is safe in the image built from the excerpt below, because the last step removes it. Is that correct?',
        code: plain(`COPY id_ed25519 /root/.ssh/id_ed25519
RUN git clone git@git.harborline.example:platform/shared.git /src/shared
RUN rm /root/.ssh/id_ed25519`),
        correct:
          'No: the key is stored in the layer of the `COPY` step and can be extracted from it',
        wrong: [
          'Yes: a file deleted by a later step is removed from every earlier layer',
          'Yes: files under `/root` are left out of images when they are pushed',
          'No: the key is kept in the build cache, though not in the pushed image',
        ],
        why: 'Every layer of an image is shipped. The `COPY` step created a layer that contains the key, and the later `rm` only marks the file as deleted in a newer layer. Anyone with the image can unpack the earlier layer and read the key. The fix is an SSH or secret mount, which gives one step access without writing anything to a layer, and the exposed key must be replaced.',
      },
      {
        key: 'secret-mount',
        difficulty: 4,
        question:
          'A single-stage Dockerfile needs a registry token while `npm ci` runs. The token must not be recoverable from any layer or from the history of the image. Which approach meets that?',
        code: plain(`FROM node:22-slim
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
CMD ["node", "server.js"]`),
        correct:
          'Use `RUN --mount=type=secret,id=npm_token` and build with `--secret id=npm_token,src=.npm-token`',
        wrong: [
          'Use `ENV NPM_TOKEN` before the step and a line `ENV NPM_TOKEN=` after the step',
          'Use `COPY .npm-token .` before the step and `RUN rm .npm-token` after the step',
          'Use `ARG NPM_TOKEN` directly above the step and build with `--build-arg NPM_TOKEN`',
        ],
        why: 'A secret mount makes the file available to one `RUN` step, by default under `/run/secrets/<id>`, and nothing of it is written to a layer or to the image configuration. An `ENV` value stays readable in the layer that set it even when a later line overwrites it, a copied file stays in its layer after deletion, and a build argument is visible in the image history.',
      },
      {
        key: 'rotated-secret',
        difficulty: 5,
        question:
          'The token for a private package index was rotated. The pipeline passes the new token with `--secret`, and the log shows the step below as `CACHED`. Neither the Dockerfile nor `requirements.txt` changed. A colleague suspects that the old token is baked into the reused layer. What is the correct assessment?',
        code: plain(`=> CACHED [4/6] RUN --mount=type=secret,id=index_token \\
       pip install --index-url "https://ci:$(cat /run/secrets/index_token)@pypi.harborline.example/simple" \\
       -r requirements.txt`),
        correct:
          'Expected and safe: a secret value is neither part of the cache check nor stored in the layer',
        wrong: [
          'Expected but unsafe: the layer holds the old token and has to be rebuilt with `--no-cache`',
          'Unexpected: steps with a secret mount are never cached, so the builder is misconfigured',
          'Unexpected: the builder compares secret values, so the new token must not have been passed',
        ],
        why: 'The contents of a build secret take no part in the cache check, so a step whose text and inputs are unchanged is reused when the token changes. Nothing needs rebuilding for safety, because the secret was mounted only while the step ran and was never written to the layer. A step with a secret mount is cached like any other; to force a rerun after rotating, change a build argument that the step uses or build with `--no-cache`.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-build-optimization-secrets-select',
    4,
    'For each fragment, ask whether the value ends up in a layer, in the image configuration or in the history.',
    [
      {
        key: 'recoverable',
        question:
          'Five ways of handling a credential during a build are shown below. From which of them can the credential be recovered by someone who pulls the image?',
        code: plain(`# A
ARG DB_PASSWORD
RUN ./migrate.sh --password "\${DB_PASSWORD}"

# B
ENV API_KEY=k-live-51f0c2

# C
COPY service-account.json /tmp/sa.json
RUN ./fetch-models.sh /tmp/sa.json && rm /tmp/sa.json

# D
RUN --mount=type=secret,id=api_key ./fetch-models.sh

# E  (the file .env is listed in .dockerignore)
COPY . .`),
        right: ['Fragment A', 'Fragment B', 'Fragment C'],
        wrong: ['Fragment D', 'Fragment E'],
        why: 'A build argument is visible in the image history, an `ENV` value is stored in the image configuration, and a copied file remains in the layer of its `COPY` step even though a later step deletes it. A secret mount exists only while its step runs and leaves nothing in the image, and a file excluded by `.dockerignore` never reaches the builder, so `COPY . .` cannot include it.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-build-optimization-size-inspect',
    1,
    'One command lists images, the other lists the layers of one image. Read the sizes row by row.',
    [
      {
        key: 'image-ls',
        question: 'A developer compares two builds with the command below. What does it show?',
        code: plain(`docker image ls menu-api`),
        correct: 'The local images of the repository `menu-api`, with tags, IDs and sizes',
        wrong: [
          'The layers of the newest `menu-api` image, with the step that made each',
          'The tags of `menu-api` that exist in the registry, with their digests',
          'The running containers that were started from a `menu-api` image',
        ],
        why: '`docker image ls` lists images in the local image store, and a repository name restricts the list to that repository; it is the quick way to compare the sizes of two builds. The layers of one image are shown by `docker history`, the command does not query a registry, and containers are listed by `docker ps`.',
      },
      {
        key: 'history',
        difficulty: 2,
        question:
          'The layers that a Dockerfile added to its base image are listed below (abridged, newest first). Which conclusion does the output support?',
        code: plain(`$ docker history menu-api:1.4
CREATED BY                                   SIZE
CMD ["node" "dist/server.js"]                0B
COPY dist ./dist                             2.1MB
RUN npm ci --omit=dev                        148MB
COPY package.json package-lock.json ./       210kB
WORKDIR /app                                 0B`),
        correct: 'The installed dependencies are most of what this Dockerfile adds to the base',
        wrong: [
          'The `CMD` and `WORKDIR` steps failed, since they produced no data',
          'The compiled application in `dist` is the largest part of the image',
          'The image is 2.1MB in total, since the newest layer replaces the others',
        ],
        why: '`docker history` shows one row per step with the size of the layer it produced. The `npm ci` layer is by far the largest, so trimming dependencies is where size can be won. Steps that only change configuration, such as `CMD`, add no data, and the size of an image is the sum of its layers, not the size of the newest one.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-build-optimization-optimize-select',
    4,
    'Take the two goals one at a time: what is rebuilt after a source edit, and what is shipped that the running program never uses?',
    [
      {
        key: 'go-service',
        question:
          'The project below has no `.dockerignore` file; its directory also holds `.git` and 400 MB of `testdata`. The team wants faster rebuilds after source edits and a much smaller image. Which changes contribute to that?',
        code: plain(`FROM golang:1.24
WORKDIR /src
COPY . .
RUN go mod download
RUN go build -o /usr/local/bin/geo ./cmd/geo
ENTRYPOINT ["geo"]`),
        right: [
          'Copy `go.mod` and `go.sum` and run `go mod download` before copying the rest',
          'Add a final stage on a minimal base image that copies only the binary',
          'List `.git` and `testdata` in a `.dockerignore` file',
        ],
        wrong: [
          'Merge the two `RUN` steps so that the download is cached with the build',
          'Write `ENTRYPOINT` in shell form so that the image has one layer less',
          'Use `ADD . .` in place of `COPY . .` so that the context is compressed',
        ],
        why: 'Copying only the module files before the download lets that layer survive source edits. A final stage without the Go toolchain and sources shrinks the image to the binary and its base. Ignoring `.git` and `testdata` makes the context smaller and stops unrelated changes from invalidating `COPY . .`. Merging the steps ties the download to every edit, the form of `ENTRYPOINT` adds no layer either way, and `ADD` does not compress anything.',
      },
    ],
  ),
];

// REGISTRIES

const registries: readonly QuestionSource[] = [
  ...scenarioFamily(
    'dkr-registries-reference',
    1,
    'Read the reference from the left: is there a host, is there a namespace, and what is assumed for each part that is missing?',
    [
      {
        key: 'registry-part',
        question: 'Which part of the image reference below names the registry that is contacted?',
        code: plain(`${REGISTRY}/payments/ledger-api:3.8.1`),
        correct: `The first part, \`${REGISTRY}\``,
        wrong: [
          'The middle part, `payments`',
          'The part before the colon, `ledger-api`',
          'The last part, `3.8.1`',
        ],
        why: 'A full reference reads registry host, then namespace, then repository, then a tag after the colon. The host is where Docker sends the request; `payments` is the namespace that groups repositories of a team, `ledger-api` is the repository, and `3.8.1` is the tag that selects one image in it.',
      },
      {
        key: 'defaults',
        difficulty: 2,
        question: 'Which image does the command below ask for, written out in full?',
        code: plain(`docker pull nginx`),
        correct: '`docker.io/library/nginx:latest`',
        wrong: [
          '`docker.io/nginx/nginx:stable`',
          '`localhost/library/nginx:latest`',
          '`docker.io/library/nginx`, in its highest version',
        ],
        why: 'Each missing part of a reference has a default: the registry is Docker Hub (`docker.io`), the namespace is `library`, which holds the Docker Official Images, and the tag is `latest`. The tag `latest` is an ordinary tag that the publisher chooses to push; it is not computed from version numbers, and no local registry is assumed.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-registries-reference-select',
    3,
    'A colon can come before a port or before a tag. Which side of the last slash is it on?',
    [
      {
        key: 'port',
        question: 'Which statements about the image reference below are correct?',
        code: plain(`${REGISTRY}:8443/payments/ledger-api`),
        right: [
          'The number 8443 is the port of the registry and not a tag',
          'The tag `latest` is assumed, because no tag is written',
        ],
        wrong: [
          'The repository is `payments`, and `ledger-api` is its tag',
          'Docker Hub is asked first, and the named registry only after that',
          'The image is selected by digest, because no tag is written',
        ],
        why: 'A colon inside the first part of a reference belongs to the registry host and gives its port; a tag follows the repository name at the end. With no tag, `latest` is assumed. The repository is `payments/ledger-api` on that registry, the default registry is used only when no host is written, and a digest is used only when the reference contains `@sha256:`.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-registries-tag-command',
    2,
    'A local image can have several names. Which names exist on this machine at the moment of the push?',
    [
      {
        key: 'alias',
        question:
          'After the command below, `docker image ls` shows two entries with the same image ID. What did the command do?',
        code: plain(`docker tag menu-api:1.4 ${REGISTRY}/kitchen/menu-api:1.4`),
        correct: 'It gave the existing local image a second name; nothing was copied or uploaded',
        wrong: [
          'It uploaded the image to the registry that is named in the second reference',
          'It created a full copy of the image, which doubles the disk space in use',
          'It renamed the image, so the old name can no longer be used locally',
        ],
        why: '`docker tag` adds a name that refers to the same image, which is why both entries share one ID and no extra space is used. The old name stays valid. Nothing is sent anywhere: the new name only says where the image would go on `docker push`.',
      },
      {
        key: 'push-unknown-name',
        difficulty: 3,
        question:
          'The second command below fails with a message that no local image has that name. The developer is logged in to the registry. What is missing?',
        code: plain(`$ docker build -t menu-api:1.5 .
$ docker push ${REGISTRY}/kitchen/menu-api:1.5`),
        correct:
          'The local image was never given the full registry name, with `docker tag` or `-t`',
        wrong: [
          'The repository has to be pulled once before the first push to it can work',
          'The image has to be saved to a file before it can be sent to a registry',
          'The tag `1.5` has to be pushed as `latest` first to create the repository',
        ],
        why: '`docker push` sends the local image that carries exactly the given name; the name also decides the registry and repository. The build produced only `menu-api:1.5`. Adding the full name with `docker tag`, or building with `-t` and the full name, creates the reference that the push looks for. No pull, export or `latest` tag is needed.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-registries-login',
    2,
    'Credentials are stored per registry host. Which host did the login address, and where did the password travel on the way?',
    [
      {
        key: 'default-server',
        question:
          'A developer runs the commands below. The login succeeds, but the push to the private company registry is rejected as unauthenticated. Why?',
        code: plain(`$ docker login
$ docker push ${REGISTRY}/kitchen/menu-api:1.5`),
        correct:
          'Without a server argument the login went to Docker Hub, not to the company registry',
        wrong: [
          'A login is valid for pulls only, and pushes need a second login with `--push`',
          'The login expired, because credentials are discarded after a single command',
          'The image must be tagged `latest` before a private registry accepts a push',
        ],
        why: '`docker login` takes the registry host as its argument and authenticates to Docker Hub when none is given. Credentials are kept per registry, so the company registry has seen none. `docker login registry.harborline.example` fixes it. One login covers pulls and pushes as far as the account is permitted, and it stays stored until `docker logout`.',
      },
      {
        key: 'password-stdin',
        difficulty: 3,
        question:
          'A reviewer objects to the line below in a pipeline script, where `REGISTRY_TOKEN` is a secret variable of the pipeline. Which replacement addresses the objection?',
        code: plain(`docker login -u ci-bot -p "$REGISTRY_TOKEN" ${REGISTRY}`),
        correct: 'Pipe the token to `docker login` and use `--password-stdin` in place of `-p`',
        wrong: [
          'Embed the token in the image reference, in front of the registry host name',
          'Pass the token to each build with `--build-arg` in place of logging in',
          'Store the token in the Dockerfile with `ENV` so that the builder can log in',
        ],
        why: 'A password given with `-p` is part of the command line, where it can end up in shell history and logs. `--password-stdin` reads it from standard input, so it never appears as an argument. Image references carry no credentials, and a token passed as a build argument or `ENV` would be stored in the image, which is far worse.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-registries-login-select',
    4,
    'After a successful login, something must remember the credential for the next command. Where, and in what form?',
    [
      {
        key: 'stored-credentials',
        question:
          'On a Linux build server with no credential store configured, a script runs the command below. Which statements about the result are correct?',
        code: plain(`echo "$REGISTRY_TOKEN" | docker login -u ci-bot --password-stdin ${REGISTRY}`),
        right: [
          'The credential is saved in `config.json` under `.docker` in the home directory, base64-encoded',
          'Running `docker logout` with the registry host removes the saved credential again',
        ],
        wrong: [
          'The credential is kept in memory only and is gone when the script ends',
          'The credential is encrypted with a key that is unique to the build server',
          'The credential is now used for every registry that the server pulls from',
        ],
        why: 'Without a credential store, Docker writes the credential to `~/.docker/config.json`. Base64 is an encoding, not encryption: anyone who can read the file has the token. A credential store or helper keeps it in the keychain of the operating system instead, and `docker logout` removes the entry. Credentials are saved per registry host and are sent only to that host.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-registries-tags-digests',
    3,
    'A tag is a label that someone can move. A digest is calculated from the content. Which of the two does this reference rely on, and when is it resolved?',
    [
      {
        key: 'moved-tag',
        difficulty: 2,
        question:
          'The history of one repository is shown below. On Friday a new server runs `docker pull` for the tag `3.8`. Which image does it receive?',
        code: plain(`Monday    push ledger-api:3.8   digest sha256:a1f4...
Thursday  push ledger-api:3.8   digest sha256:b27c...`),
        correct: 'The image pushed on Thursday, because the tag now points to it',
        wrong: [
          'The image pushed on Monday, because a tag keeps its first image',
          'Both images, because one tag can hold several versions',
          'Neither, because a tag that was pushed twice becomes invalid',
        ],
        why: 'A tag is a pointer inside a repository, and by default a push under an existing tag moves it to the new image. Whoever pulls the tag afterwards gets the Thursday image. The Monday image may still be stored, but only its digest refers to it now. This is what "tags are mutable" means in practice.',
      },
      {
        key: 'digest-pin',
        question:
          'Tag `3.8` of a repository was pushed on Monday with digest `sha256:a1f4...` and pushed again on Thursday with different content. A deployment written on Tuesday uses the reference below. Which image does a server that pulls on Friday run?',
        code: plain(`${REGISTRY}/payments/ledger-api@sha256:a1f4...`),
        correct: 'The Monday image, because a digest always names the same content',
        wrong: [
          'The Thursday image, because the digest follows the tag it was read from',
          'The Thursday image, because a pull always fetches the newest content',
          'No image, because the digest became invalid when the tag was moved',
        ],
        why: 'A digest is a hash of the image content, so a reference by digest names exactly one image for as long as it is stored, whatever happens to tags. Moving `3.8` gave the tag a new target and left the old image and its digest untouched. That is the reason to pin a digest where the exact image matters.',
      },
      {
        key: 'latest-not-newest',
        difficulty: 4,
        question:
          'A maintainer publishes a project with the commands below, in this order over several weeks. Afterwards a user runs `docker pull ' +
          `${REGISTRY}/tools/tidewatch` +
          '`. Which version does the user get?',
        code: plain(`docker push ${REGISTRY}/tools/tidewatch:1.9.0
docker push ${REGISTRY}/tools/tidewatch:latest    # same image as 1.9.0
docker push ${REGISTRY}/tools/tidewatch:2.0.0
docker push ${REGISTRY}/tools/tidewatch:1.9.4`),
        correct: 'Version 1.9.0, the image that was last pushed under the tag `latest`',
        wrong: [
          'Version 2.0.0, the highest version number in the repository',
          'Version 1.9.4, the image that was pushed most recently',
          'No version, since a pull without a tag lists the tags to choose from',
        ],
        why: 'A pull without a tag asks for the tag `latest`, and `latest` is only a name: it points to whatever was last pushed under it. Pushing `2.0.0` and `1.9.4` did not touch it, so it still names the 1.9.0 image. A registry does not compare version numbers or push dates. Publishers have to move `latest` themselves, and consumers should not assume that they did.',
      },
      {
        key: 'local-copy',
        difficulty: 4,
        question:
          'Two servers ran the command below, server A in March and server B in June after several releases. Both containers are still running, and they behave differently. What explains it, and what prevents it?',
        code: plain(`docker run -d ${REGISTRY}/kitchen/menu-api:latest`),
        correct:
          'Each server resolved the tag when it first pulled; deploy a unique version tag or a digest',
        wrong: [
          'Server A updates itself on the next restart of the container; restart both containers',
          'The registry serves `latest` by region; push the image to one region only',
          'A container follows its tag while it runs; server A has a paused update to resume',
        ],
        why: 'A tag is resolved at the moment an image is pulled, and `docker run` pulls only when the image is missing locally. Server A got the March image, server B the June one, and neither is ever updated behind its back: a restart reuses the local image. Deploying a reference that names one build, a unique version tag or a digest, makes every server run the same thing.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-registries-tags-select',
    3,
    'Which of the two identifiers is chosen by a person, and which is calculated from the image?',
    [
      {
        key: 'pull-output',
        question:
          'A pull ends with the lines below (abridged). Which statements about the tag and the digest are correct?',
        code: plain(`$ docker pull ${REGISTRY}/tools/geo-index:2.4
...
Digest: sha256:7d09e3...
Status: Downloaded newer image for ${REGISTRY}/tools/geo-index:2.4`),
        right: [
          'Pulling the repository with `@sha256:7d09e3...` always yields this same image',
          'The tag `2.4` can be pushed again later and then name a different image',
        ],
        wrong: [
          'The digest is different on every machine that pulls the image',
          'The digest in the registry changes when the tag is removed locally',
          'Two images with different content share one digest if they share a tag',
        ],
        why: 'The digest is calculated from the content of the image, so it is the same everywhere and identifies exactly one image. A tag is a movable name: a later push can point `2.4` at other content, which then has another digest. Local operations do not change what the registry stores, and two different contents can never have the same digest.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-registries-latest-select',
    2,
    'Fill in the part of the reference that is not written, then ask who controls what that name points to.',
    [
      {
        key: 'no-tag',
        question: 'A runbook contains the command below. Which statements are correct?',
        code: plain(`docker run -d ${REGISTRY}/kitchen/menu-api`),
        right: [
          'The reference resolves to the tag `latest` of the repository',
          'A later push to that tag changes what a new host receives from this command',
        ],
        wrong: [
          'The reference resolves to the highest version number in the repository',
          'Docker refuses to start a container from a reference without a tag',
          'The registry rejects a push to `latest` once the tag exists',
        ],
        why: 'A reference without a tag means `latest`, an ordinary tag that the publisher moves or forgets to move. The same command can therefore start different software on different days, which makes rollbacks and debugging hard. Registries accept repeated pushes to a tag unless tag immutability is configured, and nothing sorts tags by version number.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-registries-semver',
    3,
    'Each tag promises a different amount of movement. Match the promise to how much change the consumer accepts.',
    [
      {
        key: 'floating-tags',
        question:
          'A project publishes each release under several tags, as listed below. A team wants patch releases to arrive when it rebuilds, and wants no new minor version without a decision. Which tag should its `FROM` line use?',
        code: plain(`Release 4.2.7 is pushed as:  4.2.7   4.2   4   latest
Earlier releases:           4.2.6   4.1.9   3.12.2`),
        correct: 'The tag `4.2`, which moves with each patch release of that minor line',
        wrong: [
          'The tag `4`, which moves only when a patch release is published',
          'The tag `4.2.7`, which the project moves to each newer patch release',
          'The tag `latest`, which stays inside the current minor line',
        ],
        why: 'With semantic version tags, the full version `4.2.7` is meant to stay on one release, `4.2` follows the newest patch of that minor line, `4` follows the newest minor and patch of major version 4, and `latest` follows whatever the project considers current. The team wants patches and nothing more, which is the promise of `4.2`. These are conventions of the publisher, which is why a digest is used where certainty is required.',
      },
      {
        key: 'reviewed-image',
        difficulty: 5,
        question:
          'A payment service may only run the exact image that passed a security review. The registry is shared: other teams can push to the repository, and tag immutability cannot be turned on. Rollbacks must return to exactly the previously reviewed image. Which reference should the deployment configuration contain?',
        code: plain(`Reviewed build:  ledger-api 3.8.1
                 digest sha256:a1f4...
Tags that currently point to it:  3.8.1   3.8   latest`),
        correct:
          'The repository with `@sha256:a1f4...`, with the version noted beside it for readers',
        wrong: [
          'The repository with the tag `3.8.1`, since a full version tag cannot be moved',
          'The repository with the tag `3.8`, since it receives reviewed patches on its own',
          'The repository with the tag `latest`, combined with a fresh pull on every start',
        ],
        why: 'Only a digest guarantees the content: any tag, the full version included, can be pushed again by someone with access when immutability is off, and floating tags move by design. A digest reference pulls the reviewed image or nothing, and a rollback to the previous digest restores exactly the earlier image. The version number is kept as a comment or label, because a digest tells a human reader nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-registries-push-pull',
    1,
    'An image travels as a manifest plus layers. What does the other side already have?',
    [
      {
        key: 'push',
        question: 'A release script ends with the command below. What does the command do?',
        code: plain(`docker push ${REGISTRY}/kitchen/menu-api:1.5`),
        correct: 'It uploads the local image with that name to the registry named in the reference',
        wrong: [
          'It builds the image from the Dockerfile in the current directory and stores it',
          'It downloads the image with that name from the registry to the local machine',
          'It starts a container from the image on the server named in the reference',
        ],
        why: '`docker push` sends a local image to a registry: the host, repository and tag all come from the image name. Building is `docker build`, downloading is `docker pull`, and a registry only stores and serves images; it does not run containers.',
      },
      {
        key: 'existing-layers',
        difficulty: 2,
        question:
          'A push of a new version reports that four of the six layers of the image already exist in the registry and uploads only two. Version 1.5 was pushed last week. Why were four layers not uploaded?',
        code: plain(`docker push ${REGISTRY}/kitchen/menu-api:1.6`),
        correct:
          'They are identical to layers the registry already stores, such as the base image layers',
        wrong: [
          'They are larger than the upload limit, so the registry fetches them itself',
          'They belong to the build cache, which is not part of a pushed image',
          'They failed to upload, and the push needs to be repeated to complete them',
        ],
        why: 'Layers are identified by the digest of their content. The registry already holds the layers that version 1.6 shares with 1.5, typically the base image and the dependency layers, so only the changed layers travel. The same happens on pull. This is one more reason to keep rarely changing content in the lower layers of an image.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-registries-multi-platform',
    3,
    'A program is compiled for one CPU architecture. How many architectures does this tag contain, and how were they produced?',
    [
      {
        key: 'wrong-architecture',
        difficulty: 2,
        question:
          'A developer builds and pushes an image on a laptop with an ARM processor, using the commands below. On a server with an x86-64 processor and no emulation, the container exits at once with an error saying that the program has the wrong executable format. Why?',
        code: plain(`$ docker build -t ${REGISTRY}/tools/geo-index:2.5 .
$ docker push ${REGISTRY}/tools/geo-index:2.5`),
        correct:
          'The image holds programs compiled for `linux/arm64` only, which the server cannot execute',
        wrong: [
          'The image lost its entry point during the push, so the server starts nothing',
          'The image was built by a newer Docker version than the one on the server',
          'The image must be pulled with `--platform linux/arm64` before the server can run it',
        ],
        why: 'A plain build produces an image for the platform of the build machine, here `linux/arm64`. The binaries inside contain ARM machine code, which an x86-64 processor cannot run without emulation. The image is intact and no Docker version is at fault. Asking for the ARM platform explicitly would fetch the same unusable variant; the image has to be built for `linux/amd64` too.',
      },
      {
        key: 'buildx',
        question:
          'A team wants the single tag `2.5` to work on x86-64 servers and on ARM servers. Which command publishes it that way?',
        code: plain(`# Target platforms: linux/amd64 and linux/arm64
# Target reference: ${REGISTRY}/tools/geo-index:2.5`),
        correct:
          'One `docker buildx build` with `--platform linux/amd64,linux/arm64`, the tag and `--push`',
        wrong: [
          'Two `docker build` runs with one `--platform` each and the same tag, with a push after each',
          'One `docker build` on an ARM machine, followed by `docker push --all-tags` from an x86-64 machine',
          'One `docker build` with the tag, followed by `docker tag` to add the name `2.5-amd64-arm64`',
        ],
        why: 'A multi-platform build produces one image per platform and a manifest list that ties them together under one tag; `--push` sends all of it to the registry. Two separate pushes of single-platform images under the same tag leave only the second one, because the tag is moved. `--all-tags` pushes more tags, not more platforms, and a tag name does not change what an image contains.',
      },
      {
        key: 'emulated-compile',
        difficulty: 5,
        question:
          'An x86-64 build server produces `linux/amd64` and `linux/arm64` variants of a Go service with the Dockerfile below. The `go build` step for arm64 runs under emulation and takes twenty minutes, even with warm caches. Both variants must stay native for their platform. Which change shortens the build most?',
        code: plain(`FROM golang:1.24 AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN go build -o /out/geo ./cmd/geo

FROM gcr.io/distroless/static-debian12
COPY --from=build /out/geo /geo
ENTRYPOINT ["/geo"]`),
        correct:
          'Run the build stage on `$BUILDPLATFORM` and cross-compile with `TARGETOS` and `TARGETARCH`',
        wrong: [
          'Add cache mounts for the Go caches so that the emulated compiler has less to compile',
          'Build for `linux/amd64` only and let ARM hosts run that variant under emulation',
          'Build each platform in its own `docker build` run and push both under the same tag',
        ],
        why: 'Emulation is slow because every instruction of the compiler is translated. With `FROM --platform=$BUILDPLATFORM` the build stage runs natively on the build machine, and the Go compiler is told to produce code for the target through the automatic arguments `TARGETOS` and `TARGETARCH`. The final stage still gets a native binary for each platform. Cache mounts help reruns but the compiler stays emulated, an amd64-only image is not native on ARM, and two pushes to one tag overwrite each other.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-registries-multi-platform-select',
    4,
    'The tag points at a list, and each entry of the list is an image of its own. What does a client do with that list?',
    [
      {
        key: 'manifest-list',
        question:
          'The command below describes a tag in a registry (output abridged). Which statements are correct?',
        code: plain(`$ docker buildx imagetools inspect ${REGISTRY}/tools/geo-index:2.5
Name:      ${REGISTRY}/tools/geo-index:2.5
MediaType: application/vnd.oci.image.index.v1+json
Digest:    sha256:6e05...

Manifests:
  Name:      ${REGISTRY}/tools/geo-index:2.5@sha256:94a0...
  Platform:  linux/amd64

  Name:      ${REGISTRY}/tools/geo-index:2.5@sha256:c3d1...
  Platform:  linux/arm64`),
        right: [
          'The tag points to an index that lists one image per platform',
          'A pull on an ARM server downloads only the `linux/arm64` image',
        ],
        wrong: [
          'A pull downloads both images unless `--platform` is passed',
          'The digest `sha256:6e05...` names the `linux/amd64` image',
          'The `linux/amd64` image runs natively on ARM servers as well',
        ],
        why: 'A multi-platform tag points to a manifest list, also called an image index, whose entries each name the image for one platform by digest. On pull, the client picks the entry that matches its own platform and downloads only that image. The digest at the top identifies the index itself; each platform image has its own. Machine code for one architecture does not run natively on another.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-registries-scanning',
    4,
    'A scan compares the packages in an image with a list of known vulnerabilities. Which of the two changed, and what does a rebuild actually refresh?',
    [
      {
        key: 'rebuild-to-fix',
        difficulty: 3,
        question:
          'A scan of a deployed image reports critical vulnerabilities in a system library that comes from the base image, and says a fixed version is available in a newer base image. How does the team get the fix into production?',
        code: plain(`docker scout cves ${REGISTRY}/payments/ledger-api:3.8.1`),
        correct:
          'Rebuild the image on the updated base image, push it, and redeploy the containers',
        wrong: [
          'Run the package upgrade inside each running container with `docker exec`',
          'Restart the containers, so that they fetch the patched library when they start',
          'Push the same image under a new tag, so that the next scan starts clean',
        ],
        why: 'An image is a snapshot: its packages are fixed at build time and do not update themselves. The fix arrives by building again on a base image that contains the patched library and replacing the containers. Upgrading inside a container changes only its writable layer and is lost when it is recreated, a restart reuses the same image, and a new tag on the same content has the same findings.',
      },
      {
        key: 'new-findings',
        question:
          'An image was scanned in March with no critical findings. In June a scan of the same image, with the same digest, reports a critical vulnerability. What is the explanation?',
        code: plain(`March  docker scout cves ${REGISTRY}/tools/geo-index@sha256:94a0...   critical: 0
June   docker scout cves ${REGISTRY}/tools/geo-index@sha256:94a0...   critical: 1`),
        correct: 'A vulnerability in a package of the image was published after March',
        wrong: [
          'A package inside the image updated itself to a vulnerable version',
          'A change to the image was pushed under the same digest by someone',
          'A scan result expires, and the tool reports any expired image as critical',
        ],
        why: 'The digest proves that the content is unchanged. What changed is knowledge: vulnerabilities are discovered and published continuously, and a scan matches the packages in the image against the advisory data of that day. This is why stored and deployed images are scanned again regularly and rebuilt when fixes exist. Packages in an image never update themselves, and different content cannot have the same digest.',
      },
      {
        key: 'pipeline-gate',
        question:
          'A pipeline contains the step below after the image build. What does the step do when the image has a vulnerability of high severity?',
        code: plain(`docker scout cves --exit-code --only-severity critical,high \\
    ${REGISTRY}/payments/ledger-api:3.9.0`),
        correct: 'It ends with a non-zero exit code, so the pipeline step fails',
        wrong: [
          'It prints the finding and ends with exit code 0, like any report',
          'It deletes the image from the registry, so nobody can deploy it',
          'It patches the affected package in the image and pushes it again',
        ],
        why: 'A scanner reports; it does not change or remove images. With `--exit-code`, the command returns a non-zero exit code when vulnerabilities are found, and `--only-severity` restricts that to the listed severities. A pipeline treats a non-zero exit code as a failed step, which stops the release. Without `--exit-code` the same findings would only be printed.',
      },
      {
        key: 'stale-base',
        difficulty: 5,
        question:
          'A weekly job on a long-lived build server rebuilds an image with the command below to pick up security fixes. The Dockerfile starts with `FROM python:3.13-slim`. Scans keep reporting a library flaw that was fixed in the base image weeks ago under the same tag. Which change makes the job pick up the fixed base?',
        code: plain(`docker build --no-cache -t ${REGISTRY}/payments/ledger-api:weekly .`),
        correct:
          'Add `--pull`, because `--no-cache` reruns the steps but does not fetch a newer base image',
        wrong: [
          'Add `--no-cache-filter` for the final stage, because `--no-cache` skips the last stage',
          'Pin the `FROM` line to the current digest, because a digest always resolves to the newest image',
          'Remove `--no-cache`, because the layer cache is what downloads newer base images',
        ],
        why: '`--no-cache` makes the builder execute every step again, but the base image named in `FROM` can still be the copy that the server pulled long ago. `--pull` makes the build check the registry for a newer image under the tag, so the two flags together give a full refresh. A digest pin does the opposite of following updates, and the layer cache never downloads base images.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-registries-rebuild-select',
    4,
    'An image does not change after it is built. Which practices produce a new image, and which tell you that one is needed?',
    [
      {
        key: 'keeping-patched',
        question:
          'A team runs long-lived containers from the image below and wants operating system fixes to reach production without waiting for an application release. Which practices achieve that?',
        code: plain(`FROM debian:12-slim
COPY --from=build /out/tidewatch /usr/local/bin/tidewatch
ENTRYPOINT ["tidewatch"]`),
        right: [
          'Rebuild on a schedule with a freshly pulled base image, and redeploy the result',
          'Scan the deployed images regularly, and rebuild when a fixed base is available',
        ],
        wrong: [
          'Restart the containers every week, so that they start from a patched system',
          'Pull `debian:12-slim` on the production hosts every night',
          'Pin the base image to a digest, and leave that digest unchanged',
        ],
        why: 'Fixes reach a running service only through a new image: a scheduled rebuild on the current base, and regular scans that reveal when a rebuild is due. Restarting a container reuses its old image, pulling the base image on a host does not alter the application image that was built from an older base, and a digest that is never updated freezes the base at its old state.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-registries-sbom',
    1,
    'One document lists what is inside an image; another describes how the image was made. Which question is being asked?',
    [
      {
        key: 'sbom-flag',
        question: 'What does the flag `--sbom=true` add in the build below?',
        code: plain(`docker buildx build --sbom=true -t ${REGISTRY}/tools/geo-index:2.6 --push .`),
        correct: 'An attached list of the software packages that the image contains',
        wrong: [
          'A signature that proves which publisher built and pushed the image',
          'A second copy of the image, kept in the registry as a backup',
          'A scan that removes vulnerable packages before the image is pushed',
        ],
        why: 'SBOM stands for software bill of materials: an inventory of the packages and versions in an image. The build creates it as an attestation that is stored with the image in the registry. It is not a signature, it is not a copy, and it changes nothing in the image; it lets tools and people see what is inside.',
      },
      {
        key: 'which-images',
        difficulty: 2,
        question:
          'A flaw is announced in versions of an image-decoding library below 1.3.2. A company has forty images in its registry, each published as shown below. Which record answers "which of our images contain an affected version?" without starting any of them?',
        code: plain(`docker buildx build --sbom=true --provenance=mode=max \\
    -t ${REGISTRY}/<team>/<service>:<version> --push .`),
        correct: 'The SBOM of each image, which lists its packages with their versions',
        wrong: [
          'The provenance of each image, which records how it was built',
          'The digest of each image, which identifies its exact content',
          'The tag of each image, which states the version of the service',
        ],
        why: 'An SBOM is the inventory of an image, so searching the SBOMs for the library and its version finds the affected images directly; vulnerability scanners work from the same inventory. Provenance describes the build (source, parameters, builder), a digest identifies content without describing it, and a tag is the version of the application, not of its dependencies.',
      },
    ],
  ),
  ...selectFamily(
    'dkr-registries-supply-select',
    3,
    'Take each record in turn and finish the sentence: "This tells me ... about the image, and nothing more."',
    [
      {
        key: 'what-each-tells',
        question:
          'An image is published with the command below and is then signed by the team. Which statements about what each record tells a consumer are correct?',
        code: plain(`docker buildx build --sbom=true --provenance=mode=max \\
    -t ${REGISTRY}/payments/ledger-api:3.9.0 --push .`),
        right: [
          'The SBOM lists the packages and versions that are inside the image',
          'The provenance describes how the image was built and from which source',
          'A valid signature shows that the image is the one its publisher signed, unchanged',
        ],
        wrong: [
          'A valid signature shows that the image has no known vulnerabilities',
          'A clean vulnerability scan shows that the image was built from reviewed source',
          'The SBOM prevents the tag from being moved to a different image',
        ],
        why: 'Each record answers one question. An SBOM says what is inside, provenance says how and from what the image was built, a signature says who vouches for exactly this content, and a scan says which known vulnerabilities match the contents today. A signed image can be vulnerable, a clean scan says nothing about origin, and none of these records stops a tag from being pushed again.',
      },
    ],
  ),
  ...scenarioFamily(
    'dkr-registries-signing',
    4,
    'Which check is tied to the identity of the publisher and to the exact content, so that a swapped image cannot pass it?',
    [
      {
        key: 'swapped-tag',
        question:
          'An attacker who obtained push access replaces the image behind an existing tag, as shown below. The malicious image contains no package with a known vulnerability. Which control at deployment time rejects it?',
        code: plain(`09:00  release pipeline pushes ledger-api:3.9.0   sha256:5be2...   signed with the team key
14:30  unknown client pushes   ledger-api:3.9.0   sha256:e91d...   no signature`),
        correct: 'Verifying the signature of the pulled image against the public key of the team',
        wrong: [
          'Scanning the pulled image for vulnerabilities and blocking critical findings',
          'Generating an SBOM of the pulled image and storing it with the deployment',
          'Logging in to the registry with a read-only account before the pull',
        ],
        why: 'A signature is made over the digest of an image with a private key that only the publisher holds. The replaced image has a different digest and no valid signature, so a deployment that requires one refuses it. A vulnerability scan looks for known flaws, not for malicious intent, an SBOM only describes what was pulled, and a read-only login still pulls whatever the tag points to. Deploying by digest would also have kept the original image.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const imagesQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'dkr-dockerfile': dockerfile,
  'dkr-build-optimization': buildOptimization,
  'dkr-registries': registries,
};
