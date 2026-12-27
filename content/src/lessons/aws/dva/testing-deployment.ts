import type { LessonSource } from '@pracstack/content-model';
import { doc, json, text, yaml } from '../../helpers';

const VERSIONS = 'AWS services and exam guide DVA-C03 as of December 2026';

const artifactsContainersLesson: LessonSource = {
  skillId: 'awsd-artifacts-containers',
  version: 1,
  versions: VERSIONS,
  summary:
    'How an application becomes a deployable artifact: pinned dependencies, configuration kept outside the package, container images built from a Dockerfile and stored in Amazon ECR with meaningful tags and lifecycle rules, and a source repository connected to builds.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A deployment ships an artifact: a .zip file, a package, or a container image. Two properties make an artifact trustworthy. It is repeatable, meaning the same commit always produces the same contents, and it is environment-neutral, meaning the same artifact runs in test and in production because whatever differs between them is supplied from outside when the application starts.',
    },
    {
      kind: 'paragraph',
      text: 'Repeatability starts with dependencies. A manifest such as `package.json` or `requirements.txt` usually allows version ranges, so two installs on different days can resolve to different versions. A lock file (`package-lock.json`, `poetry.lock`) records the exact version of every direct and transitive dependency. Commit it, and install with the command that obeys it strictly (`npm ci` for npm). Shared internal packages live in a package repository such as AWS CodeArtifact: a managed store for npm, Maven, PyPI, NuGet and other formats, organized in domains and repositories, where a repository can also fetch and keep public packages through an external connection. Package managers authenticate with a temporary token (`aws codeartifact login --tool npm ...`), which lasts 12 hours by default.',
    },
    {
      kind: 'paragraph',
      text: 'A container image packages the application together with its runtime and system libraries. It is built from a Dockerfile, a list of instructions that each add a layer on top of a base image. Layers are cached: when an instruction and its inputs are unchanged, the builder reuses the layer; when an input changes, that layer and every layer after it are rebuilt. This is why the order of instructions matters and why slow, rarely changing steps come first.',
    },
    {
      kind: 'list',
      items: [
        '`FROM`: the base image. Each `FROM` starts a new stage; only the last stage becomes the image.',
        '`WORKDIR`, `COPY`, `RUN`: set the directory, copy files from the build context, run a command. Each `COPY` and `RUN` adds a layer.',
        '`COPY --from=<stage>`: copy files out of an earlier stage, the heart of a multi-stage build.',
        '`USER`: the account the process runs as. Without it the process is root.',
        '`ENTRYPOINT` and `CMD`: the start command. With an exec-form `ENTRYPOINT`, `CMD` holds default arguments, and arguments given to `docker run` replace `CMD` only.',
        '`EXPOSE`: documentation of a port. It opens nothing.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Images are stored in a registry. Amazon Elastic Container Registry (Amazon ECR) offers private repositories addressed as `<account>.dkr.ecr.<region>.amazonaws.com/<repository>:<tag>`. Docker does not use AWS credentials by itself: `aws ecr get-login-password` returns a token (valid for 12 hours) that is piped into `docker login`. An image must carry the full registry name before it can be pushed; a name without a registry goes to the default public registry of Docker instead.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: 'Anything copied into an image layer stays in the image, even if a later instruction deletes it. Never copy credentials into an image; pass build-time secrets with a secret mount and run-time secrets through the platform.',
    },
  ],
  concepts: [
    {
      term: 'Configuration outside the artifact',
      text: 'Values that differ per environment (table names, endpoints, log levels) are not baked into the package. They arrive as environment variables or are read from a configuration service at startup. One artifact is then built once and promoted unchanged from test to production. Secrets follow the same rule with stricter storage: the platform injects them at start.',
    },
    {
      term: 'Multi-stage builds',
      text: 'A build stage contains compilers, development dependencies and source code; a final stage starts from a small base image and copies in only the build output. The result is smaller, starts faster and ships less software that could be attacked. Earlier stages are discarded and are not layered under the final image.',
    },
    {
      term: 'Tags, digests and immutability',
      text: 'A tag is a movable label; a digest (`sha256:...`) identifies exact contents. `latest` is only a default tag name, and whoever pushed last owns it, so tasks started at different times can run different code. Tag every build uniquely (commit ID, build number, version) and turn on tag immutability for the repository: pushing an existing tag then fails with `ImageTagAlreadyExistsException`, which is the point. A setting with exclusion filters exists for the few tags that must stay movable.',
    },
    {
      term: 'Image scanning',
      text: 'Amazon ECR can scan images for known vulnerabilities (CVEs). Basic scanning covers operating system packages, on push or on request. Enhanced scanning uses Amazon Inspector, covers operating system and programming language packages, and rescans stored images continuously as new vulnerabilities are published. Scanning reports findings; it does not block a push or change an image.',
    },
    {
      term: 'Lifecycle policies',
      text: 'A lifecycle policy is a JSON document on a repository whose rules select images by `tagStatus` (`tagged`, `untagged`, `any`), optional tag prefixes or patterns, and a count type (`imageCountMoreThan`, or age with `sinceImagePushed`), and then expire them. Rules are applied by `rulePriority`, lowest number first; an image whose tags match a rule can never be expired by a rule with a higher number, and a rule with `tagStatus: any` must have the highest number. Matching images disappear within about 24 hours, with no confirmation, and the policy does not know whether something still runs an image, so use the lifecycle policy preview first.',
    },
    {
      term: 'AWS CodeBuild and the buildspec',
      text: 'CodeBuild runs builds in containers according to `buildspec.yml` in the root of the source. The file names a `version` (use `0.2`), an `env` section, the `phases` `install`, `pre_build`, `build` and `post_build`, and an `artifacts` section listing the files that become the build output. Only files listed there leave the build container. Environment values can be plain `variables` or references under `parameter-store` and `secrets-manager`, which keeps secrets out of the file and masks them in logs. When one variable is defined in several places, the start-build request wins over the build project, and the build project wins over the buildspec.',
    },
    {
      term: 'AWS CodeConnections',
      text: 'A connection (the service was formerly named AWS CodeStar Connections, and the old name survives in identifiers such as the `CodeStarSourceConnection` action) links AWS to GitHub, GitLab or Bitbucket through an app installed at the provider, so no personal token is stored. A connection created by the CLI or CloudFormation is `PENDING` until someone completes the handshake in the console. A source action outputs a ZIP file of one commit by default (`CODE_ZIP`); `CODEBUILD_CLONE_REF` passes a reference so that CodeBuild performs a full clone with Git history, for which the CodeBuild role needs permission to use the connection. AWS CodeCommit, the Git service hosted by AWS, can be a source too.',
    },
  ],
  examples: [
    {
      title: 'A Dockerfile that caches well and ships little',
      goal: 'Build a Node.js service so that dependency installation is reused between builds and the final image has no build tools.',
      code: text(`FROM public.ecr.aws/docker/library/node:22 AS build
WORKDIR /work
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npm prune --omit=dev

FROM public.ecr.aws/docker/library/node:22-slim
WORKDIR /srv/library
COPY --from=build /work/node_modules ./node_modules
COPY --from=build /work/dist ./dist
USER node
ENTRYPOINT ["node", "dist/main.js"]
CMD ["--port", "3000"]`),
      steps: [
        'The manifest and lock file are copied before the source, so the `npm ci` layer is rebuilt only when dependencies change. Editing a file in `src` reuses it.',
        'The second `FROM` starts the final image from a slim base. Only `node_modules` without development packages and the compiled `dist` cross over; the compiler and TypeScript sources stay behind.',
        '`USER node` drops root. The start command is `node dist/main.js --port 3000`, and `docker run <image> --port 8080` would replace only the two default arguments.',
        'No environment-specific value appears anywhere. The database endpoint will come from the task definition or function configuration.',
      ],
    },
    {
      title: 'Tag, log in and push to Amazon ECR',
      goal: 'Publish a build under a tag that identifies the commit.',
      code: text(`REPO=444455556666.dkr.ecr.us-west-2.amazonaws.com/library-loans
TAG=$(git rev-parse --short HEAD)

aws ecr get-login-password --region us-west-2 \\
  | docker login --username AWS --password-stdin 444455556666.dkr.ecr.us-west-2.amazonaws.com

docker build -t "$REPO:$TAG" .
docker push "$REPO:$TAG"`),
      steps: [
        'The login token comes from the AWS CLI and is passed to Docker with the fixed user name `AWS`. It expires after 12 hours, so a pipeline logs in on every run.',
        'The image is built directly under its full name. A push of `library-loans:$TAG` without the registry host would be sent to the default public registry and be denied there.',
        'The tag is the short commit ID. With tag immutability on, this exact image can never be replaced, and a deployment that names the tag is traceable to source.',
        'The repository must exist before the push unless a repository creation template is defined for the registry.',
      ],
    },
    {
      title: 'A lifecycle policy with two rules',
      goal: 'Keep the last 20 release images, and clean up everything else after a week.',
      code: json(`{
  "rules": [
    {
      "rulePriority": 10,
      "description": "keep recent releases",
      "selection": {
        "tagStatus": "tagged",
        "tagPatternList": ["rel-*"],
        "countType": "imageCountMoreThan",
        "countNumber": 20
      },
      "action": { "type": "expire" }
    },
    {
      "rulePriority": 20,
      "description": "everything else after a week",
      "selection": {
        "tagStatus": "any",
        "countType": "sinceImagePushed",
        "countUnit": "days",
        "countNumber": 7
      },
      "action": { "type": "expire" }
    }
  ]
}`),
      steps: [
        'Rule 10 looks at images with a `rel-` tag, orders them from newest to oldest and expires those beyond the first 20.',
        'Rule 20 would expire any image older than 7 days, but it has the higher number. A release image that rule 10 keeps is protected from rule 20, however old it is.',
        'An image tagged only `ci-831` matches rule 20 alone and is removed a week after its push; so are untagged images.',
        'Run the preview before applying: if production still references an image that the rules expire, the next task start fails to pull it.',
      ],
    },
    {
      title: 'A buildspec that builds, pushes and hands on a file',
      goal: 'Let AWS CodeBuild produce an image and tell the next pipeline action which image to deploy.',
      code: yaml(`version: 0.2
env:
  variables:
    REPO: 444455556666.dkr.ecr.us-west-2.amazonaws.com/library-loans
  secrets-manager:
    NPM_TOKEN: build/npm:token
phases:
  pre_build:
    commands:
      - aws ecr get-login-password | docker login --username AWS --password-stdin \${REPO%%/*}
      - IMAGE=$REPO:$(echo $CODEBUILD_RESOLVED_SOURCE_VERSION | cut -c 1-7)
  build:
    commands:
      - docker build --secret id=npm,env=NPM_TOKEN -t $IMAGE .
  post_build:
    commands:
      - docker push $IMAGE
      - printf '[{"name":"loans","imageUri":"%s"}]' $IMAGE > imagedefinitions.json
artifacts:
  files:
    - imagedefinitions.json`),
      steps: [
        'The plain variable is not sensitive. The token is a reference to a secret in AWS Secrets Manager (secret name, then JSON key); CodeBuild fetches it with its service role and masks it in the logs.',
        'The token reaches the Docker build as a secret mount, not as a build argument or a copied file, so it is not stored in any layer.',
        'The image tag is derived from the commit that CodeBuild checked out.',
        '`imagedefinitions.json` maps a container name to an image URI. Because it is listed under `artifacts`, it becomes the output artifact that the standard Amazon ECS deploy action of a pipeline reads.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Deploying `latest`',
      text: 'It looks convenient because the task definition never changes, but nobody can say which build is running, a scale-out can start newer code than the tasks beside it, and rollback has no name to roll back to. Deploy a unique tag or a digest and record it in the task definition revision.',
    },
    {
      title: 'Deleting a secret in a later layer',
      text: 'A `RUN rm` after a `COPY` hides the file from the final file system, yet the layer that added it is still part of the image and can be extracted by anyone who can pull. Use a build secret mount, or keep the credential out of the build entirely.',
    },
    {
      title: 'Copying the whole project before installing dependencies',
      text: 'With `COPY . .` first, every source edit invalidates the install layer and builds crawl. Copy the manifest and lock file, install, then copy the rest. Add a `.dockerignore` so that `node_modules`, `.git` and local environment files never enter the build context, but do not ignore the lock file.',
    },
    {
      title: 'Expecting files to leave the build without an artifacts section',
      text: 'Whatever a build writes stays in the build container. A later pipeline action sees only what the `artifacts` section lists. A `cache` section is different: it speeds up later builds of the same project and is not a way to pass files on.',
    },
    {
      title: 'Building once per environment',
      text: 'Baking `ENV API_URL=...` into separate test and production images means production runs an image nobody tested. Build one image, test it, and promote that same image; let each environment supply its own configuration.',
    },
  ],
  docs: [
    doc(
      'Amazon ECR: Pushing a Docker image to a private repository',
      'https://docs.aws.amazon.com/AmazonECR/latest/userguide/docker-push-ecr-image.html',
    ),
    doc(
      'Amazon ECR: Lifecycle policies',
      'https://docs.aws.amazon.com/AmazonECR/latest/userguide/LifecyclePolicies.html',
    ),
    doc(
      'Amazon ECR: Preventing image tags from being overwritten',
      'https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-tag-mutability.html',
    ),
    doc(
      'Amazon ECR: Scan images for software vulnerabilities',
      'https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-scanning.html',
    ),
    doc(
      'AWS CodeBuild: Build specification reference',
      'https://docs.aws.amazon.com/codebuild/latest/userguide/build-spec-ref.html',
    ),
    doc(
      'Developer Tools console: What are connections?',
      'https://docs.aws.amazon.com/dtconsole/latest/userguide/welcome-connections.html',
    ),
    doc(
      'AWS CodeArtifact: What is AWS CodeArtifact?',
      'https://docs.aws.amazon.com/codeartifact/latest/ug/welcome.html',
    ),
  ],
};

