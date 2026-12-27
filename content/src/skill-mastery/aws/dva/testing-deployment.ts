import type { QuestionSource } from '@pracstack/content-model';
import { json, plain, yaml } from '../../helpers';
import { scenarioFamily, selectFamily } from './builders';

/*
 * Testing and deployment (DVA-C03 domain 3): artifacts and container images,
 * environment configuration and API Gateway stages, testing in AWS
 * environments, packaging and infrastructure as code, and CI/CD with
 * deployment strategies and rollback. Artifacts are shown as text; nothing
 * runs against AWS, so every key is reviewed by hand.
 */

const ACCOUNT = '123456789012';
const REGISTRY = `${ACCOUNT}.dkr.ecr.eu-west-1.amazonaws.com`;

// DVA-C03 3.1.1, 3.1.2, 3.1.3
const artifactsContainers: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-artifacts-containers-dockerfile-reading',
    2,
    'Read the Dockerfile top to bottom: each instruction either adds a layer to the image or records how a container starts.',
    [
      {
        key: 'base-image',
        difficulty: 1,
        question: 'In the Dockerfile below, what does the first line do?',
        code: plain(`FROM public.ecr.aws/docker/library/node:22-slim
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
CMD ["node", "src/server.js"]`),
        correct: 'It names the base image whose layers this image is built on top of',
        wrong: [
          'It pushes the finished image to the public registry named in the line',
          'It downloads the application source code from a public repository',
          'It sets the registry that the container calls when it starts running',
        ],
        why: '`FROM` selects the base image: its file system layers (here a slim Linux image with Node.js 22) become the starting point, and every later instruction adds a layer on top. Nothing is pushed by a Dockerfile, the source code arrives through `COPY`, and a running container does not contact the registry of its base image.',
      },
      {
        key: 'non-root',
        question:
          'A security review says the container process in the image below runs as root. Which change to the Dockerfile fixes that?',
        code: plain(`FROM public.ecr.aws/docker/library/python:3.14-slim
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
CMD ["python", "-m", "app.main"]`),
        correct: 'Create an unprivileged user and add a `USER` instruction before `CMD`',
        wrong: [
          'Add an `EXPOSE` instruction for a port number above 1024',
          'Replace `CMD` with `ENTRYPOINT` so the process cannot be overridden',
          'Change `WORKDIR` to a directory that root does not own',
        ],
        why: 'Unless told otherwise, the process in a container runs as root. `USER` switches the user for the instructions that follow and for the container process, so a compromised application has fewer rights. `EXPOSE` only documents a port, `ENTRYPOINT` changes how the start command is assembled, and the working directory has no effect on which user runs the process.',
      },
      {
        key: 'entrypoint-cmd',
        difficulty: 3,
        question:
          'The image built from the Dockerfile below is started with `docker run billing-worker --queue refunds`. Which command runs inside the container?',
        code: plain(`FROM public.ecr.aws/docker/library/node:22-slim
WORKDIR /app
COPY dist ./dist
ENTRYPOINT ["node", "dist/worker.js"]
CMD ["--queue", "invoices"]`),
        correct: '`node dist/worker.js --queue refunds`',
        wrong: [
          '`node dist/worker.js --queue invoices`',
          '`node dist/worker.js --queue invoices --queue refunds`',
          '`--queue refunds`, which fails because it is not an executable',
        ],
        why: 'With an exec-form `ENTRYPOINT`, `CMD` supplies default arguments that are appended to it. Arguments given after the image name in `docker run` replace `CMD` completely, and the entry point stays. So the worker starts with the refunds queue; the defaults are neither kept nor merged, and the entry point is only replaced when `--entrypoint` is passed.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-artifacts-containers-layer-cache',
    3,
    'A changed input invalidates the layer that uses it and every layer after it. Which instruction sees the change first?',
    [
      {
        key: 'copy-order',
        question:
          'Every build of this image spends minutes in `npm ci`, even when only a file under `src` changed. Which change makes the dependency layer reusable?',
        code: plain(`FROM public.ecr.aws/docker/library/node:22-slim
WORKDIR /app
COPY . .
RUN npm ci
RUN npm run build
CMD ["node", "dist/server.js"]`),
        correct:
          'Copy `package.json` and `package-lock.json` first, run `npm ci`, and copy the rest afterwards',
        wrong: [
          'Move `RUN npm ci` to the last line so it runs after the build step',
          'Merge both `RUN` lines into one so that fewer layers are created',
          'Replace `npm ci` with `npm install` so missing packages are skipped',
        ],
        why: 'Docker reuses a layer only while the instruction and its inputs are unchanged. `COPY . .` takes in the whole source tree, so any edit invalidates it and everything below, including the install. Copying just the manifest and lock file before installing means the install layer is rebuilt only when dependencies change. Fewer layers or a different npm command do not change what invalidates the cache.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-artifacts-containers-multi-stage',
    4,
    'Only the last stage becomes the image. What crosses from one stage to the next?',
    [
      {
        key: 'final-contents',
        question:
          'A developer builds the image below and is asked whether the Go compiler and the source code are shipped to production. What is in the final image?',
        code: plain(`FROM public.ecr.aws/docker/library/golang:1.24 AS build
WORKDIR /src
COPY . .
RUN go build -o /out/thumbnailer ./cmd/thumbnailer

FROM public.ecr.aws/amazonlinux/amazonlinux:2023-minimal
COPY --from=build /out/thumbnailer /usr/local/bin/thumbnailer
USER 1001
ENTRYPOINT ["/usr/local/bin/thumbnailer"]`),
        correct:
          'The minimal base image plus the compiled binary; the compiler and the source stay in the discarded build stage',
        wrong: [
          'Both stages stacked together, so the compiler and source are present but hidden',
          'Only the compiled binary, because the second `FROM` line is ignored after a named stage',
          'The Go image with the binary added, because the first `FROM` decides the base image',
        ],
        why: 'In a multi-stage build each `FROM` starts a new image, and only the last stage is tagged as the result. Files reach it solely through `COPY --from`. Here that is one binary on a minimal base, which makes the image smaller and leaves build tools and source out of production. Earlier stages are not layered underneath the final one.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-artifacts-containers-ecr-push',
    3,
    'Docker needs to know which registry to talk to and needs credentials for it. Which of the two is missing?',
    [
      {
        key: 'not-logged-in',
        difficulty: 2,
        question:
          'A developer with valid AWS credentials and permission to push runs the commands below for the first time on a new laptop. What is missing?',
        code: plain(`$ docker tag ledger-api:3.2.0 ${REGISTRY}/ledger-api:3.2.0
$ docker push ${REGISTRY}/ledger-api:3.2.0
The push refers to repository [${REGISTRY}/ledger-api]
no basic auth credentials`),
        correct:
          'Docker has not been logged in to the registry with a token from `aws ecr get-login-password`',
        wrong: [
          'The image must be tagged `latest` before a private repository accepts it',
          'The repository policy must first make the repository public for pushes',
          'The AWS CLI must be configured with the registry URI as its default Region',
        ],
        why: 'Docker does not use AWS credentials by itself. `aws ecr get-login-password` returns a temporary token that is piped to `docker login --username AWS --password-stdin` for the registry host; after that pushes and pulls are authorized by IAM. The tag name is free to choose, a private repository stays private, and the Region is already part of the registry host name.',
      },
      {
        key: 'wrong-registry',
        question:
          'Docker is logged in to the Amazon ECR registry, and the repository `geo-lookup` exists there. The push below is rejected. Why?',
        code: plain(`$ docker build -t geo-lookup:2026.11.4 .
$ docker push geo-lookup:2026.11.4
The push refers to repository [docker.io/library/geo-lookup]
denied: requested access to the resource is denied`),
        correct:
          'The image name lacks the ECR registry host, so Docker sends it to its default public registry',
        wrong: [
          'The ECR login token expired between the build and the push command',
          'A tag that contains dots is not accepted by private ECR repositories',
          'The repository has tag immutability turned on and the tag already exists',
        ],
        why: 'The first part of an image name is the registry. Without one, Docker assumes its default registry, as the log line shows. The image has to be tagged as `<account>.dkr.ecr.<region>.amazonaws.com/geo-lookup:2026.11.4` and pushed under that name. An expired token or an existing immutable tag would produce errors from the ECR registry, and dots are valid in tags.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-artifacts-containers-ecr-select',
    2,
    'Think about what the registry must know before it accepts layers: who you are and where the image belongs.',
    [
      {
        key: 'push-requirements',
        question:
          'A team pushes its first image to a private Amazon ECR repository from a build server. No repository creation template is defined. Which statements are correct?',
        right: [
          'The Docker client must log in with a temporary token obtained through the AWS CLI',
          'The image must be tagged with the registry host and repository name before the push',
        ],
        wrong: [
          'The registry creates a missing repository on the first push without further setup',
          'The login token stays valid until the IAM role that requested it is deleted',
          'The image must be scanned and free of findings before the registry stores it',
        ],
        why: 'A push needs an authenticated Docker client (a token from `aws ecr get-login-password`, valid for a limited number of hours) and an image name that starts with the registry host and repository. The repository must already exist unless a creation template says otherwise. Scanning happens after an image is stored and does not gate the push.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-artifacts-containers-tag-immutability',
    3,
    'A tag is a label that can be moved unless the repository forbids it. What does each side of that trade give you?',
    [
      {
        key: 'tag-exists',
        question:
          'A pipeline pushes every build as `release`. After the repository setting below was applied, the second build fails with `ImageTagAlreadyExistsException`. What should the pipeline do?',
        code: plain(
          'aws ecr put-image-tag-mutability --repository-name cart-service --image-tag-mutability IMMUTABLE',
        ),
        correct:
          'Push each build under a unique tag, such as the commit ID, and deploy that exact tag',
        wrong: [
          'Delete the repository before each build so that the tag is free again',
          'Retry the push, because the exception is a throttling error that clears up',
          'Log in to the registry again, because the token no longer covers the tag',
        ],
        why: 'With immutable tags a tag can never be pointed at a different image, which is the purpose: a tag then identifies one build forever. The pipeline should produce a new tag per build (commit ID, build number, version) and pass it to the deployment. Deleting the repository throws away the history, and neither retries nor a new login change the rule.',
      },
      {
        key: 'latest-drift',
        difficulty: 5,
        question:
          'An Amazon ECS service ran four tasks from the image reference below. A teammate pushed an untested build to the same tag for a demo, without deploying. That night the service scaled out, and the new tasks behaved differently from the old ones. Which change prevents this class of problem with the least ongoing effort?',
        code: json(`{
  "containerDefinitions": [
    {
      "name": "pricing",
      "image": "${REGISTRY}/pricing:latest",
      "essential": true
    }
  ]
}`),
        correct:
          'Make the repository tags immutable and reference a unique tag per build in each task definition revision',
        wrong: [
          'Keep the `latest` tag and force a new deployment of the service after every push',
          'Keep the `latest` tag and add a lifecycle policy that expires all images but the newest',
          'Make the repository tags immutable and keep `latest` as the tag in the task definition',
        ],
        why: 'A mutable tag is resolved when a task starts, so tasks started at different times can run different images. A unique tag per build recorded in the task definition revision pins every task of that revision to one image, and immutability stops anyone from moving the tag. Forcing deployments still lets scale-out pull whatever was pushed last, a lifecycle policy only deletes images, and an immutable `latest` could never be updated at all.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-artifacts-containers-tagging-select',
    3,
    'Ask of each practice: could you say, a month later, exactly which commit a running container came from?',
    [
      {
        key: 'traceable-images',
        question:
          'A team wants every running container to be traceable to the commit it was built from, and wants a rollback to redeploy exactly the earlier build. Which practices support that?',
        right: [
          'Tagging each image with the commit ID or build number that produced it',
          'Turning on tag immutability so a pushed tag cannot be moved to another image',
        ],
        wrong: [
          'Pushing every build as `latest` and reading the push time to find the commit',
          'Reusing one tag per environment, such as `prod`, and overwriting it on release',
          'Expiring every image except the newest one as soon as a build finishes',
        ],
        why: 'Traceability needs a one-to-one link between a tag and a build, and rollback needs the earlier image to still exist under a name that cannot have changed. Unique tags plus immutability give both. `latest` and per-environment tags are overwritten, so the earlier build is no longer addressable, and expiring everything but the newest image removes the rollback target.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-artifacts-containers-lifecycle-policy',
    3,
    'For each rule, work out which images it selects and what the count means; then let the rule with the lower priority number win.',
    [
      {
        key: 'storage-growth',
        difficulty: 2,
        question:
          'A repository receives a new image on every commit and its storage bill keeps growing. Nobody has time to delete old images by hand. Which Amazon ECR feature addresses this?',
        correct: 'A lifecycle policy on the repository that expires images by age or count',
        wrong: [
          'Tag immutability on the repository so that old tags are released',
          'Enhanced scanning on the registry so that unused images are flagged',
          'A repository policy that denies pulls of images older than a month',
        ],
        why: 'A lifecycle policy holds rules that select images (by tag status, tag pattern, age or count) and expire them automatically, which keeps storage bounded without manual work. Immutability stops tags from being overwritten, scanning reports vulnerabilities, and a repository policy controls who may access the repository; none of them removes images.',
      },
      {
        key: 'read-rule',
        question: 'What does the lifecycle policy below do to the repository it is attached to?',
        code: json(`{
  "rules": [
    {
      "rulePriority": 1,
      "description": "clean up",
      "selection": {
        "tagStatus": "untagged",
        "countType": "sinceImagePushed",
        "countUnit": "days",
        "countNumber": 14
      },
      "action": { "type": "expire" }
    }
  ]
}`),
        correct: 'It expires images that have no tag once they were pushed more than 14 days ago',
        wrong: [
          'It expires every image, tagged or not, that was pushed more than 14 days ago',
          'It keeps the 14 newest untagged images and expires all older untagged ones',
          'It removes the tags from images that were pushed more than 14 days ago',
        ],
        why: 'The selection is limited to untagged images, typically the ones left behind when a tag moves to a newer build, and `sinceImagePushed` with a unit of days measures age. Tagged images are untouched. Keeping a number of images would use `imageCountMoreThan`, and the `expire` action deletes images; it never edits tags.',
      },
      {
        key: 'priority',
        difficulty: 5,
        question:
          'The policy below is attached to a repository. Image A is tagged `prod-118`, was pushed 45 days ago and is the fourth newest image whose tag starts with `prod`. Image B is tagged `pr-907` and was pushed 45 days ago. What happens to them?',
        code: json(`{
  "rules": [
    {
      "rulePriority": 1,
      "selection": {
        "tagStatus": "tagged",
        "tagPrefixList": ["prod"],
        "countType": "imageCountMoreThan",
        "countNumber": 10
      },
      "action": { "type": "expire" }
    },
    {
      "rulePriority": 2,
      "selection": {
        "tagStatus": "any",
        "countType": "sinceImagePushed",
        "countUnit": "days",
        "countNumber": 30
      },
      "action": { "type": "expire" }
    }
  ]
}`),
        correct:
          'A is kept, because it matches rule 1 and is within its count; B is expired by rule 2',
        wrong: [
          'A and B are both expired by rule 2, because both are older than 30 days',
          'A and B are both kept, because rule 1 is evaluated first and expires nothing',
          'A is expired by rule 2 and B is kept, because rule 2 applies to matched tags',
        ],
        why: 'Rules are applied by priority, lowest number first, and an image that matches the tag selection of a rule cannot be expired by a rule with a lower priority. Image A belongs to rule 1, which only expires `prod` images beyond the ten newest, so A survives even though it is older than 30 days. Image B matches only the catch-all rule and is expired by age.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-artifacts-containers-lifecycle-select',
    4,
    'Separate what a lifecycle policy guarantees from what people assume it does.',
    [
      {
        key: 'policy-facts',
        question:
          'A developer is about to attach a new lifecycle policy to a repository that holds the images production runs. Which statements should guide the rollout?',
        right: [
          'The lifecycle policy preview shows which images the rules would affect before they apply',
          'After the policy is applied, matching images are removed within about a day, without a prompt',
        ],
        wrong: [
          'Rules run in the order they are written in the JSON, whatever their priority numbers say',
          'An image that a running task still uses is skipped by the policy until the task stops',
          'One policy attached to a repository also governs every other repository in the registry',
        ],
        why: 'A lifecycle policy acts on its own repository, applies rules by priority number, and expires what matches without asking, so the preview is the safe way to see the effect first. It knows nothing about running tasks: an image that production still references can be expired, and the next task start then fails to pull it. That is why count-based rules that keep recent release images are common.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-artifacts-containers-image-scanning',
    1,
    'Scanning inspects what is inside an image. What is it looking for, and how often?',
    [
      {
        key: 'scan-on-push',
        question:
          'A repository in Amazon ECR has scan on push turned on. What happens when a new image is pushed?',
        correct:
          'The image is checked for known software vulnerabilities and the findings are listed',
        wrong: [
          'The image is run in a sandbox and rejected when its start command fails',
          'The image is compared with the Dockerfile and rejected when they differ',
          'The image is compressed again and its unused layers are removed',
        ],
        why: 'Image scanning compares the packages in an image with databases of known vulnerabilities (CVEs) and reports findings by severity. It does not execute the image, it has no access to the Dockerfile, and it does not change the image. Acting on the findings, for example failing a pipeline on critical ones, is up to the team.',
      },
      {
        key: 'enhanced',
        difficulty: 2,
        question:
          'A team wants images that are already stored to be scanned again automatically when new vulnerabilities are published, including vulnerabilities in programming language packages. Which scanning option provides that?',
        correct: 'Enhanced scanning, which uses Amazon Inspector to scan continuously',
        wrong: [
          'Basic scanning with scan on push turned on for the repository',
          'Basic scanning started by hand from the console after each release',
          'A lifecycle policy that expires images when their scan results age',
        ],
        why: 'Basic scanning looks at operating system packages when an image is pushed or when someone starts a scan. Enhanced scanning hands the work to Amazon Inspector, which covers operating system and programming language packages and rescans stored images as new vulnerabilities appear. Lifecycle policies select images by tag, age or count and know nothing about scan results.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-artifacts-containers-dependencies',
    3,
    'An artifact should be the same every time it is built from the same commit, and safe to copy anywhere. What breaks each property?',
    [
      {
        key: 'lock-file',
        difficulty: 2,
        question:
          'Two builds of the same commit, a week apart, produced images that behave differently. The Dockerfile contains the lines below, and `package-lock.json` is listed in `.dockerignore`. What makes the build repeatable?',
        code: plain(`COPY package.json ./
RUN npm install`),
        correct:
          'Copy the lock file into the build and install with `npm ci`, which uses exactly the locked versions',
        wrong: [
          'Run `npm install` twice in a row so that the second run confirms the versions',
          'Add `npm update` after the install so that both builds end on the newest versions',
          'Tag both images with the same version number so that they count as identical',
        ],
        why: 'A manifest usually allows version ranges, so installing without a lock file resolves to whatever is newest on the day of the build. The lock file records the exact version of every direct and transitive dependency, and `npm ci` installs precisely that set and fails when manifest and lock disagree. Updating or repeating the install keeps the result dependent on the build date, and a tag does not change the contents.',
      },
      {
        key: 'secret-in-layer',
        difficulty: 4,
        question:
          'A reviewer objects to the Dockerfile below even though the token file is removed in the last step. The image is pushed to a repository that several teams can pull. What is the problem and the fix?',
        code: plain(`FROM public.ecr.aws/docker/library/node:22-slim
WORKDIR /app
COPY .npmrc-with-token /root/.npmrc
COPY package*.json ./
RUN npm ci
RUN rm /root/.npmrc
COPY dist ./dist
CMD ["node", "dist/main.js"]`),
        correct:
          'The token remains readable in the earlier layer; supply it during the build with a secret mount so it is never stored in a layer',
        wrong: [
          'The token is gone after `rm`; the only issue is the extra layer, so merge the two `RUN` lines',
          'The token remains readable in the earlier layer; fix it by turning on tag immutability for the repository',
          'The token is gone after `rm`; the issue is that `npm ci` must run before any `COPY` instruction',
        ],
        why: 'Image layers are additive: deleting a file in a later layer hides it but the layer that added it still ships with the image, and anyone who can pull the image can extract it. Credentials needed only at build time should be passed with a build secret mount (or the image should fetch from a private registry using a short-lived token outside the layers). Tag immutability and instruction order do not remove data from a layer.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-artifacts-containers-codeartifact',
    2,
    'Which service stores packages that a package manager installs, as opposed to container images or source code?',
    [
      {
        key: 'private-packages',
        question:
          'Several teams share internal npm libraries and want builds to fetch public packages through a store the company controls, using IAM for access. Which AWS service is built for this?',
        correct:
          'AWS CodeArtifact, with a repository that has an upstream connection to the public registry',
        wrong: [
          'Amazon ECR, with one private repository for each internal npm library',
          'AWS CodeBuild, with the libraries listed in the cache section of the buildspec',
          'AWS Systems Manager Parameter Store, with each library stored as a parameter',
        ],
        why: 'CodeArtifact is a managed repository for software packages (npm, Maven, PyPI, NuGet and others). Teams publish private packages to it, and a repository can fetch and keep copies of public packages through an external connection, so package managers use one endpoint authorized by IAM. ECR stores container images, a CodeBuild cache only speeds up one project, and Parameter Store holds configuration values.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-artifacts-containers-buildspec',
    3,
    'Follow the phases in order, then look at what the build hands on: environment values in, files out.',
    [
      {
        key: 'missing-artifact',
        question:
          'A pipeline builds with the buildspec below and then deploys to Amazon ECS with the standard ECS deploy action, which reports that it cannot find `imagedefinitions.json` in its input artifact. The image itself is in the repository. What should be changed?',
        code: yaml(`version: 0.2
phases:
  pre_build:
    commands:
      - aws ecr get-login-password | docker login --username AWS --password-stdin $REGISTRY
      - TAG=$CODEBUILD_RESOLVED_SOURCE_VERSION
  build:
    commands:
      - docker build -t $REGISTRY/notifier:$TAG .
  post_build:
    commands:
      - docker push $REGISTRY/notifier:$TAG
      - printf '[{"name":"notifier","imageUri":"%s"}]' $REGISTRY/notifier:$TAG > imagedefinitions.json`),
        correct:
          'Add an `artifacts` section that lists `imagedefinitions.json`, so the file becomes the build output',
        wrong: [
          'Move the `printf` command to the `install` phase, so the file exists before the build',
          'Rename the file to `buildspec.json`, because the deploy action reads the build specification',
          'Add the file name to a `cache` section, so the next pipeline stage can restore it',
        ],
        why: 'Files created during a build stay in the build container unless the `artifacts` section names them; only those files are uploaded as the output artifact that later pipeline actions receive. The standard ECS deploy action reads the container name and image URI from `imagedefinitions.json` in that artifact. The phase that writes the file is fine, and a cache serves later builds of the same project, not other pipeline stages.',
      },
      {
        key: 'variable-precedence',
        difficulty: 4,
        question:
          'The buildspec below is used by a build project whose settings define the environment variable `TARGET_ENV` with the value `staging`. A developer starts a build from the console without overriding anything. What does the build print, and where should a one-time different value be supplied?',
        code: yaml(`version: 0.2
env:
  variables:
    TARGET_ENV: dev
phases:
  build:
    commands:
      - echo "Packaging for $TARGET_ENV"`),
        correct:
          '`Packaging for staging`; a one-time value goes into the environment variable override of the start-build request',
        wrong: [
          '`Packaging for dev`; a one-time value goes into the environment variable override of the start-build request',
          '`Packaging for staging`; a one-time value requires editing the buildspec, which takes precedence when it changes',
          '`Packaging for dev`; a one-time value requires editing the build project, which the buildspec then overrides',
        ],
        why: 'When the same variable is defined in several places, the value in the start-build call wins, then the build project definition, and the buildspec has the lowest precedence. The project setting therefore replaces `dev` with `staging`, and a single build can use another value through an override without touching the project or the repository.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-artifacts-containers-source-connection',
    4,
    'A connection is a resource that stands between AWS and the Git provider. Who authorized it, and what does it hand to the next action?',
    [
      {
        key: 'no-stored-token',
        difficulty: 2,
        question:
          'A pipeline should start when commits are pushed to a GitHub repository. The team does not want to store a personal access token anywhere in AWS. What should the source action use?',
        correct:
          'A connection created with AWS CodeConnections and authorized through the provider app',
        wrong: [
          'An IAM user whose access keys are saved as secrets in the GitHub repository',
          'A copy of the repository in Amazon S3 that developers upload after each commit',
          'A Secrets Manager secret that holds the GitHub password of the team lead',
        ],
        why: 'AWS CodeConnections (formerly AWS CodeStar Connections) creates a connection resource that is authorized once through an app installed at the provider. Pipelines and builds refer to its ARN, IAM controls who may use it, and no token is kept in the pipeline. Access keys in GitHub solve the opposite direction, and manual uploads or a personal password are neither automatic nor safe.',
      },
      {
        key: 'pending',
        question:
          'A pipeline and its GitHub connection were created from a CloudFormation template. The stack is complete, but pushes to the branch do not start the pipeline, and the connection shows the status below. What is the next step?',
        code: plain(`$ aws codeconnections get-connection --connection-arn arn:aws:codeconnections:eu-west-1:${ACCOUNT}:connection/4f1c2a9e-example
{
  "Connection": {
    "ConnectionName": "storefront-github",
    "ProviderType": "GitHub",
    "ConnectionStatus": "PENDING"
  }
}`),
        correct:
          'Open the connection in the console and complete the authorization with the provider, which makes it available',
        wrong: [
          'Run the same CLI command again with a flag that sets the connection status to available',
          'Delete the stack and deploy it again, because the status is only evaluated at creation',
          'Change the pipeline to poll the repository, because webhooks need a public pipeline',
        ],
        why: 'A connection created through the CLI or CloudFormation starts as pending: AWS knows about it, but nobody has yet approved access at the provider. The handshake needs a person and is completed in the console, after which the status becomes available and the source action starts on pushes. It cannot be completed from the CLI, and recreating the stack produces another pending connection.',
      },
      {
        key: 'full-clone',
        difficulty: 5,
        question:
          'A build step derives the version from Git history with `git describe --tags` and fails with "not a git repository". The source action is configured as below, and the build action is AWS CodeBuild. Which change makes the history available to the build?',
        code: yaml(`Name: Source
ActionTypeId:
  Category: Source
  Owner: AWS
  Provider: CodeStarSourceConnection
  Version: '1'
Configuration:
  ConnectionArn: arn:aws:codeconnections:eu-west-1:${ACCOUNT}:connection/4f1c2a9e-example
  FullRepositoryId: example-org/storefront
  BranchName: main
  OutputArtifactFormat: CODE_ZIP
OutputArtifacts:
  - Name: SourceOutput`),
        correct:
          'Set `OutputArtifactFormat` to `CODEBUILD_CLONE_REF` and allow the CodeBuild role to use the connection',
        wrong: [
          'Keep `CODE_ZIP` and run `git fetch --unshallow` as the first command of the build',
          'Keep `CODE_ZIP` and set `DetectChanges` to `false` so the full repository is exported',
          'Set `OutputArtifactFormat` to `CODEBUILD_CLONE_REF` and remove the connection ARN from the action',
        ],
        why: 'The default output is a ZIP file of the files at one commit, with no `.git` directory, so no Git command can work on it and there is nothing to unshallow. With `CODEBUILD_CLONE_REF` the action passes a reference instead, and CodeBuild clones the repository with its metadata; for that the CodeBuild service role needs permission to use the connection. `DetectChanges` only controls automatic starts, and the action cannot work without its connection.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-artifacts-containers-repository-select',
    3,
    'Sort the files into inputs a build needs in order to be repeatable, and outputs or secrets that a build produces or consumes.',
    [
      {
        key: 'what-to-commit',
        question:
          'A team sets up the repository that its build project and pipeline will use as their source. Which items belong in the repository so that any commit can be rebuilt the same way?',
        right: [
          'The dependency lock file that records exact package versions',
          'The Dockerfile and the `buildspec.yml` that describe how to build',
        ],
        wrong: [
          'The `node_modules` directory produced by the last local install',
          'A `.env` file with the production database password for convenience',
          'The exported image archive of the build that is currently deployed',
        ],
        why: 'A build is repeatable when its instructions and its exact inputs are versioned with the code: the build definition files and the lock file. Installed dependencies and built images are outputs that the build recreates and that belong in a package store or registry. Credentials never belong in source control; they are injected when the application is deployed or started.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-artifacts-containers-dockerfile-select',
    4,
    'For each change, ask whether it removes something from the shipped image or reduces what the process can do.',
    [
      {
        key: 'harden-image',
        question:
          'The image built from the Dockerfile below is large and runs as root. Which changes make the production image smaller or reduce what a compromised process could do?',
        code: plain(`FROM public.ecr.aws/docker/library/node:22
WORKDIR /app
COPY . .
RUN npm install
RUN npm run build
EXPOSE 8080
CMD ["node", "dist/index.js"]`),
        right: [
          'Build in one stage and copy only `dist` and production dependencies into a slim final stage',
          'Add a `USER` instruction so the application runs under an unprivileged account',
        ],
        wrong: [
          'Change the base image tag from `22` to `latest` so that patches arrive on their own',
          'Add `EXPOSE 22` and install an SSH server so that issues can be debugged in place',
          'Add a second `CMD` line that deletes the source directory when the container starts',
        ],
        why: 'A multi-stage build leaves compilers, development dependencies and source code behind, and a non-root user limits the damage of a compromised process. A floating `latest` base makes builds unrepeatable, an SSH server adds software and an open door, and only the last `CMD` in a Dockerfile takes effect, so a second one would replace the application start instead of cleaning up.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-artifacts-containers-buildspec-select',
    3,
    'Think of the buildspec as a script with fixed chapters and a declared list of inputs and outputs.',
    [
      {
        key: 'buildspec-facts',
        question:
          'A developer reads the `buildspec.yml` of an AWS CodeBuild project for the first time. Which statements about buildspec files are correct?',
        right: [
          'The phases run in the order `install`, `pre_build`, `build`, `post_build`',
          'Values referenced under `secrets-manager` are fetched for the build and masked in its logs',
        ],
        wrong: [
          'Values under `variables` override a variable of the same name on the build project',
          'Files written during the build are passed on even when `artifacts` does not list them',
          'Commands of one phase run in parallel, so their order in the file has no meaning',
        ],
        why: 'A buildspec has fixed phase names that run in a fixed order, and the commands inside a phase run one after another. Secrets are referenced, not written into the file, and CodeBuild hides their values in the logs. A variable in the buildspec has the lowest precedence, below the build project and a start-build override, and only files named under `artifacts` become build output.',
      },
    ],
  ),
];

// DVA-C03 3.1.4, 3.1.5
const configurationStages: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-configuration-stages-store-choice',
    2,
    'Classify the value first: a secret that must change on a schedule, a plain setting, or behavior that should change gradually while the code keeps running.',
    [
      {
        key: 'rotating-password',
        difficulty: 1,
        question:
          'An application needs a database password that is replaced automatically every 30 days without a code deployment. Which service is designed for storing it?',
        correct: 'AWS Secrets Manager, with rotation configured for the secret',
        wrong: [
          'AWS AppConfig, with the password stored in a feature flag',
          'A Lambda environment variable, edited by an administrator every month',
          'An API Gateway stage variable, with one value for each stage',
        ],
        why: 'Secrets Manager stores credentials encrypted and can rotate them on a schedule by running a rotation function that changes the password in the database and in the secret. AppConfig is for application configuration and feature flags, an environment variable is static until someone edits it, and stage variables are plain text settings of an API stage that are not meant for secrets.',
      },
      {
        key: 'plain-setting',
        question:
          'A service needs the base URL of a partner API, which differs between `test` and `prod` and is not sensitive. The team wants a managed store with IAM access control and no additional charge for a small text value. Which option fits?',
        correct:
          'A standard `String` parameter in Systems Manager Parameter Store for each environment',
        wrong: [
          'A secret in AWS Secrets Manager for each environment, with rotation turned off',
          'A constant in the source code that is switched before each build',
          'A customer managed key in AWS KMS whose description holds the URL',
        ],
        why: 'Parameter Store keeps configuration values under names such as `/billing/test/partner-url`, controls access with IAM, and standard parameters cost nothing extra. Secrets Manager would work but charges per secret and adds features a public URL does not need. A constant in code forces a different build per environment, and KMS manages encryption keys, not settings.',
      },
      {
        key: 'gradual-flag',
        difficulty: 3,
        question:
          'A team wants to turn on a new checkout flow for running Lambda functions gradually, watch an error alarm while it spreads, and have the change undone automatically if the alarm fires. No code should be redeployed. Which service provides this?',
        correct: 'AWS AppConfig, deploying a feature flag with a gradual deployment strategy',
        wrong: [
          'Parameter Store, updating a `String` parameter that the functions read',
          'Secrets Manager, storing the flag as a secret with a rotation schedule',
          'Lambda environment variables, updated on the function by a script',
        ],
        why: 'AppConfig deploys configuration the way a careful release deploys code: a deployment strategy spreads the new value over time, CloudWatch alarms attached to the environment are watched, and an alarm rolls the configuration back. A parameter or secret update is visible to every reader at once with no monitoring, and changing environment variables updates the function configuration in one step.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-configuration-stages-store-select',
    3,
    'Both stores encrypt and both use IAM. Look for what only the dedicated secrets service does.',
    [
      {
        key: 'secrets-manager-extras',
        question:
          'A team compares AWS Secrets Manager with `SecureString` parameters in Parameter Store for database credentials. Which capabilities does Secrets Manager add?',
        right: [
          'Built-in rotation of a secret on a schedule through a rotation function',
          'Replication of a secret to other AWS Regions that is managed by the service',
        ],
        wrong: [
          'Encryption of the stored value with a key from AWS KMS',
          'Access control for reading the value through IAM policies',
          'Retrieval of the current value through an AWS SDK call at run time',
        ],
        why: 'Encryption with KMS, IAM authorization and SDK retrieval exist in both services, so they do not decide the choice. What Secrets Manager adds is lifecycle management for secrets: scheduled rotation with a rotation function and managed replication to other Regions. That is why rotating credentials usually live there and plain or rarely changing values in Parameter Store.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-configuration-stages-parameter-hierarchy',
    3,
    'Look at the parameter type and at which service has to act before the plain value can be returned.',
    [
      {
        key: 'by-path',
        difficulty: 2,
        question:
          'At startup a service must load every setting stored under the names below for the environment it runs in. Which single Parameter Store operation is intended for that?',
        code: plain(`/inventory/prod/db/host
/inventory/prod/db/port
/inventory/prod/cache/ttl-seconds
/inventory/test/db/host`),
        correct: '`GetParametersByPath` on `/inventory/prod` with the recursive option',
        wrong: [
          '`GetParameter` on `/inventory/prod/*` with a wildcard in the name',
          '`DescribeParameters` on `/inventory`, which returns names and values',
          '`GetParameterHistory` on `/inventory/prod/db/host` for all versions',
        ],
        why: 'Names with slashes form a hierarchy, and `GetParametersByPath` returns the parameters under a path; with the recursive option it includes deeper levels such as `db/host`. `GetParameter` takes one exact name and has no wildcards, `DescribeParameters` returns metadata without values, and the history operation lists old versions of a single parameter.',
      },
      {
        key: 'ciphertext',
        question:
          'A function passes the `Value` from the response below to its database driver, and the login fails. The stored password is correct. What should the code change?',
        code: plain(`$ aws ssm get-parameter --name /inventory/prod/db/password
{
  "Parameter": {
    "Name": "/inventory/prod/db/password",
    "Type": "SecureString",
    "Value": "AQICAHhQ3mJx0example0ciphertext0Zk1Jw==",
    "Version": 4
  }
}`),
        correct: 'Request the parameter with decryption turned on, so the plain value is returned',
        wrong: [
          'Decode the value from Base64 in the function before using it',
          'Change the parameter type to `StringList` so the value is split',
          'Read version 3 of the parameter, because version 4 is corrupted',
        ],
        why: 'A `SecureString` is stored encrypted with a KMS key. Unless the request asks for decryption (`WithDecryption` in the SDK, `--with-decryption` in the CLI), Parameter Store returns the ciphertext. Base64 decoding yields encrypted bytes, not the password, a `StringList` is a comma-separated plain value, and nothing in the response suggests a damaged version.',
      },
      {
        key: 'kms-denied',
        difficulty: 4,
        question:
          'A function reads `/inventory/prod/db/host` (a `String`) successfully, but reading the `SecureString` below fails with the error shown. The parameter is encrypted with a customer managed key. The role policy allows `ssm:GetParameter` on `/inventory/prod/*`. What is missing?',
        code: plain(`AccessDeniedException: User: arn:aws:sts::${ACCOUNT}:assumed-role/inventory-fn-role/inventory-sync
is not authorized to perform: kms:Decrypt on resource:
arn:aws:kms:eu-west-1:${ACCOUNT}:key/1a2b3c4d-example`),
        correct:
          'Permission for the role to use the key for decryption, in its policy or the key policy',
        wrong: [
          'Permission for `ssm:GetParametersByPath`, which secure values require',
          'An advanced-tier parameter, because standard parameters cannot be decrypted',
          'A VPC endpoint for Systems Manager, because secure values stay private',
        ],
        why: 'Returning a decrypted `SecureString` involves two services: Systems Manager must be allowed to return the parameter, and the caller must be allowed to decrypt with the KMS key that protects it. With a customer managed key that permission has to be granted explicitly. The error names `kms:Decrypt`, so neither another SSM action, nor the tier, nor the network path is the cause.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-configuration-stages-parameter-tiers',
    3,
    'The tiers differ in how large a value may be and in what can be attached to a parameter.',
    [
      {
        key: 'value-too-large',
        question:
          'A team stores a routing table as one JSON document of about 6 KB in a standard parameter, and the write is rejected because the value is too large. The document should stay in one parameter. What is the appropriate change?',
        correct:
          'Create the parameter in the advanced tier, which allows larger values for a charge',
        wrong: [
          'Change the type to `SecureString`, because encrypted values may be larger',
          'Change the type to `StringList`, because lists are stored in chunks',
          'Request a quota increase for the value size of standard parameters',
        ],
        why: 'Standard parameters hold values up to 4 KB; advanced parameters hold up to 8 KB, can carry parameter policies such as expiration, and are charged. The type does not change the size limit, and the limit of the standard tier is fixed. A document that grows much further is a sign that AppConfig or Amazon S3 is the better home.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-configuration-stages-parameter-select',
    3,
    'Keep to what a parameter store is: named values, optionally encrypted, read on request.',
    [
      {
        key: 'parameter-store-facts',
        question:
          'A developer documents how the team uses Systems Manager Parameter Store for environment settings. Which statements are accurate?',
        right: [
          'A `SecureString` value is encrypted with a KMS key and decrypted on request',
          'Names such as `/app/prod/key` form a hierarchy that can be read by path',
        ],
        wrong: [
          'A changed value is rolled out to readers in steps with a bake time',
          'A standard parameter rotates its value on a schedule that the store runs',
          'A parameter can only be read by code that runs on Amazon EC2 instances',
        ],
        why: 'Parameter Store offers `String`, `StringList` and `SecureString` values, hierarchical names and IAM-controlled reads from any code with credentials. It has no deployment strategy, so a new value is what every reader gets on its next request; gradual rollout with bake time is AWS AppConfig. Scheduled rotation is a Secrets Manager feature.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-configuration-stages-appconfig-deployment',
    4,
    'Follow one configuration change through its stages: checked, spread over time, watched, then either kept or undone.',
    [
      {
        key: 'bake-time',
        difficulty: 3,
        question:
          'A configuration is deployed with the strategy below, and an alarm is attached to the AWS AppConfig environment. The alarm goes into the ALARM state 20 minutes after all targets received the new configuration. What happens?',
        code: plain(`Deployment strategy: AppConfig.Linear20PercentEvery6Minutes
  Deployment type:  Linear
  Step percentage:  20
  Deployment time:  30 minutes
  Bake time:        30 minutes`),
        correct:
          'The deployment is still in its bake time, so AppConfig rolls back to the previous configuration',
        wrong: [
          'The deployment finished after 30 minutes, so the alarm has no effect on it',
          'The deployment pauses at its current step until someone resumes or stops it',
          'The deployment restarts from the first 20 percent step with the same data',
        ],
        why: 'After the last step reaches all targets, the bake time begins: AppConfig keeps watching the alarms of the environment for that period before it marks the deployment complete. An alarm during the rollout or the bake time triggers an automatic rollback to the previous configuration version. Twenty minutes into a thirty-minute bake time is still inside that window.',
      },
      {
        key: 'validator',
        question:
          'A free-form configuration with the content below was deployed, and every function that parsed it failed, because the code expects a number. Which AWS AppConfig feature would have stopped this version before any target received it?',
        code: json(`{
  "maxItemsPerOrder": "fifty",
  "expressShipping": true
}`),
        correct:
          'A validator on the configuration profile, such as a JSON Schema that requires a number',
        wrong: [
          'A slower deployment strategy, so that fewer functions receive the value at first',
          'A CloudWatch alarm on the environment, so that the deployment is rolled back',
          'A longer bake time, so that errors are noticed before the deployment completes',
        ],
        why: 'Validators check the configuration data itself: a JSON Schema validates structure and types, and a Lambda validator can check meaning. A version that fails validation is not deployed. A gradual strategy, an alarm and bake time all limit or undo damage after some targets already have the bad value; they are the second line of defense, not the first.',
      },
      {
        key: 'read-once',
        difficulty: 5,
        question:
          'A feature flag was changed and its AWS AppConfig deployment completed an hour ago, but a busy Lambda function still behaves as before. The function uses the AWS AppConfig Agent Lambda extension with default settings and the code below. What is the cause?',
        code: plain(`// Node.js handler file
const res = await fetch(
  'http://localhost:2772/applications/shop/environments/prod/configurations/flags',
);
const flags = await res.json(); // runs once, when the execution environment starts

export const handler = async (event) => {
  return flags.newCheckout.enabled ? checkoutV2(event) : checkoutV1(event);
};`),
        correct:
          'The flags are fetched only during initialization, so warm execution environments keep the old values; fetch from the agent inside the handler',
        wrong: [
          'The agent polls too rarely by default, so the poll interval must be lowered to a few seconds for the flags to arrive',
          'The agent serves cached data only, so the function must call the AWS AppConfig API directly on each invocation',
          'The flags are bound to the function version, so a new version must be published after every configuration deployment',
        ],
        why: 'Code outside the handler runs once per execution environment, and a busy function reuses its environments for a long time. The agent keeps a local copy of the configuration and refreshes it in the background on a short interval, so asking it on every invocation is cheap and returns current data. The polling default is well under a minute, calling the service directly gives up the cache, and configuration from AppConfig is independent of function versions.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-configuration-stages-appconfig-select',
    4,
    'AppConfig treats a configuration change like a release. Which release mechanics does that include?',
    [
      {
        key: 'appconfig-facts',
        question:
          'A team moves its feature flags from Lambda environment variables to AWS AppConfig. Which statements describe what changes for them?',
        right: [
          'A flag change reaches an environment through a deployment that follows a deployment strategy',
          'An alarm on the environment can roll a configuration deployment back during rollout and bake time',
        ],
        wrong: [
          'Each configuration deployment publishes a new version of every function that reads the flags',
          'Validators run after a deployment has completed and report problems for the next deployment',
          'A deployed flag becomes visible only after the function configuration is updated to match it',
        ],
        why: 'In AppConfig, configuration is versioned and deployed to an environment with a strategy, checked by validators before it goes out, and monitored through alarms that can trigger a rollback. None of this touches the function: no new version is published and the function configuration stays as it is. The code simply reads the current configuration, usually through the agent.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-configuration-stages-lambda-env-versions',
    3,
    'A published version is a snapshot. What is inside the snapshot, and what points at it?',
    [
      {
        key: 'env-var-use',
        difficulty: 2,
        question:
          'The same function code is deployed to a test account and a production account and must write to a different DynamoDB table in each. What is the usual way to give the code the table name?',
        correct: 'An environment variable set in the function configuration of each account',
        wrong: [
          'A different handler file for each account that hard-codes the table name',
          'A tag on the function that the runtime passes to the handler as an argument',
          'A layer for each account that replaces the SDK with a preconfigured copy',
        ],
        why: 'Environment variables are key-value pairs in the function configuration that the code reads at run time, so one artifact works in every environment and only the configuration differs. Hard-coded names need a build per environment, tags are metadata that the handler does not receive, and a layer is for sharing code and libraries, not for settings.',
      },
      {
        key: 'published-snapshot',
        question:
          'Production traffic invokes the alias `live`. A developer runs the command below to raise the log level in production, but production logs do not change. Why?',
        code: plain(`$ aws lambda get-alias --function-name refunds --name live
{ "Name": "live", "FunctionVersion": "12" }

$ aws lambda update-function-configuration --function-name refunds \\
    --environment "Variables={LOG_LEVEL=debug,TABLE=refunds-prod}"`),
        correct:
          'The command changed `$LATEST`; version 12 keeps the variables it was published with until a new version is published and the alias moved',
        wrong: [
          'The command changed version 12, but the alias caches variables until it is deleted and created again',
          'The command was rejected silently, because environment variables cannot be changed after the first deployment',
          'The command changed `$LATEST`; aliases copy its variables once a day, so the change arrives later',
        ],
        why: 'Publishing a version freezes the code and the configuration, environment variables included. Configuration updates always apply to `$LATEST`, the only mutable version. To change what `live` runs, publish a new version from the updated `$LATEST` and point the alias at it. Aliases hold no variables of their own and nothing is synchronized in the background.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-configuration-stages-versions-alias-select',
    5,
    'Check each statement against two facts: versions never change, and an alias is only a pointer with an optional weight.',
    [
      {
        key: 'alias-facts',
        question:
          'A team runs `test` and `prod` aliases on one Lambda function and wants a new configuration to reach production gradually. Which statements about versions and aliases are correct?',
        right: [
          'A published version keeps the environment variables that were set when it was published',
          'An alias can send a weighted share of its invocations to a second published version',
        ],
        wrong: [
          'An alias can split its invocations between `$LATEST` and one published version',
          'An alias carries its own environment variables that override those of its version',
          'Editing the variables of a published version updates every alias that points to it',
        ],
        why: 'Versions are immutable snapshots of code and configuration, so configuration reaches production by publishing a version and moving or weighting an alias. Weighted routing works between two published versions only; `$LATEST` cannot take part. Aliases store a version pointer and routing weights, never variables, and a published version cannot be edited at all.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-configuration-stages-stage-variables',
    3,
    'Substitute the stage variable for the stage that received the request, then ask who is allowed to invoke the result.',
    [
      {
        key: 'resolve-alias',
        question:
          'A REST API method uses the integration URI below. The stage `beta` defines `fnAlias = candidate` and the stage `prod` defines `fnAlias = stable`. A client calls the method through the `prod` stage URL. What is invoked?',
        code: plain(
          `arn:aws:apigateway:eu-west-1:lambda:path/2015-03-31/functions/arn:aws:lambda:eu-west-1:${ACCOUNT}:function:quotes:\${stageVariables.fnAlias}/invocations`,
        ),
        correct: 'The version of `quotes` that the alias `stable` currently points to',
        wrong: [
          'The `$LATEST` version of `quotes`, because aliases are resolved at deployment time',
          'The version of `quotes` that the alias `candidate` points to, because it was defined first',
          'A function that is literally named `fnAlias`, because variables are not expanded in ARNs',
        ],
        why: 'Stage variables are name-value pairs of a stage, and `${stageVariables.name}` in an integration is replaced at request time with the value of the stage that received the call. On `prod` the URI ends in `quotes:stable`, so API Gateway invokes that alias and Lambda runs the version it points to. One API definition can thus serve several environments.',
      },
      {
        key: 'invoke-permission',
        difficulty: 4,
        question:
          'After the integration of a method was changed to use `${stageVariables.fnAlias}`, calls through the `prod` stage (where `fnAlias = stable`) return HTTP 500. The execution log shows the line below. The alias exists and works when invoked with the AWS CLI. What is missing?',
        code: plain(
          'Execution failed due to configuration error: Invalid permissions on Lambda function',
        ),
        correct:
          'A resource-based policy statement on the `stable` alias that lets API Gateway invoke it',
        wrong: [
          'An execution role for the function that allows it to call API Gateway',
          'A new deployment of the API to the `prod` stage with the same settings',
          'A stage variable named `fnAlias` on the `beta` stage with the same value',
        ],
        why: 'API Gateway invokes Lambda as a service principal and needs permission on the exact resource it calls. A statement that covers the unqualified function does not cover an alias. When the target is chosen by a stage variable, the console cannot add the permission automatically, so it must be granted for each alias, for example with `aws lambda add-permission` and a qualifier. The execution role governs what the function may call, not who may call it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-configuration-stages-stage-deploy',
    3,
    'A stage serves a deployment, which is a snapshot of the API taken at one moment. Which snapshot is each stage serving?',
    [
      {
        key: 'stage-url',
        difficulty: 2,
        question:
          'A regional REST API has the ID `a1b2c3d4e5` in `eu-west-1` and is deployed to a stage named `v2`. No custom domain is configured. Which URL calls its `/quotes` resource?',
        correct: '`https://a1b2c3d4e5.execute-api.eu-west-1.amazonaws.com/v2/quotes`',
        wrong: [
          '`https://v2.a1b2c3d4e5.execute-api.eu-west-1.amazonaws.com/quotes`',
          '`https://execute-api.eu-west-1.amazonaws.com/a1b2c3d4e5/v2/quotes`',
          '`https://a1b2c3d4e5.execute-api.eu-west-1.amazonaws.com/quotes?stage=v2`',
        ],
        why: 'The default invoke URL of a REST API is built from the API ID, the `execute-api` endpoint of the Region, and the stage name as the first path segment, followed by the resource path. The stage is not a subdomain, the API ID is not a path segment, and the stage is never chosen by a query string.',
      },
      {
        key: 'one-stage-only',
        difficulty: 4,
        question:
          'A developer changed the response mapping of `GET /quotes`. The console test of the method shows the new response, and so does the `dev` stage URL. The `prod` stage URL still returns the old response. Caching is off on both stages and they use identical stage variables. What explains the difference?',
        code: plain(`$ aws apigateway get-stages --rest-api-id a1b2c3d4e5 --query "item[].[stageName,deploymentId]"
[
  ["dev",  "k9x2mf"],
  ["prod", "c41pqz"]
]`),
        correct:
          'The change is contained in the deployment that `dev` serves; `prod` still points at an older deployment and needs the new one',
        wrong: [
          'The change is waiting in a propagation queue; `prod` stages receive API updates some hours after `dev` stages',
          'The change applies to the `dev` stage variables only; mapping templates are stored per stage and must be copied',
          'The change was made in the console test only; the `dev` stage shows it because test results are cached there',
        ],
        why: 'Editing methods, integrations or mapping templates changes the working copy of the API. A deployment is a snapshot of that copy, and each stage serves the deployment it points to. Here the new snapshot was deployed to `dev` only, as the different deployment IDs show. Deploying the API to `prod`, or pointing `prod` at the newer deployment, publishes the change there.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-configuration-stages-stage-settings',
    3,
    'Decide where the limit or the stored response lives: on the stage as a whole, or on one method of the stage.',
    [
      {
        key: 'method-cache-override',
        question:
          'The `prod` stage has caching turned on with the settings below, which suits the catalog. `GET /stock/{sku}` must always reflect the current stock level. What is the smallest change?',
        code: plain(`Stage: prod
  Cache status:        enabled
  Cache capacity:      1.6 GB
  Default TTL:         300 seconds
  Per-key invalidation: requires authorization`),
        correct: 'Override the stage setting for that one method and turn caching off for it',
        wrong: [
          'Turn caching off for the whole stage and add a cache inside every Lambda function',
          'Lower the default TTL of the stage to 1 second so that all methods stay current',
          'Create a second API for the stock method, because cache settings cannot differ in one stage',
        ],
        why: 'Stage-level cache settings are defaults that individual methods can override, including disabling the cache or using a different TTL. Overriding the one method keeps the benefit for the catalog. Turning caching off everywhere or shrinking the TTL for all methods gives up that benefit, and a separate API is unnecessary.',
      },
      {
        key: 'throttled',
        difficulty: 4,
        question:
          'During a sale, clients of the `prod` stage receive the response below. The Lambda function behind the API shows no throttles and no errors, and its invocation count is flat at about 100 per second. The stage settings are shown. What should be adjusted?',
        code: plain(`HTTP/1.1 429 Too Many Requests
{"message":"Too Many Requests"}

Stage: prod
  Default method throttling:  Rate 100 requests per second, Burst 50`),
        correct:
          'The throttling rate and burst configured for the stage, which is rejecting requests',
        wrong: [
          'The reserved concurrency of the function, which is rejecting the invocations',
          'The cache capacity of the stage, which is too small for the request volume',
          'The integration timeout of the method, which is too short for the function',
        ],
        why: 'API Gateway applies throttling before a request reaches the integration and answers with 429 when the configured rate and burst are exceeded. The flat invocation count at exactly the stage rate and the clean function metrics show that requests are stopped at the stage. Lambda throttling would appear in the function metrics, and neither cache size nor a timeout produces 429.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-configuration-stages-stage-select',
    3,
    'Separate what belongs to the API definition, which is frozen into a deployment, from what belongs to the stage that serves it.',
    [
      {
        key: 'stage-level-settings',
        question:
          'A developer wants to change the behavior of the `test` stage of a REST API without creating a new deployment. Which items are settings of the stage itself?',
        right: ['The values of its stage variables', 'Its throttling rate and burst limits'],
        wrong: [
          'The integration type of a method',
          'The authorizer attached to a method',
          'The resource path of a method',
        ],
        why: 'Stage variables, throttling, caching and logging are properties of a stage and apply as soon as they are saved. Resources, methods, integrations and authorizers are part of the API definition; a change to them reaches callers only when a new deployment is created for the stage.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-configuration-stages-endpoint-types',
    2,
    'Ask where the callers are: all over the world, in the same Region as the API, or inside a VPC only.',
    [
      {
        key: 'private',
        difficulty: 1,
        question:
          'Which API Gateway endpoint type makes a REST API reachable only from inside a VPC, through an interface VPC endpoint?',
        correct: 'Private',
        wrong: ['Regional', 'Edge-optimized', 'Custom domain'],
        why: 'A private API can be called only through an interface VPC endpoint, and its resource policy states which VPCs or endpoints are allowed. Regional and edge-optimized APIs are reachable from the internet (regional directly in the Region, edge-optimized through edge locations). A custom domain is a friendly name for an API, not an endpoint type.',
      },
      {
        key: 'regional',
        question:
          'All callers of an API are services that run in the same AWS Region as the API. The team does not want requests routed through edge locations first. Which endpoint type fits?',
        correct: 'Regional, which serves requests directly from the Region of the API',
        wrong: [
          'Edge-optimized, which sends requests through the nearest edge location',
          'Private, which accepts requests from any service in the same Region',
          'Regional, which copies the API to every Region for local access',
        ],
        why: 'A regional endpoint is served from the Region where the API is deployed, which is the shortest path for callers in that Region. Edge-optimized endpoints route through edge locations, which helps clients spread around the world. A private endpoint is limited to VPC endpoints, not to a Region, and a regional API exists in one Region only.',
      },
      {
        key: 'edge-certificate',
        difficulty: 4,
        question:
          'A developer creates the custom domain `api.example.com` for an edge-optimized REST API in `eu-west-1`. The certificate for the name was issued by AWS Certificate Manager in `eu-west-1`, but it cannot be selected. Why?',
        correct:
          'An edge-optimized custom domain needs its certificate in `us-east-1`; only regional ones use the Region of the API',
        wrong: [
          'An edge-optimized custom domain needs an imported certificate; issued ones only work for regional domains',
          'A custom domain can be created for regional APIs only; edge-optimized APIs keep the default URL',
          'A certificate becomes selectable after the API has been deployed to a stage named like the domain',
        ],
        why: 'Edge-optimized custom domains are served through edge locations, and the certificate for them must be in the `us-east-1` Region of AWS Certificate Manager, whatever the Region of the API. A regional custom domain uses a certificate in the same Region as the API. Both issued and imported certificates are accepted, and stage names play no part.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-configuration-stages-custom-domain',
    5,
    'A base path mapping consumes its own segment of the URL. What path is left for the API to route?',
    [
      {
        key: 'base-path',
        question:
          'The custom domain `api.example.com` has the mapping below. The Orders API defines a single resource, `/orders/{id}`, with a GET method. `GET https://api.example.com/orders/1042` returns 403 with "Missing Authentication Token", while the same request with the path `/orders/orders/1042` succeeds. The API uses no authorizer. What is the right fix?',
        code: plain(`Custom domain: api.example.com
  Base path   API           Stage
  orders      Orders API    prod
  billing     Billing API   prod`),
        correct:
          'Define the resource as `/{id}` in the Orders API (or use an empty base path), because the base path is removed before routing',
        wrong: [
          'Attach an authorizer to the method, because requests through a custom domain must carry a token',
          'Rename the stage from `prod` to `orders`, because the first path segment selects the stage',
          'Add a stage variable named `basePath` with the value `orders`, because mappings read it at request time',
        ],
        why: 'A base path mapping routes requests whose path starts with the base path to an API and stage, and that segment is not part of the path the API sees. `/orders/1042` therefore arrives as `/1042`, which matches no resource, and API Gateway answers an unknown route with this 403 message. Either the resource should not repeat the prefix, or the mapping should not add one. The message has nothing to do with authorization here.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-configuration-stages-endpoint-select',
    2,
    'Each endpoint type answers one question: by which network path do callers reach the API?',
    [
      {
        key: 'endpoint-facts',
        question:
          'A developer chooses endpoint types for several REST APIs in Amazon API Gateway. Which statements are correct?',
        right: [
          'A private API is called through an interface VPC endpoint',
          'An edge-optimized API routes callers through edge locations',
        ],
        wrong: [
          'A regional API is copied to every Region automatically',
          'An edge-optimized API is reachable from inside a VPC only',
          'A private API is the default type for a new REST API',
        ],
        why: 'The endpoint type describes how requests arrive. Edge-optimized, the default for REST APIs, sends them through edge locations, which helps callers that are far from the Region. Regional serves them in the one Region where the API is deployed. Private accepts them only through an interface VPC endpoint, so the API is not reachable from the public internet.',
      },
    ],
  ),
];

// DVA-C03 3.2.1, 3.2.2, 3.2.3, 3.2.4, 3.2.5
const testing: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-testing-sam-local',
    2,
    'Each local command emulates one thing: a single invocation, an HTTP front door, or nothing at all because it only prints a payload.',
    [
      {
        key: 'invoke-once',
        difficulty: 1,
        question:
          'A developer wants to run one function from an AWS SAM template a single time on a laptop, passing the JSON in `events/refund.json` as the event. Which command does that?',
        correct: '`sam local invoke RefundFunction --event events/refund.json`',
        wrong: [
          '`sam deploy RefundFunction --event events/refund.json`',
          '`sam validate RefundFunction --event events/refund.json`',
          '`sam local generate-event RefundFunction events/refund.json`',
        ],
        why: '`sam local invoke` runs the named function once in a local container with the given event and prints the result and logs. `sam deploy` creates or updates the stack in the cloud, `sam validate` checks the template, and `sam local generate-event` prints sample payloads for an AWS service; it does not run anything.',
      },
      {
        key: 'local-http',
        question:
          'A function is declared with the event below. The developer wants to call the route with `curl` on a laptop while editing the code, before anything is deployed. Which command provides that?',
        code: yaml(`Events:
  GetQuote:
    Type: Api
    Properties:
      Path: /quotes/{id}
      Method: get`),
        correct: '`sam local start-api`, which serves the routes of the template on a local port',
        wrong: [
          '`sam local invoke`, which keeps a web server running after the first call',
          '`sam remote invoke`, which forwards local HTTP requests to the template',
          '`sam validate --lint`, which starts the API when the template is valid',
        ],
        why: '`sam local start-api` starts a local HTTP server that emulates API Gateway for the API events in the template and invokes the functions in containers, so the route can be called with any HTTP client. `sam local invoke` performs one invocation and exits, `sam remote invoke` calls resources that are already deployed, and validation never starts anything.',
      },
      {
        key: 'local-credentials',
        difficulty: 4,
        question:
          'A function passed every `sam local invoke` test, where it ran with the administrator profile of the developer. After deployment the first real invocation logs the error below. The template is shown. What explains the difference, and what is the fix?',
        code: plain(`AccessDeniedException: User: arn:aws:sts::${ACCOUNT}:assumed-role/receipts-ReceiptFunctionRole-9XK2/receipts-fn
is not authorized to perform: dynamodb:PutItem on resource: arn:aws:dynamodb:eu-west-1:${ACCOUNT}:table/receipts

# template.yaml (excerpt)
ReceiptFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: receipt.handler
    Runtime: nodejs22.x
    Policies:
      - DynamoDBReadPolicy:
          TableName: receipts`),
        correct:
          'Local runs used the credentials of the developer, not the execution role; the role needs write access to the table',
        wrong: [
          'Local runs used the execution role too; the table must have been deleted between the test and the deployment',
          'Local runs skip all AWS calls; the SDK client in the function must be given the table endpoint explicitly',
          'Local runs used the credentials of the developer; the function must be configured to keep using that profile',
        ],
        why: 'A function that runs locally calls AWS with whatever credentials the local environment provides, so the permissions of its execution role are never exercised. In the cloud the function assumes its role, which here only has a read policy for the table. The template needs a policy that allows writing, such as `DynamoDBCrudPolicy`, and an integration test in a deployed test environment would have caught the gap.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-testing-sam-local-select',
    3,
    'Local emulation runs your code in a container on your machine. What follows from that, and what does not?',
    [
      {
        key: 'local-facts',
        question:
          'A team adopts the AWS SAM CLI for testing serverless functions before deployment. Which statements about local testing are correct?',
        right: [
          '`sam local invoke` needs a container runtime such as Docker on the machine',
          '`sam local start-lambda` lets an SDK or the AWS CLI invoke functions at a local endpoint',
        ],
        wrong: [
          '`sam local invoke` creates a temporary stack in the account and deletes it afterwards',
          '`sam local start-api` enforces the IAM permissions of each function execution role',
          '`sam local generate-event` sends a sample event to the deployed function',
        ],
        why: 'The local commands run function code in containers on the developer machine: one invocation, a local HTTP server, or a local endpoint that emulates the Lambda service for SDK and CLI calls. Nothing is deployed, and the permissions of the execution role are not applied because the code uses local credentials. `generate-event` only prints a payload.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-testing-template-validation',
    3,
    'Being well-formed and being deployable are different properties. Which tool checks which?',
    [
      {
        key: 'lint',
        difficulty: 2,
        question:
          'A pipeline should fail early when a SAM template is invalid or breaks common CloudFormation rules, before any deployment is attempted. Which command is intended for this check?',
        correct: '`sam validate --lint`',
        wrong: ['`sam local invoke --no-event`', '`sam sync --watch`', '`sam remote invoke`'],
        why: '`sam validate` checks that the file is a valid SAM template, and the `--lint` option also runs cfn-lint, which checks resource properties and common mistakes without contacting a stack. Local invocation runs code, `sam sync` pushes changes to a development stack, and `sam remote invoke` calls a deployed resource.',
      },
      {
        key: 'syntax-only',
        question:
          'The command below reported no errors, yet creating the stack failed because `nodejs99.x` is not a supported value. Why did validation pass, and what catches such mistakes before deployment?',
        code: plain(`$ aws cloudformation validate-template --template-body file://template.yaml
{ "Parameters": [], "Description": "Thumbnail service" }

# template.yaml (excerpt)
ThumbFunction:
  Type: AWS::Lambda::Function
  Properties:
    Runtime: nodejs99.x
    Handler: index.handler`),
        correct:
          'The command checks template syntax only; a linter such as cfn-lint checks property values against the resource rules',
        wrong: [
          'The command checks property values only for stacks that already exist; create an empty stack first',
          'The command checks template syntax only; property values cannot be checked until a stack is created',
          'The command checks everything; the runtime was valid then and was retired before the deployment',
        ],
        why: '`validate-template` confirms that the template is well-formed JSON or YAML with a valid structure. It does not verify that property values are acceptable for a resource. cfn-lint (also run by `sam validate --lint`) knows the resource specifications and flags invalid values and many common errors locally, so the mistake is found without a failed stack operation.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-testing-cdk-assertions',
    3,
    'An assertion test synthesizes the stack into a template and inspects that template. Where does it run, and what does it compare?',
    [
      {
        key: 'read-test',
        question: 'What does the AWS CDK test below verify, and what does it need in order to run?',
        code: plain(`// TypeScript (AWS CDK v2, Jest)
import { App } from 'aws-cdk-lib';
import { Template } from 'aws-cdk-lib/assertions';
import { IntakeStack } from '../lib/intake-stack';

test('queue gives consumers ten minutes', () => {
  const template = Template.fromStack(new IntakeStack(new App(), 'Intake'));
  template.resourceCountIs('AWS::SQS::Queue', 2);
  template.hasResourceProperties('AWS::SQS::Queue', { VisibilityTimeout: 600 });
});`),
        correct:
          'That the synthesized template has two queues and one with that timeout; it runs locally without deploying',
        wrong: [
          'That two deployed queues exist in the account with that timeout; it needs AWS credentials',
          'That the stack deploys without errors and creates two queues; it needs a bootstrapped account',
          'That messages become visible again after ten minutes; it needs a queue to send messages to',
        ],
        why: '`Template.fromStack` synthesizes the stack in memory into a CloudFormation template, and the assertions inspect that template: the number of resources of a type and whether some resource of the type has the given properties. Nothing is deployed and no account is contacted, which makes these tests fast unit tests of the infrastructure code. Behavior of a real queue needs an integration test.',
      },
      {
        key: 'snapshot',
        difficulty: 4,
        question:
          'A CDK project has one snapshot test per stack. After the CDK library was upgraded, with no change to the project code, a snapshot test fails. What does the failure tell the developer, and what is the right response?',
        correct:
          'The synthesized template changed; review the difference and update the snapshot only if the change is acceptable',
        wrong: [
          'The deployed stack has drifted; run drift detection and revert the resources that were edited by hand',
          'The synthesized template changed; delete the snapshot test, because it cannot work across library versions',
          'The deployment would fail; pin every resource property in the code until the snapshot matches again',
        ],
        why: 'A snapshot test compares the whole synthesized template with a stored copy, so it fails on any difference, including changes that come from a library upgrade. The failure is a prompt to read the difference: an intended change is accepted by updating the snapshot, an unintended one is fixed. The test knows nothing about deployed resources. Fine-grained assertions are the better tool for stating what must be true.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-testing-test-levels',
    4,
    'A mock answers the way the test author believes the service answers. Which failures can never show up against a mock?',
    [
      {
        key: 'needs-integration-test',
        question:
          'Unit tests with a mocked SQS client all pass. In the test account the deployed function never receives messages, and the queue fills up. The template excerpt is shown. Which kind of test finds this, and why did the unit tests miss it?',
        code: yaml(`IngestFunction:
  Type: AWS::Serverless::Function
  Properties:
    Handler: ingest.handler
    Runtime: python3.14
    Events:
      Intake:
        Type: SQS
        Properties:
          Queue: !GetAtt ArchiveQueue.Arn   # intended: IntakeQueue`),
        correct:
          'An integration test that sends a message to the deployed queue; the unit tests never exercised the wiring',
        wrong: [
          'A snapshot test of the handler output; the unit tests used the wrong assertion library',
          'A unit test with a stricter mock; the mocked client should have rejected the queue name',
          'A load test with many messages; the unit tests sent too few messages to trigger the bug',
        ],
        why: 'The handler is correct, so tests of the handler pass. The defect is in the configuration that connects resources: the event source mapping reads from the wrong queue. Only a test that uses the deployed resources end to end, such as sending a message to the real queue in a test environment and checking the result, exercises that wiring. More mocking or more load does not touch it.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-testing-test-levels-select',
    3,
    'Sort the defects into those that live in your code and those that live in the configuration between services.',
    [
      {
        key: 'cloud-only-defects',
        question:
          'A team runs fast unit tests with mocked AWS clients on every commit. Which defects can those tests not detect, so that tests against deployed resources are needed?',
        right: [
          'An execution role that lacks permission for a call the function makes',
          'A function timeout that is shorter than a downstream call really takes',
        ],
        wrong: [
          'A rounding error in the function that calculates an order total',
          'A parsing function that drops the last line of its input',
          'A missing branch for an empty list in a helper function',
        ],
        why: 'Unit tests execute the logic of the code, so logic errors such as rounding, parsing and missing branches are theirs to catch. Permissions, timeouts, quotas, event formats and the wiring between resources exist only in the deployed environment; a mock happily accepts a call that the real service would deny or delay. Those need integration tests in the cloud.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-testing-mock-integration',
    3,
    'A mock integration never leaves API Gateway. Follow the request template to a status code, then the status code to an integration response.',
    [
      {
        key: 'read-mock',
        question:
          'A REST API method is configured as below. A client sends `GET /rates`. What does the client receive, and which backend is called?',
        code: plain(`Integration type: MOCK
Integration request template (application/json):
  {"statusCode": 200}

Integration response for 200, template (application/json):
  {"currency": "EUR", "rate": 1.08, "source": "stub"}`),
        correct: 'Status 200 with the stub JSON body; no backend is called at all',
        wrong: [
          'Status 200 with an empty body; the template is sent to a Lambda function',
          'Status 200 with the stub JSON body; the request is forwarded to an HTTP endpoint',
          'Status 500, because a method needs a backend before it can return a body',
        ],
        why: 'With a mock integration API Gateway produces the response itself. The request template yields a status code, API Gateway selects the integration response for that code, and its mapping template becomes the body. No Lambda function or HTTP endpoint is involved, which is why mocks are used to unblock clients and to stand in for external dependencies in tests.',
      },
      {
        key: 'missing-status-code',
        difficulty: 4,
        question:
          'A developer sets up a mock for a partner API. Every call returns HTTP 500, and the execution log shows a configuration error about the status code. The setup is shown. What must change?',
        code: plain(`Integration type: MOCK
Integration request template (application/json):
  {"status": "ok"}

Integration response for 200, template (application/json):
  {"partnerId": "p-314", "approved": true}`),
        correct: 'The request template must output a JSON object with a numeric `statusCode` field',
        wrong: [
          'The integration response must repeat the request template before its own body',
          'The integration type must be changed to a Lambda proxy that returns the body',
          'The method must be deployed to a stage whose name matches the partner API',
        ],
        why: 'A mock integration takes its status from the output of the request mapping template, which has to be JSON with a `statusCode` number, for example `{"statusCode": 200}`. Without it API Gateway cannot choose an integration response and fails the request with a configuration error. The response template is fine, a Lambda function defeats the purpose of a mock, and stage names are irrelevant.',
      },
      {
        key: 'error-path',
        difficulty: 5,
        question:
          'A test needs the mock of a partner API to answer 503 when the query string contains `scenario=down`. With the setup below the test still receives 200 and the normal body. The method response for 503 exists. What is missing?',
        code: plain(`Integration type: MOCK
Integration request template (application/json):
  #if($input.params('scenario') == "down")
  {"statusCode": 503}
  #else
  {"statusCode": 200}
  #end

Integration responses:
  (default)  ->  method response 200, template: {"approved": true}`),
        correct:
          'An integration response whose selection pattern matches 503 and maps to the 503 method response',
        wrong: [
          'A second mock method on another resource, because one method can return one status only',
          'A stage variable named `scenario`, because query strings are not visible to mapping templates',
          'A request template that sets the 503 body directly, because integration responses are skipped for mocks',
        ],
        why: 'The request template already produces 503 for the outage scenario. API Gateway then looks for an integration response whose selection pattern matches that status; only the default one exists, so everything is mapped to the 200 method response. Adding an integration response with the pattern `503` (and its own body template) completes the error path. One method can return several statuses, and templates can read query parameters.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-testing-mock-select',
    3,
    'A mock returns what you told it to return. What does that let you test, and what does it tell you about the real dependency?',
    [
      {
        key: 'mock-value',
        question:
          'A team replaces a slow external payment API with an API Gateway mock integration in its test stage. Which statements describe what the mock is good for?',
        right: [
          'Client code can be developed and tested before the real API is available',
          'Error handling can be tested by returning a chosen error status on demand',
        ],
        wrong: [
          'The tests prove that the real API accepts the request format the client sends',
          'The mock measures how long the real API takes to answer under load',
          'The mock keeps its canned responses in step with changes to the real API',
        ],
        why: 'A mock gives predictable responses without a backend, which unblocks development and makes rare situations such as outages easy to reproduce. It says nothing about the real service: its contract, its latency and its future changes are outside the mock. Tests against the real dependency, or its sandbox, are still needed before release.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-testing-test-events',
    3,
    'The handler receives whatever shape the trigger sends. Does the test payload have that shape?',
    [
      {
        key: 'what-is-test-event',
        difficulty: 1,
        question: 'In AWS Lambda, what is a test event?',
        correct: 'A JSON document that is passed to the handler as its event for a test invocation',
        wrong: [
          'A CloudWatch alarm that fires when a function fails its health check',
          'A log entry that Lambda writes whenever a test deployment completes',
          'A scheduled rule that invokes every function of an account once a day',
        ],
        why: 'A test event is simply the input for an invocation: a JSON payload, saved in the console or in a file, that stands in for what a real trigger would send. Its value depends on how closely it matches the real shape. It is not an alarm, a log entry or a schedule.',
      },
      {
        key: 'shareable',
        difficulty: 2,
        question:
          'A developer saved a test event for a function in the Lambda console. A colleague who opens the same function in the same account cannot see it. How can the team work with one common set of saved events?',
        correct: 'Save the events as shareable test events instead of private ones',
        wrong: [
          'Publish a new version of the function, which copies the events to everyone',
          'Store the events in environment variables of the function configuration',
          'Attach the events to the execution role as an inline policy document',
        ],
        why: 'Console test events are either private, visible only to the person who created them, or shareable, visible to other users of the account who have the needed permissions. Shareable events are kept as schemas in a registry of Amazon EventBridge. Versions, environment variables and role policies have nothing to do with saved test events.',
      },
      {
        key: 's3-shape',
        question:
          'A function is triggered by Amazon S3 object-created notifications. The developer tests it with the event below and gets a TypeError because `event.Records` is undefined. What is the appropriate way to test this handler?',
        code: plain(`// events/upload.json
{ "bucket": "scans-inbox", "key": "2026/11/claim-88.pdf" }

// handler (excerpt)
const record = event.Records[0];
const bucket = record.s3.bucket.name;
const key = decodeURIComponent(record.s3.object.key);`),
        correct:
          'Use an event in the S3 notification format, for example from `sam local generate-event s3 put`',
        wrong: [
          'Change the handler to read `event.bucket`, because that is what the test sends',
          'Wrap the test event in a `body` string, because all triggers deliver JSON text',
          'Invoke the function with no event, because S3 adds the records at run time',
        ],
        why: 'The handler is written for the structure S3 really sends: a `Records` array whose entries hold the bucket and object under `s3`. The hand-written payload has a different shape, so the test fails for a reason production never would. Generating a sample event for the service gives a realistic payload to adapt. Changing the handler to fit the test would break it for real notifications.',
      },
      {
        key: 'proxy-body',
        difficulty: 4,
        question:
          'A function behind an API Gateway REST API with Lambda proxy integration passed its console test with the event below. Real requests fail validation with "sku is required", although clients send the same JSON as the request body. Why?',
        code: plain(`// test event used in the console
{ "sku": "LAMP-7", "quantity": 2 }

// handler (excerpt)
export const handler = async (event) => {
  if (!event.sku) return { statusCode: 400, body: '{"message":"sku is required"}' };
  return { statusCode: 201, body: JSON.stringify({ reserved: event.quantity }) };
};`),
        correct:
          'With proxy integration the JSON arrives as a string in `event.body`; the test event did not have the shape of a proxy request',
        wrong: [
          'With proxy integration the fields arrive in `event.queryStringParameters`; clients must send them in the URL',
          'With proxy integration the request is validated by API Gateway first; the model of the method rejects `sku`',
          'With proxy integration the function receives an empty event; the body must be fetched with a second call',
        ],
        why: 'A Lambda proxy integration passes the whole HTTP request as one event object with fields such as the path, headers and query string, and the request body as a string in `body`. The handler must parse `event.body`. The console test sent the business payload at the top level, a shape the function never receives from the API, so the test passed for the wrong reason.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-testing-test-events-select',
    2,
    'A realistic payload comes from the service that defines the format, not from memory.',
    [
      {
        key: 'realistic-payload',
        question:
          'A developer needs a test payload for a function that is triggered by an Amazon SQS queue. Which approaches give a payload with the structure the function will really receive?',
        right: [
          'Generating a sample with `sam local generate-event` for the SQS service',
          'Starting from the SQS template offered when creating a test event in the Lambda console',
        ],
        wrong: [
          'Sending an empty JSON object, because Lambda adds the missing records',
          'Sending only the message text, because Lambda passes the body alone',
          'Reusing an API Gateway proxy event, because all triggers share one format',
        ],
        why: 'Every event source has its own event structure; for SQS it is a `Records` array of messages with a body and metadata. The SAM CLI and the console templates produce samples in the right structure that can be edited. Lambda passes the payload as given and does not complete it, and events of different services are not interchangeable.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-testing-environments',
    3,
    'Find the name that stands for the environment (an alias, a stage, a tag, a branch) and what it points at right now.',
    [
      {
        key: 'alias-per-environment',
        difficulty: 2,
        question:
          'A tester invokes `invoice-render:test` with the configuration below. Which code runs, and is production affected?',
        code: plain(`$ aws lambda list-aliases --function-name invoice-render --query "Aliases[].[Name,FunctionVersion]"
[
  ["prod", "14"],
  ["test", "17"]
]`),
        correct: 'Version 17 runs; callers of the `prod` alias keep running version 14',
        wrong: [
          'Version 14 runs, because the lowest version number is the stable one',
          'The `$LATEST` version runs, because aliases apply to event sources only',
          'Version 17 runs, and the `prod` alias moves to it after a successful test',
        ],
        why: 'An alias is a named pointer to one published version, and a qualified invocation runs the version behind that alias. `test` and `prod` point at different versions, so a new version can be exercised without touching what production callers get. Aliases do not move by themselves; promoting version 17 means updating `prod`.',
      },
      {
        key: 'branch-environments',
        difficulty: 2,
        question:
          'A web application is hosted with AWS Amplify Hosting from a Git repository. Reviewers want to open the changes of a feature branch in a browser before it is merged. Which Amplify capability provides this?',
        correct:
          'Connecting the branch, or enabling pull request previews, so it is deployed at its own URL',
        wrong: [
          'Creating a second AWS account for each feature branch of the repository',
          'Adding a stage variable to the production branch for each reviewer',
          'Publishing a Lambda alias that is named after each feature branch',
        ],
        why: 'Amplify Hosting builds and deploys from Git branches: the production branch serves the live site, and other connected branches and pull request previews are deployed separately with their own URLs. That gives every change a reviewable environment without extra accounts. Stage variables belong to API Gateway and aliases to Lambda.',
      },
      {
        key: 'copilot-environments',
        difficulty: 4,
        question:
          'A developer inherits a runbook for a containerized service with the commands below and is asked to keep the `test` and `prod` setup. What should the developer understand before continuing with it?',
        code: plain(`copilot env init --name test
copilot env init --name prod
copilot svc deploy --name api --env test`),
        correct:
          'A Copilot environment is a separate deployment target for a stage; the CLI is past its end of support, so plan a move to a supported tool',
        wrong: [
          'A Copilot environment is a set of container environment variables; the CLI remains the recommended tool for new services',
          'A Copilot environment is a Lambda alias for a stage; the CLI is past its end of support, so the service must be rewritten',
          'A Copilot environment is a Git branch of the service; the CLI deploys a branch whenever it is pushed to the repository',
        ],
        why: 'In AWS Copilot an environment is an isolated place to run services, such as test or production, with its own networking and cluster, and a service is deployed into one environment at a time. The Copilot CLI reached end of support in June 2026 and no longer receives updates, so the concept is worth knowing but existing setups should move to supported tooling such as CloudFormation, the AWS CDK or Amazon ECS features. Nothing forces a rewrite of the service itself.',
      },
      {
        key: 'promote-same-image',
        difficulty: 5,
        question:
          'The staging service passed all tests with the image below. To release, the pipeline checks out the same commit, builds again and pushes `web:prod-4f2a9c1`, which production then runs. A production-only failure is traced to a newer system library. The Dockerfile starts with a base image tag that is updated regularly. What is the more reliable promotion?',
        code: plain(`staging task definition:  ${REGISTRY}/web:4f2a9c1
production task definition: ${REGISTRY}/web:prod-4f2a9c1`),
        correct:
          'Deploy to production the same image that staging tested, referenced by its unique tag or digest, without rebuilding',
        wrong: [
          'Rebuild for production with the build cache disabled, so that the build starts from the same commit',
          'Rebuild for production and run the unit tests inside the build, so that the new image is verified',
          'Deploy to staging the image that was built for production, after production has been running it',
        ],
        why: 'The same commit does not guarantee the same image: a second build can pull a newer base image or dependency. What was tested is one specific image, so that exact artifact should move through the environments, identified by an immutable tag or its digest. Rebuilding, with or without cache, creates an untested image, and unit tests in the build do not replace the tests staging ran.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-testing-environments-select',
    4,
    'An environment is isolated when changing it cannot change what production callers receive.',
    [
      {
        key: 'isolate-test',
        question:
          'One REST API and one Lambda function serve production. A developer wants to test a new function version through the API without affecting production callers. Which steps achieve that?',
        right: [
          'Publish the new version and point a `test` alias at it, leaving the `prod` alias unchanged',
          'Create a `test` stage whose stage variable selects the `test` alias in the integration',
        ],
        wrong: [
          'Update the code of `$LATEST` and let both stages invoke the unqualified function',
          'Move the `prod` alias to the new version and move it back if the test fails',
          'Edit the environment variables of the version that the `prod` alias points to',
        ],
        why: 'Aliases and stages give names to environments: a `test` stage that resolves to a `test` alias reaches the new version through its own URL, while the `prod` stage and alias stay as they are. Invoking the unqualified function or moving the `prod` alias exposes production callers to untested code, and a published version cannot be edited.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-testing-ai-generated-tests',
    4,
    'A tool can produce tests and opinions quickly. Ask what evidence stands behind each one before trusting it.',
    [
      {
        key: 'tests-mirror-code',
        difficulty: 3,
        question:
          'An AI coding assistant generated the unit test below for a discount function. All generated tests pass and line coverage is 96 percent. The specification says a discount can never exceed 50 percent. What must the developer still do?',
        code: plain(`test('applies stacked discounts', () => {
  // loyalty 40% + coupon 30%
  expect(discountPercent({ loyalty: true, coupon: 'FALL30' })).toBe(70);
});`),
        correct:
          'Check each assertion against the specification; this test confirms the current behavior, which breaks the 50 percent rule',
        wrong: [
          'Accept the tests, because passing tests with high coverage show that the function meets its specification',
          'Raise the coverage target to 100 percent, because the remaining lines are where the defect must be',
          'Regenerate the tests until one of them fails, because a failing test is the sign of a correct suite',
        ],
        why: 'A generator that reads the implementation tends to assert what the code does, not what it should do. Here the test locks in a 70 percent discount that the specification forbids, and it passes. Coverage measures which lines ran, not whether the expectations are right. The developer has to review the expected values against the requirements and add the missing rule as a test.',
      },
      {
        key: 'failure-analysis',
        question:
          'A pipeline uses an AI tool to analyze failed test runs. For the failure below it reports: "Flaky test, unrelated to the change. Safe to retry." The same test failed in 3 of the last 10 runs, each time with the same message. What should the developer do with the analysis?',
        code: plain(`FAIL  checkout.integration.test.ts
  submits an order (5012 ms)
    Error: connect ETIMEDOUT 10.0.14.22:5432
        at PaymentRepository.save (payment-repository.ts:41)`),
        correct:
          'Treat it as a hypothesis and check it against the evidence, which points to a recurring database connection problem',
        wrong: [
          'Accept it and configure automatic retries, since the tool has classified the failure as unrelated',
          'Mark the test as skipped in the pipeline, since a flaky test only slows down delivery',
          'Turn the analysis off, since a tool that can be wrong adds nothing to a pipeline',
        ],
        why: 'Automated analysis is useful for summarizing logs and proposing causes, but it is a suggestion, not a finding. The same timeout on the same database address in three of ten runs is a pattern that deserves investigation; retries or skipping would hide a real connectivity or capacity problem. The developer verifies the claim against logs and metrics and then decides.',
      },
      {
        key: 'self-healing',
        difficulty: 5,
        question:
          'To keep the pipeline green, a team lets an AI agent repair failing regression tests automatically and commit the fixes. After a refactoring, the suite passed and was released, but invoices now show totals without tax. The commit below was made by the agent. Which policy keeps the benefit of automated maintenance without repeating this?',
        code: plain(`- expect(invoice.total).toBe(119.0);   // net 100.00 + 19% tax
+ expect(invoice.total).toBe(100.0);   // updated to match current output`),
        correct:
          'Let the agent propose fixes, but require human review for any change to expected results before it is merged',
        wrong: [
          'Let the agent commit fixes, but run the regression suite twice so that the second run confirms the first',
          'Let the agent commit fixes, but only when coverage stays the same or rises after its change',
          'Stop using the agent for test maintenance and for test generation, and write all tests by hand',
        ],
        why: 'A regression test is valuable because it fails when behavior changes. An agent that rewrites the expectation to match the new output removes exactly that signal: the suite passes, coverage is unchanged, and the defect ships. Automated repair is reasonable for mechanical breakage such as renamed helpers, but a changed expected result is a statement about required behavior and needs a person to confirm it. Abandoning the tool gives up the legitimate savings.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-testing-ai-testing-select',
    3,
    'Separate what a tool can produce or summarize from what only the requirements and a deployed environment can confirm.',
    [
      {
        key: 'ai-capabilities',
        question:
          'A team plans to use AWS AI tools for developers in its testing workflow. Which expectations are realistic?',
        right: [
          'The tool can draft test cases, including edge cases, from code and a description of the behavior',
          'The tool can summarize failed runs and suggest likely causes for a person to confirm',
        ],
        wrong: [
          'The tool guarantees that generated assertions match the business rules of the product',
          'The tool makes integration tests in a deployed test environment unnecessary',
          'The tool turns a high coverage figure into proof that the code is free of defects',
        ],
        why: 'AI tools speed up the mechanical parts of testing: drafting cases, running suites, summarizing results and pointing at coverage gaps. They do not know the requirements beyond what they are given, so expected results still need review, and they do not replace tests against real permissions, quotas and integrations. Coverage shows what was executed, never that the expectations were right.',
      },
    ],
  ),
];

// DVA-C03 3.3.1, 3.3.2, 3.3.3
const packagingIac: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-packaging-iac-lambda-packaging-choice',
    2,
    'Compare what has to be shipped with what each packaging method can hold, and remember what counts toward the same limit.',
    [
      {
        key: 'shared-library',
        difficulty: 1,
        question:
          'Six Lambda functions that are deployed as .zip files use the same internal validation library. Which Lambda feature lets the team package the library once and attach it to each function?',
        correct: 'A Lambda layer',
        wrong: ['A Lambda alias', 'A Lambda function URL', 'A Lambda destination'],
        why: 'A layer is a .zip archive of libraries or other content that is published once and attached to functions, where it is extracted next to the function code. An alias is a pointer to a version, a function URL is an HTTPS endpoint, and a destination receives the result of asynchronous invocations.',
      },
      {
        key: 'large-dependencies',
        question:
          'A function needs a machine learning library and a model file that together take about 3 GB on disk. Which packaging method can hold this deployment?',
        correct: 'A container image stored in Amazon ECR',
        wrong: [
          'A .zip file that is uploaded through Amazon S3',
          'A .zip file with the library moved into five layers',
          'A .zip file with the model in environment variables',
        ],
        why: 'A .zip deployment, including all its layers, may unpack to at most 250 MB; uploading through S3 lifts only the limit on the size of the upload request, and layers count toward the same total. A function packaged as a container image can be up to 10 GB. Environment variables are limited to a few kilobytes of text.',
      },
      {
        key: 'combined-limit',
        difficulty: 4,
        question:
          'A function package unpacks to 190 MB. The team attaches three layers that unpack to 25 MB each, and the update is rejected with the message below. A colleague proposes splitting the dependencies into more, smaller layers. Is that a fix?',
        code: plain(
          'InvalidParameterValueException: Function code combined with layers exceeds the maximum allowed size of 262144000 bytes. The actual size is 277872640 bytes.',
        ),
        correct:
          'No: the limit applies to the function and all layers together, so reduce the content or switch to a container image',
        wrong: [
          'Yes: the limit applies to each layer separately, so smaller layers stay under it',
          'No: the limit applies to the function alone, so the layers must be merged into it',
          'Yes: the limit applies to the upload request, so smaller layers upload successfully',
        ],
        why: 'The unzipped size limit for .zip functions covers the function package plus every attached layer, so rearranging the same files into more layers changes nothing. The total has to shrink (remove unused dependencies, exclude development files) or the function has to move to a container image, which has a far higher limit.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-lambda-layers',
    3,
    'A layer is unpacked into a fixed directory. Where does the runtime look for libraries inside it?',
    [
      {
        key: 'layer-path',
        question:
          'A Node.js function fails with "Cannot find module \'date-utils\'" although the layer below is attached and contains the package. How should the layer be repackaged?',
        code: plain(`$ unzip -l shared-libs-layer.zip
  node_modules/date-utils/package.json
  node_modules/date-utils/index.js`),
        correct: 'Place the packages under `nodejs/node_modules` inside the layer archive',
        wrong: [
          'Place the packages under `var/task/node_modules` inside the layer archive',
          'Rename the archive so that it has the same name as the function',
          'Attach the same layer a second time so that it is loaded before the code',
        ],
        why: 'Lambda extracts every layer into `/opt`, and each runtime searches specific folders below it; for Node.js that includes `/opt/nodejs/node_modules`. An archive with `node_modules` at its root ends up in `/opt/node_modules`, which is not on the search path. The archive name is irrelevant and attaching a layer twice changes nothing.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-lambda-container',
    4,
    'For an image-based function, what does the function configuration hold: a moving tag or a specific image?',
    [
      {
        key: 'same-tag',
        question:
          'A function is defined as below. The team pushed a fixed image to the same `stable` tag an hour ago, but invocations still run the old code. What deploys the new image?',
        code: yaml(`ReportFunction:
  Type: AWS::Serverless::Function
  Properties:
    PackageType: Image
    ImageUri: ${REGISTRY}/report:stable
    MemorySize: 2048
    Timeout: 120`),
        correct:
          'Update the function code with the image URI, so Lambda takes the image the tag now names',
        wrong: [
          'Wait for the next cold start, when Lambda pulls the tag from the repository again',
          'Add a `Handler` property, because image functions without one keep the first image',
          'Turn on scan on push for the repository, which notifies Lambda about new images',
        ],
        why: 'Pushing to a repository does not change a function. Lambda uses the image that was resolved when the function code was last updated, so a deployment step (`update-function-code` with the image URI, or a template deployment that changes the URI) is required. A unique tag per build makes that explicit and avoids the confusion. Cold starts do not re-resolve tags, and scanning is unrelated.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-packaging-iac-lambda-packaging-select',
    3,
    'Check each statement against the two package types and what belongs to only one of them.',
    [
      {
        key: 'packaging-facts',
        question:
          'A team decides between .zip files and container images for a group of Lambda functions. Which statements are correct?',
        right: [
          'A function that is deployed as a .zip file can have up to five layers attached',
          'A function that is deployed as a container image takes that image from Amazon ECR',
        ],
        wrong: [
          'A function that is deployed as a container image can have layers attached as well',
          'A function can be switched from the .zip package type to an image by updating its code',
          'A layer can be edited in place, and functions pick up the edit on the next invocation',
        ],
        why: 'Layers are a feature of .zip functions, with a maximum of five per function; image-based functions carry their dependencies inside the image, which must be in Amazon ECR. The package type is fixed when a function is created. Layer versions are immutable: a change is a new layer version, and a function uses it only after its configuration is updated.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-task-roles',
    4,
    'Two roles appear in a task definition. One is used to get the container started; the other is used by the code inside it.',
    [
      {
        key: 'which-role-for-code',
        difficulty: 2,
        question:
          'The application in an Amazon ECS task must read objects from an S3 bucket with the AWS SDK. Which field of the task definition names the IAM role that grants this?',
        correct: '`taskRoleArn`',
        wrong: ['`executionRoleArn`', '`logConfiguration`', '`requiresCompatibilities`'],
        why: 'The task role is the role that code inside the containers assumes when it calls AWS services. The execution role is used by Amazon ECS itself to prepare the task: pulling the image, sending logs and fetching referenced secrets. The other two fields configure logging and the launch type check.',
      },
      {
        key: 'permission-on-wrong-role',
        question:
          'A task starts and logs normally, but the application fails with AccessDenied on `s3:GetObject`. The task definition is shown; `ecsTaskExecutionRole` was given read access to the bucket last week. What is wrong?',
        code: json(`{
  "family": "statement-export",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "executionRoleArn": "arn:aws:iam::${ACCOUNT}:role/ecsTaskExecutionRole",
  "containerDefinitions": [
    { "name": "export", "image": "${REGISTRY}/statement-export:8c1e7d2", "essential": true }
  ]
}`),
        correct:
          'The application has no task role; the bucket permission belongs on a role named in `taskRoleArn`',
        wrong: [
          'The execution role is ignored on Fargate; the permission belongs in the container definition',
          'The application must assume the execution role itself with a call to AWS STS at startup',
          'The task needs more memory; AccessDenied is how the SDK reports a failed download',
        ],
        why: 'Permissions on the execution role help Amazon ECS start the task; they are not available to the application. Calls made by the code use the task role, and this definition names none. Adding `taskRoleArn` with a role that allows the S3 read (and removing that permission from the execution role) fixes the error and keeps each role minimal.',
      },
      {
        key: 'secret-injection',
        difficulty: 5,
        question:
          'A new revision adds the `secrets` entry below. Tasks now stop before the container starts, with the reason shown. The task role allows `secretsmanager:GetSecretValue` on the secret. What should be changed?',
        code: plain(`"secrets": [
  { "name": "DB_PASSWORD",
    "valueFrom": "arn:aws:secretsmanager:eu-west-1:${ACCOUNT}:secret:prod/ledger/db-Ab12Cd" }
]

Stopped reason: ResourceInitializationError: unable to pull secrets or registry auth:
  ... AccessDeniedException: ... is not authorized to perform: secretsmanager:GetSecretValue`),
        correct:
          'Grant the permission to the task execution role, which fetches the secret before the container starts',
        wrong: [
          'Grant the permission to the task role a second time with a wildcard resource, so the container can read it at startup',
          'Move the secret ARN into the `environment` list, which resolves secret references with the task role',
          'Add the permission to the repository policy in Amazon ECR, which is where registry auth is evaluated',
        ],
        why: 'Values listed under `secrets` are fetched by Amazon ECS while it prepares the task and are injected as environment variables, so the task execution role needs access to the secret (and to its KMS key if a customer managed key is used). The task role is used only by application code after the container runs. An `environment` entry would pass the ARN as plain text, and ECR is not involved in reading secrets.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-task-definition',
    3,
    'Fargate takes away the host, so some fields have only one valid form and sizes come in fixed pairs.',
    [
      {
        key: 'network-mode',
        question:
          'Registering the task definition below for AWS Fargate fails validation. Which change makes it valid?',
        code: json(`{
  "family": "geo-api",
  "requiresCompatibilities": ["FARGATE"],
  "networkMode": "bridge",
  "cpu": "256",
  "memory": "512",
  "containerDefinitions": [
    {
      "name": "geo",
      "image": "${REGISTRY}/geo-api:71b09fe",
      "portMappings": [{ "containerPort": 8080 }],
      "essential": true
    }
  ]
}`),
        correct: 'Set `networkMode` to `awsvpc`, the only network mode Fargate tasks support',
        wrong: [
          'Set `networkMode` to `host`, so that the task shares the network of its instance',
          'Remove `cpu` and `memory`, because Fargate sizes every task automatically',
          'Remove `portMappings`, because Fargate tasks cannot receive inbound traffic',
        ],
        why: 'A Fargate task gets its own elastic network interface, which is the `awsvpc` network mode; `bridge` and `host` rely on a container instance that Fargate does not expose. Task-level `cpu` and `memory` are required on Fargate, and port mappings with a container port are how the service is reached through that network interface.',
      },
      {
        key: 'cpu-memory-pair',
        question:
          'A Fargate task with `"cpu": "256"` runs out of memory, so a developer changes only the memory value to `"memory": "4096"`. Registration fails. What is the reason and the fix?',
        correct:
          'Fargate accepts fixed CPU and memory combinations; choose a CPU value that allows 4 GB, such as 512',
        wrong: [
          'Fargate memory must equal the CPU value; set both `cpu` and `memory` to 4096',
          'Fargate limits every task to 2 GB; move the workload to Lambda for more memory',
          'Fargate reads memory from the container definition only; delete the task-level value',
        ],
        why: 'On Fargate the task size is chosen from supported pairs: the smallest CPU value allows only small memory sizes, and larger memory needs a larger CPU value. A quarter of a vCPU cannot be combined with 4 GB, while half a vCPU can. The values need not be equal, Fargate offers far more than 2 GB, and the task-level fields are mandatory.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-packaging-iac-fargate-select',
    2,
    'With Fargate there is no instance to describe. Which fields describe the task itself?',
    [
      {
        key: 'fargate-requirements',
        question:
          'A developer writes the first task definition for a service that will run on AWS Fargate. Which items must the task definition contain?',
        right: [
          'The `awsvpc` network mode for the task',
          'CPU and memory values at the task level',
        ],
        wrong: [
          'The ID of a machine image for the container instance',
          'The name of an EC2 key pair for logging in to the host',
          'The instance type that the containers should be placed on',
        ],
        why: 'Fargate runs each task on capacity that AWS manages, so the definition describes only the task: its network mode, which must be `awsvpc`, its size as task-level CPU and memory, and its containers. Machine images, key pairs and instance types belong to container instances that a team manages itself with the EC2 launch type.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-ecs-rolling-update',
    3,
    'Turn the two percentages into task counts: a floor of healthy tasks and a ceiling of running tasks during the deployment.',
    [
      {
        key: 'default-like',
        question:
          'A service runs 4 tasks and is updated to a new task definition with the configuration below. How does the rolling update proceed?',
        code: json(`{
  "desiredCount": 4,
  "deploymentConfiguration": {
    "minimumHealthyPercent": 100,
    "maximumPercent": 200
  }
}`),
        correct:
          'New tasks are started first, up to 8 in total, and old tasks stop as new ones become healthy',
        wrong: [
          'All 4 old tasks are stopped first, and then 4 new tasks are started together',
          'Old and new tasks are swapped one by one, so that exactly 4 tasks run at all times',
          'New tasks are started first, up to 8 in total, and old tasks keep running until deleted by hand',
        ],
        why: 'The minimum healthy percent is the floor (4 healthy tasks here) and the maximum percent is the ceiling (8 running tasks). With room above the desired count, Amazon ECS can start a full set of new tasks before stopping any old ones, so capacity never drops. Stopping first would break the floor, and old tasks are stopped by the service as replacements pass their health checks.',
      },
      {
        key: 'capacity-dip',
        question:
          'A service with `desiredCount` 4 runs on a cluster that has no spare capacity, so the team sets `minimumHealthyPercent` to 50 and `maximumPercent` to 100. What is the lowest number of healthy tasks during a rolling update?',
        correct: 'Two, because old tasks are stopped to make room before replacements start',
        wrong: [
          'Four, because the service never goes below its desired count',
          'Zero, because all old tasks are stopped before the first new one starts',
          'Eight, because the maximum percent adds to the desired count',
        ],
        why: 'A maximum of 100 percent forbids running more than 4 tasks, so new tasks can only start after old ones stop. A minimum of 50 percent lets the service stop 2 of the 4, start 2 replacements, and repeat. The price of deploying without extra capacity is that only half the tasks serve traffic for part of the deployment.',
      },
      {
        key: 'stuck',
        difficulty: 5,
        question:
          'A service with `desiredCount` 1 never completes its rolling update: the deployment stays in progress and no new task is started. The configuration is below. The team must not have a moment with zero tasks. Which change lets the deployment proceed?',
        code: json(`{
  "desiredCount": 1,
  "deploymentConfiguration": {
    "minimumHealthyPercent": 100,
    "maximumPercent": 100
  }
}`),
        correct:
          'Raise `maximumPercent` to 200, so a second task may start before the old one stops',
        wrong: [
          'Lower `minimumHealthyPercent` to 0, so the old task may stop before the new one starts',
          'Raise `minimumHealthyPercent` to 200, so two healthy tasks are required at all times',
          'Lower `maximumPercent` to 50, so the new task needs only half of the capacity',
        ],
        why: 'With one task, a floor of 100 percent forbids stopping it and a ceiling of 100 percent forbids starting another, so the scheduler has no legal move. Both edits to the limits would unblock it, but lowering the floor to 0 means stopping the only task first, which the team ruled out. Raising the ceiling lets the new task start and become healthy before the old one stops.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-ecs-circuit-breaker',
    3,
    'What decides that a deployment has failed, and what does the service return to?',
    [
      {
        key: 'failed-start',
        question:
          'A new task definition revision contains an image that exits immediately on start. The service has the configuration below. What happens?',
        code: json(`{
  "deploymentConfiguration": {
    "minimumHealthyPercent": 100,
    "maximumPercent": 200,
    "deploymentCircuitBreaker": { "enable": true, "rollback": true }
  }
}`),
        correct:
          'After repeated failed task starts the deployment is marked failed and the service returns to its last completed deployment',
        wrong: [
          'After the first failed task start the service is deleted and must be created again from the template',
          'After repeated failed task starts the old tasks are stopped, and the service waits for a fixed image',
          'After the first failed task start the image is rebuilt from the previous commit and pushed again',
        ],
        why: 'The deployment circuit breaker watches whether new tasks reach a steady state. When they keep failing it marks the deployment as failed, and with `rollback` enabled the service goes back to the most recent completed deployment. Because the floor is 100 percent, the old tasks kept serving throughout. Nothing is rebuilt or deleted; the bad revision simply never takes over.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-packaging-iac-ecs-deployment-select',
    4,
    'Keep rolling updates apart from blue/green: one replaces tasks in place within limits, the other switches traffic between two sets.',
    [
      {
        key: 'rolling-facts',
        question:
          'A developer reviews the deployment settings of an Amazon ECS service that uses rolling updates on AWS Fargate. Which statements are correct?',
        right: [
          'A minimum healthy percent of 100 keeps the old tasks running until replacements are healthy',
          'A circuit breaker with rollback returns the service to its last completed deployment on failure',
        ],
        wrong: [
          'A rolling update needs a second target group that receives test traffic first',
          'A circuit breaker rollback also reverts data that the failed tasks wrote',
          'A maximum percent of 200 doubles the CPU that each task may use',
        ],
        why: 'In a rolling update the service replaces tasks gradually within a floor of healthy tasks and a ceiling of running tasks, both expressed as percentages of the desired count. The circuit breaker ends a deployment whose tasks cannot stabilize and can roll the service back. A second target group and test traffic belong to blue/green deployments, and no deployment mechanism reverts data.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-eks-manifest',
    3,
    'A Deployment states how many copies should exist and how far a rollout may stray from that number in either direction.',
    [
      {
        key: 'read-deployment',
        difficulty: 2,
        question:
          'The manifest below is applied to an Amazon EKS cluster. What does Kubernetes do with it?',
        code: yaml(`apiVersion: apps/v1
kind: Deployment
metadata:
  name: rates
spec:
  replicas: 3
  selector:
    matchLabels: { app: rates }
  template:
    metadata:
      labels: { app: rates }
    spec:
      containers:
        - name: rates
          image: ${REGISTRY}/rates:5d0c3aa
          ports:
            - containerPort: 8080`),
        correct: 'It keeps three pods running from that image and replaces pods that fail',
        wrong: [
          'It builds the image three times and pushes each copy to the registry',
          'It runs the container once on three nodes and then removes the pods',
          'It opens port 8080 to the internet on three load balancers',
        ],
        why: 'A Deployment declares a desired state: a pod template and a number of replicas. Kubernetes creates the pods and keeps the count at three, replacing any that fail, and rolls out changes when the template changes. It does not build images, it is not a run-once job, and exposing the pods needs a Service or Ingress.',
      },
      {
        key: 'surge-unavailable',
        question:
          'A Deployment with `replicas: 4` uses the strategy below and its image is changed. What are the limits during the rollout?',
        code: yaml(`strategy:
  type: RollingUpdate
  rollingUpdate:
    maxSurge: 1
    maxUnavailable: 0`),
        correct: 'At most 5 pods exist at a time, and at least 4 are available throughout',
        wrong: [
          'At most 4 pods exist at a time, and at least 3 are available throughout',
          'At most 8 pods exist at a time, and at least 4 are available throughout',
          'At most 5 pods exist at a time, and at least 1 is available throughout',
        ],
        why: '`maxSurge` is how many pods may exist above the desired count, and `maxUnavailable` is how many may be missing from it. With a surge of 1 and no unavailability, Kubernetes adds one new pod, waits until it is ready, removes one old pod, and repeats. It is the same idea as the maximum and minimum percentages of an Amazon ECS rolling update.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-template-anatomy',
    2,
    'Find the section each line belongs to: inputs, lookup tables, switches, the transform, the resources, or the results.',
    [
      {
        key: 'required-section',
        difficulty: 1,
        question: 'Which section must every AWS CloudFormation template contain?',
        correct: '`Resources`',
        wrong: ['`Parameters`', '`Outputs`', '`Mappings`'],
        why: 'A template exists to declare resources, so `Resources` is the only mandatory section. `Parameters` (inputs at deployment), `Mappings` (static lookup tables), `Conditions`, `Outputs` and the others are optional and are added when a template needs them.',
      },
      {
        key: 'missing-transform',
        question:
          'Deploying the template below with CloudFormation fails with "Unrecognized resource types: [AWS::Serverless::Function]". What is missing?',
        code: yaml(`AWSTemplateFormatVersion: '2010-09-09'
Description: Receipt service
Resources:
  ReceiptFunction:
    Type: AWS::Serverless::Function
    Properties:
      Handler: receipt.handler
      Runtime: python3.14
      CodeUri: src/`),
        correct:
          'The line `Transform: AWS::Serverless-2016-10-31`, which marks the file as an AWS SAM template',
        wrong: [
          'The line `Globals: AWS::Serverless`, which loads the serverless resource types',
          'A `Parameters` section that declares the function as an input of the stack',
          'An `Outputs` section that exports the function so that the type is registered',
        ],
        why: 'The `AWS::Serverless::*` types are not CloudFormation resource types. The transform declaration tells CloudFormation to process the template with the AWS SAM transform, which expands each serverless resource into plain resources such as a function and a role. Without it the types are unknown. `Globals` only sets shared defaults and does not replace the transform.',
      },
      {
        key: 'mapping-lookup',
        difficulty: 3,
        question:
          'The template below is deployed with the parameter `Stage` set to `prod`. Which memory size does the function get?',
        code: yaml(`Parameters:
  Stage:
    Type: String
    AllowedValues: [dev, prod]
    Default: dev
Mappings:
  Sizing:
    dev:
      Memory: 256
    prod:
      Memory: 1024
Resources:
  ResizeFunction:
    Type: AWS::Lambda::Function
    Properties:
      MemorySize: !FindInMap [Sizing, !Ref Stage, Memory]
      # other properties omitted`),
        correct: '1024 MB, the `Memory` value under the `prod` key of the `Sizing` mapping',
        wrong: [
          '256 MB, because `Default: dev` takes precedence over the supplied value',
          '1280 MB, because the values of all keys in the mapping are added together',
          'No value, because mappings can only be read from the `Outputs` section',
        ],
        why: '`!Ref Stage` yields the parameter value, here `prod`, and `!FindInMap [Sizing, prod, Memory]` looks up the second-level key under that top-level key. A default applies only when no value is supplied. Mappings are static lookup tables and are usable wherever an intrinsic function is allowed, typically in resource properties.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-intrinsic-functions',
    3,
    'Each resource type decides what `Ref` returns. When you need another attribute, which function asks for it by name?',
    [
      {
        key: 'ref-vs-getatt',
        question:
          'Stack creation fails on the policy below because the `Resource` value is not a valid ARN. For an `AWS::SQS::Queue`, `Ref` returns the queue URL. How should the line be written?',
        code: yaml(`Resources:
  IntakeQueue:
    Type: AWS::SQS::Queue
  WorkerPolicy:
    Type: AWS::IAM::ManagedPolicy
    Properties:
      PolicyDocument:
        Version: '2012-10-17'
        Statement:
          - Effect: Allow
            Action: sqs:ReceiveMessage
            Resource: !Ref IntakeQueue`),
        correct: '`Resource: !GetAtt IntakeQueue.Arn`',
        wrong: [
          '`Resource: !Sub IntakeQueue.Arn`',
          '`Resource: !ImportValue IntakeQueue`',
          '`Resource: !FindInMap [IntakeQueue, Arn]`',
        ],
        why: '`Ref` returns one default identifier per resource type, and for a queue that is its URL. Other attributes are read with `Fn::GetAtt` and the attribute name, here `Arn`. `Sub` without a `${}` placeholder returns the literal text, `ImportValue` reads an export of another stack, and `FindInMap` reads the `Mappings` section.',
      },
      {
        key: 'conditional-output',
        difficulty: 4,
        question:
          'The template below deploys with `Stage=prod` but fails with `Stage=dev`, reporting an unresolved resource dependency on `ErrorAlarm` in the `Outputs` block. What is the fix?',
        code: yaml(`Parameters:
  Stage: { Type: String, AllowedValues: [dev, prod] }
Conditions:
  IsProd: !Equals [!Ref Stage, prod]
Resources:
  ErrorAlarm:
    Type: AWS::CloudWatch::Alarm
    Condition: IsProd
    Properties:
      # properties omitted
Outputs:
  AlarmArn:
    Value: !GetAtt ErrorAlarm.Arn`),
        correct: 'Add `Condition: IsProd` to the output, so it exists only when the alarm exists',
        wrong: [
          'Remove the `AllowedValues` list, so that `dev` is accepted as a stage name',
          'Replace `!GetAtt` with `!Ref`, so that the output no longer depends on the alarm',
          'Move the output into the `Mappings` section, which is evaluated for every stage',
        ],
        why: 'A resource with a `Condition` is created only when the condition is true. With `Stage=dev` the alarm is not part of the stack, yet the output still refers to it, which CloudFormation cannot resolve. Outputs accept the same `Condition` attribute, so the output can follow the resource. `Ref` would depend on the alarm just the same, and the parameter values are not the problem.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-cross-stack',
    5,
    'An export is visible to a limited set of stacks. Which boundary is the importing stack on the wrong side of?',
    [
      {
        key: 'export-scope',
        question:
          'A network stack in `eu-west-1` has the output below. An application stack in `eu-central-1`, in the same account, uses `!ImportValue shared-network-VpcId` and fails with "No export named shared-network-VpcId found". The team wants to keep one template for the application in every Region. What is the appropriate change?',
        code: yaml(`Outputs:
  VpcId:
    Value: !Ref Vpc
    Export:
      Name: shared-network-VpcId`),
        correct:
          'Pass the VPC ID to the application stack as a parameter, because exports are visible only within their own Region',
        wrong: [
          'Rename the export with the Region as a prefix, because export names are compared across all Regions',
          'Replace `!ImportValue` with `!Ref shared-network-VpcId`, because `Ref` resolves outputs of other stacks',
          'Add `DependsOn` for the network stack, because the import is evaluated before the export is created',
        ],
        why: 'An export belongs to the account and Region of its stack, and `Fn::ImportValue` can read it only from there. A stack in another Region needs the value by another route; a template parameter (filled by the pipeline, or from a parameter stored in that Region) keeps the template identical everywhere. `Ref` works only inside one template, `DependsOn` refers to resources of the same stack, and renaming does not widen the scope.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-packaging-iac-sam-build-deploy',
    3,
    '`sam build` prepares artifacts and `sam deploy` ships what was prepared. Which step saw the change?',
    [
      {
        key: 'capabilities',
        question:
          'A first `sam deploy` of a template with one function, for which AWS SAM creates an execution role, stops with the error below. What does the command need?',
        code: plain(
          'An error occurred (InsufficientCapabilitiesException) when calling the CreateChangeSet operation: Requires capabilities : [CAPABILITY_IAM]',
        ),
        correct:
          'The option `--capabilities CAPABILITY_IAM`, acknowledging that the stack creates IAM resources',
        wrong: [
          'The option `--no-execute-changeset`, so that the change set is created without the role',
          'The option `--guided`, because a role can only be created in interactive mode',
          'The option `--force-upload`, so that the role policy is uploaded to Amazon S3 first',
        ],
        why: 'CloudFormation requires an explicit acknowledgment before a stack may create or change IAM resources, since they affect permissions in the account. The SAM transform generates an execution role for the function, so the deployment must pass `CAPABILITY_IAM` (a guided deployment asks about it and can save the answer in `samconfig.toml`). The other options do not grant that acknowledgment.',
      },
      {
        key: 'stale-build',
        difficulty: 4,
        question:
          'A developer fixes a bug in `src/app.py`, runs only the command below, and the fix is not live. The project was last built yesterday. What happened?',
        code: plain(`$ sam deploy
        Deploying with following values
        Stack name : receipts
...
Waiting for changeset to be created..
Error: No changes to deploy. Stack receipts is up to date`),
        correct:
          'The deployment used the artifacts of the earlier build in `.aws-sam`; run `sam build` first so the change is packaged',
        wrong: [
          'The deployment skipped the function, because code changes need the `--guided` option to be detected',
          'The deployment uploaded the fix, but Lambda serves the earlier code until its alias is deleted',
          'The deployment was blocked, because a stack can be deployed only once in a 24-hour period',
        ],
        why: '`sam build` copies the source, installs dependencies and writes the artifacts and a built template into the `.aws-sam` directory, and `sam deploy` deploys what is there. Without a new build the artifacts are those of yesterday, identical to what the stack already runs, so the change set is empty. Building and then deploying ships the fix.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-packaging-iac-sam-select',
    3,
    'AWS SAM is a shorthand that CloudFormation expands. What follows from that for the template and for the deployment?',
    [
      {
        key: 'sam-facts',
        question:
          'A team converts a CloudFormation template for a serverless application into an AWS SAM template. Which statements about SAM templates are correct?',
        right: [
          'The `Globals` section sets properties that all functions of the template share',
          'The transform expands a serverless function into resources such as a function and a role',
        ],
        wrong: [
          'A SAM template cannot contain ordinary CloudFormation resources such as a bucket',
          'A SAM deployment changes functions through the Lambda API without a stack',
          'The `Transform` line is optional when every resource is a serverless type',
        ],
        why: 'A SAM template is a CloudFormation template with a transform. The transform turns each `AWS::Serverless::*` resource into the underlying resources, `Globals` avoids repeating common properties, and any normal CloudFormation resource can sit next to the serverless ones. Deployment still goes through a CloudFormation stack and change set, and the transform line is always required.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-packaging-iac-template-select',
    4,
    'Decide for each statement when the thing it mentions is evaluated: before deployment, during deployment, or never by CloudFormation.',
    [
      {
        key: 'read-template',
        question: 'Which statements about the template below are correct?',
        code: yaml(`Parameters:
  Stage:
    Type: String
    AllowedValues: [test, prod]
Conditions:
  IsProd: !Equals [!Ref Stage, prod]
Resources:
  Uploads:
    Type: AWS::S3::Bucket
    Properties:
      BucketName: !Sub 'acme-uploads-\${Stage}-\${AWS::Region}'
      VersioningConfiguration:
        Status: !If [IsProd, Enabled, Suspended]
Outputs:
  UploadsArn:
    Value: !GetAtt Uploads.Arn
    Export:
      Name: !Sub '\${AWS::StackName}-UploadsArn'`),
        right: [
          'A deployment with `Stage=staging` is rejected before any resource is created',
          'Another stack in the same Region can read the bucket ARN with `Fn::ImportValue`',
        ],
        wrong: [
          'Versioning is enabled for both stages, because `!If` returns its first value',
          'The bucket name is the same in every Region, because pseudo parameters are fixed',
          'The condition `IsProd` is evaluated again each time an object is uploaded',
        ],
        why: 'Parameter constraints such as `AllowedValues` are checked when the stack operation starts, and an exported output is available to other stacks of the same account and Region. `!If` returns the second value when the condition is true and the third when it is false, so versioning is enabled only for `prod`. `AWS::Region` resolves to the Region of the stack, and conditions are evaluated at deployment, never at run time.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-packaging-iac-container-definition-select',
    3,
    'Go through the container definition field by field: what is fixed text, what is fetched at start, and where output goes.',
    [
      {
        key: 'read-container-definition',
        question:
          'Which statements about the container definition below, from an Amazon ECS task definition for AWS Fargate, are correct?',
        code: json(`{
  "name": "ledger",
  "image": "${REGISTRY}/ledger:e07a51c",
  "essential": true,
  "environment": [{ "name": "TABLE_NAME", "value": "ledger-prod" }],
  "secrets": [
    {
      "name": "DB_PASSWORD",
      "valueFrom": "arn:aws:secretsmanager:eu-west-1:${ACCOUNT}:secret:prod/ledger/db-Ab12Cd"
    }
  ],
  "logConfiguration": {
    "logDriver": "awslogs",
    "options": {
      "awslogs-group": "/ecs/ledger",
      "awslogs-region": "eu-west-1",
      "awslogs-stream-prefix": "ledger"
    }
  }
}`),
        right: [
          'What the container writes to standard output is sent to the CloudWatch Logs group `/ecs/ledger`',
          'The secret is fetched when the task starts and reaches the container as `DB_PASSWORD`',
        ],
        wrong: [
          'The value of `TABLE_NAME` is stored encrypted and hidden from people who can read the task definition',
          'The task keeps running when this container stops, because the container is marked as essential',
          'The secret value is copied into the task definition when the revision is registered',
        ],
        why: 'The `awslogs` driver ships standard output and standard error to the named log group. Entries under `secrets` hold only a reference; Amazon ECS resolves it at task start with the task execution role and injects the value as an environment variable. Entries under `environment` are plain text in the task definition. An essential container is one whose stop causes the whole task to stop.',
      },
    ],
  ),
];

// DVA-C03 3.3.4, 3.3.5, 3.3.6, 3.3.7, 3.3.8, 3.3.9
const cicd: readonly QuestionSource[] = [
  ...scenarioFamily(
    'awsd-cicd-appspec-ec2',
    2,
    'Lifecycle events run in a fixed order around the file copy. Which revision does each script come from?',
    [
      {
        key: 'after-install',
        question:
          'An in-place AWS CodeDeploy deployment to EC2 instances uses the AppSpec file below. Which script is the place to adjust configuration files after the new files have been copied to `/opt/ledger`?',
        code: yaml(`version: 0.0
os: linux
files:
  - source: /
    destination: /opt/ledger
hooks:
  ApplicationStop:
    - location: scripts/stop.sh
      timeout: 60
  BeforeInstall:
    - location: scripts/clean.sh
  AfterInstall:
    - location: scripts/configure.sh
  ApplicationStart:
    - location: scripts/start.sh
  ValidateService:
    - location: scripts/health.sh
      timeout: 120`),
        correct: '`scripts/configure.sh`, because `AfterInstall` runs once the files are in place',
        wrong: [
          '`scripts/clean.sh`, because `BeforeInstall` runs once the files are in place',
          '`scripts/stop.sh`, because `ApplicationStop` runs last in every deployment',
          '`scripts/health.sh`, because `ValidateService` runs before the files are copied',
        ],
        why: 'The order is `ApplicationStop`, `BeforeInstall`, the file copy (the Install event, which CodeDeploy performs itself), `AfterInstall`, `ApplicationStart` and `ValidateService`. Work on the copied files therefore belongs in `AfterInstall`. `BeforeInstall` runs before the copy, and `ValidateService` is the final check that the started application works.',
      },
      {
        key: 'application-stop',
        difficulty: 5,
        question:
          'Revision 41 was deployed with a `scripts/stop.sh` that exits with an error when the service is not running. The team fixed the script in revision 42, but deploying revision 42 fails on the instances at `ApplicationStop` with the old error. The AppSpec file is unchanged. Why does the fix not help, and what unblocks the deployment?',
        code: plain(`LifecycleEvent - ApplicationStop
Script - scripts/stop.sh
[stderr] ledger.service not loaded
Error: Script at specified location: scripts/stop.sh failed with exit code 5`),
        correct:
          '`ApplicationStop` runs the script of the previously deployed revision; redeploy with failures of that event ignored, so revision 42 installs',
        wrong: [
          '`ApplicationStop` runs the script of the new revision before it is downloaded; move the script to `BeforeInstall` in revision 42',
          '`ApplicationStop` runs the script of the previously deployed revision; delete the deployment group so that the history is cleared',
          '`ApplicationStop` runs both scripts and reports the first error; raise the timeout of the hook in revision 42',
        ],
        why: 'When `ApplicationStop` runs, the new revision has not been downloaded yet, so CodeDeploy runs the stop script from the last successfully deployed revision, here the broken one from revision 41. A fixed script takes effect only from the deployment after it. CodeDeploy offers an option to ignore failures of this event for a deployment, which lets revision 42 install; later deployments then use the fixed script. Moving hooks or timeouts in the new revision cannot change what the old revision runs.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-cicd-appspec-lambda',
    3,
    'A Lambda deployment moves an alias from one version to another. What can run before and after the move, and how does it report back?',
    [
      {
        key: 'read-appspec',
        question:
          'AWS CodeDeploy runs a deployment with the AppSpec content below. The function `quotes-pre-check` reports a failure. What is the result?',
        code: yaml(`version: 0.0
Resources:
  - quotesFunction:
      Type: AWS::Lambda::Function
      Properties:
        Name: quotes
        Alias: live
        CurrentVersion: '5'
        TargetVersion: '6'
Hooks:
  - BeforeAllowTraffic: quotes-pre-check
  - AfterAllowTraffic: quotes-post-check`),
        correct:
          'The deployment fails before any traffic shifts, and `live` keeps pointing at version 5',
        wrong: [
          'The deployment continues, and the failure is recorded as a warning for version 6',
          'The deployment fails after all traffic has shifted, and version 6 is deleted',
          'The deployment pauses, and `quotes-post-check` is run to decide how to continue',
        ],
        why: 'The `BeforeAllowTraffic` hook runs a validation function before CodeDeploy starts moving the alias from the current version to the target version. If the function reports failure, the deployment fails at that point and no caller ever reaches version 6. `AfterAllowTraffic` runs only after the shift has completed. Versions are not deleted by a failed deployment.',
      },
      {
        key: 'hook-never-reports',
        difficulty: 4,
        question:
          'A deployment always sits at `BeforeAllowTraffic` until the hook times out and then fails, although the logs of the hook function show that its checks pass. The function is shown. What is missing?',
        code: plain(`// Node.js hook function
export const handler = async (event) => {
  const ok = await runSmokeChecks(process.env.TARGET_FUNCTION);
  console.log('smoke checks passed:', ok);
  return { statusCode: 200, body: JSON.stringify({ ok }) };
};`),
        correct:
          'A call to CodeDeploy that reports the hook result for the deployment and execution IDs in the event',
        wrong: [
          'A longer timeout on the hook function, because CodeDeploy waits for a second invocation',
          'A return value of `true`, because CodeDeploy reads the function result as a Boolean',
          'A resource-based policy on the function that lets the `live` alias invoke the hook',
        ],
        why: 'CodeDeploy does not interpret the return value of a hook function. The function must call `PutLifecycleEventHookExecutionStatus` with the deployment ID and the hook execution ID from its event and a status of `Succeeded` or `Failed`, and its role needs permission for that call. Without the report CodeDeploy waits until the hook times out and treats that as a failure.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-cicd-appspec-ecs-select',
    4,
    'In an Amazon ECS blue/green deployment a replacement task set starts next to the original. Which traffic reaches it at each hook?',
    [
      {
        key: 'ecs-hooks',
        question:
          'AWS CodeDeploy deploys an Amazon ECS service with the AppSpec content below, a production listener and a test listener. Which statements are correct?',
        code: yaml(`version: 0.0
Resources:
  - TargetService:
      Type: AWS::ECS::Service
      Properties:
        TaskDefinition: arn:aws:ecs:eu-west-1:${ACCOUNT}:task-definition/storefront:58
        LoadBalancerInfo:
          ContainerName: web
          ContainerPort: 8080
Hooks:
  - AfterAllowTestTraffic: storefront-smoke-test
  - AfterAllowTraffic: storefront-post-check`),
        right: [
          '`storefront-smoke-test` can call the replacement task set through the test listener before users reach it',
          'If `storefront-smoke-test` reports failure, production traffic stays on the original task set',
        ],
        wrong: [
          '`storefront-smoke-test` is a shell script that runs inside the `web` container',
          '`TaskDefinition` names the revision that is being replaced by the deployment',
          '`storefront-post-check` runs before the replacement task set has been started',
        ],
        why: 'CodeDeploy starts a replacement task set from the task definition in the AppSpec file, routes the test listener to it, and then runs the `AfterAllowTestTraffic` hook, a Lambda function that can test the new tasks while users are still served by the original set. A failed hook fails the deployment before production traffic moves. `AfterAllowTraffic` runs after the production shift.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-cicd-deployment-configs',
    3,
    'Read the name of the configuration as a schedule: how much moves, how often, and what is left serving meanwhile.',
    [
      {
        key: 'linear',
        difficulty: 2,
        question:
          'A Lambda deployment uses the deployment configuration `CodeDeployDefault.LambdaLinear10PercentEvery1Minute`. How does traffic move from the old version to the new one?',
        correct:
          'In steps of 10 percent each minute, so all traffic is on the new version after ten minutes',
        wrong: [
          'In one step of 10 percent, and the remaining 90 percent one minute later',
          'In one step of 100 percent, after a waiting time of ten minutes',
          'In steps of 1 percent every ten minutes, until someone approves the rest',
        ],
        why: 'A linear configuration shifts traffic in equal increments at equal intervals: 10 percent, 20 percent and so on, one step per minute. A canary configuration shifts one small share first and everything else in a second step, and all-at-once shifts everything immediately. Alarms on the deployment group can stop and roll back the shift at any step.',
      },
      {
        key: 'ec2-capacity',
        question:
          'Eight EC2 instances behind a load balancer receive in-place deployments. The team needs at least seven instances serving requests at any time during a deployment and accepts that deployments take longer. Which predefined deployment configuration fits?',
        correct: '`CodeDeployDefault.OneAtATime`',
        wrong: [
          '`CodeDeployDefault.HalfAtATime`',
          '`CodeDeployDefault.AllAtOnce`',
          '`CodeDeployDefault.LambdaAllAtOnce`',
        ],
        why: 'During an in-place deployment an instance is out of service while it is updated. `OneAtATime` updates a single instance at a time, so seven of eight keep serving. `HalfAtATime` takes up to four out at once, `AllAtOnce` may take all eight, and the Lambda configuration applies to a different compute platform.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-cicd-strategy-choice',
    4,
    'Name what the release cannot tolerate (users on a bad version, lost capacity, extra cost, a slow rollback) and pick the strategy that avoids it.',
    [
      {
        key: 'blue-green-definition',
        difficulty: 1,
        question: 'Which description characterizes a blue/green deployment of an application?',
        correct:
          'A new environment runs beside the old one, and traffic is switched from old to new',
        wrong: [
          'Instances are updated in place in batches, while the remaining ones serve traffic',
          'One instance is updated first, and the others are updated by hand a day later',
          'The old environment is deleted first, and the new one is created in its place',
        ],
        why: 'Blue/green keeps two environments: the current one (blue) and a complete new one (green). Once green is ready, traffic is switched to it, and blue remains for a while as a fast rollback target. Updating in batches is a rolling deployment, and deleting before creating causes downtime.',
      },
      {
        key: 'test-before-users',
        question:
          'A release of a containerized service changes its startup configuration. The team wants the complete new version tested under realistic conditions before any user request reaches it, and wants rollback to be a traffic switch. Running double capacity for an hour is acceptable. Which strategy fits?',
        correct: 'Blue/green, testing the green environment before production traffic is switched',
        wrong: [
          'Canary, sending a small share of user requests to the new version first',
          'Rolling, replacing a few tasks at a time while both versions serve users',
          'All-at-once, replacing every task together to keep the release short',
        ],
        why: 'Only blue/green gives a full new environment that can be tested, for example through a test listener, while users stay on the old one, and its rollback is switching traffic back. A canary deliberately exposes some users to the new version, a rolling update mixes versions under live traffic, and all-at-once exposes everyone immediately. The accepted cost is the temporary second environment.',
      },
      {
        key: 'quiet-canary',
        difficulty: 5,
        question:
          'A function is released at night with `Canary10Percent10Minutes` and an alarm on its error rate that treats missing data as not breaching. A broken version passed the canary because almost no requests arrived during the ten minutes, and it failed for all users in the morning. Releases must stay at night. Which change makes the release decision meaningful?',
        correct:
          'Add a pre-traffic hook that invokes the new version with test requests and fails the deployment on errors',
        wrong: [
          'Switch to a linear configuration that takes longer, so the alarm has more time to collect data',
          'Reduce the canary share to 5 percent, so fewer of the night requests reach the new version',
          'Change the alarm to treat missing data as breaching, so every quiet release completes faster',
        ],
        why: 'A canary judged by live traffic proves nothing when there is no traffic: the alarm stays quiet because there is no data, not because the version works. A pre-traffic hook generates its own evidence by exercising the new version before any shift, so the decision no longer depends on the hour. A longer or smaller shift at night still sees almost no requests, and treating missing data as breaching would roll back healthy releases too.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-cicd-strategy-select',
    3,
    'For each strategy picture the share of traffic on the new version over time.',
    [
      {
        key: 'strategy-facts',
        question:
          'A developer explains traffic-shifting options to a new colleague. Which descriptions are correct?',
        right: [
          'Canary: a small share moves to the new version first, and the rest follows in one step',
          'Linear: equal shares move to the new version at equal intervals until all traffic has moved',
        ],
        wrong: [
          'All-at-once: half of the traffic stays on the old version until someone approves',
          'Rolling: a duplicate environment of full size is created before any instance changes',
          'Blue/green: instances are updated in place, one batch after another',
        ],
        why: 'Canary and linear are both gradual; they differ in shape. Canary has two steps (a small share, then everything), linear has many equal steps. All-at-once moves everything immediately. A rolling deployment updates existing capacity in batches, and blue/green is the one that builds a separate environment and switches traffic to it.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-cicd-pipeline-structure',
    3,
    'Follow one execution through the stages in order. What does each action need as input, and what makes it wait or fail?',
    [
      {
        key: 'read-pipeline',
        difficulty: 2,
        question:
          'A pipeline has the stages below. A commit is pushed, and the `DeployTest` stage succeeds. What happens next?',
        code: plain(`Stage 1  Source       action: Source (connection to the repository)
Stage 2  Build        action: Build (AWS CodeBuild)
Stage 3  DeployTest   action: Deploy (CloudFormation, stack app-test)
Stage 4  Release      action: Approve (manual approval), then Deploy (CloudFormation, stack app-prod)`),
        correct: 'The execution waits at `Approve` until someone approves or rejects it',
        wrong: [
          'The execution deploys `app-prod` and asks for approval afterwards',
          'The execution ends, and the release stage needs a second commit',
          'The execution returns to `Build` and creates a new artifact for production',
        ],
        why: 'An execution moves through the stages in order, and inside a stage the actions run in their configured order. A manual approval action pauses the execution until a person with permission approves or rejects it; only an approval lets the production deployment run. The artifact built in stage 2 is the one deployed to both environments.',
      },
      {
        key: 'artifact-names',
        question:
          'Saving the pipeline definition below fails with a validation error about the input artifact of the `Deploy` action. What is wrong?',
        code: yaml(`- Name: Build
  Actions:
    - Name: Build
      ActionTypeId: { Category: Build, Owner: AWS, Provider: CodeBuild, Version: '1' }
      InputArtifacts: [{ Name: SourceOutput }]
      OutputArtifacts: [{ Name: BuildOutput }]
- Name: DeployTest
  Actions:
    - Name: Deploy
      ActionTypeId: { Category: Deploy, Owner: AWS, Provider: CloudFormation, Version: '1' }
      InputArtifacts: [{ Name: BuildArtifact }]
      Configuration:
        ActionMode: CREATE_UPDATE
        StackName: app-test
        TemplatePath: BuildArtifact::packaged.yaml`),
        correct:
          'The action asks for `BuildArtifact`, but the earlier action produces `BuildOutput`; the names must match',
        wrong: [
          'The action must take `SourceOutput`, because deploy actions can read source artifacts only',
          'The action needs no input artifact, because CloudFormation reads templates from the repository',
          'The action must be in the `Build` stage, because artifacts cannot cross a stage boundary',
        ],
        why: 'Artifacts connect actions by name: an input artifact must be exactly the name of an output artifact declared by an earlier action. Here the build publishes `BuildOutput` and nothing publishes `BuildArtifact`. Artifacts are stored in the artifact bucket of the pipeline and are available to later stages; the template path also refers to the artifact by that name.',
      },
      {
        key: 'approval-timeout',
        difficulty: 4,
        question:
          'A release reached the manual approval action on a Thursday before a long holiday. When the approver opens the pipeline nine days later, the action shows as failed and cannot be approved. Nobody rejected it. What happened, and how is the release continued?',
        correct:
          'The approval timed out after its waiting period of seven days; retry the stage or start the pipeline again and approve in time',
        wrong: [
          'The approval was auto-rejected by a newer commit; approvals are cancelled whenever the source branch moves',
          'The approval timed out after its waiting period of seven days; the built artifact was deleted and cannot be released',
          'The approval was never requested, because approval actions only start on working days',
        ],
        why: 'A manual approval action waits for a response for a limited time, seven days by default. Without an answer it fails, exactly as a rejection would, and the execution stops there. Nothing was lost: the stage can be retried or the pipeline run again, which opens a new approval. Teams usually send the approval notification to a topic so that requests are not missed.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-cicd-pipeline-triggers',
    3,
    'A trigger filter describes which Git events start an execution. Does the event in the question match it?',
    [
      {
        key: 'tag-filter',
        question:
          'A V2 pipeline has the trigger below. A developer pushes three commits to `main` without creating a tag. Does the pipeline start?',
        code: json(`{
  "triggers": [
    {
      "providerType": "CodeStarSourceConnection",
      "gitConfiguration": {
        "sourceActionName": "Source",
        "push": [{ "tags": { "includes": ["release-*"] } }]
      }
    }
  ]
}`),
        correct: 'No; it starts only when a tag whose name matches `release-*` is pushed',
        wrong: [
          'Yes; every push to the branch of the source action starts an execution',
          'Yes; a tag filter adds tag pushes to the branch pushes that already start it',
          'No; it starts only when the pipeline is released by hand in the console',
        ],
        why: 'With a trigger configuration, the filters decide which push events start the pipeline. This filter names only tags that match a pattern, so ordinary commits to a branch do not start it; pushing a tag such as `release-2026.12` does. Triggers with filters on tags, branches and file paths are a feature of V2 pipelines.',
      },
      {
        key: 'two-pipelines',
        difficulty: 4,
        question:
          'A repository feeds two V2 pipelines. The test pipeline should run for every push to `main` except pushes that change only files under `docs/`. The production pipeline should run only for version tags such as `v4.2.0`. Which pair of push filters expresses this?',
        correct:
          'Test: branch `main` included and file path `docs/**` excluded. Production: tags `v*` included',
        wrong: [
          'Test: tags `main` included and file path `docs/**` excluded. Production: branch `v*` included',
          'Test: branch `main` included and file path `docs/**` included. Production: tags `v*` excluded',
          'Test: branch `main` excluded and tags `docs/**` included. Production: file path `v*` included',
        ],
        why: 'Each filter type matches one aspect of a push: branches match the branch that received commits, file paths match the changed files, and tags match pushed tag names; each has include and exclude patterns. The test pipeline needs the branch included with the documentation path excluded, and the production pipeline needs a tag pattern included. Swapping branches and tags, or includes and excludes, selects the wrong events.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-cicd-source-control',
    4,
    'A branch is a line of work that moves; a tag is a fixed name for one commit. Which one identifies what production is running?',
    [
      {
        key: 'tag-definition',
        difficulty: 1,
        question: 'In Git, what is a tag such as `v2.3.0` normally used for in a release process?',
        correct: 'To give one specific commit a fixed name, such as the version that was released',
        wrong: [
          'To collect the commits of a feature until they are merged',
          'To block pushes to a branch until a review has been approved',
          'To store build output next to the source code of a commit',
        ],
        why: 'A tag is a named reference to a single commit that does not move as work continues, which makes it the natural label for a released version: the same name always means the same source. A branch is the reference that moves with new commits, push rules are a hosting feature, and build output belongs in an artifact store.',
      },
      {
        key: 'hotfix',
        question:
          'Production runs the release tagged `v3.1.0`. Since then `main` has received unfinished features. A security fix must reach production today without those features. The production pipeline starts on tags that match `v*`. Which approach fits?',
        code: plain(`$ git log --oneline --decorate main
9e41b7a (HEAD -> main) Start loyalty points (incomplete)
53c0d2f Add gift cards (behind review)
a7f3e10 (tag: v3.1.0) Release 3.1.0`),
        correct:
          'Create a branch from `v3.1.0`, commit the fix there, tag it `v3.1.1`, and merge the fix into `main` as well',
        wrong: [
          'Commit the fix on `main`, and tag the new head of `main` as `v3.1.1` to start the pipeline',
          'Move the tag `v3.1.0` to a new commit on `main` that contains the fix, so the same version is redeployed',
          'Create a branch from `main`, revert the two feature commits there, and deploy that branch from a laptop',
        ],
        why: 'The released code is the commit behind the tag, so the fix should be built on that commit: a short-lived branch from `v3.1.0`, the fix, and a new tag that the production pipeline picks up. Tagging the head of `main` would ship the unfinished features, moving an existing tag destroys the meaning of a version, and deploying from a laptop bypasses the pipeline. Merging the fix back keeps `main` from losing it.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-cicd-source-control-select',
    2,
    'Ask of each reference whether it moves when someone commits.',
    [
      {
        key: 'branch-tag-facts',
        question:
          'A team documents how its pipelines use Git references. Which statements about branches and tags are correct?',
        right: [
          'A branch advances to the newest commit each time a commit is added to it',
          'A tag keeps naming the commit it was created on while work continues',
        ],
        wrong: [
          'A tag follows the newest commit of the default branch automatically',
          'A branch can be used for reviews only and cannot be a pipeline source',
          'A tag can be created only by the pipeline after a successful deployment',
        ],
        why: 'Branches are moving references and suit continuous flows such as "deploy every commit on main to test". Tags are fixed references and suit releases, where a name must always mean the same source. Both can start a pipeline, and tags can be created by anyone with push rights, by hand or by automation.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-cicd-rollback-codedeploy',
    4,
    'A rollback returns traffic or files to the last good revision. What triggers it, and what exactly is redeployed or re-pointed?',
    [
      {
        key: 'alarm-rollback',
        difficulty: 3,
        question:
          'A deployment group for a Lambda function has the settings below. During a deployment, with 40 percent of traffic on the new version, `quotes-errors` goes into the ALARM state. What does AWS CodeDeploy do?',
        code: json(`{
  "deploymentConfigName": "CodeDeployDefault.LambdaLinear10PercentEvery1Minute",
  "alarmConfiguration": { "enabled": true, "alarms": [{ "name": "quotes-errors" }] },
  "autoRollbackConfiguration": {
    "enabled": true,
    "events": ["DEPLOYMENT_FAILURE", "DEPLOYMENT_STOP_ON_ALARM"]
  }
}`),
        correct: 'It stops the deployment and returns all traffic to the original version',
        wrong: [
          'It holds traffic at 40 percent until the alarm returns to the OK state',
          'It finishes the shift and then opens a ticket about the alarm',
          'It deletes the new version and publishes the previous code again',
        ],
        why: 'Alarms attached to a deployment group are watched while a deployment runs. When one fires, the deployment stops, and because automatic rollback is enabled for that event, CodeDeploy rolls back: for Lambda that means the alias serves the original version again. The new version still exists and can be inspected; nothing is republished.',
      },
      {
        key: 'rollback-is-deployment',
        question:
          'After a failed in-place deployment to EC2 instances with automatic rollback enabled, a developer sees two new entries in the deployment history and asks whether the instances were restored from a backup. What did AWS CodeDeploy do?',
        code: plain(`Deployment ID   Revision      Status      Initiated by
d-7KQ2M1XWB     build-212     Failed      user
d-9TR4N8YZC     build-211     Succeeded   CodeDeploy rollback`),
        correct:
          'It ran a new deployment of the last successful revision, so that revision was installed again through its lifecycle hooks',
        wrong: [
          'It restored each instance from a snapshot taken at the start, so every change on disk since then was undone',
          'It marked the failed deployment as succeeded once the previous version was detected, so the history stays consistent',
          'It terminated the instances and launched new ones from the image of the previous revision, so nothing remains of the failed attempt',
        ],
        why: 'A CodeDeploy rollback is itself a deployment, with its own ID, of the last known good revision. On EC2 that means the earlier revision is copied and its scripts run again. Nothing is restored from a snapshot, so files that failed scripts created outside the deployed paths, or changes to data, remain and must be cleaned up by the scripts or by hand.',
      },
      {
        key: 'manual-alias-rollback',
        difficulty: 5,
        question:
          'During an incident a developer rolls back a manually weighted Lambda alias with the second command below. Monitoring shows that about half of the requests still run version 9. What is the reason and the correct command?',
        code: plain(`$ aws lambda get-alias --function-name quotes --name live
{ "FunctionVersion": "8", "RoutingConfig": { "AdditionalVersionWeights": { "9": 0.5 } } }

$ aws lambda update-alias --function-name quotes --name live --function-version 8`),
        correct:
          'The routing weights were left in place; run the update with `--routing-config AdditionalVersionWeights={}` to remove them',
        wrong: [
          'The alias caches its target for a while; run the same update again after the execution environments have been recycled',
          'The routing weights were left in place; run the update with `--function-version 9` to make both entries point at one version',
          'The alias can only be weighted by CodeDeploy; delete the alias and create it again with the name `live`',
        ],
        why: 'An alias has a primary version and, optionally, a routing configuration that sends a weighted share to a second version. The update set the primary version to 8, which it already was, and did not touch the weights, so half of the traffic kept going to version 9. Passing an empty set of additional version weights clears the split. Aliases do not cache targets, and pointing both entries at version 9 would send everything to the bad version.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-cicd-rollback-cloudformation',
    3,
    'A stack operation can succeed technically while the application gets worse. What tells CloudFormation about that, and for how long does it listen?',
    [
      {
        key: 'rollback-trigger',
        question:
          'A stack update is started with the options below. All resources update successfully, and eight minutes later the alarm goes into the ALARM state. What does CloudFormation do?',
        code: plain(`aws cloudformation update-stack --stack-name storefront \\
  --template-body file://storefront.yaml \\
  --rollback-configuration "RollbackTriggers=[{Arn=arn:aws:cloudwatch:eu-west-1:${ACCOUNT}:alarm:storefront-5xx,Type=AWS::CloudWatch::Alarm}],MonitoringTimeInMinutes=20"`),
        correct:
          'It rolls the whole update back, because the alarm fired within the monitoring time',
        wrong: [
          'It leaves the update in place, because rollback triggers apply to stack creation only',
          'It rolls back only the resource that the alarm measures and keeps the other changes',
          'It deletes the stack, because an alarm after an update marks the stack as failed',
        ],
        why: 'Rollback triggers are CloudWatch alarms that CloudFormation watches during a stack operation and for the monitoring time after the resources have been deployed. If any of them goes into alarm in that window, the entire operation is rolled back to the previous state. They apply to creates and updates, they never roll back a single resource, and the stack itself is kept.',
      },
      {
        key: 'no-monitoring-time',
        difficulty: 4,
        question:
          'A team added an error alarm as a rollback trigger to its stack updates. A bad release completed its update, the alarm fired five minutes later, and nothing was rolled back. The command is shown. What explains this?',
        code: plain(`aws cloudformation update-stack --stack-name storefront \\
  --template-body file://storefront.yaml \\
  --rollback-configuration "RollbackTriggers=[{Arn=arn:aws:cloudwatch:eu-west-1:${ACCOUNT}:alarm:storefront-5xx,Type=AWS::CloudWatch::Alarm}]"`),
        correct:
          'No monitoring time was set, so the alarm was watched only while resources were updating; add a monitoring period',
        wrong: [
          'No monitoring time was set, so the alarm was ignored entirely; rollback triggers need at least two alarms',
          'The alarm fired too early; triggers are evaluated only after a waiting time of thirty minutes',
          'The alarm must be defined inside the same template; alarms from outside the stack cannot be triggers',
        ],
        why: 'Without a monitoring time CloudFormation watches the trigger alarms only during the deployment of the resources; once the update completes, the operation is finished. Application errors often appear a few minutes after new code is live, so the monitoring time should cover that period (it can be set up to a few hours). One alarm is enough, and it may be defined anywhere in the account and Region.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-cicd-rollback-select',
    4,
    'For each statement ask what was configured to watch the release, and what a rollback can and cannot put back.',
    [
      {
        key: 'rollback-facts',
        question:
          'A team reviews which of its rollbacks are automatic. Which statements are correct?',
        right: [
          'CodeDeploy rolls back a failed or alarm-stopped deployment when the deployment group enables it',
          'CloudFormation rolls back a stack operation when a rollback trigger alarm fires in the monitored period',
        ],
        wrong: [
          'Lambda moves an alias back by itself when the error rate of the new version rises',
          'CodePipeline reverts the commit in the repository when a deploy action fails',
          'A rollback of code also returns database records to their earlier values',
        ],
        why: 'Automatic rollback is always something a team configures: rollback events and alarms on a CodeDeploy deployment group, or rollback triggers on a CloudFormation operation. A Lambda alias changes only when a person or a deployment service changes it, and a pipeline never rewrites source history. Rollbacks restore code and infrastructure definitions; data written in the meantime stays as it is.',
      },
    ],
  ),
  ...scenarioFamily(
    'awsd-cicd-ai-assisted-delivery',
    4,
    'An AI tool can prepare, summarize and check. Who remains accountable for the decision, and what evidence should that person look at?',
    [
      {
        key: 'generated-environment',
        difficulty: 3,
        question:
          'A developer asks an AI assistant to produce a CloudFormation template for a temporary test environment. The result contains the statement below in the role of the application. What is the appropriate next step?',
        code: yaml(`Policies:
  - PolicyName: app
    PolicyDocument:
      Version: '2012-10-17'
      Statement:
        - Effect: Allow
          Action: '*'
          Resource: '*'`),
        correct:
          'Review it like any other code change: narrow the policy, run the usual template checks, and deploy through the pipeline',
        wrong: [
          'Deploy it as generated, because a test environment is temporary and its permissions do not matter',
          'Deploy it by hand from a laptop, because generated templates should stay out of the repository',
          'Discard the template entirely, because a tool that grants broad permissions cannot produce usable output',
        ],
        why: 'Generated infrastructure code is a draft. It saves typing, but it goes through the same review, linting, policy checks and pipeline as hand-written code, and the developer is responsible for what it grants. A role that allows every action on every resource is a risk in any account. Deploying outside the pipeline removes the checks, and throwing the draft away loses the useful parts.',
      },
      {
        key: 'approval-summary',
        question:
          'Before a production deployment, an AI tool posts the summary below on the manual approval action and recommends approval. The linked change set contains the line shown. What should the approver do?',
        code: plain(`AI summary: "Low risk. 3 resources modified. No security-relevant changes. Recommended: approve."

Change set (excerpt):
  Modify  OrdersTable  AWS::DynamoDB::Table  Replacement: True`),
        correct:
          'Read the change set, treat the replacement of the table as a blocker, and reject until it is resolved',
        wrong: [
          'Approve, since the summary was produced from the same change set and rates the risk as low',
          'Approve, and ask the tool afterwards to explain what replacing a table means',
          'Reject, and switch the approval action off so that the tool can decide alone next time',
        ],
        why: 'A summary helps an approver find what matters faster, but the approver decides and is accountable. Here the underlying evidence contradicts the summary: replacing a table creates a new, empty one, which is anything but low risk. The right use of the tool is as a pointer to the change set, never as a substitute for reading the lines that can destroy data.',
      },
      {
        key: 'post-deployment-validation',
        difficulty: 5,
        question:
          'After each release an AI tool validates the deployment and reports "healthy" when the error rate of the function stays below 10 percent. A release that sent 5 percent of traffic to a new version was reported healthy, although every request to the new version failed. Which change makes the validation trustworthy?',
        code: plain(`Validation input (10 minutes after the shift started):
  metric: AWS/Lambda Errors / Invocations, dimension FunctionName=quotes
  result: 5.1%   threshold: 10%   verdict: healthy`),
        correct:
          'Have it evaluate the metrics of the new version alone, against an explicit threshold agreed for a release',
        wrong: [
          'Have it evaluate the same function-wide metric over a longer period, so that the average becomes more stable',
          'Have it explain its verdict in more detail, so that the report states which log lines were considered',
          'Have it raise the canary share to 50 percent, so that failures of the new version weigh more in the total',
        ],
        why: 'The verdict was computed from a number that mixes both versions: with 5 percent of traffic on a version that always fails, the function-wide error rate is about 5 percent and passes. Validation is only as good as the signal it reads. Measuring the new version by itself (for example by the alias or version dimension) against a defined threshold exposes the failure at once. A longer window keeps the same blind spot, a longer explanation does not change the input, and a bigger canary hurts more users.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-cicd-ai-cicd-select',
    3,
    'Separate work a tool can take over from decisions and guarantees that stay with the team.',
    [
      {
        key: 'ai-in-pipeline',
        question:
          'A team wants to use AWS AI tools in its delivery pipeline. Which uses are reasonable?',
        right: [
          'Summarizing a change set and pointing the approver at the risky changes in it',
          'Drafting a template for a test environment that then passes review and pipeline checks',
        ],
        wrong: [
          'Replacing the accountable approver for production releases with the recommendation of the tool',
          'Relying on the tool to guarantee that generated permissions follow least privilege',
          'Letting the tool judge releases as healthy without defined metrics and thresholds',
        ],
        why: 'AI tools are good at preparing and condensing: summaries for approvals, drafts of environments, checks after a deployment. They do not carry accountability and they give no guarantees, so approvals keep a responsible person, generated code keeps its review and automated checks, and validation is tied to explicit metrics and thresholds that the team defined.',
      },
    ],
  ),
  ...selectFamily(
    'awsd-cicd-pipeline-select',
    3,
    'Check each statement against how an execution moves: stage by stage, action by action, carrying named artifacts.',
    [
      {
        key: 'pipeline-facts',
        question:
          'A developer takes over an AWS CodePipeline pipeline with build, test, approval and deploy stages. Which statements are correct?',
        right: [
          'Actions in one stage that have the same run order are started in parallel',
          'Approving a manual approval action requires an IAM permission for that pipeline action',
        ],
        wrong: [
          'Every deploy stage builds the source again, so each environment gets a fresh artifact',
          'A rejected approval lets the execution continue to the next stage with a warning',
          'An input artifact may have any name, because actions match artifacts by file content',
        ],
        why: 'Within a stage the run order decides sequencing: equal values run together, lower values first. Approvals are an authorization decision, so the approver needs permission to put an approval result, and a rejection fails the stage. A pipeline builds once and passes that artifact along by name; a later action must name exactly the output artifact of an earlier one.',
      },
    ],
  ),
];

/** Question families by skill id. */
export const testingDeploymentQuestions: Readonly<Record<string, readonly QuestionSource[]>> = {
  'awsd-artifacts-containers': artifactsContainers,
  'awsd-configuration-stages': configurationStages,
  'awsd-testing': testing,
  'awsd-packaging-iac': packagingIac,
  'awsd-cicd': cicd,
};
