# Official exam sources

The authoritative pages each certification path is built from, and when they were last read.
Every certification definition (`content/src/certifications/<id>.ts`) records the same facts in
its `source` block; the content build rejects a guide or certification URL that is not on the
provider's official site.

**Rule:** before work starts on a certification, and before every release that claims coverage of
one, read its official exam guide again. Never work from memory, blog posts or third-party study
plans. If the official page cannot be reached, mark the outline UNVERIFIED and claim nothing about
being current.

Last full check of every exam below: **27 December 2026**.

## Status at a glance

| Exam | Status on the check date | Guide version / date | Next thing to watch |
| --- | --- | --- | --- |
| AWS Certified Cloud Practitioner, **CLF-C02** | Active; no replacement announced | Guide revision 1.3, 29 Oct 2026 | Italian and German versions retire after 31 Dec 2026. AWS says guide updates are published about a month before they reach the exam |
| AWS Certified Developer - Associate, **DVA-C03** | Active since 1 Dec 2026 | Guide shows no version or date | New exam: expect early revisions. The guide still lists AWS Copilot, which reached end of support in June 2026 |
| AWS Certified Developer - Associate, DVA-C02 | **Ended 30 Nov 2026** | n/a | Not built; superseded by DVA-C03 |
| AWS Certified Solutions Architect - Associate, **SAA-C03** | Active; no replacement announced | Guide version 1.1, 29 Oct 2026 | Italian version retires after 31 Dec 2026 |
| AWS Certified CloudOps Engineer - Associate, **SOA-C03** | Active since 30 Sep 2025; formerly "SysOps Administrator - Associate" | Guide version 1.2, 29 Oct 2026 | The guide names AWS DevOps Agent, which the documentation renamed AWS Ops Agent in December 2026. Simplified Chinese and Korean versions retired after 19 Nov 2026 |
| AWS Certified SysOps Administrator - Associate, SOA-C02 | **Ended 29 Sep 2025** | n/a | Not built; superseded by SOA-C03 |
| HashiCorp Certified: Terraform Associate, **004** | Active; no newer version announced | Exam content list for 004 (no date shown); tests Terraform 1.12 | Terraform itself is past 1.12 (the Professional exam tests 1.15): watch for a 005 |
| Microsoft Azure Fundamentals, **AZ-900** | Active; no retirement announced | Skills measured as of 20 Jul 2026 | Microsoft revises outlines several times a year |
| Certified Kubernetes Administrator, **CKA** | Active; Kubernetes v1.37 | CNCF curriculum v1.37 (no date shown) | The exam moves to each new Kubernetes minor version 4 to 8 weeks after its release; kubernetes.io already serves v1.38 as current |
| Certified Kubernetes Application Developer, **CKAD** | Active; Kubernetes v1.37 | CNCF curriculum v1.37 (no date shown) | Same as CKA |
| Microsoft Azure Developer Associate, **AZ-204** | **Retired 31 Jul 2026** | Skills measured as of 14 Jan 2026 (last outline) | No replacement named on the official pages. Listed as retired; no path offered |

## Sources

### AWS Certified Cloud Practitioner (CLF-C02)

- Exam guide: https://docs.aws.amazon.com/aws-certification/latest/cloud-practitioner-02/cloud-practitioner-02.html
  (domain pages `cloud-practitioner-02-domain1` to `-domain4`, `clf-02-in-scope-services`,
  `clf-02-out-of-scope-services`, `clf-02-revisions`)
- Certification page: https://aws.amazon.com/certification/certified-cloud-practitioner/
- Read: 27 Dec 2026. Guide revisions listed: 1.0 (24 Jun 2026), 1.1 (28 Aug 2026), 1.2 (24 Sep
  2026), 1.3 (29 Oct 2026). The page does not say which is current; 1.3 is the latest listed.
- Format: 65 questions (50 scored, 15 unscored), multiple choice and multiple response, 90
  minutes, passing score 700 on a scale of 100 to 1,000, compensatory scoring, unanswered counts
  as incorrect. USD 100. Valid three years.
- Domains: Cloud Concepts 24%, Security and Compliance 30%, Cloud Technology and Services 34%,
  Billing, Pricing, and Support 12%. 19 task statements (4 + 4 + 8 + 3).