const configurationStagesLesson: LessonSource = {
  skillId: 'awsd-configuration-stages',
  version: 1,
  versions: VERSIONS,
  summary:
    'Where environment-specific settings live and how they change safely: AWS AppConfig, Systems Manager Parameter Store and AWS Secrets Manager, Lambda environment variables with versions and aliases, and Amazon API Gateway stages with stage variables, stage URLs, endpoint types, throttling and caching.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'The same code runs in several environments, and what differs between them is configuration: names of resources, endpoints, limits, feature switches and secrets. AWS gives a developer several places to keep it. They differ in three ways: whether the value is secret, how a change reaches the running application, and what protects you when a change is wrong.',
    },
    {
      kind: 'list',
      items: [
        'Lambda environment variables: key-value pairs in the function configuration, at most 4 KB in total, encrypted at rest. Simple, but a change is a configuration update of the function.',
        'Systems Manager Parameter Store: named values of type `String`, `StringList` or `SecureString` (encrypted with an AWS KMS key). Names form hierarchies such as `/library/prod/db/host`. A new value is what every reader gets on its next request.',
        'AWS Secrets Manager: built for credentials. It adds scheduled rotation through a rotation function and managed replication to other Regions, and it is charged per secret.',
        'AWS AppConfig: configuration and feature flags that are deployed like a release, with validation, a gradual rollout, monitoring and automatic rollback, while the application keeps running.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Parameter Store has two tiers. Standard parameters hold up to 4 KB, cost nothing extra and are limited to 10,000 per account and Region. Advanced parameters hold up to 8 KB, allow far more parameters and parameter policies such as expiration, and are charged; a parameter can move to the advanced tier but not back. `GetParametersByPath` with the recursive option returns everything under a path. A `SecureString` comes back encrypted unless the request asks for decryption (`WithDecryption`), and the caller then needs permission for the KMS key as well as for the parameter.',
    },
    {
      kind: 'paragraph',
      text: 'Amazon API Gateway separates an API definition from what callers reach. Resources, methods, integrations and authorizers form the definition. A deployment is a snapshot of that definition, and a stage (`dev`, `prod`, `v2`) is a named pointer to one deployment with its own settings. The default address of a REST API stage is `https://<api-id>.execute-api.<region>.amazonaws.com/<stage>`, followed by the resource path. A change to the definition is invisible to callers until a new deployment is created for their stage; stage settings take effect when saved.',
    },
    {
      kind: 'note',
      tone: 'tip',
      text: 'When a change "does not arrive", ask which snapshot the caller is using: a published Lambda version, a deployment behind a stage, or a value read once at startup.',
    },
  ],
  concepts: [
    {
      term: 'AWS AppConfig building blocks',
      text: 'An application has environments (such as `prod`) and configuration profiles. A profile is either a feature flag profile or free-form data. Validators guard a profile: a JSON Schema checks structure and types of free-form data, and a Lambda validator can check meaning. A deployment sends one configuration version to one environment according to a deployment strategy.',
    },
    {
      term: 'Deployment strategies and bake time',
      text: 'A strategy has a type (linear or exponential), a step percentage, a deployment time and a bake time. `AppConfig.Linear20PercentEvery6Minutes` reaches all targets in 30 minutes and then bakes for 30 more; `AppConfig.AllAtOnce` changes everything immediately and still bakes for 10 minutes. CloudWatch alarms attached to the environment are watched during the rollout and the bake time, and an alarm rolls the configuration back to the previous version.',
    },
    {
      term: 'Reading AppConfig from Lambda',
      text: 'The AWS AppConfig Agent Lambda extension is added as a layer. It fetches configuration, keeps a local copy and refreshes it in the background (every 45 seconds by default). Code asks it over HTTP on port 2772, at a path that names application, environment and profile. The call is local and cheap, so make it inside the handler; a value fetched once during initialization stays frozen for the life of the execution environment.',
    },
    {
      term: 'Versions and aliases as configuration',
      text: 'Publishing a Lambda version freezes code and configuration together, environment variables included; only `$LATEST` can be edited. An alias is a named pointer to a version and can send a weighted share of invocations to a second published version (never to `$LATEST`). Changing a production setting therefore means: update `$LATEST`, publish, move or weight the alias. An alias has no variables of its own.',
    },
    {
      term: 'Stage variables',
      text: 'A stage variable is a plain-text name-value pair of a stage. `${stageVariables.name}` in an integration is replaced at request time, so one API definition can call a different Lambda alias or backend URL per stage. When the variable selects a function or alias, API Gateway cannot grant itself access automatically: each target needs a resource-based permission (`aws lambda add-permission` with `--qualifier` for an alias). Stage variables are not for secrets.',
    },
    {
      term: 'Throttling and caching per stage',
      text: 'A stage has default throttling (a steady rate and a burst) that individual methods can override; requests over the limit get HTTP 429 before the backend is called. Account-level limits per Region sit above that, and usage plans throttle per API key. A stage cache stores responses with a time to live of 300 seconds by default and at most 3,600; a TTL of 0 disables caching, and a method can override the stage setting or switch the cache off for itself.',
    },
    {
      term: 'Endpoint types and custom domains',
      text: 'Edge-optimized (the default for REST APIs) routes requests through edge locations and suits callers around the world. Regional serves directly from the Region of the API. Private is reachable only through an interface VPC endpoint and is governed by a resource policy. A custom domain name gives a stable address: it needs a certificate in AWS Certificate Manager (in `us-east-1` for an edge-optimized domain, in the Region of the API for a regional one), and base path mappings send a path prefix to an API and stage. The prefix is removed before the API routes the request.',
    },
  ],
  examples: [
    {
      title: 'Choosing a store for four settings',
      goal: 'Place each setting of a loans service where its change behavior fits.',
      code: text(`Setting                       Store                              Why
LOG_LEVEL                     Lambda environment variable        small, non-secret, changes with a release
/library/prod/catalog-url     Parameter Store, String            shared by several services, read by path
prod/library/db-credentials   Secrets Manager                    must rotate every 60 days
renewal-limit, new-ui flag    AppConfig feature flag profile     changed often, must roll out gradually`),
      steps: [
        'Secret and rotating points to Secrets Manager. A `SecureString` parameter would encrypt the value but leave rotation to you.',
        'Plain values that several services share are parameters under a common path, so each service loads its subtree at startup.',
        'Behavior that product owners switch while traffic flows belongs in AppConfig, where a wrong value is caught by a validator or rolled back by an alarm.',
        'Environment variables stay for what is truly per function and changes only with a deployment.',
      ],
    },
    {
      title: 'One API definition, two stages',
      goal: 'Let the `staging` and `prod` stages of an API call different aliases of the same function.',
      code: text(`Integration URI of POST /loans:
  arn:aws:apigateway:us-west-2:lambda:path/2015-03-31/functions/
    arn:aws:lambda:us-west-2:444455556666:function:loans:\${stageVariables.lambdaAlias}/invocations

Stage variables:
  staging   lambdaAlias = next
  prod      lambdaAlias = current

Permissions (once per alias):
  aws lambda add-permission --function-name loans --qualifier current \\
    --statement-id apigw-prod --action lambda:InvokeFunction \\
    --principal apigateway.amazonaws.com \\
    --source-arn "arn:aws:execute-api:us-west-2:444455556666:h7k2p9x1ab/*/POST/loans"`),
      steps: [
        'A request to `https://h7k2p9x1ab.execute-api.us-west-2.amazonaws.com/prod/loans` resolves the variable to `current`, so the alias `loans:current` is invoked.',
        'The alias decides the version. Promoting a release is moving `current`; the API is not redeployed.',
        'Without the permission on the alias, the call fails inside API Gateway with a configuration error about Lambda permissions and the client sees HTTP 500.',
        'Changing the integration itself (for example its mapping template) needs a new deployment to each stage that should get it. Stages that were not deployed to keep serving their older snapshot.',
      ],
    },
    {
      title: 'A guarded AppConfig rollout',
      goal: 'Change a limit for all functions of an application without risking a bad value.',
      code: json(`{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "type": "object",
  "required": ["renewalLimit", "holdDays"],
  "properties": {
    "renewalLimit": { "type": "integer", "minimum": 0, "maximum": 10 },
    "holdDays": { "type": "integer", "minimum": 1 }
  },
  "additionalProperties": false
}`),
      steps: [
        'This JSON Schema is attached to the free-form profile as a validator. A version with `"renewalLimit": "three"` fails validation and is never deployed.',
        'The deployment uses a linear strategy, so a value that is valid but harmful reaches a fraction of targets first.',
        'An alarm on the error rate of the functions is attached to the environment. If it fires during the rollout or the bake time, AppConfig restores the previous version.',
        'The functions read the profile from the agent on each invocation, so they follow both the rollout and a rollback within the polling interval.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Editing environment variables and expecting an alias to follow',
      text: 'The update lands on `$LATEST`. An alias that points at a published version keeps serving the variables frozen into that version until a new version is published and the alias is moved.',
    },
    {
      title: 'Forgetting to deploy the API',
      text: 'The console test of a method uses the working copy, so it shows the change immediately, while the stage URL still serves the last deployment. Deploy to every stage that should receive the change.',
    },
    {
      title: 'Reading a SecureString without decryption',
      text: 'The response then contains ciphertext, which looks like a valid string and fails only when it is used as a password. Request decryption, and grant the role use of the KMS key when it is customer managed.',
    },
    {
      title: 'Repeating the base path in the API',
      text: 'With a mapping of the base path `loans`, a request for `/loans/17` reaches the API as `/17`. An API that defines `/loans/{id}` then has no matching route and answers with a 403 that mentions a missing authentication token, which sends people looking for an authorization problem that does not exist.',
    },
    {
      title: 'Putting secrets in stage variables or plain environment values',
      text: 'Stage variables are visible to anyone who can read the stage, and a secret typed into configuration ends up in templates and logs. Store the secret in Secrets Manager or as a `SecureString` and give the code permission to read it.',
    },
  ],
  docs: [
    doc(
      'AWS AppConfig: Deployment strategies',
      'https://docs.aws.amazon.com/appconfig/latest/userguide/appconfig-creating-deployment-strategy.html',
    ),
    doc(
      'Parameter Store: Parameter tiers',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/parameter-store-advanced-parameters.html',
    ),
    doc(
      'Parameter Store: Parameter hierarchies',
      'https://docs.aws.amazon.com/systems-manager/latest/userguide/sysman-paramstore-hierarchies.html',
    ),
    doc(
      'AWS Lambda: Aliases',
      'https://docs.aws.amazon.com/lambda/latest/dg/configuration-aliases.html',
    ),
    doc(
      'API Gateway: Stage variables',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/stage-variables.html',
    ),
    doc(
      'API Gateway: Deploying REST APIs',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/how-to-deploy-api.html',
    ),
    doc(
      'API Gateway: Cache settings',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-caching.html',
    ),
    doc(
      'API Gateway: Endpoint types',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-api-endpoint-types.html',
    ),
  ],
};

