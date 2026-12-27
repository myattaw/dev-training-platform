import type { LessonSource } from '@pracstack/content-model';
import { doc, text } from '../helpers';

const VERSIONS =
  'Docker Engine 29 and Docker Desktop with BuildKit as the default builder, as of December 2026';

const dockerfileLesson: LessonSource = {
  skillId: 'dkr-dockerfile',
  version: 1,
  versions: VERSIONS,
  summary:
    'A Dockerfile is the recipe for an image: this lesson explains what each instruction records, how the default command of a container is assembled, and which files a build is allowed to see.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'An image is a stack of file system layers plus a small configuration record: the default command, environment variables, user, working directory and some metadata. A Dockerfile is a text file that describes how to produce both. The builder reads it from top to bottom. Some instructions add a layer of files, and the others only change the configuration record.',
    },
    {
      kind: 'paragraph',
      text: 'You build with `docker build -t bookshelf-api:1.0 .`. The flag `-t` (`--tag`) names the result, and the last argument is the build context: the directory whose files the build may use. By default the builder reads the file named `Dockerfile` in the root of the context; `-f` points at another file. The Dockerfile and the context are separate things: `-f` chooses the instructions, the context chooses the files they can see.',
    },
    {
      kind: 'list',
      items: [
        '`FROM image`: the base image a stage starts from. `FROM scratch` starts from nothing at all, for programs that bring everything they need.',
        '`RUN command`: runs a command in the image being built and keeps the file changes as a new layer.',
        '`COPY src dest`: copies files from the build context into the image. `ADD` does the same and can also fetch a URL or unpack a local tar archive.',
        '`WORKDIR dir`: sets the working directory for later instructions and for the container, creating it when needed.',
        '`ARG name=default`: a variable that exists while building. `ENV name=value`: a variable stored in the image and set in every container.',
        '`USER name`: the user for later `RUN` steps and for the container process. Without it, that user is root.',
        '`EXPOSE port`, `LABEL key=value`, `VOLUME path`: documentation of a port, free-form metadata, and a path that is meant to hold externally stored data.',
        '`ENTRYPOINT` and `CMD`: the program a container starts and its default arguments.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'The instructions with a command (`RUN`, `CMD`, `ENTRYPOINT`) can be written in two forms. The shell form is a plain line, such as `RUN pip install flask`, and the builder hands it to a shell as `/bin/sh -c "..."`. The exec form is a JSON array of strings, such as `CMD ["python", "app.py"]`, and the program is started directly with exactly those arguments. The shell form gives you variable expansion, pipes and `&&`. The exec form gives you a process that is not hidden behind a shell, which matters for the main process of a container.',
    },
    {
      kind: 'paragraph',
      text: 'The first process of a container has process ID 1, and `docker stop` sends its stop signal (`SIGTERM` by default) to that process only. With an exec-form `ENTRYPOINT` or `CMD`, your program is process 1 and can shut down cleanly. With the shell form, process 1 is `/bin/sh`, which does not forward the signal: your program never hears it, and Docker kills the container when the stop timeout runs out.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Reading about a Dockerfile is not the same as building one. Type the examples of this lesson into a scratch directory on your own machine, build them, start containers with different arguments, and compare what you see with what you predicted.',
    },
  ],
  concepts: [
    {
      term: 'Build context',
      text: 'The set of files handed to the builder, normally a directory given as the last argument of `docker build`. `COPY` and `ADD` sources are paths relative to its root, wherever the Dockerfile itself is stored, and nothing outside it can be copied: a source such as `../common/settings.ini` fails. When two directories are needed, build from their common parent and pass the Dockerfile with `-f`.',
    },
    {
      term: '`COPY` versus `ADD`',
      text: '`COPY` copies files and directories from the context (or from another stage) as they are. `ADD` adds two behaviors: a source that is a URL is downloaded, and a source that is a local tar archive is unpacked into the destination. An archive downloaded from a URL is stored as a file and is not unpacked by default. Because the extra behavior is easy to trigger by accident, use `COPY` unless you want one of those features.',
    },
    {
      term: '`ARG` versus `ENV`',
      text: 'An `ARG` is a build-time variable: `docker build --build-arg NAME=value` overrides its default, instructions of the same stage can use it from the line where it is declared, and it is not in the environment of a container. An `ENV` value is saved in the image, is visible to later build steps and to every container, and can be overridden per container with `docker run -e`. To carry a build-time value into the container, copy it: `ARG RELEASE` followed by `ENV RELEASE=${RELEASE}`. Neither is a place for secrets, because both leave traces in the image.',
    },
    {
      term: '`ARG` before `FROM`',
      text: 'An `ARG` placed before the first `FROM` belongs to no stage. It may be used in `FROM` lines, typically to choose a base image tag, and is invisible after them. To use the same value inside a stage, declare the name again after `FROM` without a value; the stage then receives the default or the value from `--build-arg`.',
    },
    {
      term: '`ENTRYPOINT` and `CMD` together',
      text: 'With only `CMD`, it is the whole default command, and anything written after the image name in `docker run` replaces it. With an exec-form `ENTRYPOINT`, the entry point is the fixed program, `CMD` supplies default arguments that are appended to it, and arguments of `docker run` replace `CMD` only. `docker run --entrypoint other image` swaps the entry point for one container and discards the default `CMD` of the image. Only the last `CMD` and the last `ENTRYPOINT` of a Dockerfile count, and setting `ENTRYPOINT` in an image clears a `CMD` inherited from its base image.',
    },
    {
      term: 'Shell form and exec form mixed',
      text: 'A shell-form `ENTRYPOINT` ignores both `CMD` and the arguments of `docker run`, because the whole line is one string for the shell. A shell-form `CMD` combined with an exec-form `ENTRYPOINT` is appended as the words `/bin/sh`, `-c` and the line, which is almost never intended. The exec form must be valid JSON with double quotes; an array with single quotes is not JSON and is silently treated as shell form. Variables such as `$HOME` are not expanded in the exec form, since no shell runs.',
    },
    {
      term: '`EXPOSE`, `LABEL` and `VOLUME`',
      text: '`EXPOSE 5000` states that the application listens on that port. It publishes nothing: `docker run -p 8080:5000` publishes a chosen port, and `-P` publishes every exposed port on a host port picked by Docker. `LABEL` stores key-value metadata that `docker image inspect` shows. `VOLUME /data` marks a path for external storage: a container started without a mount for it gets a new anonymous volume there.',
    },
    {
      term: '`USER` and `WORKDIR`',
      text: '`USER` switches the account for every following `RUN` and for the container process, so install system packages before it and switch last. `docker run --user` overrides it for one container. `WORKDIR` is the directory in which later instructions and the container process start; a relative value is resolved against the previous `WORKDIR`. A `cd` inside a `RUN` lasts only for that one step, because each `RUN` starts a new shell.',
    },
  ],
  examples: [
    {
      title: 'Reading a Dockerfile line by line',
      goal: 'Predict the contents, the user and the default command of an image before building it.',
      code: text(`FROM python:3.13-slim
ARG RELEASE=local
ENV RELEASE=\${RELEASE} \\
    PORT=5000
WORKDIR /srv/bookshelf
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY bookshelf ./bookshelf
RUN useradd --system --uid 10020 shelf
USER shelf
EXPOSE 5000
ENTRYPOINT ["python", "-m", "bookshelf"]
CMD ["--workers", "2"]`),
      steps: [
        'The base is a slim Debian image with Python. `ARG RELEASE` exists during the build only; the `ENV` line copies its value into the image, so a container can read `RELEASE` and `PORT`.',
        '`WORKDIR` creates `/srv/bookshelf` and makes it the current directory, so both `COPY` destinations and the `pip` command are relative to it.',
        'The user is created while the build still runs as root. After `USER shelf`, the container process is unprivileged.',
        'The default command is `python -m bookshelf --workers 2`. `docker run bookshelf-api:1.0 --workers 8` replaces only the two default arguments.',
        '`EXPOSE 5000` documents the port. To reach the service from the host, start the container with `-p 8080:5000` or `-P`.',
      ],
    },
    {
      title: 'How run arguments combine with the image',
      goal: 'Work out what runs for different `docker run` commands against the same image.',
      code: text(`# Image route-planner:4 ends with:
#   ENTRYPOINT ["route-planner"]
#   CMD ["--region", "north"]

docker run route-planner:4
#   runs: route-planner --region north

docker run route-planner:4 --region south --verbose
#   runs: route-planner --region south --verbose

docker run --entrypoint sh -it route-planner:4
#   runs: sh            (the default CMD is not appended)

docker run --entrypoint route-planner route-planner:4 --help
#   runs: route-planner --help`),
      steps: [
        'With no arguments, the entry point and the default arguments are joined.',
        'Arguments after the image name replace the whole `CMD`; nothing of `--region north` survives.',
        '`--entrypoint` replaces the entry point and drops the default arguments, which is how you get a shell in an image built around one program.',
        'Arguments for a replaced entry point are written after the image name, like any other run arguments.',
      ],
    },
    {
      title: 'Shell form to exec form',
      goal: 'Make a service stop cleanly and still read its port from an environment variable.',
      code: text(`# Before: /bin/sh is process 1 and the server never receives SIGTERM
CMD uvicorn bookshelf.app:app --port $PORT

# After, option 1: exec form with a fixed value
CMD ["uvicorn", "bookshelf.app:app", "--port", "5000"]

# After, option 2: keep the shell for expansion, then replace it
CMD ["sh", "-c", "exec uvicorn bookshelf.app:app --port $PORT"]`),
      steps: [
        'In the first line the shell expands `$PORT`, but it also stays in front of the server as process 1, so `docker stop` waits for the timeout and then kills the container.',
        'Option 1 starts the server directly. It receives the signal, but `$PORT` would be passed as literal text, so the value is written out.',
        'Option 2 starts a shell on purpose and uses `exec`, which replaces the shell with the server. The variable is expanded and the server becomes process 1.',
        'The same `exec` belongs on the last line of an entry point script that prepares something and then starts the real program.',
      ],
    },
    {
      title: 'Context and `-f`',
      goal: 'Build an image whose Dockerfile lives in a subdirectory and needs files from two directories.',
      code: text(`$ ls
api/  common/
$ ls api
Dockerfile  main.py

# Fails: the context is api/, so common/ is not available
$ docker build -t bookshelf-api:1.1 api

# Works: the context is the parent directory
$ docker build -t bookshelf-api:1.1 -f api/Dockerfile .

# api/Dockerfile then uses paths from the context root
COPY common/ ./common/
COPY api/main.py .`),
      steps: [
        'The positional argument is the context. With `api` as the context, the builder never receives `common`, and no path can reach above the context root.',
        'Using `.` as the context includes both directories. `-f` is needed because the Dockerfile is no longer at the root of the context.',
        'Every `COPY` source is now written relative to the context root, not relative to the Dockerfile.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Believing that `EXPOSE` opens a port',
      text: '`EXPOSE` is a note in the image. A container started without `-p` or `-P` is not reachable from the host on that port, and a port can be published with `-p` even if it was never exposed.',
    },
    {
      title: 'Expecting an `ARG` in the running container',
      text: 'Build arguments end with the build. An application that reads `process.env.RELEASE` or `os.environ["RELEASE"]` finds nothing unless the Dockerfile copied the argument into an `ENV`.',
    },
    {
      title: 'Writing the main command in shell form',
      text: 'The shell becomes process 1 and swallows the stop signal, so every stop takes the full timeout and the application cannot finish its work. Use the exec form, and `exec` inside wrapper scripts.',
      wrong: text(`ENTRYPOINT java -jar /opt/planner.jar`),
      right: text(`ENTRYPOINT ["java", "-jar", "/opt/planner.jar"]`),
    },
    {
      title: 'Using `cd` in one `RUN` and relying on it in the next',
      text: 'Each `RUN` is a new shell that starts in the `WORKDIR` of the image. Set the directory with `WORKDIR`, or chain the commands of one step with `&&`.',
    },
    {
      title: 'Switching `USER` too early',
      text: 'After `USER`, later `RUN` steps lose root, so package installation and writes to system directories fail. Do the privileged steps first and put `USER` near the end, just before the start command.',
    },
  ],
  docs: [
    doc('Dockerfile reference', 'https://docs.docker.com/reference/dockerfile/'),
    doc('Dockerfile overview', 'https://docs.docker.com/build/concepts/dockerfile/'),
    doc('Build context', 'https://docs.docker.com/build/concepts/context/'),
    doc('Build variables', 'https://docs.docker.com/build/building/variables/'),
    doc('Building best practices', 'https://docs.docker.com/build/building/best-practices/'),
  ],
};