- Not read: the "Technologies and Concepts" page linked from the guide.

Facts checked against official product pages while writing the content (27 Dec 2026), because
they differ from older study material:

| Fact | Official page |
| --- | --- |
| AWS Support plans are Basic, Business Support+, Enterprise Support and Unified Operations; Developer, Business and Enterprise On-Ramp end on 1 Jan 2027 | aws.amazon.com/premiumsupport/plans, docs.aws.amazon.com/awssupport/latest/user/aws-support-plans.html and support-plans-eos.html |
| AWS Lambda's maximum function timeout is 1,800 seconds (30 minutes) | docs.aws.amazon.com/lambda/latest/dg/configuration-timeout.html and gettingstarted-limits.html (read twice, by two separate checks) |
| AWS Application Migration Service is now "AWS Transform MGN"; AWS Migration Hub and AWS Application Discovery Service are closed to new customers and retire on 31 Mar 2027 | AWS documentation for each service |
| The Well-Architected Framework was revised on 16 Nov 2026 (still six pillars; some design principles renamed) | docs.aws.amazon.com/wellarchitected |
| Current names: AWS Quick (BI feature "AWS Quick Sight"), Amazon WorkSpaces Applications (was AppStream 2.0), Amazon Connect Customer, Amazon SageMaker AI, AWS Security Hub CSPM (the standards checks within Security Hub) | AWS documentation for each service |
| Standard Reserved Instances can be sold in the Reserved Instance Marketplace and not exchanged; Convertible the reverse | docs.aws.amazon.com/AWSEC2/latest/UserGuide/reserved-instances-types.html |
| Spot Instances get a two-minute interruption notice | docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-instance-termination-notices.html |

The exam guide still uses several older names (Amazon Quick, Amazon AppStream 2.0, Amazon
Connect, AWS Application Migration Service). Lessons and answer options give the current name
and the name the guide uses, so a learner recognizes both.

Known unverified statements, each written from long-stable knowledge and not re-read on an
official page (candidates for the next review): the capability lists of each AWS CAF
perspective (two questions depend on them: `awsf-migration-caf-perspectives-spend-and-risk`,
`awsf-migration-caf-framework-security-capabilities`), AWS Budgets actions, the AWS Price List
API, the private marketplace feature, that same-Availability-Zone traffic is free (confirmed
only from a search summary), and that MySQL to Aurora MySQL needs no schema conversion.

### AWS Certified Developer - Associate (DVA-C03)

- Exam guide: https://docs.aws.amazon.com/aws-certification/latest/developer-associate-03/developer-associate-03.html
  (domain pages 1 to 4 and `dva-03-comparison`)
- Certification page: https://aws.amazon.com/certification/certified-developer-associate/
- Read: 27 Dec 2026. Registration for DVA-C03 opened 27 Oct 2026; the last day for DVA-C02 was
  30 Nov 2026; DVA-C03 is in use from 1 Dec 2026.
- Format: 65 questions (50 scored, 15 unscored), 130 minutes, passing score 720 of 1,000. USD 150.
- Domains: Development with AWS Services 30%, Security 26%, Testing and Deployment 22%,
  Troubleshooting and Optimization 22% (DVA-C02 was 32/26/24/18). 12 task statements, including
  the new Task 2.3 on the security risks of integrating AI services.
- All guide pages were read on 27 Dec 2026 before the content was written: the four domain
  pages (the guide lists only "Skills", 67 in all, no "Knowledge of" bullets), technologies and
  concepts, service mentions, in-scope and out-of-scope services, and the comparison with
  DVA-C02.
- In-scope AI services: Amazon Bedrock, Amazon Bedrock AgentCore, Amazon Quick, Kiro. Amazon Q
  Developer is not named anywhere in the guide. Out of scope: Amazon Polly, Amazon Rekognition,
  Amazon SageMaker AI, Strands Agents.
- Out of scope for the candidate: designing architectures, designing and creating CI/CD
  pipelines, administering IAM users and groups, administering servers, selecting foundation
  models, prompt engineering, designing RAG architectures, designing AI safety frameworks,
  designing ETL pipelines and designing AWS networking. Questions keep to using, configuring
  and reading these.

Facts checked against official product pages while writing the DVA-C03 content (27 Dec 2026),
because they are recent or differ from older material:

| Fact | Official page |
| --- | --- |
| Lambda: timeout up to 1,800 s; reserved concurrency 0 sends new asynchronous events straight to the dead-letter queue or on-failure destination without retries, while other throttled asynchronous events are retried for up to 6 hours | lambda/latest/dg: gettingstarted-limits, invocation-async-retain-records, invocation-async-error-handling |
| Amazon Bedrock: model access is automatic on first invocation in commercial Regions (the Model access page applies to AWS GovCloud); invocation logging is off by default and records full request and response bodies; guardrails do not evaluate tool results, tool definitions or tool-call arguments, and masking never changes invocation logs | bedrock/latest/userguide: model-access, model-invocation-logging, guardrails pages |
| AWS and model providers do not use Bedrock inputs or outputs to train models | AWS Prescriptive Guidance (security reference architecture for generative AI); the Bedrock User Guide pages read do not state it in one sentence |
| The AWS Organizations AI services opt-out policy covers a list of AI services that does not include Amazon Bedrock | organizations/latest/userguide/orgs_manage_policies_ai-opt-out.html |
| Kiro: specs are requirements (or bugfix), design and tasks files with approval between phases; Tab Autocomplete is retired in the Kiro IDE. Amazon Q Developer IDE plugins end support on 30 Apr 2027 | kiro.dev/docs and AWS documentation |
| AWS X-Ray SDKs and daemon are in maintenance mode since 25 Feb 2026; OpenTelemetry (ADOT) is the recommended instrumentation | xray/latest/devguide/xray-sdk-migration.html |
| AWS Copilot reached end of support on 12 Jun 2026 (the exam guide still lists Copilot environments) | AmazonECS/latest/developerguide/AWS_Copilot.html |
| Amazon S3 blocks SSE-C by default on new general purpose buckets since April 2026; SSE-S3 is the default encryption | AmazonS3/latest/userguide: ServerSideEncryptionCustomerKeys, default-encryption-faq |
| Amazon DevOps Guru is closed to new customers since 29 Oct 2026 (not mentioned in the content) | AWS documentation |

Known unverified statements in the DVA-C03 content (candidates for the next review):

- AI skills: "indirect prompt injection" is the common term, not one the AWS pages read use;
  "review generated code" is engineering judgment, with AWS wording found only for automated
  fixes; no named AWS AI feature was found for "automated deployment approvals" or
  "post-deployment validation" (skill 3.3.9), which is covered through change risk analysis and
  keeping tests, alarms and rollback; two questions use the current documentation names "AWS Ops
  Agent" and "AWS Security Agent", which the exam guide does not name.
- Development patterns: S3 `ListObjectsV2` page size, the shape of `SendMessageBatch` results,
  that a DynamoDB set may not be empty, 502 for an unhandled exception behind a REST proxy
  integration, and how two KCL applications with one name share shards.
- Testing and deployment: CodeDeploy automatic rollback event names, `sam local generate-event`
  for SQS, the Node.js layer path, that a failing AppConfig validator stops a deployment, the
  403 for an unmatched route behind a base path mapping, and mock integration response selection.
- Error and log strings shown as artifacts are illustrative; where an exact string could not be
  confirmed the artifact describes the error in words and no answer depends on the wording.

### AWS Certified Solutions Architect - Associate (SAA-C03)

- Exam guide: https://docs.aws.amazon.com/aws-certification/latest/solutions-architect-associate-03/solutions-architect-associate-03.html
  (domain pages 1 to 4 and `saa-03-revisions`)
- Certification page: https://aws.amazon.com/certification/certified-solutions-architect-associate/
- Read: 27 Dec 2026. Guide version 1.0 (28 Aug 2026), 1.1 (29 Oct 2026). No SAA-C04 announced.
- Format: 65 questions (50 scored, 15 unscored), 130 minutes, passing score 720 of 1,000. USD 150.
- Domains: Design Secure Architectures 30%, Design Resilient Architectures 26%, Design
  High-Performing Architectures 24%, Design Cost-Optimized Architectures 20%. 14 task statements.
- All guide pages were read on 27 Dec 2026 before the content was written: the four domain
  pages with every "Knowledge of" and "Skills in" bullet, technologies and concepts, service
  mentions, in-scope and out-of-scope services, and revisions. The guide lists no out-of-scope
  job tasks for the candidate.