const testingLesson: LessonSource = {
  skillId: 'awsd-testing',
  version: 1,
  versions: VERSIONS,
  summary:
    'How to test applications that are defined as templates and run on managed services: local emulation with the AWS SAM CLI, template checks and CDK assertions, realistic test events, mock APIs for dependencies, separate environments through aliases, stages, tags and branches, and a critical use of AI tools that generate and run tests.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'A serverless or container application has two kinds of defects. Some live in your code: a wrong calculation, a missing branch. Others live between services: a role without a permission, an event that has a different shape than the handler expects, a function wired to the wrong queue, a timeout that is too short. Unit tests with mocked AWS clients find the first kind quickly and cheaply. Only tests against deployed resources find the second kind, because a mock answers the way its author believes the service answers.',
    },
    {
      kind: 'list',
      items: [
        'Static checks: is the template well-formed and are its properties valid? (`sam validate --lint`, cfn-lint)',
        'Unit tests: is the logic right? Run on every commit, no AWS account needed. For infrastructure code, CDK assertions on the synthesized template belong here.',
        'Local emulation: does the handler work with a realistic event? (`sam local invoke`, `sam local start-api`)',
        'Integration tests in the cloud: does the deployed stack work end to end in a test environment? (`sam remote invoke`, real HTTP calls to a test stage)',
      ],
    },
    {
      kind: 'paragraph',
      text: 'The AWS SAM CLI runs functions from a template in local containers, so it needs Docker or a compatible runtime. `sam local invoke <FunctionLogicalId> --event file.json` performs one invocation. `sam local start-api` serves the HTTP routes of the template on a local port (3000 by default), and `sam local start-lambda` offers a local endpoint (port 3001 by default) that an SDK or the AWS CLI can invoke as if it were the Lambda service. Local code calls AWS with the credentials of your machine, so the permissions of the execution role are not tested locally.',
    },
    {
      kind: 'paragraph',
      text: 'A test is only as good as its input. Every trigger has its own event structure: Amazon S3 and Amazon SQS deliver a `Records` array, and an API Gateway proxy integration delivers the HTTP request as one object whose `body` is a string. `sam local generate-event <service> <event>` prints a sample for a service that you can save and edit, and the Lambda console offers templates when you create a test event. Console test events are either private to their creator or shareable; shareable test events are visible to other users of the account and are stored as schemas in an Amazon EventBridge registry. The SAM CLI can work with them through `sam remote test-event`.',
    },
    {
      kind: 'note',
      tone: 'warning',
      text: '`aws cloudformation validate-template` checks syntax only. A template can pass it and still fail to deploy because of an invalid property value.',
    },
  ],
  concepts: [
    {
      term: 'CDK assertions',
      text: 'The module `aws-cdk-lib/assertions` tests infrastructure code without deploying. `Template.fromStack(stack)` synthesizes the stack in memory; `resourceCountIs` and `hasResourceProperties` then state facts about the template, with matchers such as `Match.objectLike` for partial comparison. Fine-grained assertions say what must be true. Snapshot tests compare the whole template with a stored copy and fail on any difference, including one caused by a library upgrade, so a failing snapshot means "read the difference", not "something is broken".',
    },
    {
      term: 'Mock integrations',
      text: 'In API Gateway an integration of type `MOCK` answers without any backend. The integration request mapping template must produce JSON with a numeric `statusCode`; API Gateway picks the integration response whose selection pattern matches that status and uses its mapping template as the body. A mock unblocks client development and reproduces rare situations such as an outage on demand. It says nothing about the real dependency, so a test against the real service or its sandbox is still needed before release.',
    },
    {
      term: 'Environments from aliases and stages',
      text: 'A Lambda alias per environment (`test`, `prod`) points at a published version, and an API Gateway stage per environment selects the matching alias through a stage variable. A new version is then reachable through the test stage while production callers are untouched. Promotion is moving the production alias.',
    },
    {
      term: 'Environments from image tags',
      text: 'For containers the unit that moves between environments is the image. The image that passed tests in staging, identified by a unique tag or its digest, is the one deployed to production. A rebuild from the same commit is a different, untested image, because base images and dependencies may have changed in between.',
    },
    {
      term: 'Branch environments in AWS Amplify',
      text: 'AWS Amplify Hosting builds and deploys web applications from a Git repository. The production branch serves the live site, and other connected branches and pull request previews are deployed separately, each at its own URL, so a change can be reviewed in a browser before it is merged.',
    },
    {
      term: 'AWS Copilot environments',
      text: 'AWS Copilot is a command line tool for containerized applications on Amazon ECS in which an environment is an isolated place to run services, such as test or production, with its own networking and cluster. The Copilot CLI reached end of support on June 12, 2026 and receives no further updates; you may still meet it in existing projects and in the exam guide, but new work uses supported tooling such as CloudFormation, the AWS CDK or Amazon ECS features.',
    },
    {
      term: 'AI tools in testing',
      text: 'AWS AI tools for developers can draft unit and integration tests, propose edge cases, run suites, summarize failures, point at coverage gaps and keep regression suites running. Their output is a proposal. A generator that reads the implementation tends to assert what the code does today, so every expected value must be checked against the requirements. Coverage tells which lines ran, not whether the assertions were right, and a failure analysis is a hypothesis to confirm against logs.',
    },
  ],
  examples: [
    {
      title: 'Testing an SQS-triggered function locally',
      goal: 'Run a handler on a laptop with an event that has the real structure.',
      code: text(`$ sam local generate-event sqs receive-message --body '{"loanId":"L-204","action":"renew"}' > events/renewal.json
$ sam build
$ sam local invoke RenewalFunction --event events/renewal.json --env-vars env/local.json

# events/renewal.json (shortened)
{
  "Records": [
    {
      "messageId": "19dd0b57-b21e-4ac1-bd88-01bbb068cb78",
      "body": "{\\"loanId\\":\\"L-204\\",\\"action\\":\\"renew\\"}",
      "eventSource": "aws:sqs"
    }
  ]
}`),
      steps: [
        'The generated event is a `Records` array, and the message text sits in `body` as a string, exactly as Lambda delivers it. A hand-written `{"loanId": "L-204"}` would test a shape the function never receives.',
        '`--env-vars` supplies a JSON file with environment variable values for the local run, for example the name of a test table.',
        'The run uses the credentials of the developer. If the function writes to DynamoDB here, that proves the code works, not that the execution role allows the write.',
        'After deployment to a test stack, `sam remote invoke RenewalFunction --stack-name library-test --event-file events/renewal.json` runs the same event in the cloud, with the real role and configuration.',
      ],
    },
    {
      title: 'A fine-grained CDK assertion',
      goal: 'State, as a unit test, that the stack defines an encrypted table and exactly one function.',
      code: text(`// TypeScript (AWS CDK v2, Jest)
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { LibraryStack } from '../lib/library-stack';

test('loans table is encrypted and there is one function', () => {
  const template = Template.fromStack(new LibraryStack(new App(), 'Test'));

  template.resourceCountIs('AWS::Lambda::Function', 1);
  template.hasResourceProperties('AWS::DynamoDB::Table', {
    SSESpecification: Match.objectLike({ SSEEnabled: true }),
  });
});`),
      steps: [
        'The stack is synthesized in memory. No credentials, no bootstrap, no deployment.',
        'The assertions name CloudFormation resource types and properties, because the test inspects the template that the CDK code produces.',
        '`Match.objectLike` compares only the listed keys, so the test survives unrelated additions.',
        'This proves the template says what you intend. Whether the deployed table and function work together is a question for an integration test.',
      ],
    },
    {
      title: 'A mock for a dependency, including its failure',
      goal: 'Stand in for an external catalog API in the test stage and make an outage reproducible.',
      code: text(`GET /catalog/{isbn}     Integration type: MOCK

Integration request template (application/json):
  #if($input.params('isbn') == "0000000000")
  {"statusCode": 504}
  #else
  {"statusCode": 200}
  #end

Integration responses:
  selection pattern 504   ->  method response 504, template: {"message": "catalog timed out"}
  (default)               ->  method response 200, template: {"isbn": "$input.params('isbn')", "title": "Stub title"}`),
      steps: [
        'The request template decides the status. Its output must be JSON with `statusCode`; without that field API Gateway reports a configuration error and returns 500.',
        'Each status needs an integration response that matches it. Without the 504 entry, the default response would catch the outage case and return 200.',
        'Client tests can now exercise the timeout path whenever they want, by asking for the special ISBN.',
        'Before release the client is tested once against the real catalog, because the mock cannot show that the real contract matches.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Believing local success proves the deployment',
      text: 'Local runs use your credentials, your network and an emulated front door. Missing permissions, VPC settings, timeouts and event source wiring appear only in the cloud. Keep a test environment and run integration tests there in the pipeline.',
    },
    {
      title: 'Testing with a payload from memory',
      text: 'A flat object that carries just the business fields passes a handler written for it and fails in production, or the reverse. Generate the event for the real trigger, and for API Gateway proxy integrations remember that the body is a string to parse.',
    },
    {
      title: 'Treating a passing snapshot or high coverage as proof',
      text: 'A snapshot shows that the template did not change, and coverage shows which lines ran. Neither states that the behavior is right. Add assertions for the facts that matter, such as encryption or a timeout value.',
    },
    {
      title: 'Letting a tool rewrite expected results',
      text: 'An automated fix that changes an expected value to match the current output turns a regression test into a description of whatever the code does. Mechanical repairs can be automated; changes to expectations need a person who knows the requirement.',
    },
    {
      title: 'Testing through production names',
      text: 'Invoking the unqualified function or the production alias with test data exposes real users to untested code. Use a test alias and a test stage, or a separate stack or account.',
    },
  ],
  docs: [
    doc(
      'AWS SAM: Testing locally with sam local invoke',
      'https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-local-invoke.html',
    ),
    doc(
      'AWS SAM CLI: sam validate',
      'https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/sam-cli-command-reference-sam-validate.html',
    ),
    doc('AWS CDK: Testing applications', 'https://docs.aws.amazon.com/cdk/v2/guide/testing.html'),
    doc(
      'API Gateway: Mock integrations',
      'https://docs.aws.amazon.com/apigateway/latest/developerguide/how-to-mock-integration.html',
    ),
    doc(
      'AWS Lambda: Testing functions in the console',
      'https://docs.aws.amazon.com/lambda/latest/dg/testing-functions.html',
    ),
    doc(
      'Amazon ECS: AWS Copilot command line interface',
      'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/AWS_Copilot.html',
    ),
  ],
};

