import type { QuestionSource, TrackSource } from '@pracstack/content-model';
import { fundamentalsQuestions } from './fundamentals';
import { imagesQuestions } from './images';
import { multiContainerQuestions } from './multi-container';
import { productionQuestions } from './production';

const BANK: Readonly<Record<string, readonly QuestionSource[]>> = {
  ...fundamentalsQuestions,
  ...imagesQuestions,
  ...multiContainerQuestions,
  ...productionQuestions,
};

const questions = (skillId: string): readonly QuestionSource[] => BANK[skillId] ?? [];

/**
 * Docker and containers, from what a container is to running, building,
 * connecting, securing and troubleshooting them. A practical, vendor-neutral
 * pathway (it follows the Open Container Initiative concepts and uses Docker's
 * tooling), not tied to a certification.
 *
 * PracStack has no container sandbox for learners: every question is built
 * around a realistic artifact (a Dockerfile, a Compose file, a command and its
 * output) shown as text, and asks what it does, why it fails or how to change
 * it. Answer keys are reviewed by hand. Running the commands on your own
 * machine is the natural companion to this track.
 */
export const dockerTrack: TrackSource = {
  id: 'docker',
  name: 'Docker and containers',
  category: 'enterprise',
  description:
    'Containers in practice: what images and containers are, the Docker CLI, writing and optimizing Dockerfiles, tags and registries, networking, volumes, multi-container applications with Docker Compose, security and troubleshooting. You read Dockerfiles, Compose files and command output and decide what they do; nothing runs in the browser, so try the commands on your own machine as you go.',
  topics: [
    {
      id: 'dkr-fundamentals',
      name: 'Container fundamentals',
      description: 'What containers and images are, and how to run and inspect containers.',
      skills: [
        {
          id: 'dkr-containers-images',
          name: 'Containers and images',
          description:
            'What a container is and how it differs from a virtual machine, images and layers, the container lifecycle, registries, and the Open Container Initiative standards that make images and runtimes interchangeable.',
          objectives: [
            'Explain what a container isolates and what it shares with the host.',
            'Describe images, layers and the writable container layer.',
            'Follow a container through its lifecycle, and say what is lost when it is removed.',
          ],
          questions: questions('dkr-containers-images'),
        },
        {
          id: 'dkr-cli',
          prerequisites: ['dkr-containers-images'],
          name: 'Running containers with the Docker CLI',
          description:
            'Running and managing containers: `docker run` and its common flags, detached and interactive modes, publishing ports, environment variables, `exec`, `logs`, `ps`, `inspect`, stopping and removing, restart policies, and cleaning up.',
          objectives: [
            'Read a `docker run` command and say what the container will do.',
            'Inspect, enter and stop a running container.',
            'Choose a restart policy and clean up unused containers and images.',
          ],
          questions: questions('dkr-cli'),
        },
      ],
    },
    {
      id: 'dkr-images',
      name: 'Building images',
      description: 'Writing Dockerfiles, building small and fast images, and sharing them.',
      skills: [
        {
          id: 'dkr-dockerfile',
          prerequisites: ['dkr-cli'],
          name: 'Writing Dockerfiles',
          description:
            'Dockerfile instructions and what each does: `FROM`, `RUN`, `COPY` and `ADD`, `WORKDIR`, `ENV` and `ARG`, `EXPOSE`, `USER`, `ENTRYPOINT` and `CMD`, shell and exec form, and the build context.',
          objectives: [
            'Read a Dockerfile and predict the image and the default command.',
            'Choose between `ENTRYPOINT` and `CMD`, `ARG` and `ENV`, `COPY` and `ADD`.',
            'Explain the build context and what is sent to the builder.',
          ],
          questions: questions('dkr-dockerfile'),
        },
        {
          id: 'dkr-build-optimization',
          prerequisites: ['dkr-dockerfile'],
          name: 'Layer caching, multi-stage builds and small images',
          description:
            'Building efficiently: how the layer cache is used and invalidated, ordering instructions, `.dockerignore`, multi-stage builds, base image choice, cache and secret mounts, and keeping images small.',
          objectives: [
            'Order a Dockerfile so that a code change does not rebuild dependencies.',
            'Use a multi-stage build to keep build tools out of the final image.',
            'Keep secrets and unneeded files out of an image.',
          ],
          questions: questions('dkr-build-optimization'),
        },
        {
          id: 'dkr-registries',
          prerequisites: ['dkr-dockerfile'],
          name: 'Tags, registries and the image supply chain',
          description:
            'Naming and sharing images: repositories, tags and digests, pushing and pulling, public and private registries, multi-platform images, and supply chain basics such as vulnerability scanning, software bills of materials, signing and provenance.',
          objectives: [
            'Read an image reference and say exactly which image it names.',
            'Explain why `latest` and mutable tags are risky, and when to pin a digest.',
            'Describe what scanning, an SBOM and a signature each tell you about an image.',
          ],
          questions: questions('dkr-registries'),
        },
      ],
    },
    {
      id: 'dkr-multi-container',
      name: 'Networking, storage and Compose',
      description:
        'Connecting containers, keeping their data, and describing a whole application in one file.',
      skills: [
        {
          id: 'dkr-networking',
          prerequisites: ['dkr-cli'],
          name: 'Container networking',
          description:
            'How containers reach each other and the outside world: the default bridge and user-defined bridge networks, name resolution between containers, publishing ports, the host and none drivers, and what `localhost` means inside a container.',
          objectives: [
            'Explain why two containers can or cannot reach each other.',
            'Publish a port correctly and tell `EXPOSE` from `-p`.',
            'Choose a network driver for a requirement.',
          ],
          questions: questions('dkr-networking'),
        },
        {
          id: 'dkr-storage',
          prerequisites: ['dkr-cli'],
          name: 'Volumes and bind mounts',
          description:
            'Persisting and sharing data: the writable layer, named volumes, bind mounts, tmpfs mounts, read-only mounts, where data lives, what survives a container, and backing up a volume.',
          objectives: [
            'Choose between a volume, a bind mount and a tmpfs mount.',
            'Predict which data survives when a container is recreated.',
            'Share data between containers and back up a volume.',
          ],
          questions: questions('dkr-storage'),
        },
        {
          id: 'dkr-compose',
          prerequisites: ['dkr-networking', 'dkr-storage'],
          name: 'Docker Compose',
          description:
            'Multi-container applications in a Compose file: services, networks and volumes, environment and `.env` files, `depends_on` with health checks, profiles, overriding configuration, and the commands that bring an application up and down.',
          objectives: [
            'Read a Compose file and describe the application it starts.',
            'Make one service wait until another is healthy.',
            'Configure a service per environment without editing the main file.',
          ],
          questions: questions('dkr-compose'),
        },
      ],
    },
    {
      id: 'dkr-production',
      name: 'Security and operations',
      description: 'Running containers safely, and finding out why one misbehaves.',
      skills: [
        {
          id: 'dkr-security',
          prerequisites: ['dkr-dockerfile'],
          name: 'Container security',
          description:
            'Running containers with least privilege: non-root users, rootless mode, Linux capabilities and `--privileged`, read-only file systems, secrets, resource limits, why the Docker socket is dangerous, and keeping images patched.',
          objectives: [
            'Reduce what a container can do if it is compromised.',
            'Handle secrets without baking them into an image or its history.',
            'Recognize dangerous flags and mounts.',
          ],
          questions: questions('dkr-security'),
        },
        {
          id: 'dkr-troubleshooting',
          prerequisites: ['dkr-networking', 'dkr-storage'],
          name: 'Troubleshooting and operating containers',
          description:
            'Finding out what is wrong: logs and exit codes, `docker inspect`, `docker stats` and `docker events`, health checks, restart loops, out-of-memory kills, signals and graceful shutdown, and common build and run errors.',
          objectives: [
            'Read an exit code, a log excerpt or an inspect output and name the cause.',
            'Add a health check and make a container shut down cleanly.',
            'Diagnose a container that restarts, runs out of memory or cannot be reached.',
          ],
          questions: questions('dkr-troubleshooting'),
        },
      ],
    },
  ],
};