Facts checked against official product pages while writing the SAA-C03 content (27 Dec 2026),
because they are recent or differ from older material:

| Fact | Official page |
| --- | --- |
| AWS Snowball Edge is closed to new customers (7 Nov 2025); AWS points to AWS DataSync and AWS Data Transfer Terminal. The exam guide still lists the Snow Family | snowball/latest/developer-guide/snowball-edge-availability-change.html |
| Amazon Timestream for LiveAnalytics is closed to new customers (20 Jun 2025); Timestream for InfluxDB is the current offering | AWS decision guide for databases |
| Amazon FSx File Gateway, AWS App2Container and Simple AD are not available to new customers | each service's documentation |
| EBS: all io2 volumes are Block Express; gp3 scales IOPS and throughput independently of size; EBS volumes are single-AZ by default (Multi-AZ volumes and Adaptive Volumes now exist) | ebs/latest/userguide |
| S3 request rates scale per prefix (the page gives 3,500 writes and 11,000 GET/HEAD per second) | AmazonS3/latest/userguide/optimizing-performance.html |
| DynamoDB on-demand absorbs up to double the previous peak instantly and can throttle beyond it; tables can be pre-warmed | amazondynamodb/latest/developerguide: on-demand-capacity-mode, warm-throughput |
| Only node-based Memcached lacks replication and failover; RDS Proxy keeps accepting connections through a failover but only idle connections survive it | ElastiCache and RDS Proxy guides |
| NAT gateways have a regional mode; CloudFront VPC origins reach internal load balancers; AWS WAF documentation now says "protection pack (web ACL)" | VPC, CloudFront and WAF guides |
| AWS Control Tower landing zone 4.0 no longer fixes the log archive and audit account names or requires a Security OU; ACM public certificates are valid for 198 days and email validation is being deprecated | Control Tower and ACM guides |
| Aurora Serverless v2 can pause at 0 ACUs; the Cost and Usage Report is delivered through Data Exports; Savings Plans include Database Savings Plans | Aurora, Billing and Savings Plans guides |
| Elastic Beanstalk has a Standard mode on EC2 and a Cluster mode on EKS | elasticbeanstalk documentation |

Known unverified statements in the SAA-C03 content (standard, long-standing behavior that was
not re-read on a page on the day; candidates for the next review):

- Security and data: Macie findings reach EventBridge; CloudFront origin access control with
  Block Public Access on; S3 server access logging as a second access record; Data Lifecycle
  Manager cross-Region copy; an ALB HTTPS listener terminating and re-encrypting.
- Networking: a custom network ACL denies everything until rules are added; a virtual private
  gateway does not do ECMP; Elastic IP addresses cannot be attached to an ALB; CloudFront serves
  HTTP and HTTPS only; PrivateLink with overlapping CIDR blocks; same-zone traffic over private
  addresses being free; traffic to a public address being billed within a zone.
- Performance: per-family instance workload descriptions; DynamoDB item sizes rounding up to
  the next capacity unit; the engines that support Multi-AZ DB clusters.
- Cost: the Auto Scaling mixed-instances property names; what budget actions can do; replica
  billing and cross-Region transfer; Redshift being columnar; the AWS SCT desktop tool.
- Resilience: AWS Backup cross-Region copy of DynamoDB backups needs "advanced features"
  enabled, which the content does not mention.

### AWS Certified CloudOps Engineer - Associate (SOA-C03)

Read on 27 Dec 2026:

- Certification page: https://aws.amazon.com/certification/certified-cloudops-engineer-associate/
- Exam guide (still under the old path name):
  https://docs.aws.amazon.com/aws-certification/latest/sysops-administrator-associate-03/sysops-administrator-associate-03.html
  with its five domain pages, the in-scope and out-of-scope service lists and the revisions page.
- The old certification page, which says SOA-C02 could last be taken on 29 September 2025.

What the pages say: 65 questions (50 scored, 15 unscored), multiple choice and multiple response,
130 minutes, passing score 720 on 100 to 1,000, valid three years. No exam labs are mentioned.
Five domains: monitoring, logging, analysis, remediation and performance optimization 22%;
reliability and business continuity 22%; deployment, provisioning and automation 22%; security
and compliance 16%; networking and content delivery 18%. Thirteen tasks, each with numbered
skills; the definition maps the tasks, and each skill of the `aws-operations` track names the
guide skills it covers. Out of scope for the candidate: designing architectures, CI/CD pipelines
and hybrid networking, developing software, defining security requirements, capacity planning
and cost analysis.