const buildOptimizationLesson: LessonSource = {
  skillId: 'dkr-build-optimization',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to make builds fast and images small: the rules of the layer cache, the order of instructions, `.dockerignore`, multi-stage builds, the choice of base image, and mounts that keep caches and secrets out of the image.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Every build step produces a layer, and the builder keeps the layers of earlier builds. Before it runs a step, it checks whether it already has a layer made by the same instruction on top of the same parent layer with the same inputs. If so, the step is not executed and the stored layer is reused; the build log marks it as `CACHED`. A good Dockerfile is arranged so that the expensive steps are reused as often as possible.',
    },
    {
      kind: 'list',
      items: [
        'For `RUN`, the input is the text of the command (and the build arguments in scope). The builder does not check whether the command would download something newer today.',
        'For `COPY` and `ADD`, the input is the copied files: a changed file invalidates the step. A changed modification time alone does not.',
        'When a step is not reused, no step after it is reused either, because every later layer is built on top of the new one.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'From these rules follows the most important habit: order the instructions from rarely changing to often changing. Install system packages first, then copy only the dependency manifests and install dependencies, and copy the source code last. An edit to the source then rebuilds only the cheap final steps.',
    },
    {
      kind: 'paragraph',
      text: 'Size follows a second rule: layers only add. A file deleted in a later step is hidden from the final file system, but the layer that introduced it is still part of the image and still downloaded. To keep something out of an image, it must never be written to a layer that is shipped. That is the idea behind cleaning up inside the same `RUN`, behind multi-stage builds, and behind cache and secret mounts.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Run the builds of this lesson on your own machine: build twice and read which steps say `CACHED`, change one file and build again, and compare sizes with `docker image ls` and `docker history`. Watching the cache work teaches more than any description.',
    },
  ],
  concepts: [
    {
      term: 'Cache invalidation',
      text: 'A step misses the cache when its instruction text changed, when a file it copies changed, when a build argument it can see changed, or when any step above it was rebuilt. `docker build --no-cache` ignores the cache for one build. A `RUN apt-get update` on its own line is a classic trap: its text never changes, so an old package index is reused for months while a later install line is edited. Keep update and install in the same `RUN`.',
    },
    {
      term: 'Combining `RUN` steps',
      text: 'Commands joined with `&&` in one `RUN` produce one layer, so temporary files removed at the end of that step are never stored. For Debian-based images this is `apt-get update && apt-get install -y --no-install-recommends ... && rm -rf /var/lib/apt/lists/*`. Split steps only where the split helps caching.',
    },
    {
      term: '`.dockerignore`',
      text: 'A file in the root of the build context that lists patterns to leave out of the context. Excluded files are not sent to the builder, cannot be copied by `COPY . .`, and cannot invalidate the cache. Typical entries are `.git`, local dependency directories such as `node_modules`, build output, logs and files with credentials such as `.env`. A line starting with `!` makes an exception, and when several lines match a path the last one wins.',
    },
    {
      term: 'Multi-stage builds',
      text: 'A Dockerfile may have several `FROM` lines, each starting a new stage. `FROM golang:1.24 AS build` names a stage; `COPY --from=build /out/app /app` copies files out of it, and `FROM build AS test` starts another stage from it. Only the last stage (or the one chosen with `--target`) becomes the image. Compilers, sources and development dependencies stay in earlier stages. Name stages: numeric references such as `--from=0` break when a stage is inserted. BuildKit builds only the stages that the requested stage depends on, so a stage that nothing refers to is skipped.',
    },
    {
      term: 'Base image variants',
      text: 'Many official images come in several sizes. The full variant (for example `node:22`) has compilers and common tools. A `-slim` variant keeps the same distribution with only what is needed to run. An `-alpine` variant is based on Alpine Linux, which is very small and uses the musl C library where Debian and Ubuntu use glibc, so programs compiled against glibc may not run on it. Distroless images contain only the application runtime, with no shell and no package manager: the smallest attack surface, and nothing to `docker exec` into when debugging.',
    },
    {
      term: 'Pinning the base image',
      text: 'A tag such as `python:3.13-slim` is moved by its publisher when patches are released, so two builds of the same Dockerfile can start from different images. Never build on `latest`. Pinning a digest (`FROM python:3.13-slim@sha256:...`) makes builds repeatable, with a price: fixes no longer arrive by themselves, so the digest has to be updated deliberately, by a person or by an update tool.',
    },
    {
      term: 'Cache mounts',
      text: '`RUN --mount=type=cache,target=/root/.cache/pip pip install ...` attaches a directory that belongs to the builder to that single step. It persists between builds, so when the step has to run again, the package manager finds its earlier downloads. The directory is not part of the layer, is not pushed, and does not decide whether the step runs.',
    },
    {
      term: 'Secret mounts',
      text: '`RUN --mount=type=secret,id=token ...` makes a secret available to one step as a file, by default `/run/secrets/token`; the value is supplied with `docker build --secret id=token,src=./token.txt` (or `env=NAME` to read an environment variable). Nothing is written to a layer or to the image configuration. The alternatives all leak: a value passed with `ARG` shows up in `docker history`, an `ENV` value is stored in the image, and a file that is copied in and deleted later remains in the layer of the `COPY`.',
    },
  ],
  examples: [
    {
      title: 'Reordering for the cache',
      goal: 'Make an edit to the source code rebuild in seconds.',
      code: text(`# Before: any edit reruns the dependency install
FROM python:3.13-slim
WORKDIR /srv/resizer
COPY . .
RUN pip install -r requirements.txt
CMD ["python", "-m", "resizer"]

# After: the install is reused until requirements.txt changes
FROM python:3.13-slim
WORKDIR /srv/resizer
COPY requirements.txt .
RUN --mount=type=cache,target=/root/.cache/pip \\
    pip install -r requirements.txt
COPY resizer ./resizer
CMD ["python", "-m", "resizer"]

# Second build after editing resizer/crop.py (abridged)
 => CACHED [2/5] WORKDIR /srv/resizer
 => CACHED [3/5] COPY requirements.txt .
 => CACHED [4/5] RUN --mount=type=cache,target=/root/.cache/pip pip install -r requirements.txt
 => [5/5] COPY resizer ./resizer`),
      steps: [
        'In the first version, `COPY . .` takes in every file, so any edit invalidates it and the install below it.',
        'In the second version the install depends only on `requirements.txt`. Editing a source file changes the input of the last `COPY` alone.',
        'The cache mount does not make the install step cached; the unchanged manifest does. The mount helps on the day the manifest changes, because already downloaded packages are found.',
        'A `.dockerignore` with `.git`, `.venv` and `__pycache__` keeps unrelated files from entering the context at all.',
      ],
    },
    {
      title: 'A multi-stage build',
      goal: 'Ship a compiled program without its compiler, and run the tests on demand.',
      code: text(`FROM rust:1.83 AS build
WORKDIR /work
COPY Cargo.toml Cargo.lock ./
COPY src ./src
RUN cargo build --release

FROM build AS test
RUN cargo test --release

FROM debian:12-slim AS runtime
COPY --from=build /work/target/release/route-planner /usr/local/bin/route-planner
USER 10030
ENTRYPOINT ["route-planner"]

# docker build -t route-planner:4.1 .                  builds build + runtime
# docker build --target test -t route-planner:test .   builds build + test`),
      steps: [
        'The `build` stage has the full toolchain and the sources. The `runtime` stage starts from a slim base and receives one file.',
        'A normal build targets the last stage. `runtime` depends on `build` but not on `test`, so the tests do not run in that build.',
        'To gate a release on tests, the pipeline first builds with `--target test`; a failing `RUN` fails that build.',
        'The build stage and the runtime stage use the same Debian release, so the binary finds the C library it was linked against. Copying it into an Alpine stage would need a static build.',
      ],
    },
    {
      title: 'A build-time secret',
      goal: 'Install from a private package index without leaving the token in the image.',
      code: text(`# Leaks: the token is recorded in the image history
ARG INDEX_TOKEN
RUN pip install --index-url "https://build:\${INDEX_TOKEN}@pkgs.northquay.example/simple" -r requirements.txt

# Safe: the token is mounted for this step only
RUN --mount=type=secret,id=index_token \\
    pip install --index-url "https://build:$(cat /run/secrets/index_token)@pkgs.northquay.example/simple" \\
    -r requirements.txt

# Build command
docker build --secret id=index_token,env=INDEX_TOKEN -t photo-resizer:2.0 .`),
      steps: [
        'With `ARG`, anyone who can pull the image can read the value with `docker history --no-trunc`.',
        'With the secret mount, the step reads the token from a file that exists only while the step runs. The layer contains the installed packages and nothing else.',
        'The value of a secret is not part of the cache check: rotating the token does not rerun an otherwise unchanged step, and it does not need to.',
      ],
    },
    {
      title: 'Finding where the size comes from',
      goal: 'Decide what to optimize by measuring first.',
      code: text(`$ docker image ls photo-resizer
(two local images: tag 1.9 at about 1.1GB, tag 2.0 at about 190MB)

$ docker history photo-resizer:1.9
CREATED BY                                       SIZE
CMD ["python" "-m" "resizer"]                    0B
RUN pip install -r requirements.txt              240MB
COPY . .                                         410MB
WORKDIR /srv/resizer                             0B
(layers of the base image python:3.13 follow)`),
      steps: [
        '`docker image ls` compares whole images; `docker history` lists the layers of one image, newest first, with the instruction that created each.',
        'The 410 MB `COPY . .` layer points to a missing `.dockerignore`: sample photos and the Git history were copied in.',
        'The remaining weight is the full base image. Version 2.0 switched to the slim variant and ignored the unneeded files.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Deleting in a later step to save space',
      text: 'A separate `RUN rm ...` adds a layer that hides the files; the earlier layer keeps its size. Remove temporary files in the same `RUN` that created them, or build in a stage that is not shipped.',
      wrong: text(`RUN apt-get update && apt-get install -y --no-install-recommends imagemagick
RUN rm -rf /var/lib/apt/lists/*`),
      right: text(`RUN apt-get update \\
    && apt-get install -y --no-install-recommends imagemagick \\
    && rm -rf /var/lib/apt/lists/*`),
    },
    {
      title: 'Copying everything before installing dependencies',
      text: 'With `COPY . .` above the install, every source edit reinstalls all dependencies. Copy the manifest and lock file first, install, then copy the rest.',
    },
    {
      title: 'Treating `ARG` as a safe place for a token',
      text: 'A build argument is not in the container environment, which makes it look private. Its value is still stored in the build history of the image. Use `--mount=type=secret`.',
    },
    {
      title: 'Declaring a changing `ARG` at the top',
      text: 'Every `RUN` below an `ARG` sees its value, so a build argument that changes on each build, such as a commit ID, invalidates all of them. Declare such an argument as late as possible, just above the first line that needs it.',
    },
    {
      title: 'Choosing the smallest base without checking what it lacks',
      text: 'Alpine and distroless images are small because things are missing: a different C library, or no shell at all. Move to them when you know the application does not depend on what was removed, and expect debugging to work differently.',
    },
  ],
  docs: [
    doc('Docker build cache', 'https://docs.docker.com/build/cache/'),
    doc('Build cache invalidation', 'https://docs.docker.com/build/cache/invalidation/'),
    doc('Optimize cache usage in builds', 'https://docs.docker.com/build/cache/optimize/'),
    doc('Multi-stage builds', 'https://docs.docker.com/build/building/multi-stage/'),
    doc('Build secrets', 'https://docs.docker.com/build/building/secrets/'),
    doc('Build context and .dockerignore', 'https://docs.docker.com/build/concepts/context/'),
    doc('Base images', 'https://docs.docker.com/build/building/base-images/'),
  ],
};