const packagingIacLesson: LessonSource = {
  skillId: 'awsd-packaging-iac',
  version: 1,
  versions: VERSIONS,
  summary:
    'How code is packaged for AWS Lambda (.zip files, layers, container images), how containers are described and rolled out on Amazon ECS, AWS Fargate and Amazon EKS, and how CloudFormation and AWS SAM templates declare and deploy all of it.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Lambda accepts code in two package types, chosen when a function is created and fixed afterwards. A .zip deployment package holds the code and its dependencies: up to 50 MB when uploaded directly (larger archives are uploaded through Amazon S3) and at most 250 MB unzipped. A container image holds the same plus the runtime and may be up to 10 GB; it must be stored in Amazon ECR and must implement the Lambda runtime interface, which the AWS base images already do.',
    },
    {
      kind: 'paragraph',
      text: 'A layer is a .zip archive of libraries or other files that is published once and attached to .zip functions, at most five per function. Lambda extracts layers into `/opt`, and each runtime searches fixed folders there (for Node.js `/opt/nodejs/node_modules`, for Python `/opt/python`), so the folder structure inside the archive matters. Layers count toward the 250 MB unzipped limit together with the function package. Layer versions are immutable, and functions packaged as images cannot use layers: their dependencies are part of the image.',
    },
    {
      kind: 'paragraph',
      text: 'Containers that run as services are described to Amazon ECS in a task definition, a JSON document with a `family` name and numbered revisions. A service keeps a desired number of tasks of one revision running. On AWS Fargate, AWS supplies the capacity, so the definition describes only the task: `networkMode` must be `awsvpc`, and `cpu` and `memory` are set at the task level from supported combinations (256 CPU units go with 512 MB to 2 GB, 512 units with 1 GB to 4 GB, and so on).',
    },
    {
      kind: 'list',
      items: [
        '`containerDefinitions`: one entry per container with `name`, `image`, `essential`, `portMappings` (give the `containerPort`), `environment`, `secrets` and `logConfiguration`.',
        '`executionRoleArn`: the task execution role, used by Amazon ECS to pull the image, write logs and fetch values named under `secrets` before the container starts.',
        '`taskRoleArn`: the task role, used by your application code when it calls AWS services.',
        '`logConfiguration` with the `awslogs` driver: sends what the container writes to standard output to a CloudWatch Logs group.',
      ],
    },
    {
      kind: 'paragraph',
      text: 'Infrastructure as code turns all of this into a template. A CloudFormation template can have the sections `AWSTemplateFormatVersion`, `Description`, `Metadata`, `Parameters`, `Rules`, `Mappings`, `Conditions`, `Transform`, `Resources` and `Outputs`; only `Resources` is required. AWS SAM is a shorthand on top: the line `Transform: AWS::Serverless-2016-10-31` makes CloudFormation expand resource types such as `AWS::Serverless::Function`, `AWS::Serverless::Api`, `AWS::Serverless::HttpApi`, `AWS::Serverless::SimpleTable`, `AWS::Serverless::LayerVersion` and `AWS::Serverless::StateMachine` into ordinary resources, and a `Globals` section holds properties shared by all functions.',
    },
  ],
  concepts: [
    {
      term: 'Deploying an image-based function',
      text: 'A function with `PackageType: Image` has an image URI and no handler or runtime setting. Pushing a new image to the repository changes nothing by itself; the function uses the image that was resolved when its code was last updated. Deploy by updating the function code with the URI, ideally a unique tag per build so that every deployment is an explicit change.',
    },
    {
      term: 'Rolling updates on Amazon ECS',
      text: 'When a service gets a new task definition revision, the default deployment replaces tasks gradually within two limits relative to the desired count. `minimumHealthyPercent` (default 100) is the floor of healthy tasks; `maximumPercent` (default 200) is the ceiling of running tasks. With 100 and 200, new tasks start before old ones stop. With 50 and 100, half of the tasks are stopped first to make room. If both are 100, nothing can move.',
    },
    {
      term: 'Deployment circuit breaker',
      text: 'With `deploymentCircuitBreaker` enabled, Amazon ECS marks a deployment as failed when its new tasks repeatedly cannot reach a steady state, and with `rollback: true` it returns the service to the last completed deployment. CloudWatch alarms can be used for the same purpose. Amazon ECS also offers blue/green deployments as a built-in strategy next to rolling updates.',
    },
    {
      term: 'Kubernetes Deployments on Amazon EKS',
      text: 'On Amazon EKS the equivalent of a service definition is a Deployment manifest: `replicas`, a pod `template` with containers and images, and a `strategy`. The default `RollingUpdate` strategy is tuned by `maxSurge` (pods allowed above the desired count) and `maxUnavailable` (pods allowed to be missing), both 25 percent by default. A rollout advances as new pods become ready, and `kubectl rollout undo` returns to the previous version.',
    },
    {
      term: 'Parameters, mappings, conditions and outputs',
      text: 'Parameters are inputs supplied at deployment, optionally restricted with `AllowedValues`; violations are rejected before anything is created. Mappings are static two-level lookup tables read with `Fn::FindInMap`. Conditions are named Boolean expressions (`Fn::Equals`, `Fn::If`) evaluated at deployment that switch resources, properties and outputs on or off. Outputs publish values of the stack, and an output with an `Export` name can be read by other stacks.',
    },
    {
      term: 'Intrinsic functions',
      text: '`Ref` returns a parameter value or the default identifier of a resource, which depends on the type (a bucket name, a queue URL). `Fn::GetAtt` returns a named attribute such as `Arn`. `Fn::Sub` substitutes `${Name}` placeholders, including pseudo parameters such as `AWS::Region` and `AWS::StackName`, into a string. `Fn::ImportValue` reads an export of another stack in the same account and Region; while it is imported, the export cannot be changed and its stack cannot be deleted.',
    },
    {
      term: 'sam build and sam deploy',
      text: '`sam build` installs dependencies, builds each function and writes the artifacts and a built template to `.aws-sam/build`. `sam deploy` uploads those artifacts (to Amazon S3, or to Amazon ECR for images), creates a CloudFormation change set and executes it; `--guided` asks for the settings and stores them in `samconfig.toml`. A stack that creates IAM resources needs the acknowledgment `--capabilities CAPABILITY_IAM`. Because deploy ships what build produced, a code change without a new build deploys nothing.',
    },
  ],
  examples: [
    {
      title: 'Reading a Fargate task definition',
      goal: 'Identify who pulls the image, who may call DynamoDB, and where the logs go.',
      code: json(`{
  "family": "library-loans",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "2048",
  "executionRoleArn": "arn:aws:iam::444455556666:role/library-task-execution",
  "taskRoleArn": "arn:aws:iam::444455556666:role/library-loans-app",
  "containerDefinitions": [
    {
      "name": "loans",
      "image": "444455556666.dkr.ecr.us-west-2.amazonaws.com/library-loans:b41f9e2",
      "essential": true,
      "portMappings": [{ "containerPort": 3000, "protocol": "tcp" }],
      "environment": [{ "name": "TABLE_NAME", "value": "loans-prod" }],
      "secrets": [
        {
          "name": "CATALOG_API_KEY",
          "valueFrom": "arn:aws:ssm:us-west-2:444455556666:parameter/library/prod/catalog-key"
        }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/library-loans",
          "awslogs-region": "us-west-2",
          "awslogs-stream-prefix": "loans"
        }
      }
    }
  ]
}`),
      steps: [
        'Half a vCPU with 2 GB is a supported Fargate pair. Asking for 256 CPU units with 4 GB would be rejected.',
        'The execution role pulls the image, creates log streams and reads the parameter behind `CATALOG_API_KEY`, so it needs permissions for Amazon ECR, CloudWatch Logs and that parameter.',
        'The task role is what the application uses for its own calls, here reading and writing the table named in `TABLE_NAME`. Permissions granted to the execution role are not available to the code.',
        'The image is referenced by a unique tag, so every task of this revision runs the same build.',
      ],
    },
    {
      title: 'A service deployment configuration',
      goal: 'Predict how a service of six tasks is replaced and what happens if the new revision cannot start.',
      code: json(`{
  "desiredCount": 6,
  "deploymentConfiguration": {
    "minimumHealthyPercent": 100,
    "maximumPercent": 150,
    "deploymentCircuitBreaker": { "enable": true, "rollback": true }
  }
}`),
      steps: [
        'The floor is 6 healthy tasks and the ceiling is 9 running tasks.',
        'Amazon ECS starts up to 3 new tasks, waits until they are healthy, stops 3 old ones, and repeats. Capacity never falls below 6.',
        'If the new tasks keep failing, the circuit breaker fails the deployment and the service goes back to the previous revision. The old tasks were never stopped, so users noticed nothing.',
        'In a Kubernetes Deployment with 6 replicas, `maxSurge: 3` and `maxUnavailable: 0` describe the same behavior.',
      ],
    },
    {
      title: 'A SAM template with a parameter, a condition and an export',
      goal: 'Deploy one template to two stages with different sizing and publish the function ARN.',
      code: yaml(`AWSTemplateFormatVersion: '2010-09-09'
Transform: AWS::Serverless-2016-10-31
Parameters:
  Env:
    Type: String
    AllowedValues: [staging, live]
Mappings:
  PerEnv:
    staging: { Timeout: 10 }
    live: { Timeout: 30 }
Conditions:
  IsLive: !Equals [!Ref Env, live]
Globals:
  Function:
    Runtime: python3.14
    MemorySize: 512
Resources:
  Loans:
    Type: AWS::Serverless::SimpleTable
  LoansFunction:
    Type: AWS::Serverless::Function
    Properties:
      Handler: loans.handler
      CodeUri: src/
      Timeout: !FindInMap [PerEnv, !Ref Env, Timeout]
      Environment:
        Variables:
          TABLE_NAME: !Ref Loans
      Policies:
        - DynamoDBCrudPolicy:
            TableName: !Ref Loans
  Dashboard:
    Type: AWS::CloudWatch::Dashboard
    Condition: IsLive
    Properties:
      DashboardBody: !Sub '{"widgets":[{"type":"text","properties":{"markdown":"\${AWS::StackName}"}}]}'
Outputs:
  LoansFunctionArn:
    Value: !GetAtt LoansFunction.Arn
    Export:
      Name: !Sub '\${AWS::StackName}-LoansFunctionArn'`),
      steps: [
        'The transform line makes this a SAM template. The transform expands the function into a Lambda function and an execution role with the policy template attached, and the simple table into a DynamoDB table.',
        '`!Ref Loans` gives the table name; `!GetAtt LoansFunction.Arn` gives an attribute that `Ref` would not return.',
        'With `Env=staging` the lookup yields a 10-second timeout and the dashboard is not created. An output that referred to the dashboard would need the same condition.',
        'Deploy with `sam build` followed by `sam deploy --capabilities CAPABILITY_IAM --parameter-overrides Env=staging`. The capability is needed because a role is created.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Splitting dependencies into layers to escape the size limit',
      text: 'The unzipped limit counts the function package and all layers together, so the same files in more layers weigh the same. Remove what is not needed or move to a container image.',
    },
    {
      title: 'Giving the application permissions through the execution role',
      text: 'The two roles sound alike. The execution role is for starting the task; code never receives it. An AccessDenied error from application code is fixed on the task role, and a failure to pull an image or a secret before the container starts is fixed on the execution role.',
    },
    {
      title: 'Setting both deployment percentages to 100',
      text: 'It reads like "always exactly the desired count", but it forbids both stopping an old task and starting a new one, so the deployment never progresses. Leave room above the count, or accept a dip below it.',
    },
    {
      title: 'Using Ref where an ARN is needed',
      text: '`Ref` returns whatever the resource type defines as its identifier, often a name or a URL. Policies and many properties need an ARN, which comes from `Fn::GetAtt`.',
    },
    {
      title: 'Importing an export across Regions',
      text: 'Exports are visible only in the account and Region of their stack. Pass values to stacks elsewhere through parameters, for example from a parameter stored in that Region.',
    },
  ],
  docs: [
    doc(
      'AWS Lambda: Quotas',
      'https://docs.aws.amazon.com/lambda/latest/dg/gettingstarted-limits.html',
    ),
    doc('AWS Lambda: Layers', 'https://docs.aws.amazon.com/lambda/latest/dg/chapter-layers.html'),
    doc(
      'AWS Lambda: Container images',
      'https://docs.aws.amazon.com/lambda/latest/dg/images-create.html',
    ),
    doc(
      'Amazon ECS: Task definition parameters',
      'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/task_definition_parameters.html',
    ),
    doc(
      'Amazon ECS: Deployment circuit breaker',
      'https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-circuit-breaker.html',
    ),
    doc(
      'CloudFormation: Template sections',
      'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/template-anatomy.html',
    ),
    doc(
      'AWS SAM: Deploying with sam deploy',
      'https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/using-sam-cli-deploy.html',
    ),
  ],
};