Each author read their domain page before writing. Facts checked on AWS documentation because
they are recent or differ from older material:

| Fact | Where |
| --- | --- |
| AWS DevOps Agent (named in the guide) is now AWS Ops Agent; content gives both names, at recognition level | Its documentation's "What's new" page |
| AWS Security Agent is described as part of AWS Continuum; the original Security Hub is now Security Hub CSPM, next to a newer Security Hub | Their user guides |
| Performance Insights is presented as CloudWatch Database Insights | RDS user guide |
| Route 53 Resolver is named Route 53 VPC Resolver; regional NAT gateways exist next to zonal ones | Route 53 and VPC guides |
| gp3 volumes go up to 80,000 IOPS and 2,000 MiB/s; Elastic Volumes allows four modifications in a rolling 24 hours | EBS user guide |
| RDS storage autoscaling no longer has a six-hour rule; an encrypted read replica of an unencrypted instance is possible | RDS user guide |
| ElastiCache engines are Valkey, Redis OSS and Memcached | ElastiCache guide |
| Trusted Advisor's full checks need Business Support+ or higher, and the Support plans change on 1 Jan 2027, so content says "a higher Support plan" | AWS Support guide |
| S3 uploads under suspended versioning, DynamoDB point-in-time restore including indexes, Recycle Bin rules, vCPU-based On-Demand quotas | Their user guides |

Authors were sent back to open the page behind every keyed answer they had written from memory.
That found one wrong key (RDS encrypted read replicas, rekeyed) and one unsupported question (S3
policy evaluation before default encryption, removed), and about fifteen rewordings. Still not
confirmed verbatim, and candidates for an expert's check: the behavior of `Bool` versus
`BoolIfExists` on `aws:MultiFactorAuthPresent` and of `aws:SourceIp` through a VPC endpoint
(read only as tool summaries); that a deployment stopped by an alarm is not rolled back when only
rollback on failure is enabled; `ActionsSuppressor` semantics of composite alarms; that Systems
Manager targets of EventBridge need a role; engine-specific wait event names (described in words).

### HashiCorp Certified: Terraform Associate (004)

Read on 27 Dec 2026:

- Certification page: https://developer.hashicorp.com/certifications/terraform-associate
- Exam content list: https://developer.hashicorp.com/terraform/tutorials/certification-004/associate-review-004
- Overview of HashiCorp's infrastructure certifications:
  https://developer.hashicorp.com/certifications/infrastructure-automation

What the pages say: multiple choice, one hour, online proctored, English, valid two years, tests
Terraform 1.12 and includes HCP Terraform; "provider-specific knowledge is not necessary".
Eight objective areas with 37 sub-objectives (1a to 8d). **Not published:** the number of
questions, the passing score and domain weights. The mock exam therefore takes seven questions
from each area (56 in 60 minutes), which is PracStack's choice and is stated on the certification
page. Not read: the sample questions page, so the exam's exact question formats are unverified.

Content was written against the v1.12.x documentation. Checked there because older material
says otherwise:

| Fact | Page |
| --- | --- |
| The S3 backend locks with `use_lockfile`; `dynamodb_table` is deprecated | backend/s3 |
| `terraform refresh` and `terraform taint` are deprecated in favor of `-refresh-only` and `-replace` | their command pages |
| Ephemeral values exist from 1.10 and write-only arguments from 1.11 | manage-sensitive-data, resources/ephemeral |
| `import` blocks and `-generate-config-out` (experimental); `removed` and `moved` blocks | language/import, block/removed, block/moved |
| The product is "HCP Terraform" (formerly Terraform Cloud); a hard-mandatory Sentinel policy can be overridden only if the policy set allows it | cloud-docs |
| Variable precedence, `tobool` accepting only `"true"` and `"false"`, `keys` in lexical order, no indexing of sets | values/variables and function pages |

Known unverified statements (standard Terraform behavior that no page states outright):

- A saved plan is refused after the state has changed; an `import` block or command without a
  resource block is an error; any answer but `yes` cancels an apply.