const registriesLesson: LessonSource = {
  skillId: 'dkr-registries',
  version: 1,
  versions: VERSIONS,
  summary:
    'How images are named, stored and trusted: references, tags and digests, pushing and pulling with registries, images for several CPU architectures, and the records that describe what is inside an image and where it came from.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A registry is a server that stores images and serves them over HTTPS. Docker Hub is the default public one; companies also run private registries or use hosted ones. Inside a registry, images are grouped into repositories: one repository holds the versions of one image. The way registries store and serve images is standardized by the Open Container Initiative (OCI), so any compliant tool can pull from any compliant registry.',
    },
    {
      kind: 'paragraph',
      text: 'The name of an image, its reference, says where it lives. Written out in full it is `registry/namespace/repository:tag`, for example `registry.northquay.example/maps/route-planner:4.1.0`. Missing parts are filled with defaults: no registry host means Docker Hub (`docker.io`), no namespace means `library` (the Docker Official Images), and no tag means `latest`. So `docker pull redis` asks for `docker.io/library/redis:latest`. A host may carry a port, as in `localhost:5000/route-planner`; that colon belongs to the host and is not a tag.',
    },
    {
      kind: 'paragraph',
      text: 'Two things identify an image within a repository. A tag is a name chosen by a person, such as `4.1.0`, and it is a pointer: pushing another image under the same tag moves it. A digest, written `sha256:` followed by a long hexadecimal hash, is calculated from the content, so it always identifies exactly one image. You pull by digest with `repository@sha256:...`. You will also meet both together, `repository:tag@sha256:...`; the digest is what selects the image, and the tag is there for the human reader.',
    },
    {
      kind: 'list',
      items: [
        '`docker tag SOURCE TARGET` gives a local image an additional name. Nothing is copied or uploaded.',
        '`docker login HOST` stores credentials for one registry; with no host it logs in to Docker Hub.',
        '`docker push NAME:TAG` uploads the local image of that name to the registry the name starts with. Layers the registry already has are not sent again.',
        '`docker pull NAME:TAG` downloads an image; `docker run` pulls only when the image is not present locally.',
      ],
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'Try this on your own machine: tag an image you built, push it to a registry you can use, pull it by tag and by digest, and inspect a public multi-platform image with `docker buildx imagetools inspect`. The commands are short, and seeing the digest stay the same while a tag moves makes the difference concrete.',
    },
  ],
  concepts: [
    {
      term: 'Why `latest` is risky',
      text: '`latest` is an ordinary tag that is used when none is written. It is not the newest version by any calculation: it is whatever was last pushed under that name. A host that already has an image for a tag keeps using it, because `docker run` does not check the registry when a local copy exists. Two hosts can therefore run different software from the same command, and "which build is this?" has no answer. Deploy a tag that names one build, or a digest.',
    },
    {
      term: 'Semantic version tags',
      text: 'Publishers commonly push one release under several tags: `7.4.2` for the exact release, `7.4` for the newest patch of that minor version, `7` for the newest release of that major version, and `latest`. The shorter the tag, the more it moves. Choosing `7.4` accepts patches and refuses new features. These are conventions, not guarantees: only a registry configured for immutable tags stops a tag from being pushed again.',
    },
    {
      term: 'When to pin a digest',
      text: 'Pin a digest when the exact content matters: a deployment that must run what was tested or reviewed, a rollback target, or a base image in a build that must be repeatable. The cost is that nothing updates by itself, so pair a pinned digest with a process that proposes newer digests.',
    },
    {
      term: 'Private registries and authentication',
      text: 'A private registry requires a login before it serves or accepts images. `docker login registry.northquay.example` stores the credential for that host only. In scripts, pipe the secret in with `--password-stdin` so that it never appears on the command line. Without a credential store, the credential is saved in `~/.docker/config.json` in base64, which is an encoding and not encryption; a credential helper keeps it in the keychain of the operating system. `docker logout HOST` removes it.',
    },
    {
      term: 'Multi-platform images',
      text: 'Programs are compiled for one operating system and CPU architecture, written as a platform such as `linux/amd64` (x86-64) or `linux/arm64`. An image built on an ARM laptop contains ARM programs and fails on an x86-64 server with an error about the executable format. A multi-platform image solves this with a manifest list, in OCI terms an image index: the tag points to a list with one entry per platform, and each client downloads only the entry that matches its own platform. `docker buildx build --platform linux/amd64,linux/arm64 -t NAME --push .` builds and publishes all variants under one tag.',
    },
    {
      term: 'Vulnerability scanning',
      text: 'A scanner lists the packages in an image and matches them against databases of known vulnerabilities (CVEs). Docker Scout does this with `docker scout cves IMAGE`; registries and other tools offer the same. A scan reports and changes nothing. Its result depends on the day: new vulnerabilities are published all the time, so an unchanged image can gain findings. The fix is always a new image, built on a patched base or with updated dependencies, and redeployed.',
    },
    {
      term: 'SBOM and provenance',
      text: 'A software bill of materials (SBOM) is an inventory of the packages and versions inside an image. Provenance is a record of how the image was built: from which source, with which parameters, by which builder. BuildKit can attach both to an image as attestations: `--sbom=true` adds an SBOM, and `--provenance=mode=max` adds detailed provenance (a minimal provenance record is added by default). They are stored in the registry beside the image, so push directly from the build with `--push`.',
    },
    {
      term: 'Image signing',
      text: 'A signature is made with a private key over the digest of an image. Verifying it with the matching public key shows two things: the image comes from the holder of that key, and it has not been altered since. It says nothing about quality or vulnerabilities. Signing is done today with tools such as Cosign from the Sigstore project. The older Docker Content Trust mechanism (`DOCKER_CONTENT_TRUST=1`) is being retired, so recognize the name but do not build on it.',
    },
  ],
  examples: [
    {
      title: 'Publishing to a private registry',
      goal: 'Take a locally built image to a private registry under a version tag.',
      code: text(`$ docker build -t route-planner:4.1.0 .

$ docker tag route-planner:4.1.0 registry.northquay.example/maps/route-planner:4.1.0

$ printf '%s' "$NORTHQUAY_TOKEN" | docker login -u deploy-bot --password-stdin registry.northquay.example

$ docker push registry.northquay.example/maps/route-planner:4.1.0
(the output ends with the tag, the digest of the pushed image and its size)`),
      steps: [
        'The build names the image without a registry, so that name would refer to Docker Hub. `docker tag` adds the full name; both names now refer to one local image.',
        'The login names the registry host. The token is read from standard input and stays out of the shell history and the logs.',
        'The push uploads the layers that the registry does not yet have and prints the digest. Record that digest: it is the identity of this build.',
      ],
    },
    {
      title: 'A tag moves, a digest does not',
      goal: 'See why a deployment that must not change uses a digest.',
      code: text(`Week 1   push maps/route-planner:4.1    ->  sha256:11aa...
Week 3   push maps/route-planner:4.1    ->  sha256:22bb...   (patch release, same tag)

docker pull registry.northquay.example/maps/route-planner:4.1
   week 2: 11aa...      week 4: 22bb...

docker pull registry.northquay.example/maps/route-planner@sha256:11aa...
   week 2: 11aa...      week 4: 11aa...`),
      steps: [
        'The tag `4.1` is a floating tag by convention: the publisher moves it to each patch release.',
        'A pull by tag returns whatever the tag points to at that moment, so the answer changes between week 2 and week 4.',
        'A pull by digest returns the same image for as long as the registry stores it.',
        'A host that pulled `4.1` in week 2 keeps running `11aa...` until someone pulls again; nothing updates a local image in the background.',
      ],
    },
    {
      title: 'One tag for two architectures',
      goal: 'Publish an image that runs natively on x86-64 servers and ARM laptops, with an SBOM and provenance.',
      code: text(`$ docker buildx build \\
    --platform linux/amd64,linux/arm64 \\
    --sbom=true --provenance=mode=max \\
    -t registry.northquay.example/maps/route-planner:4.2.0 \\
    --push .

$ docker buildx imagetools inspect registry.northquay.example/maps/route-planner:4.2.0
(abridged: an image index with its own digest, and below it one manifest
 per platform, linux/amd64 and linux/arm64, each with its own digest)`),
      steps: [
        'The builder produces one image per platform. Platforms other than that of the build machine are built under emulation, on additional build nodes, or by cross-compiling in the Dockerfile.',
        'Cross-compiling is the fast route for compiled languages: `FROM --platform=$BUILDPLATFORM` runs the build stage natively, and the automatic arguments `TARGETOS` and `TARGETARCH` tell the compiler what to produce.',
        '`--push` sends the index, the platform images and the attestations together. Multi-platform builds need an image store or builder that supports them: the containerd image store, which current Docker versions use by default, or a builder with the `docker-container` driver.',
        'An x86-64 host that pulls the tag receives only the `linux/amd64` image; it never downloads the ARM variant.',
      ],
    },
    {
      title: 'From a scan finding to a fixed image',
      goal: 'Remove a vulnerability that comes from the base image.',
      code: text(`$ docker scout cves registry.northquay.example/maps/route-planner:4.2.0
(summary: one high-severity finding in a compression library that comes
 from the base image debian:12-slim; a fixed package version exists)

$ docker build --pull --no-cache \\
    -t registry.northquay.example/maps/route-planner:4.2.1 .
$ docker push registry.northquay.example/maps/route-planner:4.2.1
$ docker scout cves --exit-code --only-severity critical,high \\
    registry.northquay.example/maps/route-planner:4.2.1`),
      steps: [
        'The finding is in a package of the base image, so the application code is not what needs to change.',
        '`--pull` makes the build fetch the current image behind the base tag, and `--no-cache` reruns the steps that install packages. `--no-cache` alone would reuse the base image already on the machine.',
        'The rebuilt image gets a new version tag, is pushed, and replaces the running containers. Running containers are never patched in place.',
        'With `--exit-code`, the scan command ends with a non-zero exit code when findings of the listed severities remain, which lets a pipeline stop the release.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Reading `latest` as "the newest version"',
      text: 'Nothing keeps `latest` up to date except the publisher pushing it. It can lag behind newer version tags, and it can change under you. Write the version you mean.',
      wrong: text(`docker run -d registry.northquay.example/maps/route-planner`),
      right: text(`docker run -d registry.northquay.example/maps/route-planner:4.2.1`),
    },
    {
      title: 'Pushing a name that has no registry in it',
      text: 'The registry is part of the image name. `docker push route-planner:4.1.0` is addressed to Docker Hub, and a push of a full name fails when no local image carries that exact name. Tag first, then push.',
    },
    {
      title: 'Building twice and pushing twice for two platforms',
      text: 'Two single-platform pushes to one tag leave only the second image, because each push moves the tag. One `docker buildx build` with a list of platforms creates the index that holds both.',
    },
    {
      title: 'Taking a signature or a clean scan as proof of safety',
      text: 'A signature tells you who published an image and that it is unmodified. A scan tells you which known vulnerabilities match today. An SBOM tells you what is inside. Each answers one question; none replaces the others.',
    },
    {
      title: 'Expecting running containers to pick up fixes',
      text: 'An image never changes after it is built, and a restart reuses the same image. Security fixes arrive only when the image is rebuilt on an updated base and the containers are replaced.',
    },
  ],
  docs: [
    doc(
      'docker image tag: image references',
      'https://docs.docker.com/reference/cli/docker/image/tag/',
    ),
    doc('docker image pull', 'https://docs.docker.com/reference/cli/docker/image/pull/'),
    doc('docker login', 'https://docs.docker.com/reference/cli/docker/login/'),
    doc('Multi-platform builds', 'https://docs.docker.com/build/building/multi-platform/'),
    doc('Build attestations', 'https://docs.docker.com/build/metadata/attestations/'),
    doc('Docker Scout', 'https://docs.docker.com/scout/'),
    doc('Open Container Initiative', 'https://opencontainers.org/'),
  ],
};

export const imagesLessons: readonly LessonSource[] = [
  dockerfileLesson,
  buildOptimizationLesson,
  registriesLesson,
];