const cicdLesson: LessonSource = {
  skillId: 'awsd-cicd',
  version: 1,
  versions: VERSIONS,
  summary:
    'How a change travels from a Git repository to production: AWS CodePipeline stages and artifacts, AWS CodeDeploy revisions, AppSpec files and lifecycle hooks, deployment strategies, automatic and manual rollback, branches and tags as release controls, and what AI tools can and cannot take over.',
  introduction: [
    {
      kind: 'paragraph',
      text: 'Continuous integration builds and tests every change; continuous delivery moves the resulting artifact through environments with as little manual work as the team allows. On AWS, AWS CodePipeline orchestrates the flow, AWS CodeBuild builds and tests, and AWS CodeDeploy or CloudFormation deploys. A developer is expected to read such a pipeline, fix its configuration and choose how a release reaches users; designing the pipeline landscape is someone else’s job.',
    },
    {
      kind: 'paragraph',
      text: 'A pipeline consists of at least two stages, and each stage of actions. An execution starts from a source change and passes through the stages in order. Actions belong to categories (source, build, test, deploy, approval, invoke); within a stage, actions with the same `RunOrder` run in parallel and lower numbers run first. Actions exchange files as named artifacts kept in the artifact bucket of the pipeline: an input artifact must be exactly the name of an output artifact of an earlier action. The artifact built once is deployed to every environment in turn.',
    },
    {
      kind: 'diagram',
      mermaid: `flowchart LR
  S[Source: Git push or tag] --> B[Build and unit tests]
  B --> T[Deploy to test]
  T --> I[Integration tests]
  I --> A{Manual approval}
  A -->|approved| P[Deploy to production]
  A -->|rejected or timed out| X[Execution fails]`,
      caption:
        'A typical pipeline: a source change is built once, deployed to a test environment and tested there, then waits for a manual approval before the same artifact is deployed to production.',
    },
    {
      kind: 'paragraph',
      text: 'A manual approval action pauses an execution until someone with the permission `codepipeline:PutApprovalResult` approves or rejects it; it can notify an Amazon SNS topic and show a link and a comment. Without an answer it fails after seven days by default, like a rejection. V2 pipelines can also filter what starts them: push triggers match branches, file paths and Git tags with include and exclude patterns, and pull request events can be matched too.',
    },
    {
      kind: 'paragraph',
      text: 'AWS CodeDeploy deploys a revision to a deployment group according to an AppSpec file. On EC2 and on-premises servers the file is `appspec.yml` in the root of the revision; it lists files to copy and scripts for lifecycle events. For Lambda and Amazon ECS the AppSpec content names the resource to shift and Lambda functions to run as hooks. In-place deployments exist only on EC2 and on-premises; Lambda and Amazon ECS deployments always shift traffic from an old version to a new one.',
    },
  ],
  concepts: [
    {
      term: 'EC2 lifecycle events',
      text: 'In order: `ApplicationStop`, `DownloadBundle`, `BeforeInstall`, `Install`, `AfterInstall`, `ApplicationStart`, `ValidateService`. CodeDeploy performs the download and the file copy itself; scripts attach to the others. `ApplicationStop` runs before the new revision is downloaded, so it uses the script of the previously deployed revision and does not run at all on a first deployment. A script that exits with an error fails the deployment on that instance.',
    },
    {
      term: 'Lambda and ECS hooks',
      text: 'A Lambda AppSpec names the function, the alias, the current version and the target version, with the hooks `BeforeAllowTraffic` and `AfterAllowTraffic`. An Amazon ECS AppSpec names the task definition and the container and port behind the load balancer, with the hooks `BeforeInstall`, `AfterInstall`, `AfterAllowTestTraffic`, `BeforeAllowTraffic` and `AfterAllowTraffic`. Each hook is a Lambda function that must report `Succeeded` or `Failed` by calling `PutLifecycleEventHookExecutionStatus`; its return value is ignored, and silence ends in a timeout that counts as failure.',
    },
    {
      term: 'Deployment configurations',
      text: 'A configuration is the schedule of a deployment. For EC2: `CodeDeployDefault.AllAtOnce`, `HalfAtATime` and `OneAtATime` (the default), which trade speed for capacity kept in service. For Lambda and ECS: all-at-once, canary (for example `LambdaCanary10Percent5Minutes`: 10 percent first, the rest five minutes later) and linear (for example `ECSLinear10PercentEvery3Minutes`: equal steps at equal intervals).',
    },
    {
      term: 'Deployment strategies compared',
      text: 'All-at-once is fastest and exposes everyone at once. Rolling replaces capacity in batches: no extra cost, but two versions serve together and capacity may dip. Blue/green builds a complete second environment, tests it (on Amazon ECS through a test listener), then switches traffic; rollback is switching back, and the price is double capacity for a while. Canary and linear shift real traffic gradually and rely on monitoring to decide, so they need a signal that reflects the new version, including when traffic is low.',
    },
    {
      term: 'Rollback in CodeDeploy',
      text: 'A deployment group can roll back automatically when a deployment fails and when alarm thresholds are met; CloudWatch alarms attached to the group stop a running deployment when they fire. A rollback is a new deployment, with its own ID, of the last known good revision. For Lambda and ECS that returns traffic to the original version; on EC2 the earlier revision is installed again through its hooks. Nothing is restored from a backup, and data stays as it is.',
    },
    {
      term: 'Rollback in CloudFormation and by hand',
      text: 'CloudFormation rolls back a failed stack operation by default. Rollback triggers extend that to application health: up to five CloudWatch alarms are watched during the operation and for a monitoring time of 0 to 180 minutes afterwards, and an alarm rolls the whole operation back. With a monitoring time of 0 the alarms are watched only while resources deploy. A manual Lambda rollback is an alias update: set the primary version and clear the routing weights (`--routing-config AdditionalVersionWeights={}`), because weights stay until removed.',
    },
    {
      term: 'Branches and tags',
      text: 'A branch is a reference that moves with every commit; a tag is a fixed name for one commit. Pipelines commonly deploy every commit on the main branch to a test environment and release to production from version tags, which makes a release reproducible. A hotfix is built from the released tag on a short-lived branch, tagged as a new version, and merged back.',
    },
    {
      term: 'AI tools in delivery',
      text: 'AWS AI tools can summarize a change set for an approver, draft templates for an environment, and validate a deployment by reading metrics and logs. They prepare decisions; they are not accountable for them. Generated infrastructure goes through the same review and checks as any code, a summary is verified against the change set it describes, and automated validation is trusted only when it reads a signal that isolates the new version against thresholds the team defined.',
    },
  ],
  examples: [
    {
      title: 'An AppSpec file for an in-place deployment',
      goal: 'Read which script runs when, and which copy of it is used.',
      code: yaml(`version: 0.0
os: linux
files:
  - source: build/
    destination: /srv/library
hooks:
  ApplicationStop:
    - location: deploy/stop.sh
      timeout: 30
      runas: root
  AfterInstall:
    - location: deploy/migrate-config.sh
      runas: library
  ApplicationStart:
    - location: deploy/start.sh
      runas: root
  ValidateService:
    - location: deploy/smoke.sh
      timeout: 90`),
      steps: [
        'The stop script that runs is the one from the revision already on the instance, since the new bundle has not been downloaded yet. A broken stop script therefore blocks the next deployment, and CodeDeploy has an option to ignore failures of this event for one deployment.',
        'CodeDeploy copies `build/` to `/srv/library` during the Install event, then `migrate-config.sh` adjusts the copied files.',
        '`smoke.sh` is the last word: if it exits with an error within 90 seconds, the deployment fails on that instance, and a group configured for it rolls back by redeploying the previous revision.',
        'With `CodeDeployDefault.HalfAtATime` on ten instances, up to five are updated at a time, so only half the fleet serves during each batch.',
      ],
    },
    {
      title: 'A pre-traffic hook for a Lambda deployment',
      goal: 'Check a new function version before any caller reaches it, and report the verdict.',
      code: text(`// Node.js (AWS SDK for JavaScript v3)
import { CodeDeployClient, PutLifecycleEventHookExecutionStatusCommand } from '@aws-sdk/client-codedeploy';
import { LambdaClient, InvokeCommand } from '@aws-sdk/client-lambda';

const codedeploy = new CodeDeployClient({});
const lambda = new LambdaClient({});

export const handler = async (event) => {
  let status = 'Failed';
  try {
    const res = await lambda.send(new InvokeCommand({
      FunctionName: process.env.NEW_VERSION_ARN,
      Payload: JSON.stringify({ loanId: 'synthetic-1', action: 'renew', dryRun: true }),
    }));
    if (!res.FunctionError) status = 'Succeeded';
  } finally {
    await codedeploy.send(new PutLifecycleEventHookExecutionStatusCommand({
      deploymentId: event.DeploymentId,
      lifecycleEventHookExecutionId: event.LifecycleEventHookExecutionId,
      status,
    }));
  }
};`),
      steps: [
        'The hook invokes the new version directly with a synthetic request, so the check does not depend on live traffic arriving.',
        'The verdict goes to CodeDeploy through the API call, using the two IDs from the event. Returning a value would not be noticed.',
        'The `finally` block reports even when the check throws; otherwise the deployment would wait for the hook timeout.',
        'On `Failed`, the deployment ends before the alias moves. On `Succeeded`, the canary or linear shift begins, guarded by the alarms of the deployment group.',
      ],
    },
    {
      title: 'A release decision written out',
      goal: 'Choose a strategy for three releases with different constraints.',
      code: text(`Release                                   Constraint                              Strategy
Internal admin tool, test environment     speed matters, brief outage is fine     all-at-once
Stateless API on 12 instances             no budget for a second fleet            rolling, one batch of 3 at a time
Checkout service on containers            must be tested before any user sees it  blue/green with a test listener
New pricing function, steady traffic      limit the users exposed to a defect     canary 10 percent, alarm on the new version`),
      steps: [
        'Start from what the release cannot tolerate: downtime, exposure of users, cost, or a slow way back.',
        'Rolling costs nothing extra but runs two versions side by side and takes a batch out of service, so both versions must be compatible with the same data.',
        'Blue/green is the only option that lets the complete new version be tested with no user on it; its rollback is a traffic switch.',
        'A canary is only as good as its signal. The alarm must measure the new version by itself, and a pre-traffic hook covers hours when traffic is too thin to judge.',
      ],
    },
    {
      title: 'Trigger filters and a tagged release',
      goal: 'Start the production pipeline from a version tag, not from every commit.',
      code: text(`# pipeline trigger (V2), push filter
tags:
  includes: ["v*"]

# releasing
$ git checkout main && git pull
$ git tag -a v5.4.0 -m "Release 5.4.0"
$ git push origin v5.4.0

# hotfix on top of the released version
$ git checkout -b hotfix/5.4.1 v5.4.0
$ git commit -am "Fix rounding of late fees"
$ git tag -a v5.4.1 -m "Hotfix 5.4.1" && git push origin hotfix/5.4.1 v5.4.1`),
      steps: [
        'Commits pushed to `main` do not match the tag filter, so they do not start this pipeline; a separate pipeline with a branch filter can deploy them to test.',
        'Pushing the tag `v5.4.0` starts the production pipeline for exactly that commit.',
        'The hotfix branch starts at the tag, so unreleased work on `main` is not included. The new tag starts the pipeline again.',
        'The fix is then merged into `main`, so the next regular release still contains it. Tags are never moved to another commit.',
      ],
    },
  ],
  mistakes: [
    {
      title: 'Expecting a rollback to undo everything',
      text: 'Rollbacks return code and infrastructure definitions to an earlier revision. Files that scripts created outside the deployed paths, messages already sent and rows already written stay. Design changes to data so that the previous version can live with them.',
    },
    {
      title: 'Configuring alarms but not the rollback',
      text: 'Automatic rollback is opt-in. A deployment group needs both the alarms and the rollback events enabled, and a CloudFormation operation needs rollback triggers with a monitoring time long enough for errors to show.',
    },
    {
      title: 'Judging a canary by a metric that mixes versions',
      text: 'When 10 percent of traffic goes to a version that fails every request, the function-wide error rate is 10 percent, which can sit below a relaxed threshold. Measure the new version by its alias or version dimension, or test it with a hook.',
    },
    {
      title: 'Renaming an artifact in one place',
      text: 'Artifact names are the wiring of a pipeline. If a build action outputs one name and a deploy action asks for another, the pipeline definition is invalid. Check the names in `OutputArtifacts`, `InputArtifacts` and in paths such as a template path that starts with the artifact name.',
    },
    {
      title: 'Treating an AI recommendation as the approval',
      text: 'A generated summary can miss the one line that matters, such as a resource replacement. The approver reads the evidence and owns the decision; the tool shortens the reading, not the responsibility.',
    },
  ],
  docs: [
    doc(
      'AWS CodeDeploy: AppSpec hooks section',
      'https://docs.aws.amazon.com/codedeploy/latest/userguide/reference-appspec-file-structure-hooks.html',
    ),
    doc(
      'AWS CodeDeploy: Deployment configurations',
      'https://docs.aws.amazon.com/codedeploy/latest/userguide/deployment-configurations.html',
    ),
    doc(
      'AWS CodeDeploy: Redeploy and roll back a deployment',
      'https://docs.aws.amazon.com/codedeploy/latest/userguide/deployments-rollback-and-redeploy.html',
    ),
    doc(
      'AWS CodePipeline: Manual approval actions',
      'https://docs.aws.amazon.com/codepipeline/latest/userguide/approvals.html',
    ),
    doc(
      'AWS CodePipeline: Triggers and filtering',
      'https://docs.aws.amazon.com/codepipeline/latest/userguide/pipelines-filter.html',
    ),
    doc(
      'CloudFormation: Rollback triggers',
      'https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/using-cfn-rollback-triggers.html',
    ),
    doc(
      'AWS Lambda: Weighted alias routing',
      'https://docs.aws.amazon.com/lambda/latest/dg/configuring-alias-routing.html',
    ),
  ],
};

export const testingDeploymentLessons: readonly LessonSource[] = [
  artifactsContainersLesson,
  configurationStagesLesson,
  testingLesson,
  packagingIacLesson,
  cicdLesson,
];