- Removing the first element of a list used with `count` shifts the remaining instances; with no
  state, everything is planned as new; a renamed resource label plans one destroy and one create.
- Modules are installed under `.terraform/modules`; local modules are read in place; per-workspace
  state lives under `terraform.tfstate.d/<name>`; plan refuses to run until a changed backend is
  initialized again.
- CLI output shown in artifacts is described in words or kept short where its exact wording
  could not be confirmed, so that no answer depends on it.
- HCP Terraform pricing tiers are left out on purpose.

### Microsoft Azure Fundamentals (AZ-900)

- Study guide: https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-900
- Certification page: https://learn.microsoft.com/en-us/credentials/certifications/azure-fundamentals/
- Read: 27 Dec 2026. Skills measured as of 20 Jul 2026 (minor changes from the previous outline).
- Format: 45 minutes; passing score 700 or greater. Microsoft does not publish the number of
  questions or the question types.
- Skill areas: Describe cloud concepts 25–30%, Describe Azure architecture and services 35–40%,
  Describe Azure management and governance 30–35%. 11 skill groups.
- The study guide was read again by each author while writing (27 Dec 2026). The external
  identities bullet reads only "Describe external identities in Azure"; it does not name B2B or
  B2C.
- Mock exam: Microsoft does not publish the number of questions, so PracStack's 40 questions in
  the exam's 45 minutes is our own choice and the certification page says so.

Facts checked against Microsoft Learn while writing the AZ-900 content (27 Dec 2026), because
they are recent or differ from older material:

| Fact | Page |
| --- | --- |
| Blob access tiers are hot, cool, cold and archive (plus smart tier); the account default can be hot, cool or cold | azure/storage/blobs/access-tiers-overview |
| Azure AD B2C is a legacy product closed to new customers since 1 May 2025; customer identities use Microsoft Entra External ID with an external tenant | Entra External ID overview |
| Microsoft Purview data governance (Data Map, Unified Catalog) is in maintenance mode through 12 Nov 2027; data security and compliance are unaffected | Purview overview and data governance pages |
| The Zero Trust overview now says "assume compromise (previously referred to as assume breach)"; the AZ-900 unit still says "assume breach" | Zero Trust overview |
| The Total Cost of Ownership calculator has been retired | AZ-900 cost management training unit |
| Azure Data Box Heavy is retired | azure/databox/data-box-overview |
| Azure Advisor has five categories: Reliability, Security, Performance, Operational Excellence, Cost | AZ-900 monitoring training unit |

Known unverified statements in the AZ-900 content (candidates for the next review):

- "Elasticity" is not defined in the current AZ-900 units; the content uses "capacity that
  follows demand automatically" and no answer depends on a fine distinction from scalability.
  The "compare cloud pricing models" and "describe serverless" bullets have no training unit;
  they are covered from product pages.
- Core architecture, compute and networking fundamentals that were not re-read on the day
  (resource group rules, management group inheritance, what a virtual machine requires, peering
  not being transitive, private endpoints) and that the Contributor role cannot manage locks.
- What the retired TCO calculator was for.

### Microsoft Azure Developer Associate (AZ-204): retired

- Study guide: https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-204
- Certification page: https://learn.microsoft.com/en-us/credentials/certifications/azure-developer/
- Read: 27 Dec 2026. The study guide says the exam was retired on 31 Jul 2026; the certification
  page says the certification and its renewal assessment are retired. Neither names a replacement
  (both link to a Microsoft Tech Community post that was not read).
- Decision: listed in the catalog as retired and not offered, with the last outline for
  reference. No path will be built for a retired exam. If Microsoft names a successor, treat it
  as a new certification and start from its own study guide.

### CKA and CKAD (The Linux Foundation / CNCF)

Read on 27 Dec 2026:

| Page | What it gave |
| --- | --- |
| training.linuxfoundation.org/certification/certified-kubernetes-administrator-cka/ | CKA domains, weights (10 / 30 / 15 / 25 / 20) and 27 competencies; two hours; Kubernetes v1.37; one retake. Its curriculum link still names v1.35 and is stale |
| training.linuxfoundation.org/certification/certified-kubernetes-application-developer-ckad/ | CKAD domains, weights (20 / 20 / 15 / 25 / 20) and 24 competencies; two hours; Kubernetes v1.37 |
| github.com/cncf/curriculum (README) | The current curricula are `CKA_Curriculum.pdf` and `CKAD_Curriculum.pdf`, both v1.37; the document version follows the Kubernetes version |
| docs.linuxfoundation.org/tc-docs/certification/faq-cka-ckad | 66% or above passes both exams; scored automatically, result within 24 hours; the number of tasks is not published |
| docs.linuxfoundation.org/tc-docs/certification/certification-resources-allowed | Documentation allowed in the exam: kubernetes.io/docs, kubernetes.io/blog, helm.sh/docs, and for CKA gateway-api.sigs.k8s.io |

Not read: the curriculum PDFs themselves (binary); the competency lists are taken from the two
certification pages, which agree with the README's version. Both exams are performance-based,
so every objective is marked `requiresHandsOn` and neither exam is offered as covered.

## Kubernetes track

Sources: the Kubernetes documentation (kubernetes.io, and the `release-1.37` branch of its
source where the live site, which now serves v1.38, differs), the Gateway API site
(gateway-api.sigs.k8s.io), the Helm documentation (helm.sh, Helm 4) and the Kustomize
reference, read on 27 Dec 2026. Only features that are stable and on by default are taught.

Facts checked because they are recent or differ from older material:

| Fact | Page |
| --- | --- |
| `kubectl autoscale` takes `--cpu=70%`; `--cpu-percent` is no longer documented | kubectl autoscale reference (v1.37) |
| The Endpoints API is deprecated since v1.33; EndpointSlices are current | Service concept |
| The Ingress API is frozen and the Gateway API is recommended; the community ingress-nginx controller was retired in March 2026 | Ingress concept; kubernetes.io blog, 11 Nov 2025 |
| Gateway API kinds, including ReferenceGrant, are served as `gateway.networking.k8s.io/v1` | Gateway API reference and 1.7 spec |
| Sidecar containers (init containers with `restartPolicy: Always`) are stable since v1.33 | Sidecar containers |
| In-place Pod resize is stable since v1.35; Pod-level resources are beta and left out | Resize container resources; feature gates |
| `etcdutl snapshot restore` is the restore tool; restoring with `etcdctl` is deprecated | Operating etcd clusters |
| Kernel modules are no longer prescribed by the installation page; swap is handled through `failSwapOn` and `swapBehavior` | Installing kubeadm; container runtimes |
| Helm 4 renamed `--atomic` to `--rollback-on-failure` and `--force` to `--force-replace` | Helm 4 overview |
| Kustomize `commonLabels` is deprecated in favor of `labels` | Kustomize reference |
| ComponentStatus is deprecated; `/readyz?verbose` is used instead | ComponentStatus API reference; API health endpoints |
| PodSecurityPolicy was removed in v1.25; Pod Security Admission enforces on Pods only, and warns and audits on workload resources too | Pod Security Admission |

Known unverified statements (standard behavior that no documentation page states outright;
candidates for a check on a real cluster). No keyed answer depends on exact output wording:

- kubectl behavior: `rollout restart` works by changing the Pod template; `get nodes -n <ns>`
  ignores the namespace; the revision that a rollback restores leaves the history list; a
  container that exits with code 0 under `restartPolicy: Always` shows `CrashLoopBackOff` with
  last state `Completed`; layouts of `describe`, `top`, `api-resources` and `get hpa` output.
- Status and event names: `CreateContainerConfigError` for a missing ConfigMap, Secret or key and
  for a `runAsNonRoot` failure; ReplicaSet `FailedCreate` events for Pods refused by a quota or
  by Pod Security Admission; the wording of `FailedScheduling` messages (shown abridged).
- API behavior: a RoleBinding whose `roleRef` names a role that does not exist is accepted; a
  strategic merge patch with an unknown container name adds a container; `--reuse-values` does
  not pick up new chart defaults; `SYS_TIME` is not in the runtime's default capability set.
- Cluster behavior derived from the architecture: symptoms of a stopped scheduler, controller
  manager or kube-proxy; a static Pod manifest the kubelet cannot parse produces no container
  and an error in the kubelet journal; etcd majority arithmetic; kubelet, containerd and API
  server log lines (from memory of real output; each answer follows from the file or path named).
- Exit status 137 and 143 as 128 plus the signal number (the docs show 137 with `OOMKilled`).

## Docker and containers (no certification)

The Docker track is not tied to an exam. Its sources are the official Docker documentation
(docs.docker.com: the Dockerfile, CLI and Compose file references, and the Engine, Build and
Compose manuals) and the Open Container Initiative (opencontainers.org), read on 27 Dec 2026.

Facts checked on those pages because they are recent or differ from older material:

| Fact | Page |
| --- | --- |
| `compose.yaml` is the preferred file name, the top-level `version` is obsolete, and the command is `docker compose` | Compose file reference and Compose history |
| Host networking works on Docker Desktop 4.34 and later, as an opt-in setting, for Linux containers | engine/network/drivers/host |
| `host.docker.internal` is automatic on Docker Desktop; on Docker Engine it needs `--add-host host.docker.internal=host-gateway` | Docker Desktop networking how-tos |
| The containerd image store is the default in Engine 29 and later; the default `docker images` view differs between image stores (so no question shows that table) | build/building/multi-platform |
| Docker Content Trust is being retired (mentioned at recognition level only) | engine/security/trust |
| `-v` creates a missing host path as a directory; `--mount` reports an error | engine/storage/bind-mounts |

Known unverified statements (standard Docker and Linux behavior that no documentation page
states outright; candidates for a check on a real machine):

- Exit status is 128 plus the signal number (137 after SIGKILL is confirmed, 143 only by
  example); the Engine does not restart an unhealthy container by itself; a read-only mount of
  the Docker socket still allows API requests; `docker run alpine sh` without `-i` exits at
  once with status 0.
- An application bound to 127.0.0.1 inside a container cannot be reached through a published
  port; a fixed host port stops a Compose service from scaling; plain `docker compose up -d`
  does not rebuild an existing image; numeric ownership passes through a bind mount on Linux.
- BuildKit cache mount contents are not stored in the image; a glibc binary fails on an Alpine
  (musl) image; layers already in a registry are not uploaded again.
- Error and output text shown in artifacts is described in words wherever the exact wording
  could not be confirmed, so that no answer depends on it.

## Not yet checked (do this before any work starts)

These are in the roadmap but their current codes, names, versions and outlines have **not** been
verified. Do not assume historical codes.

| Certification | What to verify first |
| --- | --- |
| Microsoft AZ-104, AZ-400 | Whether each is still active (AZ-204's retirement shows the associate lineup is changing) |
| RHCSA (EX200) | The RHEL version the exam is delivered on, and the current objectives |
| CompTIA Security+, Network+ | Current exam codes |

## Change log

| Date | Change |
| --- | --- |
| 2026-12-27 | SOA-C03 (CloudOps Engineer, formerly SysOps) and Terraform Associate 004 verified and written; flagged keys re-verified on documentation pages. |
| 2026-12-27 | Kubernetes track written against the v1.37 documentation; CKA and CKAD defined from the official pages (27 and 24 competencies, all hands-on) and listed as in progress. |
| 2026-12-27 | Docker track written against the Docker documentation; CKA and CKAD pages read (Kubernetes v1.37). |
| 2026-12-27 | AZ-900: study guide re-read; 13 skills written against its 11 skill groups. |
| 2026-12-27 | SAA-C03: every guide page read (version 1.1); 20 skills written against it. |
| 2026-12-27 | DVA-C03: every guide page read (67 skill statements); 25 skills written against it. |
| 2026-12-27 | First check. CLF-C02, DVA-C03, SAA-C03 and AZ-900 confirmed active; AZ-204 found retired (31 Jul 2026) and listed as not offered. CLF-C02 content written against guide revision 1.3. |

## Keeping this current

- `source.checkedAt` in each definition is the date of the last read; the certification page in
  the app shows it to learners.
- When a guide changes: update the definition's objectives, bump its `version`, update this file
  and its change log, and run `npm run certifications:report`. Attempts record the certification
  version they were drawn from, so earlier results stay attributable to the outline they used.
- When an exam retires: set `examStatus: 'retired'`, `availability: 'not-offered'` and
  `source.retiresAt`. The build fails if a retired exam is offered.
- A scheduled freshness check (fetch each guide, compare with a stored fingerprint, open an issue
  on change) is not built yet. It must only flag changes for review, never rewrite content.
